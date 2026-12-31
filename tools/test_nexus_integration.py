"""MIL1N OS 4.5 NEXUS actual public hub/desktop, file search, Planner launch and offline assets."""
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from threading import Thread
from functools import partial
from playwright.sync_api import sync_playwright,expect
from PIL import Image,ImageDraw
from io import BytesIO
import os,json
root=Path(__file__).resolve().parents[1]
class Handler(SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
 def copyfile(self,source,output):
  try:super().copyfile(source,output)
  except (BrokenPipeError,ConnectionResetError):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=root));Thread(target=server.serve_forever,daemon=True).start();base=f'http://127.0.0.1:{server.server_port}/'
# Original non-sensitive screenshot fixture, never a real person's file.
buf=BytesIO();im=Image.new('RGB',(480,270),'#102432');draw=ImageDraw.Draw(im);draw.ellipse((140,30,340,230),fill='#53d4b0');draw.rectangle((0,220,480,270),fill='#213e50');draw.text((24,238),'NEXUS / LOCAL FILE',fill='white');im.save(buf,format='PNG');imageBytes=list(buf.getvalue())
shots=Path(os.environ['NEXUS_SHOTS']) if os.environ.get('NEXUS_SHOTS') else None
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
  c.route('**/*',route);p=c.new_page();errs=[];p.on('pageerror',lambda e:errs.append(str(e)))
  p.goto(base)
  expect(p.locator('#nexus a')).to_have_count(6);expect(p.get_by_role('heading',name='MIL1N Planner',exact=True)).to_have_count(1)
  p.wait_for_function("document.querySelector('#syncstate') && document.querySelector('#syncstate').textContent.includes('Синхр')")
  expect(p.get_by_role('heading',name='MIL1N Planner',exact=True)).to_have_count(1)
  if shots:p.locator('#nexus').screenshot(path=str(shots/'portal.png'))
  p.wait_for_function("navigator.serviceWorker.controller!==null",timeout=60000)
  keys=p.evaluate("caches.keys()");assert 'mil1n-os-shell-v4.5.0-nexus' in keys,keys
  # The NEXUS hub link opens the binary library directly, not the legacy tree.
  p.locator('#nexus a').filter(has_text='Drive 2.0').click()
  w=p.locator('.app-window[data-repo="@drive"]');expect(w.locator('.drive2-hero')).to_be_visible(timeout=12000)
  p.evaluate("""async bytes=>{const f=await Mil1nDriveV2.importFiles([{name:'NEXUS-demo.png',blob:new Blob([new Uint8Array(bytes)],{type:'image/png'})},{name:'Nexus-report.md',blob:new Blob(['# Example'],{type:'text/markdown'})}]);await Mil1nDriveV2.save(f[1].id,f[1].rev,new Blob(['# New revision'],{type:'text/markdown'}));await Mil1nDrive.create('root','file','Legacy-safe.txt','legacy unchanged')}""",imageBytes)
  p.locator('#eco-trigger').click();p.locator('#eco-query').fill('NEXUS-demo.png')
  result=p.locator('.eco-result').filter(has_text='NEXUS-demo.png');expect(result).to_have_count(1);result.click()
  expect(w.locator('.drive2-preview-image')).to_be_visible(timeout=10000)
  if shots:p.screenshot(path=str(shots/'drive.png'))
  p.locator('#eco-trigger').click();p.locator('#eco-query').fill('Legacy-safe.txt')
  result=p.locator('.eco-result').filter(has_text='Legacy-safe.txt');expect(result).to_have_count(1);result.click()
  expect(w.locator('textarea')).to_have_value('legacy unchanged');assert p.evaluate('document.querySelector(".app-window[data-repo=\\"@drive\\"] .system-panel").ondrop===null')
  w.locator('.win-button.close').click()
  # Planner opened from the desktop and ready; local native app launch.
  p.locator('#app-menu').click();p.locator('#library-search').fill('MIL1N-Planner');p.locator('#library-search').press('Enter')
  w=p.locator('.app-window[data-repo="MIL1N-Planner"]');expect(w).to_have_attribute('data-load-state','ready')
  f=w.frame_locator('iframe');expect(f.locator('#grid')).to_be_visible()
  f.locator('#new').click();f.locator('#title').fill('Test calendar entry');f.locator('#form button[type=submit]').click()
  expect(f.locator('#timeline')).to_contain_text('Test calendar entry')
  if shots:p.screenshot(path=str(shots/'planner-desktop.png'))
  w.locator('.win-button.close').click()
  if shots:p.screenshot(path=str(shots/'desktop.png'))
  # Cache every added runtime file; real offline navigation.
  expected=['/desktop/drive-v2.js','/desktop/nexus-widgets.js','/desktop/nexus-games.js','/desktop/nexus-performance.js','/desktop/nexus-recovery.js','/desktop/nexus-recovery-core.mjs','/apps/planner/','/apps/documents/pdf-export.mjs','/app-sdk/drive-bridge.mjs']
  assert p.evaluate("async paths=>{const c=await caches.open('mil1n-os-shell-v4.5.0-nexus');return (await Promise.all(paths.map(x=>c.match(x)))).every(Boolean)}",expected)
  c.set_offline(True)
  p.goto(base+'apps/planner/',wait_until='domcontentloaded');expect(p.locator('#grid')).to_be_visible();expect(p.locator('#timeline')).to_contain_text('Test calendar entry')
  p.goto(base+'desktop/#drive2',wait_until='domcontentloaded');expect(p.locator('.drive2-hero')).to_be_visible(timeout=15000)
  expect(p.locator('.drive2-list')).to_contain_text('NEXUS-demo.png')
  assert not errs,errs
  b.close()
  print('NEXUS: public catalog after remote sync, hub deep link, Drive v2 name search and legacy handoff, embedded Planner create/persist, offline Planner + Drive 2.0 and cache assets PASS')
finally:server.shutdown()
