import base64, concurrent.futures, tempfile, threading, unittest, urllib.request, urllib.error
from pathlib import Path
from http.server import ThreadingHTTPServer
from sync_server import Store, make_handler

def box():
    b=lambda n: base64.b64encode(b'a'*n).decode()
    return dict(format='mil1n-sync-1',kdf='PBKDF2-SHA256',iterations=600000,cipher='AES-256-GCM',salt=b(16),iv=b(12),data=b(32))
class Tests(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory();self.store=Store(Path(self.tmp.name)/'test.sqlite')
    def tearDown(self):self.tmp.cleanup()
    def test_revision(self):
        self.assertEqual(self.store.get(),{'revision':0,'package':None})
        self.assertEqual(self.store.put(0,box()),{'revision':1})
        self.assertIsNone(self.store.put(0,box()))
        self.assertEqual(self.store.get()['package'],box())
    def test_concurrent(self):
        with concurrent.futures.ThreadPoolExecutor(4) as ex: results=list(ex.map(lambda _:self.store.put(0,box()),range(4)))
        self.assertEqual(sum(r is not None for r in results),1)
    def test_invalid(self):
        for x in ({}, {**box(),'iterations':1}, {**box(),'salt':'bad'}):
            with self.assertRaises(ValueError):self.store.put(0,x)
    def test_http(self):
        token='t'*40;origin='https://mil1n.github.io'
        s=ThreadingHTTPServer(('127.0.0.1',0),make_handler(self.store,token,origin));t=threading.Thread(target=s.serve_forever,daemon=True);t.start()
        self.addCleanup(s.server_close);self.addCleanup(s.shutdown)
        url=f'http://127.0.0.1:{s.server_port}/v1/package'
        with self.assertRaises(urllib.error.HTTPError) as e:urllib.request.urlopen(url)
        self.assertEqual(e.exception.code,401)
        with self.assertRaises(urllib.error.HTTPError) as e:urllib.request.urlopen(urllib.request.Request(url,headers={'Authorization':'Bearer '+token,'Origin':'https://evil.example'}))
        self.assertEqual(e.exception.code,403)
        with urllib.request.urlopen(urllib.request.Request(url,headers={'Authorization':'Bearer '+token,'Origin':origin})) as r:
            self.assertEqual(r.headers['Access-Control-Allow-Origin'],origin);self.assertEqual(r.status,200)
if __name__=='__main__':unittest.main()
