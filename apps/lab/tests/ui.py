import os, pathlib, threading
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright, expect
ROOT=pathlib.Path(__file__).resolve().parents[1]
class Handler(SimpleHTTPRequestHandler):
    def __init__(self,*args,**kwargs): super().__init__(*args,directory=str(ROOT),**kwargs)
    def log_message(self,*args): pass
server=ThreadingHTTPServer(('127.0.0.1',0),Handler)
threading.Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}'
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM','/tmp/chromium'),args=['--no-sandbox'])
    for width,height in [(1100,820),(390,844),(320,640)]:
        page=browser.new_page(viewport={'width':width,'height':height})
        external=[]
        seen=[]
        page.on('request',lambda r: external.append(r.url) if not r.url.startswith((base,'blob:','data:')) else None)
        page.add_init_script("localStorage.setItem('mil1n-os:language','en')")
        page.route('**/projects.json',lambda route:(seen.append(route.request.method),route.fulfill(status=200,content_type='application/json',body='{"ok":true}')))
        page.goto(base)
        assert page.locator('iframe').count()==0
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
        page.locator('#run').click()
        frame=page.frame_locator('iframe')
        frame.locator('#plus').click()
        assert frame.locator('#value').inner_text()=='1'
        assert page.locator('iframe').get_attribute('sandbox')=='allow-scripts'
        assert page.evaluate("document.querySelector('iframe').contentDocument === null")
        if width==1100: page.screenshot(path='/tmp/mil1n-lab-screen.png',full_page=True)
        if width==1100:
            with page.expect_download() as info: page.locator('#download').click()
            assert info.value.suggested_filename=='mil1n-lab-preview.html'
            with page.expect_download() as info: page.locator('#export').click()
            assert info.value.suggested_filename=='mil1n-lab-project.json'
        page.locator('#stop').click(); assert not page.locator('iframe').count()
        page.locator('#html').fill('<img src="https://invalid.invalid/">')
        page.locator('#run').click()
        assert page.locator('iframe').count()==0
        assert 'unsupported' in page.locator('#status').inner_text()
        page.on('dialog',lambda d:d.accept())
        page.locator('#load').click()
        page.locator('[data-tab=css]').click()
        page.locator('#css').fill('body { background:url(https://invalid.invalid/); }')
        page.locator('#run').click()
        assert not page.locator('iframe').count()
        page.locator('#load').click()
        page.locator('[data-tab=js]').click()
        page.locator('#js').fill('fetch("https://invalid.invalid/");')
        page.locator('#run').click()
        assert not page.locator('iframe').count()
        assert 'helper' in page.locator('#status').inner_text()
        page.locator('#save').click()
        page.reload(); assert not page.locator('iframe').count()
        page.locator('#restore').click(); assert not page.locator('iframe').count()
        assert page.locator('#js').input_value().startswith('fetch')
        page.locator('#fixture').select_option('limit');page.locator('#request').click()
        assert 'SIMULATED HTTP 429' in page.locator('#response').inner_text()
        page.locator('#fixture').select_option('projects')
        assert seen==[]
        page.locator('#request').click()
        expect(page.locator('#response')).to_contain_text('PUBLIC HTTP 200')
        assert seen==['GET']
        page.locator('#method').select_option('HEAD');page.locator('#request').click()
        expect(page.locator('#response')).to_contain_text('(no body)')
        assert seen==['GET','HEAD']
        assert external==[],external
        page.close()
    browser.close()
server.shutdown()
print('Lab browser checks passed at 1100, 390, 320 widths')
