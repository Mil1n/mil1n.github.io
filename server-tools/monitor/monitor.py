#!/usr/bin/env python3
"""MIL1N read-only Linux resource monitor. Deliberately loopback-only."""
from __future__ import annotations

import argparse
from datetime import datetime, timezone
import hmac
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import math
import os
from pathlib import Path
import re
import shutil
import subprocess
import threading
import time
from urllib.parse import urlsplit

DEFAULT_ORIGIN = "https://mil1n.github.io"
METRICS_PATH = "/v1/metrics"
TOKEN_RE = re.compile(r"[A-Za-z0-9._~-]{32,128}\Z")


def validated_origin(value: str) -> str:
    """One exact HTTP origin. HTTPS except explicit loopback development."""
    if not isinstance(value, str) or not value or len(value) > 250 or any(ord(x) < 33 for x in value):
        raise ValueError("Invalid origin; supply one exact HTTPS origin.")
    try:
        parts = urlsplit(value)
        port = parts.port
    except ValueError:
        raise ValueError("Invalid origin.") from None
    if not parts.hostname or parts.username is not None or parts.password is not None or parts.path or parts.query or parts.fragment:
        raise ValueError("Origin must have no path, query, credentials or fragment.")
    host = parts.hostname.lower()
    if parts.scheme != "https" and not (parts.scheme == "http" and host in {"127.0.0.1", "localhost", "::1"}):
        raise ValueError("HTTPS required except for an explicit loopback test origin.")
    if host not in {"127.0.0.1", "localhost", "::1"} and not re.fullmatch(r"[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?", host):
        raise ValueError("Invalid origin hostname.")
    if "*" in value or ".." in host:
        raise ValueError("Wildcard origins are not allowed.")
    netloc = "[" + host + "]" if ":" in host else host
    if port is not None and (parts.scheme, port) not in {("https", 443), ("http", 80)}:
        netloc += f":{port}"
    canonical = f"{parts.scheme}://{netloc}"
    if value != canonical:
        raise ValueError(f"Use an exact browser origin, without a trailing slash or default port: {canonical}")
    return canonical


def validated_token(value: str) -> str:
    if not isinstance(value, str) or not TOKEN_RE.fullmatch(value):
        raise ValueError("Set MIL1N_MONITOR_TOKEN to a random URL-safe token of 32–128 characters.")
    return value


def bounded_read(path: Path, limit: int = 128 * 1024) -> str | None:
    try:
        with path.open("r", encoding="utf-8", errors="replace") as stream:
            value = stream.read(limit + 1)
        return value if len(value) <= limit else None
    except OSError:
        return None


def read_cpu(proc: Path) -> tuple[tuple[int, int] | None, int | None]:
    raw = bounded_read(proc / "stat")
    if raw is None:
        return None, None
    cores = 0
    sample = None
    for line in raw.splitlines():
        fields = line.split()
        if not fields:
            continue
        if re.fullmatch(r"cpu\d+", fields[0]):
            cores += 1
        if fields[0] == "cpu" and len(fields) >= 5:
            try:
                # Guest/guest_nice are already counted in user/nice. Ignore
                # counters after steal; idle includes Linux's iowait counter.
                counters = [int(x) for x in fields[1:9]]
                if all(x >= 0 for x in counters):
                    sample = (sum(counters), counters[3] + (counters[4] if len(counters) > 4 else 0))
            except (ValueError, OverflowError):
                pass
    return sample, cores or None


def cpu_percent(previous, current) -> float | None:
    if previous is None or current is None:
        return None
    total_delta = current[0] - previous[0]
    idle_delta = current[1] - previous[1]
    if total_delta <= 0 or idle_delta < 0 or idle_delta > total_delta:
        return None
    return round(100.0 * (total_delta - idle_delta) / total_delta, 1)


def memory_metrics(proc: Path) -> tuple[dict | None, dict | None]:
    raw = bounded_read(proc / "meminfo")
    if raw is None:
        return None, None
    stats = {}
    for line in raw.splitlines():
        match = re.fullmatch(r"([A-Za-z_()]+):\s*(\d+)\s+kB", line.strip())
        if match:
            amount = int(match[2]) * 1024
            if amount <= 2**53 - 1:
                stats[match[1]] = amount
    def record(total, available):
        if total is None or available is None or total < 0 or available < 0 or available > total:
            return None
        return {"totalBytes": total, "usedBytes": total - available, "availableBytes": available}

    total = stats.get("MemTotal")
    available = stats.get("MemAvailable")
    if available is None and total is not None and "MemFree" in stats:
        # Fallback for older kernels. It is an estimate, explicitly labelled.
        available = max(0, min(total, sum(stats.get(k, 0) for k in ("MemFree", "Buffers", "Cached", "SReclaimable")) - stats.get("Shmem", 0)))
        memory = record(total, available)
        if memory is not None:
            memory["availableEstimated"] = True
    else:
        memory = record(total, available)
        if memory is not None:
            memory["availableEstimated"] = False
    return memory, record(stats.get("SwapTotal"), stats.get("SwapFree"))


def read_temperature(thermal: Path) -> float | None:
    # Only CPU/SoC sensors; no fabricated value if absent. Do not expose
    # device paths or other sensor labels from the host.
    candidates = []
    try:
        for folder in sorted(thermal.glob("thermal_zone*"))[:64]:
            kind = bounded_read(folder / "type", 256)
            if not kind or not re.search(r"cpu|soc|pkg|package", kind, re.I):
                continue
            raw = bounded_read(folder / "temp", 256)
            if raw is None:
                continue
            try:
                temperature = int(raw.strip()) / 1000
                if -40 <= temperature <= 150:
                    candidates.append(temperature)
            except ValueError:
                continue
    except OSError:
        return None
    return round(max(candidates), 1) if candidates else None


def read_uptime(proc: Path) -> int | None:
    raw = bounded_read(proc / "uptime", 256)
    if raw is None:
        return None
    try:
        seconds = float(raw.split()[0])
        return int(seconds) if math.isfinite(seconds) and 0 <= seconds <= 2**53 - 1 else None
    except (ValueError, IndexError, OverflowError):
        return None


def docker_summary(enabled: bool, runner=subprocess.run, executable=None) -> dict:
    if not enabled:
        return {"status": "disabled", "running": None, "healthy": None, "unhealthy": None}
    docker = executable if executable is not None else shutil.which("docker", path="/usr/local/bin:/usr/bin:/bin")
    if not docker:
        return {"status": "unavailable", "running": None, "healthy": None, "unhealthy": None}
    try:
        # No shell, sudo, arbitrary arguments, inspection, or remote Docker
        # context. Only an explicitly enabled, read-only local socket query.
        answer = runner([docker, "ps", "--format", "{{.Status}}"], shell=False,
                        capture_output=True, text=True, timeout=2, check=False,
                        env={"PATH": "/usr/local/bin:/usr/bin:/bin", "DOCKER_HOST": "unix:///var/run/docker.sock",
                             "DOCKER_CONFIG": "/nonexistent", "LC_ALL": "C"})
        if answer.returncode != 0 or not isinstance(answer.stdout, str) or len(answer.stdout) > 100_000:
            raise OSError()
        lines = [line.strip().lower() for line in answer.stdout.splitlines() if line.strip()]
        return {"status": "available", "running": len(lines), "healthy": sum("(healthy)" in line for line in lines),
                "unhealthy": sum("(unhealthy)" in line for line in lines)}
    except (OSError, ValueError, subprocess.SubprocessError):
        return {"status": "unavailable", "running": None, "healthy": None, "unhealthy": None}


class Collector:
    """Aggregate only; fixture roots and injected clocks are for local tests."""
    def __init__(self, proc=Path("/proc"), thermal=Path("/sys/class/thermal"),
                 disk_usage=shutil.disk_usage, docker_enabled=False, docker_runner=subprocess.run,
                 docker_executable=None, monotonic=time.monotonic, timestamp=None):
        self.proc, self.thermal = Path(proc), Path(thermal)
        self.disk_usage, self.docker_enabled = disk_usage, docker_enabled
        self.docker_runner, self.docker_executable = docker_runner, docker_executable
        self.monotonic = monotonic
        self.timestamp = timestamp or (lambda: datetime.now(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z"))
        self.lock = threading.Lock()
        self.previous_cpu, _ = read_cpu(self.proc)
        self.previous_sample = None
        self.previous_time = float("-inf")
        self.docker_cache = None
        self.docker_time = float("-inf")

    def snapshot(self) -> dict:
        with self.lock:
            now = self.monotonic()
            if self.previous_sample is not None and now - self.previous_time < 1:
                return self.previous_sample
            current, cores = read_cpu(self.proc)
            percent = cpu_percent(self.previous_cpu, current)
            self.previous_cpu = current
            memory, swap = memory_metrics(self.proc)
            try:
                usage = self.disk_usage("/")
                if not all(isinstance(v, int) and 0 <= v <= 2**53 - 1 for v in (usage.total, usage.used, usage.free)) or usage.used > usage.total or usage.free > usage.total:
                    raise ValueError()
                disk = {"totalBytes": usage.total, "usedBytes": usage.used, "availableBytes": usage.free}
            except (OSError, ValueError, TypeError):
                disk = None
            if self.docker_cache is None or now - self.docker_time >= 10:
                self.docker_cache = docker_summary(self.docker_enabled, self.docker_runner, self.docker_executable)
                self.docker_time = now
            self.previous_sample = {
                "version": 1, "sampledAt": self.timestamp(), "cpu": {"percent": percent, "cores": cores},
                "memory": memory, "swap": swap, "disk": disk,
                "temperatureC": read_temperature(self.thermal), "uptimeSeconds": read_uptime(self.proc),
                "docker": self.docker_cache,
            }
            self.previous_time = now
            return self.previous_sample


def make_handler(collector: Collector, token: str, origin: str):
    token_bytes = validated_token(token).encode("ascii")
    allowed = validated_origin(origin)

    class Handler(BaseHTTPRequestHandler):
        server_version = "MIL1N Monitor"
        sys_version = ""
        def log_message(self, _format, *_args):
            # Never log requests, URLs, Authorization, host metrics or errors.
            pass
        def _origin(self):
            values = self.headers.get_all("Origin", [])
            return values[0] if len(values) == 1 else None
        def _origin_ok(self):
            values = self.headers.get_all("Origin", [])
            return not values or values == [allowed]
        def _authorized(self):
            headers = self.headers.get_all("Authorization", [])
            if len(headers) != 1 or len(headers[0]) > 200:
                return False
            scheme, space, supplied = headers[0].partition(" ")
            if scheme.lower() != "bearer" or not space or not supplied.isascii():
                return False
            return hmac.compare_digest(supplied.encode("ascii"), token_bytes)
        def _send(self, status, value=None, preflight=False):
            body = b"" if value is None else json.dumps(value, ensure_ascii=False, allow_nan=False, separators=(",", ":")).encode("utf-8")
            self.send_response(status)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Cache-Control", "no-store")
            self.send_header("X-Content-Type-Options", "nosniff")
            self.send_header("Vary", "Origin")
            if self._origin() == allowed and self._origin_ok():
                self.send_header("Access-Control-Allow-Origin", allowed)
                if preflight:
                    self.send_header("Access-Control-Allow-Methods", "GET")
                    self.send_header("Access-Control-Allow-Headers", "Authorization")
                    self.send_header("Access-Control-Max-Age", "300")
            self.end_headers()
            if body and self.command != "HEAD":
                try:
                    self.wfile.write(body)
                except (BrokenPipeError, ConnectionResetError, TimeoutError):
                    pass
        def do_OPTIONS(self):
            if self.path != METRICS_PATH or self._origin() != allowed or not self._origin_ok():
                self._send(403, {"error": "forbidden"})
                return
            headers = {v.strip().lower() for v in self.headers.get("Access-Control-Request-Headers", "").split(",") if v.strip()}
            if self.headers.get("Access-Control-Request-Method") != "GET" or headers != {"authorization"}:
                self._send(403, {"error": "forbidden"})
                return
            self._send(204, preflight=True)
        def do_GET(self):
            if not self._origin_ok():
                self._send(403, {"error": "forbidden"})
                return
            if self.path != METRICS_PATH:
                self._send(404, {"error": "not_found"})
                return
            if not self._authorized():
                self._send(401, {"error": "unauthorized"})
                return
            try:
                sample = collector.snapshot()
            except Exception:
                self._send(503, {"error": "unavailable"})
                return
            self._send(200, sample)
        def _read_only(self):
            self._send(405, {"error": "read_only"})
        do_POST = do_PUT = do_PATCH = do_DELETE = do_HEAD = do_TRACE = do_CONNECT = _read_only
    return Handler


class LoopbackServer(ThreadingHTTPServer):
    daemon_threads = True
    def get_request(self):
        connection, address = super().get_request()
        connection.settimeout(6)
        return connection, address


def create_server(token, origin=DEFAULT_ORIGIN, port=8766, collector=None):
    """No bind override: a trusted reverse proxy may reach this local port."""
    return LoopbackServer(("127.0.0.1", port), make_handler(collector or Collector(), token, origin))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, default=8766)
    args = parser.parse_args()
    if not 1024 <= args.port <= 65535:
        parser.error("Use a non-privileged TCP port (1024–65535).")
    try:
        token = validated_token(os.environ.get("MIL1N_MONITOR_TOKEN", ""))
        origin = validated_origin(os.environ.get("MIL1N_MONITOR_ORIGIN", DEFAULT_ORIGIN))
    except ValueError as exc:
        parser.error(str(exc))
    collector = Collector(docker_enabled=os.environ.get("MIL1N_MONITOR_DOCKER") == "1")
    try:
        with create_server(token, origin, args.port, collector) as server:
            print(f"MIL1N Monitor listening only on 127.0.0.1:{args.port} (read-only)")
            server.serve_forever()
    except KeyboardInterrupt:
        pass
    except OSError:
        parser.error("Could not listen on the loopback port.")


if __name__ == "__main__":
    main()
