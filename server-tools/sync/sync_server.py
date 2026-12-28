"""Single-owner opaque package store. TLS terminates at the owner's proxy."""
import base64, binascii, hmac, json, os, re, sqlite3
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

LIMIT = 15_000_000

def validate(box):
    if not isinstance(box, dict) or set(box) != {'format','kdf','iterations','cipher','salt','iv','data'}:
        return False
    if (box['format'],box['kdf'],box['iterations'],box['cipher']) != ('mil1n-sync-1','PBKDF2-SHA256',600000,'AES-256-GCM'):
        return False
    try:
        salt, iv, data = [base64.b64decode(box[k], validate=True) for k in ('salt','iv','data')]
        return len(salt)==16 and len(iv)==12 and 17<=len(data)<=11_000_016
    except (TypeError, ValueError, binascii.Error):
        return False

class Store:
    def __init__(self, path):
        self.path = str(path)
        # Restrict file permission before opening SQLite, including its sidecars.
        fd=os.open(self.path,os.O_CREAT|os.O_RDWR,0o600); os.close(fd)
        os.chmod(self.path,0o600)
        with sqlite3.connect(self.path) as db:
            db.execute('CREATE TABLE IF NOT EXISTS package (id INTEGER PRIMARY KEY CHECK(id=1), revision INTEGER NOT NULL, content TEXT)')
            db.execute('INSERT OR IGNORE INTO package VALUES (1,0,NULL)')
    def get(self):
        with sqlite3.connect(self.path,timeout=10) as db:
            revision, content=db.execute('SELECT revision,content FROM package WHERE id=1').fetchone()
            return {'revision':revision,'package':json.loads(content) if content else None}
    def put(self, expected, box):
        if not validate(box): raise ValueError('invalid package')
        content=json.dumps(box,separators=(',',':'))
        if len(content)>LIMIT: raise ValueError('package too large')
        with sqlite3.connect(self.path,timeout=10) as db:
            cursor=db.execute('UPDATE package SET revision=revision+1,content=? WHERE id=1 AND revision=?',(content,expected))
            if cursor.rowcount!=1:return None
            return {'revision':expected+1}

def make_handler(store, token, origin):
    class Handler(BaseHTTPRequestHandler):
        def log_message(self, *_): pass # no token, address or package logging
        def setup(self):
            super().setup()
            self.connection.settimeout(20)
        def reply(self,status,data=None):
            raw=json.dumps(data,separators=(',',':')).encode() if data is not None else b''
            self.send_response(status)
            if self.headers.get('Origin')==origin:
                self.send_header('Access-Control-Allow-Origin',origin)
                self.send_header('Vary','Origin')
            self.send_header('Cache-Control','no-store')
            self.send_header('Content-Type','application/json; charset=utf-8')
            self.send_header('X-Content-Type-Options','nosniff')
            self.send_header('Content-Length',str(len(raw)))
            self.end_headers()
            if raw:self.wfile.write(raw)
        def allowed(self):
            if self.path!='/v1/package': self.reply(404,{'error':'not found'});return False
            if self.headers.get('Origin') not in (None, origin): self.reply(403,{'error':'origin forbidden'});return False
            if not hmac.compare_digest(self.headers.get('Authorization','').encode(),('Bearer '+token).encode()):
                self.reply(401,{'error':'unauthorized'});return False
            return True
        def do_OPTIONS(self):
            if self.path!='/v1/package' or self.headers.get('Origin')!=origin:
                self.reply(403,{'error':'origin forbidden'});return
            self.send_response(204)
            self.send_header('Access-Control-Allow-Origin',origin)
            self.send_header('Vary','Origin')
            self.send_header('Access-Control-Allow-Methods','GET, PUT, OPTIONS')
            self.send_header('Access-Control-Allow-Headers','Authorization, Content-Type, If-Match')
            self.send_header('Cache-Control','no-store')
            self.send_header('Content-Length','0')
            self.end_headers()
        def do_GET(self):
            if self.allowed():self.reply(200,store.get())
        def do_PUT(self):
            if not self.allowed():return
            match=re.fullmatch(r'"(0|[1-9][0-9]{0,14})"',self.headers.get('If-Match',''))
            if not match:self.reply(428,{'error':'revision required'});return
            if self.headers.get('Content-Type','').split(';')[0].strip()!='application/json' or self.headers.get('Transfer-Encoding'):
                self.reply(415,{'error':'JSON required'});return
            length=self.headers.get('Content-Length','')
            if not length.isascii() or not length.isdigit() or len(length)>8 or not 1<=int(length)<=LIMIT:
                self.reply(413,{'error':'invalid size'});return
            try:
                raw=self.rfile.read(int(length))
                if len(raw)!=int(length):raise ValueError()
                def unique(pairs):
                    d=dict(pairs)
                    if len(d)!=len(pairs):raise ValueError()
                    return d
                box=json.loads(raw,object_pairs_hook=unique)
                result=store.put(int(match[1]),box)
            except (ValueError,TypeError,RecursionError,TimeoutError):self.reply(400,{'error':'invalid package'});return
            if result is None:self.reply(409,{'error':'revision conflict'});return
            self.reply(200,result)
    return Handler

def main():
    os.umask(0o077)
    token=os.environ.get('MIL1N_SYNC_TOKEN','')
    if not 32<=len(token)<=512 or not token.isascii() or not all(33<=ord(c)<=126 for c in token):
        raise SystemExit('Set MIL1N_SYNC_TOKEN to a random 32–512 ASCII character secret')
    origin=os.environ.get('MIL1N_SYNC_ORIGIN','https://mil1n.github.io')
    p=urlsplit(origin)
    if p.scheme not in ('http','https') or not p.hostname or p.username or p.password or p.path or p.query or p.fragment or (p.scheme=='http' and p.hostname not in ('localhost','127.0.0.1','::1')):raise SystemExit('Invalid exact origin')
    path=Path(os.environ.get('MIL1N_SYNC_DB','sync.sqlite3'))
    port=int(os.environ.get('MIL1N_SYNC_PORT','8765'))
    server=ThreadingHTTPServer(('127.0.0.1',port),make_handler(Store(path),token,origin))
    print(f'MIL1N Sync listening on loopback port {server.server_port}',flush=True)
    server.serve_forever()

if __name__=='__main__':main()
