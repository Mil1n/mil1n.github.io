import http.client
from pathlib import Path
import secrets
from tempfile import TemporaryDirectory
import threading
from types import SimpleNamespace
import unittest

from monitor import Collector, create_server, docker_summary, memory_metrics, validated_origin, validated_token


def fixtures(root: Path):
    proc, thermal = root / "proc", root / "thermal"
    proc.mkdir(parents=True)
    (thermal / "thermal_zone0").mkdir(parents=True)
    (proc / "stat").write_text("cpu  100 0 50 850 0 0 0 0 10 0\ncpu0 100 0 50 850\ncpu1 100 0 50 850\n")
    (proc / "meminfo").write_text("MemTotal: 8192000 kB\nMemAvailable: 4096000 kB\nSwapTotal: 8192000 kB\nSwapFree: 7168000 kB\n")
    (proc / "uptime").write_text("75600.91 40000.0\n")
    (thermal / "thermal_zone0" / "type").write_text("cpu-thermal\n")
    (thermal / "thermal_zone0" / "temp").write_text("43500\n")
    return proc, thermal


def disk_fixture(path):
    assert path == "/"
    return SimpleNamespace(total=100 * 1024**3, used=30 * 1024**3, free=65 * 1024**3)


class MetricsTests(unittest.TestCase):
    def test_synthetic_proc_and_cpu_delta(self):
        with TemporaryDirectory() as td:
            proc, thermal = fixtures(Path(td))
            clock = [10.0]
            c = Collector(proc, thermal, disk_fixture, monotonic=lambda: clock[0],
                          timestamp=lambda: "2026-01-01T10:00:00Z")
            (proc / "stat").write_text("cpu 120 0 70 890 0 0 0 0 40 0\ncpu0 0 0 0 0\ncpu1 0 0 0 0\n")
            value = c.snapshot()
            self.assertEqual(value["cpu"], {"percent": 50.0, "cores": 2})
            self.assertEqual(value["memory"]["usedBytes"], 4096000 * 1024)
            self.assertEqual(value["swap"]["usedBytes"], 1024000 * 1024)
            self.assertEqual(value["disk"]["availableBytes"], 65 * 1024**3)
            self.assertEqual(value["temperatureC"], 43.5)
            self.assertEqual(value["uptimeSeconds"], 75600)
            self.assertEqual(value["docker"]["status"], "disabled")
            self.assertEqual(set(value), {"version", "sampledAt", "cpu", "memory", "swap", "disk", "temperatureC", "uptimeSeconds", "docker"})
            # CPU counter reset is not reported as a fake utilization.
            (proc / "stat").write_text("cpu 1 0 1 2 0 0 0 0\ncpu0 0 0 0 0\n")
            clock[0] += 2
            self.assertIsNone(c.snapshot()["cpu"]["percent"])

    def test_missing_and_estimated_metrics(self):
        with TemporaryDirectory() as td:
            root = Path(td)
            def unavailable(_):
                raise OSError()
            c = Collector(root, root, unavailable)
            value = c.snapshot()
            self.assertIsNone(value["cpu"]["percent"])
            self.assertIsNone(value["memory"])
            self.assertIsNone(value["swap"])
            self.assertIsNone(value["disk"])
            self.assertIsNone(value["temperatureC"])
            self.assertIsNone(value["uptimeSeconds"])
            (root / "meminfo").write_text("MemTotal: 1024 kB\nMemFree: 128 kB\nBuffers: 64 kB\nCached: 128 kB\nSReclaimable: 20 kB\nShmem: 10 kB\nSwapTotal: 0 kB\nSwapFree: 0 kB\n")
            memory, swap = memory_metrics(root)
            self.assertEqual(memory["availableBytes"], (128+64+128+20-10)*1024)
            self.assertTrue(memory["availableEstimated"])
            self.assertEqual(swap["totalBytes"], 0)

    def test_docker_reads_local_status_only_and_is_opt_in(self):
        calls = []
        def mock(args, **opts):
            calls.append(args)
            self.assertEqual(args, ["/usr/bin/docker", "ps", "--format", "{{.Status}}"])
            self.assertFalse(opts["shell"])
            self.assertEqual(opts["env"]["DOCKER_HOST"], "unix:///var/run/docker.sock")
            self.assertNotIn("DOCKER_CONTEXT", opts["env"])
            return SimpleNamespace(returncode=0, stdout="Up 4 hours (healthy)\nUp 2 hours\nUp 5 hours (unhealthy)\n")
        self.assertEqual(docker_summary(False, mock, "/usr/bin/docker")["status"], "disabled")
        self.assertEqual(calls, [])
        self.assertEqual(docker_summary(True, mock, "/usr/bin/docker"),
                         {"status":"available","running":3,"healthy":1,"unhealthy":1})
        self.assertEqual(len(calls), 1)
        self.assertEqual(docker_summary(True, lambda *_args, **_kw: (_ for _ in ()).throw(OSError()), "/usr/bin/docker")["status"], "unavailable")

    def test_configuration_rejects_wildcards_remote_http_and_short_tokens(self):
        for value in ("*", "https://*.example.com", "https://example.com/", "https://a.example/path",
                      "https://person:secret@example.com", "http://example.com", "https://example.com?x=1"):
            with self.assertRaises(ValueError):
                validated_origin(value)
        self.assertEqual(validated_origin("https://mil1n.github.io"), "https://mil1n.github.io")
        self.assertEqual(validated_origin("http://127.0.0.1:8000"), "http://127.0.0.1:8000")
        with self.assertRaises(ValueError):
            validated_token("short")


class HTTPTests(unittest.TestCase):
    def test_loopback_auth_cors_and_read_only(self):
        with TemporaryDirectory() as td:
            proc, thermal = fixtures(Path(td))
            token = secrets.token_urlsafe(32)
            origin = "https://mil1n.github.io"
            c = Collector(proc, thermal, disk_fixture)
            with create_server(token, origin, 0, c) as server:
                thread = threading.Thread(target=server.serve_forever, daemon=True)
                thread.start()
                self.assertEqual(server.server_address[0], "127.0.0.1")
                def request(method="GET", path="/v1/metrics", headers=None):
                    conn = http.client.HTTPConnection("127.0.0.1", server.server_address[1], timeout=3)
                    try:
                        conn.request(method, path, headers=headers or {})
                        response = conn.getresponse()
                        return response.status, {k.lower():v for k,v in response.getheaders()}, response.read()
                    finally:
                        conn.close()
                auth = {"Authorization":"Bearer "+token,"Origin":origin}
                try:
                    for headers in ({}, {"Authorization":"Bearer wrong"}, {"Origin":origin}):
                        status, _, body = request(headers=headers)
                        self.assertEqual(status, 401);self.assertNotIn(b"cpu", body)
                    status, headers, body = request(headers={**auth,"Origin":"https://evil.example"})
                    self.assertEqual(status, 403);self.assertNotIn("access-control-allow-origin",headers);self.assertNotIn(b"cpu",body)
                    status, headers, body = request("OPTIONS", headers={
                        "Origin":origin,"Access-Control-Request-Method":"GET","Access-Control-Request-Headers":"authorization"})
                    self.assertEqual(status, 204);self.assertEqual(body,b"");self.assertEqual(headers["access-control-allow-origin"],origin)
                    self.assertEqual(headers["access-control-allow-headers"],"Authorization")
                    self.assertNotIn("access-control-allow-credentials", headers)
                    self.assertEqual(request("OPTIONS", headers={"Origin":"https://evil.example","Access-Control-Request-Method":"GET","Access-Control-Request-Headers":"authorization"})[0],403)
                    self.assertEqual(request("OPTIONS", headers={"Origin":origin,"Access-Control-Request-Method":"POST","Access-Control-Request-Headers":"authorization"})[0],403)
                    status, headers, body = request(headers=auth)
                    self.assertEqual(status,200);self.assertEqual(headers["access-control-allow-origin"],origin)
                    self.assertEqual(headers["cache-control"],"no-store");self.assertIn(b'"cpu"',body)
                    self.assertNotIn(token.encode(),body);self.assertNotIn(str(proc).encode(),body)
                    self.assertEqual(request("GET","/v1/metrics?token="+token,headers={})[0],404)
                    self.assertEqual(request("POST",headers=auth)[0],405)
                    self.assertEqual(request("GET","/etc/passwd",headers=auth)[0],404)
                finally:
                    server.shutdown()
                    thread.join(timeout=3)


if __name__ == "__main__":
    unittest.main()
