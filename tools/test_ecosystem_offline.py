"""New native app catalog retention and service-worker offline regression."""
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from threading import Thread
from functools import partial
from playwright.sync_api import sync_playwright
import os
import json
root=Path(__file__).resolve().parents[1]
class Handler(SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=root));Thread(target=server.serve_forever,daemon=True).start();base=f'http://127.0.0.1:{server.server_port}/'
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM','/tmp/chromium'),args=['--no-sandbox','--mute-audio'])
  c=b.new_context(viewport={'width':1536,'height':730},locale='ru-RU')
  rows=[{'name':x.get('sourceRepo',x['repo']),'id':x.get('repositoryId',0),'private':False,'owner':{'login':'Mil1n'},'updated_at':'2026-12-28T00:00:00Z'} for x in json.loads((root/'projects.json').read_text()) if x.get('distribution')!='browser-only']
  def route(r):
   if r.request.url.startswith(base):r.continue_()
   elif 'api.github.com/users/Mil1n/repos?' in r.request.url:r.fulfill(status=200,content_type='application/json',body=json.dumps(rows))
   else:r.abort()
  c.route('**/*',route);p=c.new_page();p.goto(base)
  for title in ['MIL1N Flow','MIL1N Command Center','MIL1N Vault','MIL1N Media Center','MIL1N Connect · Device Hub','MIL1N Sheets','MIL1N Health Center','MIL1N Lab']:
   p.get_by_role('heading',name=title,exact=True).wait_for()
  p.wait_for_function("document.querySelector('#syncstate') && document.querySelector('#syncstate').textContent.includes('Синхр')")
  for title in ['MIL1N Flow','MIL1N Command Center','MIL1N Vault','MIL1N Media Center','MIL1N Connect · Device Hub','MIL1N Sheets','MIL1N Health Center','MIL1N Lab']:
   assert p.get_by_role('heading',name=title,exact=True).count()==1,title
  p.wait_for_function("navigator.serviceWorker.controller!==null",timeout=60000)
  keys=p.evaluate("caches.keys()");assert 'mil1n-os-shell-v4.0.0-workspace' in keys,keys
  p.goto(base+'desktop/');p.locator('.desktop-icon[data-repo="MIL1N-Flow"]').wait_for()
  assert p.evaluate("async()=>Boolean(await caches.match('/desktop/wallpapers/cosmic.svg'))")
  c.set_offline(True)
  for slug in ['flow','command-center','vault','media-center','connect','sheets','health-center','lab']:
   p.goto(base+'apps/'+slug+'/',wait_until='domcontentloaded');assert p.locator('body').inner_text().strip(),slug
  p.goto(base+'apps/lab/',wait_until='domcontentloaded');p.locator('#run').click();p.frame_locator('iframe').locator('#plus').click();assert p.frame_locator('iframe').locator('#value').inner_text()=='1'
  p.goto(base+'apps/sheets/',wait_until='domcontentloaded');cell=p.locator('#grid input[data-key=A1]');cell.fill('=2+3');cell.press('Enter');assert cell.input_value()=='5'
  with p.expect_download(timeout=30000) as download:p.locator('#xlsx').click()
  assert Path(download.value.path()).read_bytes()[:4]==b'PK\x03\x04'
  print('All new native apps retain catalog entries and open offline; shell cache checked.',flush=True)
  b.close()
finally: server.shutdown()
