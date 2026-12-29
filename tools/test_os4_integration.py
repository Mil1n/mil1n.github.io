"""MIL1N OS 4 catalog, launch SDK, local global search and offline browser verification."""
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
apps=[('MIL1N-Documents','documents','MIL1N Documents'),('MIL1N-Slides','slides','MIL1N Slides'),('MIL1N-Photo-Studio','photo-studio','MIL1N Photo Studio'),('MIL1N-App-Builder','app-builder','MIL1N App Builder')]
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM','/tmp/chromium'),args=['--no-sandbox','--mute-audio'])
  c=b.new_context(viewport={'width':1536,'height':730},locale='ru-RU')
  rows=[{'name':x.get('sourceRepo',x['repo']),'id':x.get('repositoryId',0),'private':False,'owner':{'login':'Mil1n'},'updated_at':'2026-12-29T00:00:00Z'} for x in json.loads((root/'projects.json').read_text()) if x.get('distribution')!='browser-only']
  def route(r):
   if r.request.url.startswith(base):r.continue_()
   elif 'api.github.com/users/Mil1n/repos?' in r.request.url:r.fulfill(status=200,content_type='application/json',body=json.dumps(rows))
   else:r.abort()
  c.route('**/*',route);p=c.new_page();errs=[];p.on('pageerror',lambda e:errs.append(str(e)))
  p.goto(base)
  for _,slug,title in apps:
   expect(p.get_by_role('heading',name=title,exact=True)).to_have_count(1)
  p.wait_for_function("document.querySelector('#syncstate') && document.querySelector('#syncstate').textContent.includes('Синхр')")
  for _,slug,title in apps:expect(p.get_by_role('heading',name=title,exact=True)).to_have_count(1)
  p.wait_for_function("navigator.serviceWorker.controller!==null",timeout=60000)
  keys=p.evaluate("caches.keys()");assert 'mil1n-os-shell-v4.0.0-workspace' in keys,keys
  p.goto(base+'desktop/')
  for repo,slug,title in apps:
   i=p.locator(f'.desktop-icon[data-repo="{repo}"]');expect(i).to_be_visible();i.click()
   w=p.locator(f'.app-window[data-repo="{repo}"]');expect(w).to_have_attribute('data-load-state','ready')
   assert w.locator('iframe').evaluate("e=>e.contentDocument.body.innerText.trim().length")>20,slug
   w.locator('.close').click()
  # Both newly opened and already loaded frames must select the requested
  # existing ID, including any project whose title comes from local data.
  first='00000000-0000-4000-8000-000000000001'; second='00000000-0000-4000-8000-000000000002'
  for repo,slug,key,item,param in [('MIL1N-Documents','documents','mil1n-documents-v1','Local office search document','id'),('MIL1N-Slides','slides','mil1n-slides-v1','Local office search deck','id'),('MIL1N-App-Builder','app-builder','mil1n-builder-v1','Local office search builder','project')]:
   records=[{'id':i,'title':t,'updated':1798540000000,'content':'Demo','slides':[{'id':'testslide','title':'Example','body':'Text','theme':'mint','layout':'bullets'}],'theme':'midnight','widgets':[]} for i,t in [(first,'Other local item'),(second,item)]]
   v={'version':1,'projects':records,'activeId':first} if slug=='app-builder' else {'version':1,'lang':'ru','selected':first,'items':records}
   p.evaluate("([key,value])=>localStorage.setItem(key,JSON.stringify(value))",[key,v])
   p.locator(f'.desktop-icon[data-repo="{repo}"]').click()
   w=p.locator(f'.app-window[data-repo="{repo}"]');expect(w).to_have_attribute('data-load-state','ready')
   expect(w.frame_locator('iframe').locator('#title')).to_have_value('Other local item')
   p.locator('#eco-trigger').click();p.locator('#eco-query').fill(item)
   r=p.locator('.eco-result').filter(has_text=item);expect(r).to_be_visible();r.click()
   expect(w.frame_locator('iframe').locator('#title')).to_have_value(item)
   p.wait_for_function("args=>[...document.querySelectorAll('iframe')].some(f=>f.src.includes('/apps/'+args[0]+'/')&&f.contentWindow.location.hash==='#'+args[1]+'='+args[2])",arg=[slug,param,second])
   w.locator('.close').click()
  # No network access: all four native app entry points & required local assets are cached.
  c.set_offline(True)
  for repo,slug,title in apps:
   p.goto(base+'apps/'+slug+'/',wait_until='domcontentloaded');assert p.locator('body').inner_text().strip(),slug
   if slug!='photo-studio':assert p.locator('#title').input_value().strip(),slug
   assert not p.url.startswith('chrome-error:'),slug
  assert not errs,errs
  print('OS 4 catalog survives remote list; four embedded windows, title search and direct selection; four offline launches: PASS')
  b.close()
finally:server.shutdown()
