import base64
import binascii
import http.client
import json
import struct
import threading
import unittest
import zlib
from email.message import Message
from http.server import ThreadingHTTPServer
import gateway


def chunk(name, data):
    return struct.pack(">I", len(data)) + name + data + struct.pack(">I", binascii.crc32(name+data) & 0xFFFFFFFF)


def png(w=1024, h=1024, bad=False):
    header = struct.pack(">IIBBBBB", w, h, 8, 2, 0, 0, 0)
    row = b"\x00" + bytes([38, 101, 154]) * w
    pixels = b"broken compressed data" if bad else zlib.compress(row * h, 1)
    return gateway.PNG_SIGNATURE + chunk(b"IHDR", header) + chunk(b"IDAT", pixels) + chunk(b"IEND", b"")


TOKEN = "fixture-test-token-1234567890123456789012"
SETTINGS = gateway.config({"MIL1N_IMAGE_TOKEN": TOKEN, "OPENAI_API_KEY": "fixture",
                           "OPENAI_IMAGE_MODEL": "gpt-image-2.6-flare"})
OPTIONS = {"prompt": "original landscape", "size": "1024x1024", "quality": "low"}
REQUEST = {**OPTIONS, "confirmPaid": True}


class GatewayTests(unittest.TestCase):
    def test_config(self):
        self.assertEqual(SETTINGS["origin"], "https://mil1n.github.io")
        self.assertEqual(SETTINGS["port"], 8767)
        for origin in ["*", "https://*", "https://example.test/", "http://example.test", "https://example.test?x=1", "https://user@a.test", "https://EXAMPLE.test"]:
            with self.assertRaises(ValueError):
                gateway.exact_origin(origin)
        self.assertEqual(gateway.exact_origin("http://127.0.0.1:8000"), "http://127.0.0.1:8000")
        for token in ["short", "sk-fake-credential-not-for-browser-123456"]:
            with self.assertRaises(ValueError):
                gateway.config({"MIL1N_IMAGE_TOKEN": token})

    def test_explicit_paid_validations(self):
        self.assertEqual(gateway.validate_request(REQUEST), OPTIONS)
        for invalid in [{**REQUEST, "confirmPaid": False}, {**REQUEST, "confirmPaid": 1}, {**REQUEST, "provider": "anything"},
                        {**REQUEST, "size": "../../"}, {**REQUEST, "quality": []}, {**REQUEST, "prompt": "a"*501}]:
            with self.assertRaises(gateway.RequestError):
                gateway.validate_request(invalid)

    def test_png_validation_and_base64(self):
        sample = png()
        self.assertEqual(gateway.validate_png(sample, "1024x1024"), sample)
        self.assertEqual(gateway.decode_reply(json.dumps({"data": [{"b64_json": base64.b64encode(sample).decode()}]}).encode(),
                                             "1024x1024"), sample)
        for bad in [b"not a png", sample + b"trailing", sample[:-1], png(1536,1024), png(bad=True)]:
            with self.assertRaises(gateway.RequestError):
                gateway.validate_png(bad, "1024x1024")
        for invalid in [{"data": [{"url":"https://attacker.test"}]}, {"data": [{"b64_json": "!!!"}]}, {"data": [None]}, {"data": []}]:
            with self.assertRaises(gateway.RequestError):
                gateway.decode_reply(json.dumps(invalid).encode(), "1024x1024")

    def test_upstream_fixed_endpoint_and_owner_model(self):
        sample = png()
        reply = json.dumps({"data": [{"b64_json": base64.b64encode(sample).decode()}]}).encode()
        class Response:
            status = 200
            headers = Message()
            headers["Content-Type"] = "application/json"
            def __enter__(self): return self
            def __exit__(self, *_): pass
            def read(self, n): return reply[:n]
        class MockOpener:
            def open(self, request, timeout):
                self.request = request
                self.timeout = timeout
                return Response()
        mock = MockOpener()
        out = gateway.upstream_generate(OPTIONS, SETTINGS, mock)
        self.assertEqual(out, sample)
        self.assertEqual(mock.request.full_url, gateway.UPSTREAM)
        self.assertEqual(mock.request.get_method(), "POST")
        body = json.loads(mock.request.data)
        self.assertEqual(body["model"], SETTINGS["model"])
        self.assertEqual(body["n"], 1)
        self.assertEqual(body["output_format"], "png")
        self.assertEqual(body["moderation"], "auto")
        self.assertEqual(mock.request.get_header("Authorization"), "Bearer fixture")
        with self.assertRaises(gateway.RequestError):
            gateway.NoRedirect().redirect_request(None,None,301,None,None,"https://attacker.test/")
        with self.assertRaises(gateway.RequestError) as err:
            gateway.upstream_generate(OPTIONS, {**SETTINGS,"key":""}, mock)
        self.assertEqual(err.exception.status, 503)

    def test_rate_limit(self):
        guard = gateway.Gate(4)
        guard.begin("today", 0)
        with self.assertRaises(gateway.RequestError): guard.begin("today", 1)
        guard.finish()
        for n in (1,2):
            guard.begin("today", n)
            guard.finish()
        with self.assertRaises(gateway.RequestError): guard.begin("today", 3)
        guard.begin("today", 61); guard.finish()
        with self.assertRaises(gateway.RequestError): guard.begin("today", 122)
        guard.begin("tomorrow", 123); guard.finish()

    def test_http_endpoint(self):
        image = png()
        calls = []
        def fake_generate(options, settings):
            calls.append(options)
            return image
        server = ThreadingHTTPServer(("127.0.0.1",0), gateway.make_handler(SETTINGS, fake_generate))
        thread = threading.Thread(target=server.serve_forever, daemon=True); thread.start()
        self.addCleanup(server.server_close); self.addCleanup(server.shutdown)
        def request(method="POST", payload=REQUEST, token=TOKEN, origin=SETTINGS["origin"], path=gateway.PATH, extra=None):
            h = {"Origin": origin, "Authorization": "Bearer " + token, "Content-Type":"application/json"}
            h.update(extra or {})
            connection = http.client.HTTPConnection("127.0.0.1",server.server_port,timeout=10)
            connection.request(method,path, json.dumps(payload).encode() if method == "POST" else None,h)
            res = connection.getresponse(); out = (res.status, dict(res.getheaders()), res.read())
            connection.close()
            return out
        self.assertEqual(request(token="wrong")[0],401)
        self.assertEqual(request(origin="https://attacker.test")[0],403)
        self.assertEqual(request(path="/v1/generate?link=x")[0],404)
        self.assertEqual(request(payload={**REQUEST,"confirmPaid":False})[0],400)
        self.assertEqual(request("OPTIONS",extra={"Access-Control-Request-Method":"POST","Access-Control-Request-Headers":"authorization,content-type"})[0],204)
        self.assertEqual(len(calls),0)
        status, headers, body = request()
        self.assertEqual(status,200)
        self.assertEqual(headers["Access-Control-Allow-Origin"],SETTINGS["origin"])
        self.assertEqual(headers["Content-Type"],"image/png")
        self.assertEqual(body,image)
        self.assertEqual(calls,[OPTIONS])


if __name__ == "__main__":
    unittest.main()
