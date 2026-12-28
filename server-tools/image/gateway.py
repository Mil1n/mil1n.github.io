"""Private, loopback-only MIL1N Image gateway (Python 3.10+ standard library)."""
import base64
import binascii
import collections
import datetime
import hmac
import ipaddress
import json
import os
import re
import socket
import struct
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
import zlib
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

UPSTREAM = "https://api.openai.com/v1/images/generations"
PATH = "/v1/generate"
SIZES = {"1024x1024", "1536x1024", "1024x1536"}
QUALITIES = {"low", "medium", "high"}
MAX_BODY = 8192
MAX_IMAGE = 16 * 1024 * 1024
MAX_REPLY = (MAX_IMAGE * 4 + 2) // 3 + 65536
TOKEN_RE = re.compile(r"[A-Za-z0-9._~-]{32,128}\Z")
MODEL_RE = re.compile(r"gpt-image-[A-Za-z0-9][A-Za-z0-9.-]{0,60}\Z")
PNG_SIGNATURE = b"\x89PNG\r\n\x1a\n"


class RequestError(Exception):
    def __init__(self, status, code):
        self.status, self.code = status, code
        super().__init__(code)


def exact_origin(value):
    """Only one exact HTTPS origin, or an HTTP loopback origin for development."""
    if not isinstance(value, str) or len(value) > 250 or any(ch.isspace() for ch in value):
        raise ValueError("Invalid MIL1N_IMAGE_ORIGIN")
    try:
        u = urllib.parse.urlsplit(value)
        if (not u.hostname or u.username or u.password or u.path or u.query or u.fragment
                or u.scheme not in {"https", "http"}
                or u.scheme == "http" and u.hostname not in {"localhost", "127.0.0.1", "::1"}):
            raise ValueError
        try:
            ipaddress.ip_address(u.hostname)
        except ValueError:
            if not re.fullmatch(r"[a-z0-9](?:[a-z0-9-]{0,62})(?:\.[a-z0-9](?:[a-z0-9-]{0,62}))*", u.hostname):
                raise ValueError from None
        host = f"[{u.hostname}]" if ":" in u.hostname else u.hostname
        port = u.port
        default = 443 if u.scheme == "https" else 80
        normalized = f"{u.scheme}://{host}" + (f":{port}" if port and port != default else "")
        if value != normalized:
            raise ValueError
    except (ValueError, UnicodeError):
        raise ValueError("Invalid MIL1N_IMAGE_ORIGIN") from None
    return value


def config(env):
    token = env.get("MIL1N_IMAGE_TOKEN", "")
    if not TOKEN_RE.fullmatch(token) or token.lower().startswith("sk-"):
        raise ValueError("Set MIL1N_IMAGE_TOKEN to an independent strong gateway token")
    origin = exact_origin(env.get("MIL1N_IMAGE_ORIGIN", "https://mil1n.github.io"))
    model = env.get("OPENAI_IMAGE_MODEL", "")
    key = env.get("OPENAI_API_KEY", "")
    if len(key) > 4096 or any(ord(c) < 33 or ord(c) > 126 for c in key):
        raise ValueError("Invalid OPENAI_API_KEY format")
    if model and not MODEL_RE.fullmatch(model):
        raise ValueError("Set OPENAI_IMAGE_MODEL to an available GPT Image model")
    try:
        port = int(env.get("MIL1N_IMAGE_PORT", "8767"))
        daily = int(env.get("MIL1N_IMAGE_DAILY_LIMIT", "10"))
        if not 1024 <= port <= 65535 or not 1 <= daily <= 100:
            raise ValueError
    except ValueError:
        raise ValueError("Invalid MIL1N_IMAGE_PORT or MIL1N_IMAGE_DAILY_LIMIT") from None
    return {"token": token, "origin": origin, "model": model, "key": key, "port": port, "daily": daily}


def validate_request(value):
    if (not isinstance(value, dict) or set(value) != {"prompt", "size", "quality", "confirmPaid"}
            or value.get("confirmPaid") is not True):
        raise RequestError(400, "invalid-request")
    prompt = value.get("prompt")
    if not isinstance(prompt, str) or not 1 <= len(prompt.strip()) <= 500 or len(prompt.encode("utf-8", "replace")) > 2500:
        raise RequestError(400, "invalid-prompt")
    size, quality = value.get("size"), value.get("quality")
    if not isinstance(size, str) or size not in SIZES or not isinstance(quality, str) or quality not in QUALITIES:
        raise RequestError(400, "invalid-options")
    return {"prompt": prompt.strip(), "size": size, "quality": quality}


def validate_pixels(chunks, w, h, depth, color, interlace):
    """Bounded PNG IDAT verification without exposing a decompression bomb."""
    channels = {0: 1, 2: 3, 3: 1, 4: 2, 6: 4}[color]
    passes = [(0,0,1,1)] if interlace == 0 else [
        (0,0,8,8), (4,0,8,8), (0,4,4,8), (2,0,4,4), (0,2,2,4), (1,0,2,2), (0,1,1,2)
    ]
    rows = []
    for x,y,dx,dy in passes:
        pw = max(0, (w-x+dx-1)//dx)
        ph = max(0, (h-y+dy-1)//dy)
        if pw and ph:
            rows.append(((pw*depth*channels+7)//8+1, ph))
    total = sum(stride*n for stride,n in rows)
    try:
        decoder = zlib.decompressobj()
        decoded = decoder.decompress(b"".join(chunks), total+1)
        if len(decoded) != total or not decoder.eof or decoder.unused_data or decoder.unconsumed_tail:
            raise ValueError
        pos = 0
        for stride, height in rows:
            if any(decoded[pos+r*stride] > 4 for r in range(height)):
                raise ValueError
            pos += stride*height
    except (zlib.error, ValueError):
        raise RequestError(502, "invalid-image") from None


def validate_png(data, expected):
    if not isinstance(data, bytes) or len(data) < 45 or len(data) > MAX_IMAGE or not data.startswith(PNG_SIGNATURE):
        raise RequestError(502, "invalid-image")
    index, seen_header, seen_image = 8, False, False
    image_chunks = []
    saw_other_after_idat = False
    saw_palette = False
    while index + 12 <= len(data):
        length = struct.unpack_from(">I", data, index)[0]
        if length > MAX_IMAGE or index + length + 12 > len(data):
            raise RequestError(502, "invalid-image")
        name = data[index + 4:index + 8]
        payload = data[index + 8:index + 8+length]
        crc = struct.unpack_from(">I", data, index+8+length)[0]
        if not re.fullmatch(rb"[A-Za-z]{4}", name) or binascii.crc32(name + payload) & 0xFFFFFFFF != crc:
            raise RequestError(502, "invalid-image")
        if not seen_header:
            if name != b"IHDR" or length != 13:
                raise RequestError(502, "invalid-image")
            w, h, depth, color, compression, filtering, interlace = struct.unpack(">IIBBBBB", payload)
            allowed_depth = {0: {1,2,4,8,16}, 2: {8,16}, 3: {1,2,4,8}, 4: {8,16}, 6: {8,16}}
            if (f"{w}x{h}" != expected or expected not in SIZES or color not in allowed_depth
                    or depth not in allowed_depth[color] or compression != 0 or filtering != 0 or interlace not in {0,1}):
                raise RequestError(502, "invalid-image")
            seen_header = True
        elif name == b"IHDR" or name in {b"acTL", b"fcTL", b"fdAT"}:
            raise RequestError(502, "invalid-image")
        if name == b"PLTE":
            if seen_image or saw_palette or not 1 <= length <= 768 or length % 3 or color in {0,4}:
                raise RequestError(502, "invalid-image")
            saw_palette = True
        if name == b"IDAT":
            if saw_other_after_idat or (color == 3 and not saw_palette):
                raise RequestError(502, "invalid-image")
            seen_image = seen_image or length > 0
            image_chunks.append(payload)
        elif seen_image:
            saw_other_after_idat = True
        if name[0:1].isupper() and name not in {b"IHDR", b"PLTE", b"IDAT", b"IEND"}:
            raise RequestError(502, "invalid-image")
        index += length + 12
        if name == b"IEND":
            if length != 0 or not seen_image or index != len(data):
                raise RequestError(502, "invalid-image")
            validate_pixels(image_chunks, w, h, depth, color, interlace)
            return data
    raise RequestError(502, "invalid-image")


def decode_reply(payload, expected):
    if len(payload) > MAX_REPLY:
        raise RequestError(502, "invalid-image")
    try:
        doc = json.loads(payload)
        images = doc["data"]
        if not isinstance(images, list) or len(images) != 1 or not isinstance(images[0], dict):
            raise ValueError
        encoded = images[0]["b64_json"]
        if not isinstance(encoded, str) or len(encoded) > (MAX_IMAGE * 4 + 2) // 3 + 4:
            raise ValueError
        image = base64.b64decode(encoded, validate=True)
    except (ValueError, KeyError, TypeError, binascii.Error, UnicodeError, RecursionError):
        raise RequestError(502, "invalid-image") from None
    return validate_png(image, expected)


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        raise RequestError(502, "upstream-unavailable")


def upstream_generate(options, settings, opener=None):
    if not settings["key"] or not settings["model"]:
        raise RequestError(503, "not-configured")
    options = dict(options)
    options.update(model=settings["model"], n=1, output_format="png", moderation="auto")
    request = urllib.request.Request(
        UPSTREAM, data=json.dumps(options, ensure_ascii=False).encode("utf-8"),
        headers={"Authorization": "Bearer " + settings["key"], "Content-Type": "application/json",
                 "Accept": "application/json"}, method="POST",
    )
    opener = opener or urllib.request.build_opener(urllib.request.ProxyHandler({}), NoRedirect())
    try:
        with opener.open(request, timeout=100) as response:
            if response.status != 200 or response.headers.get_content_type() != "application/json":
                raise RequestError(502, "upstream-unavailable")
            length = response.headers.get("Content-Length")
            if length and int(length) > MAX_REPLY:
                raise RequestError(502, "invalid-image")
            data = response.read(MAX_REPLY+1)
    except RequestError:
        raise
    except urllib.error.HTTPError as error:
        # Never pass the provider's error body or its headers to the browser.
        code = error.code
        error.close()
        raise RequestError(429 if code == 429 else 502, "upstream-unavailable") from None
    except (urllib.error.URLError, TimeoutError, OSError, ValueError):
        raise RequestError(502, "upstream-unavailable") from None
    return decode_reply(data, options["size"])


class Gate:
    """One generation at a time; limits count submission attempts, not billed success."""
    def __init__(self, daily=10):
        self.daily = daily
        self.lock = threading.Lock()
        self.recent = collections.deque()
        self.day = None
        self.count = 0
        self.running = False

    def begin(self, utc_day=None, monotonic=None):
        day = utc_day or datetime.datetime.now(datetime.timezone.utc).date().isoformat()
        now = time.monotonic() if monotonic is None else monotonic
        with self.lock:
            if day != self.day:
                self.day, self.count = day, 0
            while self.recent and self.recent[0] <= now - 60:
                self.recent.popleft()
            if self.running or len(self.recent) >= 3 or self.count >= self.daily:
                raise RequestError(429, "rate-limited")
            self.running = True
            self.count += 1
            self.recent.append(now)

    def finish(self):
        with self.lock:
            self.running = False


def make_handler(settings, generate=upstream_generate, limiter=None):
    limiter = limiter or Gate(settings["daily"])
    token = settings["token"].encode("ascii")
    origin = settings["origin"]

    class Handler(BaseHTTPRequestHandler):
        protocol_version = "HTTP/1.0"
        server_version = "MIL1N"
        sys_version = ""

        def setup(self):
            super().setup()
            self.connection.settimeout(8)

        def log_message(self, fmt, *args):
            pass

        def log_error(self, fmt, *args):
            pass

        def reply(self, status, body=b"", content_type="application/json", extra=None):
            try:
                self.send_response(status)
                if self.headers.get("Origin") == origin:
                    self.send_header("Access-Control-Allow-Origin", origin)
                    self.send_header("Vary", "Origin")
                self.send_header("Cache-Control", "no-store")
                self.send_header("X-Content-Type-Options", "nosniff")
                self.send_header("Referrer-Policy", "no-referrer")
                self.send_header("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'")
                self.send_header("Content-Type", content_type)
                self.send_header("Content-Length", str(len(body)))
                for key, value in (extra or {}).items():
                    self.send_header(key, value)
                self.end_headers()
                if body:
                    self.wfile.write(body)
            except (BrokenPipeError, ConnectionResetError, TimeoutError, OSError):
                pass

        def fail(self, status, code):
            self.reply(status, json.dumps({"error": code}, separators=(",", ":")).encode())

        def do_OPTIONS(self):
            if self.path != PATH:
                return self.fail(404, "not-found")
            method = self.headers.get("Access-Control-Request-Method", "")
            requested = {h.strip().lower() for h in self.headers.get("Access-Control-Request-Headers", "").split(",") if h.strip()}
            if (self.headers.get("Origin") != origin or method != "POST"
                    or not requested.issubset({"authorization", "content-type"})):
                return self.fail(403, "forbidden")
            # No wildcard origins, credentialed CORS, or Private-Network access bypass.
            self.reply(204, extra={"Access-Control-Allow-Methods": "POST",
                                   "Access-Control-Allow-Headers": "Authorization, Content-Type",
                                   "Access-Control-Max-Age": "300"})

        def do_GET(self):
            self.fail(404, "not-found")

        def do_POST(self):
            if self.path != PATH:
                return self.fail(404, "not-found")
            if self.headers.get("Origin") != origin:
                return self.fail(403, "forbidden")
            auth = self.headers.get("Authorization", "")
            supplied = auth[7:].encode("utf-8", "replace") if auth.startswith("Bearer ") else b""
            if not hmac.compare_digest(token, supplied):
                return self.fail(401, "unauthorized")
            if not settings["key"] or not settings["model"]:
                return self.fail(503, "not-configured")
            if self.headers.get_content_type() != "application/json" or self.headers.get("Transfer-Encoding"):
                return self.fail(415, "expected-json")
            try:
                lengths = self.headers.get_all("Content-Length") or []
                if len(lengths) != 1:
                    raise ValueError
                length = int(lengths[0])
                if not 1 <= length <= MAX_BODY:
                    return self.fail(413, "request-too-large")
                raw = self.rfile.read(length)
                if len(raw) != length:
                    raise ValueError
                value = json.loads(raw.decode("utf-8"))
                options = validate_request(value)
            except RequestError as error:
                return self.fail(error.status, error.code)
            except (ValueError, UnicodeError, OSError, socket.timeout, RecursionError):
                return self.fail(400, "invalid-json")
            try:
                limiter.begin()
            except RequestError as error:
                return self.fail(error.status, error.code)
            try:
                result = validate_png(generate(options, settings), options["size"])
                self.reply(200, result, "image/png")
            except RequestError as error:
                self.fail(error.status, error.code)
            except Exception:
                # The gateway returns only controlled errors even if a provider fails unexpectedly.
                self.fail(502, "upstream-unavailable")
            finally:
                limiter.finish()

    return Handler


def serve():
    settings = config(os.environ)
    # Hard-coded loopback. A remote UI needs a separately configured private TLS route.
    server = ThreadingHTTPServer(("127.0.0.1", settings["port"]), make_handler(settings))
    server.daemon_threads = True
    print(f"MIL1N Image gateway listening on loopback port {settings['port']}; no request logs.")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == "__main__":
    try:
        serve()
    except (ValueError, OSError):
        # Do not log environment values or unexpected exception text.
        raise SystemExit("Gateway configuration/startup failed. Check README and environment.")
