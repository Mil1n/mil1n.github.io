"""Local embedded-window recovery regression. CHROMIUM=/tmp/chromium python tools/test_window_recovery.py. Optional RECOVERY_SCREENSHOTS directory. No external requests or media playback."""
import os, threading, time, json
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from functools import partial
from playwright.sync_api import sync_playwright,expect
ROOT=Path(os.environ.get('RECOVERY_ROOT',Path(__file__).resolve().parents[1]))
SHOTS=os.environ.get('RECOVERY_SCREENSHOTS')
def shot(page,name):
 if SHOTS:
  Path(SHOTS).mkdir(parents=True,exist_ok=True)
  page.screenshot(path=str(Path(SHOTS)/(name+'.png')))
slow=False
class Handler(SimpleHTTPRequestHandler):
 def do_GET(self):
  if slow and self.path=='/apps/password/': time.sleep(12)
  super().do_GET()
 def log_message(self,*a):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=ROOT));threading.Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}'
def open_app(page,repo):
 page.evaluate('(repo)=>open(map.get(repo))',repo)
 return page.locator('.app-window[data-repo="'+repo+'"]')
def wait_catalog(page):page.locator('.desktop-icon[data-repo="Echo-Arena-Survival"]').wait_for()
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM') or None,headless=True,args=['--no-sandbox','--mute-audio','--enable-unsafe-swiftshader'])
 ctx=b.new_context(viewport={'width':1366,'height':768},locale='ru-RU',service_workers='block')
 page=ctx.new_page();request_log=[];errors=[]
 page.on('pageerror',lambda error:errors.append(str(error)))
 ctx.route('**/*',lambda route:route.continue_() if route.request.url.startswith(base+'/') else route.abort())
 page.on('request',lambda r:request_log.append(r.url))
 page.goto(base+'/desktop/');wait_catalog(page)
 calc=open_app(page,'Calculator');expect(calc).to_have_attribute('data-load-state','ready')
 calc.frame_locator('iframe').locator('#expr').fill('7+8')
 expect(calc.frame_locator('iframe').locator('#result')).to_contain_text('15',timeout=12000)
 calc.evaluate("(w)=>w.querySelector('iframe').contentWindow.__preserve='working-calculator'")
 ctx.set_offline(True)
 echo=open_app(page,'Echo-Arena-Survival')
 expect(echo).to_have_attribute('data-load-state','failed',timeout=12000)
 assert echo.locator('.app-load-heading').inner_text()=='Нет подключения к интернету'
 shot(page,'mil1n-echo-offline')
 calc_before=calc.evaluate("(w)=>w.querySelector('iframe').contentWindow.__preserve")
 assert calc_before=='working-calculator'
 ctx.set_offline(False)
 expect(echo).to_have_attribute('data-load-state','ready',timeout=30000)
 assert calc.evaluate("(w)=>w.querySelector('iframe').contentWindow.__preserve")=='working-calculator'
 echo.evaluate("(w)=>w.querySelector('iframe').contentWindow.__preserve='playing'")
 ctx.set_offline(True);ctx.set_offline(False);page.wait_for_timeout(600)
 assert echo.evaluate("(w)=>w.querySelector('iframe').contentWindow.__preserve")=='playing'
 assert page.locator('.app-window').count()==2
 shot(page,'mil1n-echo-recovered')
 page.once('dialog',lambda d:d.dismiss())
 echo.locator('.reload-app').click()
 assert echo.evaluate("(w)=>w.querySelector('iframe').contentWindow.__preserve")=='playing'
 page.once('dialog',lambda d:d.accept())
 echo.locator('.reload-app').click()
 expect(echo).to_have_attribute('data-load-state','ready',timeout=30000)
 assert echo.evaluate("(w)=>w.querySelector('iframe').contentWindow.__preserve") is None
 assert calc.evaluate("(w)=>w.querySelector('iframe').contentWindow.__preserve")=='working-calculator'
 print('offline initial failure, auto recovery once, healthy frame unaffected, single-window confirm/cancel/reload passed',errors,'page errors',flush=True)
 # Loading can be slow without being failed. Keep the same iframe, even if it takes 12 seconds.
 slow=True
 password=open_app(page,'Password-Generator')
 password.evaluate("(w)=>w.querySelector('iframe').__initial=true")
 expect(password).to_have_attribute('data-load-state','slow',timeout=13000)
 assert password.locator('.app-load-state').evaluate("(x)=>x.classList.contains('app-load-soft')")
 shot(page,'mil1n-app-slow')
 expect(password).to_have_attribute('data-load-state','ready',timeout=25000)
 assert password.evaluate("(w)=>w.querySelector('iframe').__initial") is True
 slow=False
 # Simulate another initial failure while offline followed by one failed automatic retry.
 # Closing/reopening starts a new window; the previous healthy run is intentionally closed.
 page.evaluate("()=>close(win.get('Echo-Arena-Survival'))")
 ctx.set_offline(True)
 echo=open_app(page,'Echo-Arena-Survival')
 expect(echo).to_have_attribute('data-load-state','failed',timeout=12000)
 ctx.route(base+'/apps/echo-arena/',lambda route:route.abort())
 ctx.set_offline(False)
 expect(echo).to_have_attribute('data-load-state','unavailable',timeout=12000)
 echo.evaluate("(w)=>w.querySelector('iframe').__afterRetry=true")
 ctx.set_offline(True);ctx.set_offline(False);page.wait_for_timeout(800)
 assert echo.evaluate("(w)=>w.querySelector('iframe').__afterRetry") is True
 assert calc.evaluate("(w)=>w.querySelector('iframe').contentWindow.__preserve")=='working-calculator'
 print('slow-load nonblocking state and bounded one automatic retry passed',flush=True)
 ctx.close()
 # Fresh OS root worker, no prior app opening: prove Echo bundle is prepared and usable offline.
 ctx=b.new_context(viewport={'width':1366,'height':768},locale='en-US',service_workers='allow')
 ctx.add_init_script("localStorage.setItem('mil1n-os:language','en')")
 page=ctx.new_page();ctx.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base+'/') else r.abort())
 page.goto(base+'/desktop/');wait_catalog(page)
 page.wait_for_function("navigator.serviceWorker.controller!==null",timeout=60000)
 assets=json.loads((ROOT/'apps/echo-arena/sw.js').read_text().split('const ASSETS=')[1].split(';')[0])
 cached=page.evaluate("""async paths=>{const cache=await caches.open((await caches.keys()).find(x=>x.startsWith('mil1n-os-shell-')));return (await Promise.all(paths.map(async p=>Boolean(await cache.match(p))))).every(Boolean)}""",assets)
 assert cached, 'Echo asset list not present in shell cache'
 ctx.set_offline(True)
 echo=open_app(page,'Echo-Arena-Survival');expect(echo).to_have_attribute('data-load-state','ready',timeout=30000)
 assert echo.locator('.app-load-state').is_hidden()
 shot(page,'mil1n-echo-cached-offline')
 print('fresh OS root service worker prepared',len(assets),'Echo files; first app launch fully offline passed')
 b.close()
server.shutdown()
