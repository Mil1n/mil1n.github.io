"""Full ATLAS release: actual hub, native modules, coherent static cache and offline routes."""
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from threading import Thread
from functools import partial
from playwright.sync_api import sync_playwright,expect
import os,json
root=Path(__file__).resolve().parents[1]
class Handler(SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
 def copyfile(self,source,output):
  try:super().copyfile(source,output)
  except (BrokenPipeError,ConnectionResetError):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=root));Thread(target=server.serve_forever,daemon=True).start();base=f'http://127.0.0.1:{server.server_port}/'
shots=Path(os.environ['ATLAS_INTEGRATED_SHOTS']) if os.environ.get('ATLAS_INTEGRATED_SHOTS') else None
if shots:shots.mkdir(parents=True,exist_ok=True)
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM','/tmp/chromium'),args=['--no-sandbox','--mute-audio'])
  c=b.new_context(viewport={'width':1536,'height':864},locale='ru-RU',reduced_motion='reduce')
  public=[{'name':x.get('sourceRepo',x['repo']),'id':x.get('repositoryId',0),'private':False,'owner':{'login':'Mil1n'},'updated_at':'2026-12-29T00:00:00Z'} for x in json.loads((root/'projects.json').read_text()) if x.get('distribution')!='browser-only']
  def route(r):
   if r.request.url.startswith(base):r.continue_()
   elif 'api.github.com/users/Mil1n/repos?' in r.request.url:r.fulfill(status=200,content_type='application/json',body=json.dumps(public))
   else:r.abort()
  c.route('**/*',route);p=c.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
  p.goto(base);expect(p.locator('#atlas a')).to_have_count(7)
  p.wait_for_function("navigator.serviceWorker.controller!==null",timeout=60000)
  if shots:p.locator('#atlas').screenshot(path=str(shots/'portal.png'))
  # Link from public portfolio, not a harness.
  p.locator('#atlas a[href="/desktop/#atlas"]').click()
  expect(p.locator('.app-window[data-repo="@atlas-home"] .atlas-home-hero')).to_be_visible(timeout=15000)
  assert p.evaluate("document.body.dataset.atlasDock")=='glass'
  if shots:p.screenshot(path=str(shots/'home.png'))
  paths=['/atlas-offline-sw.js','/desktop/atlas-shell.js','/desktop/atlas-workspace.js','/desktop/atlas-projects.js','/desktop/atlas-projects-core.mjs','/desktop/atlas-automation.js','/desktop/atlas-automation-model.mjs','/desktop/atlas-store.js','/desktop/atlas-security.js','/desktop/drive-v2.js']
  assert p.evaluate("async paths=>{const c=await caches.open('mil1n-os-shell-v4.6.1-atlas');return (await Promise.all(paths.map(x=>c.match(x)))).every(Boolean)}",paths)
  # A true local prepared edition is available only after explicit user action in Store.
  home=p.locator('.app-window[data-repo="@atlas-home"]');home.locator('.atlas-hub-card[data-repo="@store"]').click()
  store=p.locator('.app-window[data-repo="@store"] .atlas-store')
  expect(store).to_be_visible()
  calc=store.locator('.as-card').filter(has_text='Calculator')
  # Card title may be localized to Calculator · Math Studio, match first supported app via title.
  if calc.count()!=1:calc=store.locator('.as-card').first
  expect(calc).to_be_visible()
  btn=calc.get_by_role('button',name='Подготовить',exact=False)
  if btn.count():btn.first.click()
  else:calc.locator('.as-controls button').first.click()
  # Wait for the worker to record the full verified current edition.
  p.wait_for_function("""async()=>{const c=await caches.open('mil1n-atlas-editions-meta-v1');const r=await c.match('/__atlas-meta/calculator');if(!r)return false;const d=await r.json();return !!d.current?.id}""",timeout=60000)
  if shots:p.screenshot(path=str(shots/'store.png'))
  p.locator('.app-window[data-repo="@store"] .close').click()
  # Site works offline, each new native module still opens from public root shell.
  c.set_offline(True)
  p.goto(base+'apps/planner/',wait_until='domcontentloaded');expect(p.locator('#grid')).to_be_visible(timeout=12000)
  for route,repo,selector in [('workspace','@workspace-studio','.atlas-workspace'),('projects','@projects','.atlas-projects'),('automation','@automation','.atlas-auto-banner'),('security','@security','.atlas-security'),('store','@store','.atlas-store'),('drive-pro','@drive','.drive2-hero')]:
   p.goto(base+'desktop/#'+route,wait_until='domcontentloaded')
   w=p.locator('.app-window[data-repo="'+repo+'"]')
   expect(w).to_be_visible(timeout=15000)
   # Wait for async module rendering where applicable.
   if route=='workspace':expect(w.locator('.aw-block').first).to_be_visible(timeout=10000)
   elif route=='automation':expect(w.locator('.atlas-auto-banner').first).to_be_visible(timeout=10000)
   else:expect(w.locator(selector).first).to_be_visible(timeout=10000)
   w.locator('.close').click()
  assert not errors,errors
  c.close();b.close()
  print('ATLAS integrated: public hub links, live Home, static precache, explicit verified edition, all six modules offline PASS')
finally:server.shutdown()
