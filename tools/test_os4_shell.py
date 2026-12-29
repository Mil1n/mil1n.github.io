"""MIL1N OS 4 shell local browser regression. No remote requests."""
import json, os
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
  for viewport in [{'width':1536,'height':730},{'width':390,'height':844}]:
   p=b.new_page(viewport=viewport,service_workers='block',reduced_motion='reduce')
   p.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base+'/') else r.abort())
   errs=[];p.on('pageerror',lambda e:errs.append(str(e)))
   p.on('dialog',lambda d:d.accept())
   p.goto(base+'/desktop/');p.locator('.desktop-icon[data-repo="Calculator"]').wait_for()
   def app(repo):return p.locator('.app-window[data-repo="'+repo+'"]:not(.space-hidden)')
   def launch(repo):p.locator('.desktop-icon[data-repo="'+repo+'"]').click();app(repo).wait_for()
   launch('Calculator')
   calc=app('Calculator');calc.locator('[data-app-scale],iframe').first.wait_for()
   p.wait_for_function("document.querySelector('.app-window[data-repo=Calculator]').dataset.loadState==='ready'")
   calc.locator('.win-button[aria-label="Свернуть"]').click()
   launch('@tasks')
   manager=app('@tasks')
   row=manager.locator('.task4-row[data-repo=Calculator]')
   assert 'Свёрнуто' in row.inner_text()
   assert manager.locator('.task4-row').count()==2
   if viewport['width']>750:
    row.get_by_role('button',name='← Половина').click()
    box=calc.bounding_box();assert box['width']<viewport['width']*.52 and box['x']<20,box
    calc.locator('.win-button[aria-label="Свернуть"]').click()
   else:
    assert not row.get_by_role('button',name='← Половина').count()
   # Switching via toolbar on PC; workspace selection on mobile.
   p.locator('#spaces-open').click()
   p.locator('.space-card').filter(has_text='Учёба').get_by_role('button',name='Открыть').click()
   p.wait_for_function("document.querySelector('#space-name').textContent==='Учёба'")
   p.locator('#spaces-open').click()
   p.locator('.space-card').filter(has_text='Личный').get_by_role('button',name='Открыть').click()
   p.wait_for_function("document.querySelector('#space-name').textContent==='Личный'")
   manager=app('@tasks')
   manager.get_by_role('button',name='Обновить список окон',exact=True).click()
   assert manager.locator('.task4-row[data-space=study]').count()>=1
   manager.locator('.task4-row[data-repo=Calculator]').get_by_role('button',name='Закрыть').click()
   assert not app('Calculator').count()
   # Confirm real notice and dismissal persist. Modal hotkeys should not switch desk.
   manager.locator('.close').click()
   p.locator('#notifications-button').click();notice=app('@notice')
   notice.locator('.notice-toolbar').wait_for()
   p.wait_for_function("document.querySelector('.notice-row')!==null")
   notice.get_by_role('button',name='Отметить все прочитанными').click()
   notice.get_by_role('button',name='Очистить прочитанные').click()
   assert notice.locator('.notice-row').count()==0
   p.reload();p.locator('.desktop-icon[data-repo=Calculator]').wait_for()
   p.wait_for_timeout(1200)
   assert p.locator('.notice-row').count()==0
   p.locator('#spaces-open').click();p.locator('#space-input').fill('Test')
   p.locator('#space-input').press('Control+Alt+2')
   assert p.locator('#space-name').inner_text()=='Личный'
   p.locator('#close-spaces').click()
   if viewport['width']>750:
    p.locator('#space-name').click();p.locator('#close-spaces').click();p.keyboard.press('Control+Alt+2')
    assert p.locator('#space-name').inner_text()=='Учёба'
   assert p.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
   assert not errs,errs
   print('Shell 4:',viewport,'PASS',flush=True)
   p.close()
  b.close()
finally: server.shutdown()
