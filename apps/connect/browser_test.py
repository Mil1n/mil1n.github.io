"""Synthetic fixture only; no real endpoints. Run with Playwright installed."""
import http.server, threading, functools, pathlib, os, json
from playwright.sync_api import sync_playwright
base=str(pathlib.Path(__file__).resolve().parents[2])
static=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(http.server.SimpleHTTPRequestHandler,directory=base))
threading.Thread(target=static.serve_forever,daemon=True).start()
origin=f'http://127.0.0.1:{static.server_port}'
token='x'*40
requests=[]
class Metrics(http.server.BaseHTTPRequestHandler):
    def log_message(self,*_):pass
    def headers_common(self):
        self.send_header('Access-Control-Allow-Origin',origin)
        self.send_header('Access-Control-Allow-Headers','Authorization, Accept')
        self.send_header('Access-Control-Allow-Methods','GET, OPTIONS')
    def do_OPTIONS(self):
        self.send_response(204);self.headers_common();self.end_headers()
    def do_GET(self):
        requests.append((self.path,self.headers.get('Authorization')))
        if self.path!='/v1/metrics' or self.headers.get('Authorization')!='Bearer '+token:
            self.send_response(401);self.headers_common();self.end_headers();return
        raw=json.dumps(dict(version=1,sampledAt='2026-01-01T10:00:00Z',cpu=dict(percent=25,cores=4),memory=dict(totalBytes=100,usedBytes=40,availableBytes=60,availableEstimated=False),disk=dict(totalBytes=100,usedBytes=20,availableBytes=80),swap=None,temperatureC=None,uptimeSeconds=100,docker=dict(status='disabled',running=None,healthy=None,unhealthy=None))).encode()
        self.send_response(200);self.headers_common();self.send_header('Content-Type','application/json');self.send_header('Content-Length',str(len(raw)));self.end_headers();self.wfile.write(raw)
api=http.server.ThreadingHTTPServer(('127.0.0.1',0),Metrics)
threading.Thread(target=api.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{api.server_port}'
try:
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),args=['--no-sandbox'])
        context=browser.new_context(viewport={'width':1366,'height':768})
        page=context.new_page();errors=[];outside=[]
        page.on('pageerror',lambda e: errors.append(str(e)))
        page.on('request',lambda r:outside.append(r.url) if not r.url.startswith(origin) else None)
        page.add_init_script("localStorage.setItem('mil1n-os:language','en')")
        page.goto(origin+'/apps/connect/')
        assert page.locator('#language').inner_text()=='RU'
        page.locator('#demo').click();assert page.locator('.device').count()==3
        assert page.locator('.badge[data-state=demo]').count()==3;assert not requests and not outside
        page.locator('#demo').click();assert page.locator('.device').count()==0
        page.locator('#name').fill('Synthetic Raspberry')
        page.locator('#type').select_option('raspberry');page.locator('#role').select_option('development');page.locator('#save').click()
        assert page.locator('.device').count()==1 and page.locator('.badge[data-state=unverified]').count()==1
        page.locator('#search').fill('nonexistent');assert page.locator('.device').count()==0;page.locator('#search').fill('')
        page.locator('#endpoint').fill(url);page.locator('#token').fill(token)
        assert not requests and not outside
        page.once('dialog',lambda d:d.dismiss());page.locator('#check').click();assert not requests
        page.once('dialog',lambda d:d.accept());page.locator('#check').click()
        page.locator('.badge[data-state=checked]').wait_for()
        assert page.locator('#token').input_value()=='' and page.locator('#checked').inner_text()=='1'
        assert requests==[('/v1/metrics','Bearer '+token)]
        saved=page.evaluate("localStorage.getItem('mil1n-connect-devices-v1')")
        assert token not in saved and url not in saved and 'sampledAt' not in saved
        if os.environ.get('CONNECT_SCREENSHOT'):page.screenshot(path=os.environ['CONNECT_SCREENSHOT'],full_page=True)
        page.reload();assert page.locator('.badge[data-state=unverified]').count()==1
        assert page.locator('#endpoint').input_value()=='' and page.locator('#token').input_value()==''
        assert len(requests)==1
        page.set_viewport_size({'width':390,'height':844});page.locator('#language').click()
        assert page.locator('html').get_attribute('lang')=='ru'
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        page.locator('.device button').nth(1).click()
        page.locator('#name').fill('Raspberry test');page.locator('#save').click()
        assert page.locator('.device h3').inner_text()=='Raspberry test'
        page.once('dialog',lambda d:d.accept());page.locator('.device button').nth(2).click()
        assert page.locator('.device').count()==0
        assert not errors,errors
        assert all(x.startswith(url) for x in outside),outside
        browser.close()
        print('PASS: desktop/mobile CRUD, search, demo, cancelled/confirmed one-shot GET, no auto network, reload clears secrets and statuses.')
finally:
    static.shutdown();api.shutdown();static.server_close();api.server_close()
