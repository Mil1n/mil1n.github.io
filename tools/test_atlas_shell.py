"""ATLAS visual shell, actual welcome dispatch, persistent Dock style and mobile."""
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from threading import Thread
from functools import partial
from playwright.sync_api import sync_playwright,expect
import os,json
root=Path(__file__).resolve().parents[1]
class Handler(SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=root));Thread(target=server.serve_forever,daemon=True).start();base=f'http://127.0.0.1:{server.server_port}/'
shots=Path(os.environ['ATLAS_SHOTS']) if os.environ.get('ATLAS_SHOTS') else None
if shots:shots.mkdir(parents=True,exist_ok=True)
appearance={'accent':'mint','motion':False,'wall':{},'wallMode':{},'surface':{},'display':{'density':'normal','dock':'normal','effects':False}}
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM','/tmp/chromium'),args=['--no-sandbox','--mute-audio'])
  for width,height,language in [(1536,864,'ru'),(1280,720,'ru'),(390,844,'en')]:
   c=b.new_context(viewport={'width':width,'height':height},locale='en-US' if language=='en' else 'ru-RU',service_workers='block',reduced_motion='reduce')
   c.route('**/*',lambda route:route.continue_() if route.request.url.startswith(base) else route.abort())
   p=c.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
   p.add_init_script("if(localStorage.getItem('mil1n-os:language')===null)localStorage.setItem('mil1n-os:language',"+json.dumps(language)+");if(localStorage.getItem('mil1n-desktop:appearance-v1')===null)localStorage.setItem('mil1n-desktop:appearance-v1',"+json.dumps(json.dumps(appearance))+")")
   p.goto(base+'desktop/');p.locator('.desktop-icon[data-repo="@atlas-home"]').wait_for()
   assert p.locator('.app-window[data-repo="@atlas-home"]').count()==0
   assert p.evaluate("document.body.dataset.atlasDock")=='glass'
   before=p.evaluate("localStorage.getItem('mil1n-desktop:appearance-v1')")
   p.locator('#dock-atlas').click()
   w=p.locator('.app-window[data-repo="@atlas-home"]');expect(w.locator('.atlas-home-hero')).to_be_visible()
   expect(w.locator('.atlas-hub-card')).to_have_count(8)
   assert p.evaluate("document.documentElement.scrollWidth")<=width
   if shots:p.screenshot(path=str(shots/f'atlas-home-{width}.png'))
   w.locator('[data-style=solid]').click();assert p.evaluate("document.body.dataset.atlasDock")=='solid'
   w.locator('[data-style=minimal]').click();assert p.evaluate("document.body.dataset.atlasDock")=='minimal'
   w.locator('[data-style=glass]').click();assert p.evaluate("document.body.dataset.atlasDock")=='glass'
   assert p.evaluate("localStorage.getItem('mil1n-desktop:appearance-v1')")==before
   assert p.evaluate("document.body.classList.contains('reduce-effects')&&document.body.classList.contains('reduce-motion')")
   # Welcome routes open only their selected native app.
   w.locator('.atlas-hub-card[data-repo="@projects"]').click();p.locator('.app-window[data-repo="@projects"] .atlas-projects').wait_for()
   p.locator('.app-window[data-repo="@projects"] .close').click()
   p.evaluate("focus(win.get('@atlas-home'))")
   w.locator('.atlas-startup input').check()
   w.locator('.close').click()
   p.reload();expect(p.locator('.app-window[data-repo="@atlas-home"] .atlas-home-hero')).to_be_visible(timeout=15000)
   assert p.evaluate("JSON.parse(localStorage.getItem('mil1n-desktop:atlas-shell-v1')).welcome") is True
   p.locator('.app-window[data-repo="@atlas-home"] .atlas-startup input').uncheck()
   p.locator('.app-window[data-repo="@atlas-home"] .close').click();p.reload()
   p.locator('.desktop-icon[data-repo="@atlas-home"]').wait_for();assert p.locator('.app-window[data-repo="@atlas-home"]').count()==0
   assert not errors,errors
   c.close();print(f'ATLAS Home {width} {language}: live routes, optional startup, three dock styles, layout/appearance preservation, mobile PASS',flush=True)
  b.close()
finally:server.shutdown()
