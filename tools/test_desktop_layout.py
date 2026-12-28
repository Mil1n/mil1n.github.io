"""Local Chromium desktop regression smoke. No external requests or media playback.
Run: CHROMIUM=/tmp/chromium python tools/test_desktop_layout.py
Optional screenshot output: DESKTOP_SCREENSHOTS=/tmp/output
Requires Python Playwright and a Chromium executable.
"""
import json
import os
from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from functools import partial
from threading import Thread
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
SHOT = os.environ.get('DESKTOP_SCREENSHOTS')

class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass

server = ThreadingHTTPServer(('127.0.0.1', 0), partial(Handler, directory=ROOT))
Thread(target=server.serve_forever, daemon=True).start()
BASE = f'http://127.0.0.1:{server.server_port}'
CATALOG = json.loads((ROOT / 'projects.json').read_text())
EXPECTED = {row['repo'] for row in CATALOG if row.get('slug')}
OLD_POS = {'Calculator': {'x': 330, 'y': 16}}
OLD_PINS = ['Calculator', 'Radio-Online']
OLD_STATE = {'current':'personal','spaces':[
    {'id':'personal','name':'Личный','wallpaper':'aurora','shortcuts':None,
     'pins':OLD_PINS,'positions':OLD_POS,'sessions':[]},
    {'id':'study','name':'Учёба','wallpaper':'mono','shortcuts':['Calculator'],
     'pins':['Calculator'],'sessions':[]}]}

def shot(page, name):
    if SHOT:
        Path(SHOT).mkdir(parents=True,exist_ok=True)
        page.screenshot(path=str(Path(SHOT)/f'{name}.png'))

def app(page, repo):
    return page.locator(f'.app-window[data-repo="{repo}"]')

def launch(page,repo):
    page.locator(f'.desktop-icon[data-repo="{repo}"]').click()
    a=app(page,repo)
    a.wait_for()
    return a

def dimensions(appwin):
    return appwin.evaluate("""e=>{const f=e.querySelector('iframe'),b=e.querySelector('.window-body'),v=f.contentWindow,r=f.getBoundingClientRect();return {scale:+e.dataset.appScale,body:[b.clientWidth,b.clientHeight],inner:[v.innerWidth,v.innerHeight],display:[r.width,r.height]}}""")

def check_scale(window, scale):
    d=dimensions(window)
    assert d['scale']==scale,d
    for inner,body,display in zip(d['inner'],d['body'],d['display']):
        assert abs(inner-body*100/scale)<3,d
        assert abs(display-body)<2,d
    return d

def wait_catalog(page):
    page.locator('.shortcut-group[data-category=games]').wait_for()
    page.wait_for_function("document.querySelector('#metric-apps').textContent!=='—'")

def get_space(page, id):
    return page.evaluate("(id)=>JSON.parse(localStorage.getItem('mil1n-desktop:spaces-v1')).spaces.find(x=>x.id===id)",id)

try:
 with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM','/usr/bin/chromium'), args=['--no-sandbox','--disable-dev-shm-usage','--mute-audio','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    for w,h in [(1536,730),(1280,720),(390,844)]:
        page=browser.new_page(viewport={'width':w,'height':h},service_workers='block',reduced_motion='reduce')
        page.route('**/*',lambda route:route.continue_() if route.request.url.startswith(BASE+'/') or route.request.url.startswith('data:') else route.abort())
        errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
        page.add_init_script(f"""if(!localStorage.getItem('testSeed')){{localStorage.setItem('testSeed','1');localStorage.setItem('mil1n-desktop:spaces-v1',JSON.stringify({json.dumps(OLD_STATE)}));localStorage.setItem('unrelated-user-file','keep-me')}}""")
        page.goto(BASE+'/desktop/')
        wait_catalog(page)
        visible=set(page.locator('.desktop-icon').evaluate_all("els=>els.map(e=>e.dataset.repo)"))
        assert EXPECTED<=visible
        assert get_space(page,'personal')['positions']==OLD_POS
        assert get_space(page,'personal')['pins']==OLD_PINS
        assert get_space(page,'personal')['layout']=='grouped'
        # Groups, not loose icons. No horizontal overflow and every shortcut accessible.
        layout=page.locator('#icons').evaluate("""e=>({w:e.clientWidth,scrollW:e.scrollWidth,h:e.clientHeight,scrollH:e.scrollHeight})""")
        assert layout['scrollW']<=layout['w']+1,layout
        games=page.locator('.shortcut-group[data-category=games]').bounding_box()
        tools=page.locator('.shortcut-group[data-category=tools]').bounding_box()
        assert games['y']<tools['y']
        if w>=1000:
            system=page.locator('.shortcut-group[data-category=system]').bounding_box()
            assert games['x']<system['x']
            if w>1440:
                widget=page.locator('#widget-stack').bounding_box();assert widget and widget['x']>system['x']
            assert layout['scrollH']<=layout['h']+1,layout
        shot(page,f'grouped-{w}')
        maison=launch(page,'MAISON-ROYALE')
        page.frame_locator('.app-window[data-repo="MAISON-ROYALE"] iframe').locator('.lobby-hero').wait_for()
        d=check_scale(maison,100 if w<750 else 85)
        shot(page,f'maison-{w}')
        zoom=maison.locator('.scale-picker')
        zoom.select_option('90');check_scale(maison,90)
        if w>=750:
            maison.locator('.max-control').click();assert 'maximized' in maison.get_attribute('class')
            check_scale(maison,90)
            maison.locator('.max-control').click();assert 'maximized' not in maison.get_attribute('class')
            handle=maison.locator('.resize-handle').bounding_box();before=dimensions(maison)['body']
            page.mouse.move(handle['x']+8,handle['y']+8);page.mouse.down();page.mouse.move(handle['x']-90,handle['y']-70,steps=6);page.mouse.up()
            assert dimensions(maison)['body'][0]<before[0];check_scale(maison,90)
        maison.get_by_role('button',name='Свернуть',exact=True).click()
        assert not maison.is_visible()
        page.locator('.dock-button[aria-label="Maison Royale"]').click()
        assert maison.is_visible()
        maison.locator('.close').click()
        # Persist per-app override and legacy state across refresh.
        page.reload();wait_catalog(page)
        maison=launch(page,'MAISON-ROYALE');page.frame_locator('.app-window[data-repo="MAISON-ROYALE"] iframe').locator('.lobby-hero').wait_for()
        check_scale(maison,90)
        maison.locator('.scale-picker').select_option('auto');check_scale(maison,100 if w<750 else 85)
        maison.locator('.close').click()
        settings=launch(page,'@settings')
        settings.get_by_role('button',name='Ручной режим',exact=True).click()
        assert get_space(page,'personal')['layout']=='manual'
        assert get_space(page,'personal')['positions']==OLD_POS
        settings.get_by_role('button',name='По категориям',exact=True).click()
        assert get_space(page,'personal')['layout']=='grouped'
        settings.locator('.scale-picker').select_option('80')
        settings.locator('.close').click()
        for repo,slug in [('Radio-Online','radio'),('Chat-Bot','milo')]:
            a=launch(page,repo)
            page.wait_for_function("(repo)=>{const f=document.querySelector('.app-window[data-repo=\"'+repo+'\"] iframe');return f&&f.contentWindow.location.href.includes('/apps/')&&f.contentDocument.readyState==='complete'}",arg=repo)
            check_scale(a,80)
            a.locator('.close').click()
        assert page.evaluate("localStorage.getItem('unrelated-user-file')")=='keep-me'
        # Workspace-local layout, global zoom. Open study with manual, return to personal grouped.
        page.evaluate("switchSpace('study')")
        settings=launch(page,'@settings')
        settings.get_by_role('button',name='Ручной режим',exact=True).click()
        settings.locator('.close').click()
        page.evaluate("switchSpace('personal')")
        wait_catalog(page)
        assert get_space(page,'study')['layout']=='manual'
        assert get_space(page,'personal')['layout']=='grouped'
        assert get_space(page,'personal')['pins']==OLD_PINS
        assert not errors,errors
        print(f'{w}x{h}: grouped + zoom, resize, maximize, minimize, saved legacy data and workspace layouts PASS {d}',flush=True)
        page.close()
    # Verify a real VECTOR app click maps to its iframe coordinate system at 85%.
    page=browser.new_page(viewport={'width':1536,'height':730},service_workers='block')
    page.route('**/*',lambda route:route.continue_() if route.request.url.startswith(BASE+'/') else route.abort())
    page.goto(BASE+'/desktop/');wait_catalog(page)
    vector=launch(page,'3D-Game-Vector');iframe=vector.locator('iframe')
    page.wait_for_function("""()=>{const f=document.querySelector('.app-window[data-repo="3D-Game-Vector"] iframe');return f.contentDocument&&f.contentDocument.readyState==='complete'&&f.contentDocument.querySelector('button')}""")
    check_scale(vector,85)
    # Track trusted pointer in iframe, without pressing any game/start button.
    iframe.evaluate("""f=>{f.contentWindow.testPointer=null;f.contentDocument.addEventListener('pointermove',e=>f.contentWindow.testPointer=[e.clientX,e.clientY,e.isTrusted],{capture:true})}""")
    box=iframe.bounding_box()
    page.mouse.move(box['x']+123,box['y']+91)
    pointer=iframe.evaluate("f=>f.contentWindow.testPointer")
    assert pointer and pointer[2] and abs(pointer[0]-123/.85)<3 and abs(pointer[1]-91/.85)<3,pointer
    print('VECTOR transformed pointer coordinates PASS',pointer,flush=True)
    browser.close()
finally:
 server.shutdown()
