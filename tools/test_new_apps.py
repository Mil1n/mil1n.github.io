"""Integration smoke for new native tools in the MIL1N desktop.
Run CHROMIUM=/tmp/chromium TOOL_SCREENSHOTS=/tmp/mil1n-tool-shots python tools/test_new_apps.py.
No external requests, no real financial records or server credentials.
Each app also has its own focused regression tests.
"""
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
from threading import Thread
import os
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
screens = os.environ.get('TOOL_SCREENSHOTS')
new = [
 ('MIL1N-PDF-Studio','pdf-studio'),
 ('MIL1N-Finance','finance'),
 ('MIL1N-Dev-Toolbox','dev-toolbox'),
 ('MIL1N-Server-Monitor','server-monitor'),
 ('MIL1N-Sync','sync'),
 ('MIL1N-Image-Studio','image-studio'),
]
class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *_): pass
server = ThreadingHTTPServer(('127.0.0.1', 0), partial(Handler, directory=root))
Thread(target=server.serve_forever, daemon=True).start()
base = f'http://127.0.0.1:{server.server_port}/'

def shot(page, name):
    if screens:
        Path(screens).mkdir(exist_ok=True, parents=True)
        page.screenshot(path=str(Path(screens)/(name+'.png')))

try:
 with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM','/tmp/chromium'), args=['--no-sandbox','--mute-audio','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-angle=swiftshader'])
    for width,height in [(1536,730),(390,844)]:
        page=browser.new_page(viewport={'width':width,'height':height},service_workers='block',reduced_motion='reduce',locale='ru-RU')
        errors=[]
        page.on('pageerror',lambda e: errors.append(str(e)))
        page.route('**/*',lambda route:route.continue_() if route.request.url.startswith(base) or route.request.url.startswith('data:') or route.request.url.startswith('blob:') else route.abort())
        page.goto(base+'desktop/')
        page.locator('.shortcut-group[data-category=games]').wait_for()
        for repo,slug in new:
            shortcut=page.locator(f'.desktop-icon[data-repo="{repo}"]')
            assert shortcut.count()==1,repo
            shortcut.click()
            win=page.locator(f'.app-window[data-repo="{repo}"]')
            win.wait_for()
            iframe=win.locator('iframe')
            page.wait_for_function("(repo)=>{const f=[...document.querySelectorAll('.app-window')].find(e=>e.dataset.repo===repo)?.querySelector('iframe');return f&&f.contentWindow.location.href.includes('/apps/')&&f.contentDocument.readyState==='complete'&&f.contentDocument.body?.innerText.trim().length>50}",arg=repo,timeout=30000)
            frame=win.frame_locator('iframe')
            assert win.get_attribute('data-app-scale')==('85' if width>750 else '100')
            inner=iframe.evaluate("f=>({width:f.contentWindow.innerWidth,scroll:f.contentDocument.documentElement.scrollWidth,title:f.contentDocument.title,text:f.contentDocument.body.innerText.trim().slice(0,120)})")
            assert inner['scroll']<=inner['width']+4,(slug,width,inner)
            assert inner['title'],(slug,inner)
            if width>750: shot(page,slug)
            win.locator('.close').click()
            print(width,slug,'PASS',inner['title'],inner['width'],flush=True)
        if width>750: shot(page,'desktop')
        assert not errors,errors
        page.close()
    browser.close()
finally: server.shutdown()
