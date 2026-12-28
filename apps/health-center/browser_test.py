"""Actual Chromium UI; only local synthetic metadata, HEAD handlers and caches."""
import os, json, threading, unittest, time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).parent
PROJECTS=[dict(slug=s,title=t,kind='local') for s,t in [('calculator','Calculator'),('radio','Radio Online'),('lab','MIL1N Lab'),('sheets','MIL1N Sheets'),('health-center','MIL1N Health Center')]]
VERSIONS=dict(portalVersion='3.4.0',updatedAt='2026-12-28T22:00:00Z',apps=[dict(slug='calculator',title='Calculator',publishedSha='a'*40,packageVersion='4.0.0',publishedAt='2026-12-28T20:00:00Z'),dict(slug='radio',title='Radio Online',publishedSha='b'*40,publishedAt='2026-12-28T21:00:00Z')])
PARENT="""<!doctype html><iframe id="app" src="/apps/health-center/" style="width:100%;height:90vh;border:none"></iframe><script>window.addEventListener('message',e=>{const frame=document.getElementById('app');if(e.origin===location.origin&&e.source===frame.contentWindow&&e.data?.type==='mil1n-health-errors-request-v1')frame.contentWindow.postMessage({type:'mil1n-health-errors-v1',counts:{windowError:2,resourceError:1,unhandledRejection:0}},location.origin)})</script>"""
class Handler(BaseHTTPRequestHandler):
 records=[]
 lock=threading.Lock()
 def log_message(self,*a):pass
 def note(self):
  with self.lock:self.records.append((self.command,self.path))
 def respond(self,status,body=b'',typ='text/html'):
  self.send_response(status);self.send_header('Content-Type',typ);self.send_header('Content-Length',str(len(body)));self.end_headers()
  if self.command!='HEAD':
   try:self.wfile.write(body)
   except (BrokenPipeError,ConnectionResetError):pass
 def do_HEAD(self):
  self.note()
  path=urlparse(self.path).path
  if path=='/apps/weather/':
   time.sleep(5.5)
   try:self.respond(200)
   except (BrokenPipeError,ConnectionResetError):pass
  elif path=='/apps/calculator/':self.respond(200)
  elif path=='/apps/radio/':self.respond(404)
  elif path=='/apps/lab/':self.respond(200,typ='application/json')
  else:self.respond(405)
 def do_GET(self):
  self.note();path=urlparse(self.path).path
  if path=='/test-parent/':return self.respond(200,PARENT.encode())
  if path=='/sw.js':
   # Synthetic root SW: not the actual OS worker, no prefetches.
   return self.respond(200,b"self.addEventListener('install',()=>self.skipWaiting());self.addEventListener('activate',e=>e.waitUntil(clients.claim()));self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method==='GET'&&!u.search&&u.pathname==='/versions.json')e.respondWith(new Response(JSON.stringify({portalVersion:'0.0.0'}),{headers:{'Content-Type':'application/json'}}))})",'text/javascript')
  if path in ('/projects.json','/versions.json','/manifest.webmanifest'):
   data={'/projects.json':PROJECTS,'/versions.json':VERSIONS,'/manifest.webmanifest':dict(short_name='MIL1N OS',display='standalone')}[path]
   return self.respond(200,json.dumps(data).encode(),'application/json')
  prefix='/apps/health-center/'
  if path.startswith(prefix):
   name=path[len(prefix):] or 'index.html'
   if name in ['index.html','app.mjs','model.mjs','style.css','icon.svg']:
    typ={'html':'text/html','mjs':'text/javascript','css':'text/css','svg':'image/svg+xml'}[name.rsplit('.',1)[1]]
    return self.respond(200,(ROOT/name).read_bytes(),typ)
  return self.respond(404)
class HealthTests(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  cls.server=ThreadingHTTPServer(('127.0.0.1',0),Handler)
  threading.Thread(target=cls.server.serve_forever,daemon=True).start()
  cls.base=f'http://127.0.0.1:{cls.server.server_port}'
  cls.pw=sync_playwright().start()
  cls.browser=cls.pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH','/tmp/chromium'),args=['--no-sandbox','--mute-audio','--disable-dev-shm-usage'])
 @classmethod
 def tearDownClass(cls):
  cls.browser.close();cls.pw.stop();cls.server.shutdown();cls.server.server_close()
 def setUp(self):
  Handler.records.clear();self.errors=[];self.external=[]
  self.ctx=self.browser.new_context(viewport={'width':1366,'height':768},accept_downloads=True)
  def route(r):
   if r.request.url.startswith(self.base+'/'):r.continue_()
   else:self.external.append(r.request.url);r.abort()
  self.ctx.route('**/*',route)
  self.p=self.ctx.new_page();self.p.on('pageerror',lambda e:self.errors.append(str(e)))
 def tearDown(self):
  self.ctx.close();self.assertEqual(self.errors,[]);self.assertEqual(self.external,[])
 def open(self):
  p=self.p;p.goto(self.base+'/apps/health-center/');p.wait_for_function("document.querySelector('#versionValue').textContent==='v3.4.0' && !document.querySelector('#refresh').disabled")
  return p
 def test_snapshot_selected_head_offline_export_and_mobile(self):
  p=self.open()
  self.assertEqual(p.locator('#networkValue').inner_text(),'В сети')
  self.assertEqual([x for x in Handler.records if x[0]=='HEAD'],[])
  self.assertFalse(any('/apps/radio/' in path or '/apps/calculator/' in path for method,path in Handler.records))
  # Create public cache fixtures and an irrelevant/private-looking cache, never read its content.
  p.evaluate("""async()=>{const c=await caches.open('mil1n-os-shell-v3.4.0-test');
   await c.put('/apps/calculator/',new Response('fixture',{headers:{'content-type':'text/html','content-length':'7'}}));
   await c.put('/apps/radio/index.html',new Response('fixture',{headers:{'content-type':'text/html'}}));
   await c.put('/apps/radio/private/key.json',new Response('DO_NOT_EXPORT'));
   await c.put('/apps/calculator/?secret=hidden',new Response('DO_NOT_EXPORT'));
   const privateCache=await caches.open('private-user-cache');await privateCache.put('/apps/radio/',new Response('DO_NOT_EXPORT'));
  }""")
  p.click('#refresh');p.wait_for_function("document.querySelector('#cacheEntries').textContent==='2'")
  self.assertEqual(p.locator('#cacheCount').inner_text(),'1')
  self.assertEqual(p.locator('#knownSize').inner_text(),'7 B')
  self.assertEqual(p.locator('#unknownSize').inner_text(),'1')
  for slug in ['calculator','radio','lab','sheets']:p.locator(f'input[data-slug="{slug}"]').check()
  p.click('#check');p.wait_for_function("document.querySelector('#checkStatus').textContent.includes('завершена')")
  self.assertCountEqual([(m,urlparse(path).path) for m,path in Handler.records if m=='HEAD'],[('HEAD',x) for x in ['/apps/calculator/','/apps/radio/','/apps/lab/','/apps/sheets/']])
  for slug,status in [('calculator','HTTP доступен 200'),('radio','HTTP ошибка 404'),('lab','Не HTML 200'),('sheets','HTTP ошибка 405')]:
   self.assertIn(status,p.locator(f'input[data-slug="{slug}"]').locator('xpath=ancestor::tr').inner_text())
  # No actual app GET or audio; only dashboard and public manifests.
  self.assertFalse(any(m=='GET' and urlparse(path).path.startswith(('/apps/calculator/','/apps/radio/','/apps/lab/','/apps/sheets/')) for m,path in Handler.records))
  if os.getenv('HEALTH_SCREENSHOT'):
   p.locator('#onlyChecked').check()
   p.evaluate("document.querySelector('.eyebrow').textContent='DEMO · SYNTHETIC TEST SNAPSHOT'")
   p.screenshot(path=os.environ['HEALTH_SCREENSHOT'],animations='disabled',full_page=True)
   p.locator('#onlyChecked').uncheck()
  with p.expect_download() as downloaded:p.click('#export')
  report=json.loads(downloaded.value.path().read_text())
  self.assertEqual(report['cache']['entries'],2);self.assertEqual(len(report['appChecks']),4)
  self.assertNotIn('DO_NOT_EXPORT',json.dumps(report));self.assertNotIn('private-user-cache',json.dumps(report));self.assertNotIn(self.base,json.dumps(report));self.assertNotIn('secret',json.dumps(report))
  old=len([x for x in Handler.records if x[0]=='HEAD'])
  self.ctx.set_offline(True);p.wait_for_function("document.querySelector('#networkValue').textContent==='Нет сети'")
  p.click('#check');p.wait_for_function("document.querySelector('#checkStatus').textContent.includes('завершена')")
  self.assertEqual(old,len([x for x in Handler.records if x[0]=='HEAD']))
  self.assertIn('Офлайн · кэш',p.locator('input[data-slug="calculator"]').locator('xpath=ancestor::tr').inner_text())
  self.assertIn('Офлайн · нет в кэше OS',p.locator('input[data-slug="lab"]').locator('xpath=ancestor::tr').inner_text())
  for w,h in [(1536,700),(390,844),(320,620)]:
   p.set_viewport_size({'width':w,'height':h})
   self.assertTrue(p.evaluate('document.documentElement.scrollWidth <= innerWidth+1'))
   self.assertTrue(p.locator('#check').is_visible())
  p.click('#lang');self.assertEqual(p.locator('h1').inner_text(),'Everything in view.')
  p.locator('#filter').fill('radio');self.assertEqual(p.locator('#rows tr').count(),1)
  self.ctx.set_offline(False)
 def test_selection_limit_timeout_and_no_unselected_requests(self):
  p=self.open()
  slugs=['calculator','converter','password','timer','bmi','todo','habits','radio','snake','neo-tac','guess','weather']
  for slug in slugs:p.locator(f'input[data-slug="{slug}"]').check()
  self.assertTrue(p.locator('input[data-slug="chess"]').is_disabled())
  self.assertEqual(p.locator('#selectedCount').inner_text(),'12 / 12')
  p.click('#check')
  p.wait_for_function("document.querySelector('#checkStatus').textContent.includes('завершена')",timeout=12000)
  self.assertIn('Тайм-аут',p.locator('input[data-slug="weather"]').locator('xpath=ancestor::tr').inner_text())
  self.assertCountEqual([urlparse(path).path for m,path in Handler.records if m=='HEAD'],[f'/apps/{slug}/' for slug in slugs])
  self.assertFalse(any(m=='GET' and urlparse(path).path.startswith(tuple(f'/apps/{slug}/' for slug in slugs)) for m,path in Handler.records))
 def test_root_worker_and_aggregate_parent_origin(self):
  p=self.open()
  p.evaluate("navigator.serviceWorker.register('/sw.js')")
  p.wait_for_function("navigator.serviceWorker.controller?.scriptURL.endsWith('/sw.js')")
  p.click('#refresh');p.wait_for_function("!document.querySelector('#refresh').disabled")
  self.assertEqual(p.locator('#versionValue').inner_text(),'v3.4.0')
  self.assertEqual(p.locator('#workerValue').inner_text(),'Активен')
  p.locator('input[data-slug="calculator"]').check();p.click('#check');p.wait_for_function("document.querySelector('#checkStatus').textContent.includes('завершена')")
  self.assertTrue(any(m=='HEAD' and path.startswith('/apps/calculator/?') for m,path in Handler.records))
  p.goto(self.base+'/test-parent/');frame=p.frame_locator('#app')
  frame.locator('#errorFacts').wait_for(state='visible')
  self.assertEqual(frame.locator('#windowError').inner_text(),'2')
  self.assertEqual(frame.locator('#resourceError').inner_text(),'1')
  # Self-sent malformed/unauthenticated event is not from parent.
  p.frames[1].evaluate("window.postMessage({type:'mil1n-health-errors-v1',counts:{windowError:99,resourceError:99,unhandledRejection:99}},location.origin)")
  self.assertEqual(frame.locator('#windowError').inner_text(),'2')
if __name__=='__main__':unittest.main(verbosity=2)
