"""Loopback-only performance center desktop/mobile UI checks."""
from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from functools import partial
from threading import Thread
from playwright.sync_api import sync_playwright, expect
import json, os

root=Path(__file__).resolve().parents[1]
class H(SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(H,directory=root))
Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}'
prefs={'accent':'blue','motion':True,'wall':{'personal':'data:image/webp;base64,UklGRg=='},'surface':{'personal':{'dim':40,'mark':False}},'display':{'density':'large','dock':'compact','effects':True,'other':5},'unrelated':3}
positions={'Calculator':{'x':330,'y':16}}
spaces={'current':'personal','spaces':[{'id':'personal','name':'Личный','wallpaper':'aurora','shortcuts':None,'pins':['Calculator'],'positions':positions,'sessions':[],'layout':'manual'}]}
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM','/tmp/chromium'),args=['--no-sandbox','--mute-audio'])
  for width,height,lang in [(1536,730,'ru'),(390,844,'en')]:
   ctx=b.new_context(viewport={'width':width,'height':height},locale='ru-RU' if lang=='ru' else 'en-US',service_workers='block',reduced_motion='reduce')
   ctx.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base+'/') or r.request.url.startswith('data:') else r.abort())
   page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
   page.add_init_script(f"""if(!localStorage.getItem('perf-test')){{localStorage.setItem('perf-test','1');localStorage.setItem('mil1n-desktop:spaces-v1',JSON.stringify({json.dumps(spaces)}));localStorage.setItem('mil1n-desktop:appearance-v1',JSON.stringify({json.dumps(prefs)}));localStorage.setItem('mil1n-os:language','{lang}')}}""")
   page.goto(base+'/desktop/');page.locator('.desktop-icon[data-repo="Calculator"]').wait_for()
   page.locator("#app-menu").click()
   page.locator("#library-search").fill("Performance Center" if lang=="en" else "Центр производительности")
   page.locator("#library-list .library-open").first.click()
   center=page.locator('.app-window[data-repo="@performance"]')
   expect(center.locator('[data-metric="windows"] strong')).to_have_text('1')
   expect(center.locator('[data-metric="frames"] strong')).to_have_text('0')
   expect(center.locator('[data-metric="storage"] strong')).not_to_have_text('Checking…' if lang=='en' else 'Запрос…',timeout=5000)
   expect(center.locator('[data-preset="full"]')).to_have_attribute('aria-pressed','true')
   center.locator('[data-preset="eco"]').click()
   p=page.evaluate("JSON.parse(localStorage.getItem('mil1n-desktop:appearance-v1'))")
   assert p=={**prefs,'motion':False,'display':{**prefs['display'],'effects':False}},p
   assert page.locator('body').evaluate("(x)=>x.classList.contains('reduce-effects')&&x.classList.contains('reduce-motion')")
   assert page.evaluate("JSON.parse(localStorage.getItem('mil1n-desktop:spaces-v1')).spaces[0].positions")==positions
   center.locator('[data-preset="full"]').click()
   assert page.evaluate("JSON.parse(localStorage.getItem('mil1n-desktop:appearance-v1'))")==prefs
   expect(center.locator('.nexus-perf-system')).to_contain_text('System requests' if lang=='en' else 'Система просит')
   assert page.locator('.dock-button').first.evaluate("(x)=>getComputedStyle(x).transitionDuration")=='0s'
   start=center.get_by_role('button',name='Measure' if lang=='en' else 'Измерить',exact=True)
   stop=center.get_by_role('button',name='Stop' if lang=='en' else 'Остановить',exact=True)
   start.click();stop.click()
   expect(center.locator('.nexus-perf-result')).to_contain_text('Sample canceled' if lang=='en' else 'Измерение прервано')
   start.click()
   expect(center.locator('.nexus-perf-result')).to_contain_text('Intervals: median' if lang=='en' else 'Интервалы: медиана',timeout=6000)
   if os.environ.get('NEXUS_PERF_SCREENSHOTS'):
    path=Path(os.environ['NEXUS_PERF_SCREENSHOTS']);path.mkdir(parents=True,exist_ok=True)
    center.locator('.system-panel').evaluate('(x)=>x.scrollTop=0')
    page.screenshot(path=str(path/f'performance-{width}.png'))
   assert not errors,errors
   print(f'{width} {lang}: browser metrics, reduced motion, reversible presets, preserved appearance/coordinates, sample cancel and result PASS',flush=True)
   ctx.close()
  b.close()
finally:server.shutdown()
