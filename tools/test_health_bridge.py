"""Verify anonymous session counts from the real OS shell. No external traffic."""
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from threading import Thread
from pathlib import Path
from functools import partial
from playwright.sync_api import sync_playwright,expect
import os
ROOT=Path(__file__).resolve().parents[1]
class Handler(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=ROOT));Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}'
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/tmp/chromium'),args=['--no-sandbox','--mute-audio'])
  c=b.new_context(viewport={'width':1536,'height':730},service_workers='block',locale='ru-RU')
  c.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base+'/') else r.abort())
  p=c.new_page();p.goto(base+'/desktop/');p.locator('.desktop-icon[data-repo="MIL1N-Health-Center"]').wait_for()
  before=p.evaluate('healthCounts.windowError')
  p.evaluate("window.dispatchEvent(new ErrorEvent('error',{message:'synthetic test only'}))")
  p.locator('.desktop-icon[data-repo="MIL1N-Health-Center"]').click()
  w=p.locator('.app-window[data-repo="MIL1N-Health-Center"]');expect(w).to_have_attribute('data-load-state','ready')
  f=w.frame_locator('iframe');expect(f.locator('#errorFacts')).to_be_visible(timeout=12000)
  expect(f.locator('#windowError')).to_have_text(str(before+1))
  assert 'synthetic test only' not in f.locator('body').inner_text()
  # A non-Health app cannot obtain the diagnostic counts through the bridge.
  p.evaluate("open(map.get('Calculator'))")
  cwin=p.locator('.app-window[data-repo="Calculator"]');expect(cwin).to_have_attribute('data-load-state','ready')
  cwin.locator('iframe').evaluate("""frame=>frame.contentWindow.eval('window.receivedHealth=false;window.addEventListener("message",e=>{if(e.data?.type==="mil1n-health-errors-v1")window.receivedHealth=true});parent.postMessage({type:"mil1n-health-errors-request-v1"},location.origin)')""")
  p.wait_for_timeout(350)
  assert cwin.locator('iframe').evaluate('f=>f.contentWindow.receivedHealth') is False
  print('Health Center receives aggregate counts only; unrelated frame rejected: PASS')
  b.close()
finally:server.shutdown()
