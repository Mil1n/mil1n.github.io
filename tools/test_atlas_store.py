"""Browser regression via actual OS Store. Synthetic public build v2 only;
no account, saved user information, or remote network used."""
import copy, hashlib, json, os, re
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from threading import Thread
from functools import partial
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
manifest=json.loads((ROOT/'atlas-editions.json').read_text())
fixture={'version':1,'bad':False,'manifest_requests':0}
source=(ROOT/'apps/calculator/index.html').read_bytes()
second=source.replace(b'</title>',b' ATLAS TEST V2</title>',1)
def sha(b):return hashlib.sha256(b).hexdigest()
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
 def do_GET(self):
  if self.path=='/atlas-editions.json':fixture['manifest_requests']+=1
  if self.path=='/atlas-editions.json' and fixture['version']==2:
   m=copy.deepcopy(manifest);d=m['editions']['calculator'];f=next(x for x in d['files'] if x['path']=='index.html');f.update(size=len(second),sha256=sha(second))
   d['id']=sha(''.join(f"{f['path']}\t{f['size']}\t{f['sha256']}\n" for f in d['files']).encode());out=json.dumps(m).encode()
   self.send_response(200);self.send_header('Content-Type','application/json');self.send_header('Content-Length',str(len(out)));self.end_headers();self.wfile.write(out);return
  if self.path=='/apps/calculator/index.html' and fixture['version']==2:
   out=source if fixture['bad'] else second;self.send_response(200);self.send_header('Content-Type','text/html');self.send_header('Content-Length',str(len(out)));self.end_headers();self.wfile.write(out);return
  super().do_GET()
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=ROOT));Thread(target=server.serve_forever,daemon=True).start();base=f'http://127.0.0.1:{server.server_port}'
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM','/tmp/chromium' if Path('/tmp/chromium').exists() else '/usr/bin/chromium'),args=['--no-sandbox','--mute-audio'])
  p=b.new_page(viewport={'width':1536,'height':864},reduced_motion='reduce')
  p.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base+'/') else r.abort())
  errs=[];p.on('pageerror',lambda e:errs.append(str(e)));p.on('dialog',lambda d:d.accept())
  p.goto(base+'/desktop/');p.locator('.desktop-icon[data-repo="Calculator"]').wait_for()
  p.wait_for_function('!!navigator.serviceWorker.controller',timeout=120000)
  before=fixture['manifest_requests']
  p.locator('#dock-store').click()
  hub=p.locator('.app-window[data-repo="@store"]');hub.locator('.atlas-store').wait_for()
  calc=hub.locator('.as-card').filter(has_text='Calculator')
  calc.get_by_role('button',name='Подготовить публикацию').wait_for()
  assert calc.get_by_text('Нет сохранённой редакции').count()==2
  assert fixture['manifest_requests']==before
  calc.get_by_role('button',name='Подготовить публикацию').click()
  calc.get_by_text('Проверена',exact=True).wait_for(timeout=120000)
  assert calc.get_by_text('Нет сохранённой редакции').count()==1
  first=manifest['editions']['calculator']['id']
  fixture.update(version=2,bad=True)
  calc.get_by_role('button',name='Подготовить публикацию').click()
  calc.get_by_text('Файлы не совпадают с манифестом.',exact=False).wait_for(timeout=120000)
  assert calc.get_by_text(first[:12]).count()==1
  assert calc.get_by_text('Нет сохранённой редакции').count()==1
  fixture['bad']=False
  calc.get_by_role('button',name='Подготовить публикацию').click()
  calc.get_by_role('button',name='Выбрать предыдущую').wait_for(timeout=120000)
  calc.get_by_role('button',name='Выбрать предыдущую').click()
  calc.get_by_text('Выбрана',exact=True).wait_for(timeout=120000)
  pinned=p.evaluate('JSON.parse(localStorage.getItem("mil1n-atlas-active-v1")).calculator')
  assert pinned==first
  # The shell uses the virtual edition path; disconnect network and exercise a real app.
  p.context.set_offline(True)
  calc.get_by_role('button',name='Открыть ↗').click()
  app=p.locator('.app-window[data-repo="Calculator"] iframe')
  app.wait_for()
  assert '/__atlas/calculator/'+first+'/' in app.get_attribute('src')
  frame=p.frame_locator('.app-window[data-repo="Calculator"] iframe')
  frame.locator('body').wait_for()
  assert 'ATLAS TEST V2' not in frame.locator('title').text_content()
  # Check a script actually executed, not just HTML.
  assert frame.locator('button').count()>10
  p.locator('.app-window[data-repo="Calculator"] .close').click()
  calc.get_by_role('button',name='Выбрать текущую').click()
  calc.get_by_text('Выбрана',exact=True).wait_for()
  calc.get_by_role('button',name='Открыть ↗').click()
  frame=p.frame_locator('.app-window[data-repo="Calculator"] iframe')
  frame.locator('body').wait_for()
  assert 'ATLAS TEST V2' in frame.locator('title').text_content()
  p.locator('.app-window[data-repo="Calculator"] .close').click()
  # Worker denies an arbitrary slug and paths outside the immutable archive.
  assert p.evaluate("""async()=>await (await fetch('/__atlas/calculator/'+JSON.parse(localStorage.getItem('mil1n-atlas-active-v1')).calculator+'/sw.js')).status""")==404
  assert p.evaluate("""async()=>await (await fetch('/__atlas/private/'+'0'.repeat(64)+'/')).status""")==404
  # Damaged snapshot does not recover by querying live network assets.
  current=p.evaluate('JSON.parse(localStorage.getItem("mil1n-atlas-active-v1")).calculator')
  p.evaluate('''async id=>{const c=await caches.open('mil1n-atlas-immutable-v1:calculator:'+id);await c.delete('/__atlas/calculator/'+id+'/app.js')}''',current)
  calc.get_by_role('button',name='Проверить копии').click()
  calc.get_by_text('Обнаружена неполная или повреждённая копия.',exact=False).wait_for()
  assert p.evaluate("async id=>(await fetch('/__atlas/calculator/'+id+'/app.js')).status",current)==503
  # Remove only inactive snapshots, keep arbitrary local data untouched.
  p.evaluate("localStorage.setItem('test-user-value','unchanged')")
  calc.get_by_role('button',name='Использовать публикацию').click()
  calc.get_by_text('Новые запуски: опубликованная версия.').wait_for()
  assert p.evaluate('JSON.parse(localStorage.getItem("mil1n-atlas-active-v1")).calculator===undefined')
  calc.get_by_role('button',name='Удалить копию').first.click()
  calc.get_by_text('Нет сохранённой редакции').wait_for()
  assert p.evaluate("localStorage.getItem('test-user-value')")=='unchanged'
  p.context.set_offline(False)
  # Prepare and activate all other supported packages through real Store.
  for slug,label in [('snake','Neon Snake'),('guess','Guess the Number'),('checkers','Grandmaster'),('todo','To-Do'),('timer','Ultimate Timer')]:
   card=hub.locator('.as-card').filter(has_text=label)
   card.get_by_role('button',name='Подготовить публикацию').click()
   card.get_by_text('Проверена',exact=True).wait_for(timeout=120000)
   card.get_by_role('button',name='Выбрать текущую').click()
   card.get_by_text('Выбрана',exact=True).wait_for()
   p.context.set_offline(True)
   repo={'snake':'Snake-Game','guess':'Guess-The-Number-Game','checkers':'Checkers','todo':'To-Do','timer':'Ultimate-Timer'}[slug]
   card.get_by_role('button',name='Открыть ↗').click()
   win=p.locator(f'.app-window[data-repo="{repo}"]')
   fr=win.frame_locator('iframe')
   fr.locator('body').wait_for()
   # Confirm rendered app DOM, including JS-created board/cards, not an offline placeholder.
   if slug=='checkers':fr.locator('#board .cell').first.wait_for(timeout=15000)
   elif slug=='timer':fr.locator('#app button').first.wait_for(timeout=15000)
   else:assert fr.locator('button').count()>4
   win.locator('.close').click()
   p.context.set_offline(False)
  if os.environ.get('ATLAS_STORE_SCREENSHOT'):
   hub.locator('.max-control').click();hub.locator('.system-panel').evaluate('e=>e.scrollTop=0');p.screenshot(path='/tmp/atlas-store-desktop.png')
  assert not errs,errs
  print('ATLAS store previous/current, integrity, offline launch, remove, six public packages PASS',flush=True)
  b.close()
finally:server.shutdown()
