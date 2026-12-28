"""Loopback-only verification for the integrated MIL1N OS apps.
CHROMIUM=/tmp/chromium OS_SCREENSHOTS=/tmp/os-shots python tools/test_os_apps.py
All third-party requests are blocked. No streams are played or games entered.
"""
import os
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
shots = os.getenv('OS_SCREENSHOTS')
class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *_): pass
server = ThreadingHTTPServer(('127.0.0.1', 0), partial(Handler, directory=root))
Thread(target=server.serve_forever, daemon=True).start()
base = f'http://127.0.0.1:{server.server_port}/'

def screenshot(p, name):
    if shots:
        Path(shots).mkdir(exist_ok=True, parents=True)
        p.screenshot(path=str(Path(shots)/(name+'.png')))

def launch(p, repo):
    p.locator(f'.desktop-icon[data-repo="{repo}"]').click()
    window = p.locator(f'.app-window[data-repo="{repo}"]')
    window.wait_for()
    frame = window.locator('iframe')
    p.wait_for_function("(repo)=>{const f=[...document.querySelectorAll('.app-window')].find(e=>e.dataset.repo===repo)?.querySelector('iframe');return f&&f.contentWindow.location.href.includes('/apps/')&&f.contentDocument.readyState==='complete'}",arg=repo)
    assert window.get_attribute('data-app-scale') == '85'
    return window, window.frame_locator('iframe')

try:
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM','/tmp/chromium'), args=['--no-sandbox','--mute-audio','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-angle=swiftshader'])
        page = browser.new_page(viewport={'width':1536,'height':730}, service_workers='block', reduced_motion='reduce')
        errors=[]
        page.on('pageerror',lambda e: errors.append(str(e)))
        page.route('**/*',lambda route:route.continue_() if route.request.url.startswith(base) or route.request.url.startswith('data:') else route.abort())
        page.goto(base+'desktop/')
        page.locator('.shortcut-group[data-category=games]').wait_for()
        assert page.locator('.desktop-icon[data-repo="MIL1N-Browser"]').count() == 1
        assert page.locator('.shortcut-group[data-category=games]').bounding_box()['x'] > page.locator('.shortcut-group[data-category=tools]').bounding_box()['x'] - 3
        assert page.locator('.shortcut-group[data-category=games]').bounding_box()['y'] < page.locator('.shortcut-group[data-category=tools]').bounding_box()['y']
        screenshot(page,'desktop')
        win, frame = launch(page,'MIL1N-Browser')
        frame.locator('#address').wait_for()
        frame.locator('#address').fill('javascript:alert(1)')
        frame.locator('#address').press('Enter')
        assert frame.locator('#status').get_attribute('data-error') == 'true'
        assert frame.locator('html').get_attribute('lang') == 'ru'
        frame.locator('#home').click()
        assert frame.locator('#shortcuts .shortcut').last.evaluate('e=>e.getBoundingClientRect().bottom <= innerHeight')
        screenshot(page,'browser')
        win.locator('.close').click()
        win, frame = launch(page,'Radio-Online')
        slider = frame.locator('#volumeControl')
        assert slider.is_visible()
        slider.evaluate("e=>{e.value='35';e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));}")
        assert frame.locator('#volumeValue').inner_text() == '35%'
        screenshot(page,'radio')
        win.locator('.close').click()
        win, frame = launch(page,'Radio-Online')
        assert frame.locator('#volumeControl').input_value() == '35'
        win.locator('.close').click()
        win, frame = launch(page,'MAISON-ROYALE')
        hero = frame.locator('.lobby-hero')
        hero.wait_for()
        hero_height = hero.evaluate('e=>e.getBoundingClientRect().height')
        assert hero_height <= 280, hero_height
        screenshot(page,'maison')
        win.locator('.close').click()
        win, frame = launch(page,'Chat-Bot')
        frame.locator('#userInput').fill('как дела')
        frame.locator('#send').click()
        frame.locator('#chatMessages').get_by_text('На связи!',exact=False).wait_for(timeout=15000)
        assert 'Пока не знаю ответа' not in frame.locator('#chatMessages').inner_text()
        screenshot(page,'milo')
        assert not errors,errors
        print('OS 1536x730: grouped desktop, 85% browser, idle radio volume + reload, compact Maison lobby and real Milo small-talk PASS',flush=True)
        browser.close()
finally:
    server.shutdown()
