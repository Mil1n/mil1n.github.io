"""Actual desktop route, layouts and tabs. External requests blocked."""
import os
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from threading import Thread
from functools import partial
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*a): pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=ROOT));Thread(target=server.serve_forever,daemon=True).start();base=f'http://127.0.0.1:{server.server_port}'
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM','/tmp/chromium' if Path('/tmp/chromium').exists() else '/usr/bin/chromium'),args=['--no-sandbox','--mute-audio'])
  for viewport in [{'width':1536,'height':864},{'width':1280,'height':720},{'width':390,'height':844}]:
   p=b.new_page(viewport=viewport,service_workers='block',reduced_motion='reduce')
   p.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base+'/') else r.abort())
   errs=[];p.on('pageerror',lambda e:errs.append(str(e)))
   p.goto(base+'/desktop/');p.locator('.desktop-icon[data-repo="@workspace-studio"]').wait_for()
   def app(repo):return p.locator('.app-window[data-repo="'+repo+'"]:not(.space-hidden)')
   def launch(repo):
    p.locator('#app-menu').click();p.locator('#library-search').fill(repo);p.locator('#library-search').press('Enter');app(repo).wait_for()
   launch('Calculator');calc=app('Calculator');calc.locator('iframe').wait_for()
   p.wait_for_function("document.querySelector('.app-window[data-repo=Calculator]').dataset.loadState==='ready'")
   calc.locator('iframe').evaluate("(f)=>f.dataset.test='original'")
   calc.locator('.win-button[aria-label="Свернуть"]').click()
   launch('Ultimate-Timer');timer=app('Ultimate-Timer');timer_geom=timer.evaluate('(x)=>[x.style.left,x.style.top,x.style.width,x.style.height]');timer.locator('.win-button[aria-label="Свернуть"]').click()
   launch('@workspace-studio');studio=app('@workspace-studio')
   for repo in ['Calculator','To-Do','Weather-Pulse']:
    studio.locator(f'.aw-app input[data-repo="{repo}"]').check()
   studio.locator('.aw-mode[data-mode=grid]').click()
   studio.locator('.aw-input[maxlength="40"]').fill('Demo grid')
   studio.get_by_role('button',name='Сохранить набор').click()
   assert studio.locator('.aw-saved-row').count()==1
   if os.environ.get('ATLAS_SCREENSHOTS'):
    studio.locator('.system-panel').evaluate('(x)=>x.scrollTop=0');p.screenshot(path=f'/tmp/atlas-workspace-studio-{viewport["width"]}.png')
   studio.locator('.aw-actions .aw-primary').click()
   todo=app('To-Do');weather=app('Weather-Pulse')
   assert calc.locator('iframe').get_attribute('data-test')=='original'
   assert timer.count()==1 and 'minimized' in timer.get_attribute('class')
   assert timer_geom==timer.evaluate('(x)=>[x.style.left,x.style.top,x.style.width,x.style.height]')
   assert studio.count()==1 and 'minimized' in studio.get_attribute('class')
   if viewport['width']>=1280:
    boxes=[x.bounding_box() for x in [calc,todo,weather]]
    assert all(boxes) and boxes[0]['x']+boxes[0]['width']<=boxes[1]['x']+1
    assert boxes[0]['y']+boxes[0]['height']<=boxes[2]['y']+1, boxes
    if os.environ.get('ATLAS_SCREENSHOTS'):p.screenshot(path=f'/tmp/atlas-workspace-grid-{viewport["width"]}.png')
   else:
    assert 'minimized' in todo.get_attribute('class');assert p.locator('.aw-tabstrip').is_visible()
    p.locator('.aw-tab-select').select_option('To-Do')
    assert 'minimized' in calc.get_attribute('class') and 'minimized' not in todo.get_attribute('class')
   launch('@workspace-studio')
   studio.locator('.aw-mode[data-mode=tabs]').click();studio.locator('.aw-actions .aw-primary').click()
   p.locator('.aw-tab-select').select_option('Weather-Pulse')
   assert 'minimized' in calc.get_attribute('class') and 'minimized' not in weather.get_attribute('class')
   assert calc.locator('iframe').get_attribute('data-test')=='original'
   p.locator('.aw-group-end').click();assert not p.locator('.aw-tabstrip').is_visible()
   assert calc.count()==1 and timer.count()==1
   launch('@workspace-studio');assert studio.locator('.aw-saved-row').count()==1
   p.locator('#spaces-open').click();p.locator('.space-card').filter(has_text='Учёба').get_by_role('button',name='Открыть').click()
   p.wait_for_function("document.querySelector('#space-name').textContent==='Учёба'")
   launch('@workspace-studio');assert app('@workspace-studio').locator('.aw-saved-row').count()==0
   p.locator('#spaces-open').click();p.locator('.space-card').filter(has_text='Личный').get_by_role('button',name='Открыть').click()
   p.wait_for_function("document.querySelector('#space-name').textContent==='Личный'")
   assert studio.locator('.aw-saved-row').count()==1
   p.reload();p.locator('.desktop-icon[data-repo="@workspace-studio"]').wait_for();launch('@workspace-studio')
   assert app('@workspace-studio').locator('.aw-saved-row').count()==1
   assert not errs,errs
   assert p.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
   print('ATLAS Workspace Studio:',viewport,'PASS',flush=True)
   p.close()
  b.close()
finally: server.shutdown()
