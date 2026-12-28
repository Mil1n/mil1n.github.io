"""MIL1N native launch SDK: real shell and confirmed plans, no external traffic."""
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
  for width,height in [(1536,730),(390,844)]:
   c=b.new_context(viewport={'width':width,'height':height},service_workers='block',locale='ru-RU')
   c.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base+'/') else r.abort())
   p=c.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
   p.goto(base+'/desktop/')
   def launcher(repo):
    p.locator('.desktop-icon[data-repo="'+repo+'"]').click()
    w=p.locator('.app-window[data-repo="'+repo+'"]')
    expect(w).to_have_attribute('data-load-state','ready')
    return w,w.frame_locator('iframe')
   def window(repo):return p.locator('.app-window[data-repo="'+repo+'"]')
   cmd,f=launcher('MIL1N-Command-Center')
   f.locator('#command').fill('открой калькулятор и Dev Toolbox')
   f.locator('#prepareCommand').click()
   expect(f.locator('#planSteps li')).to_have_count(2)
   expect(f.locator('#runPlan')).to_be_disabled()
   assert p.locator('.app-window').count()==1
   f.locator('#confirmPlan').check()
   f.locator('#runPlan').click()
   expect(window('Calculator')).to_have_attribute('data-load-state','ready')
   expect(window('MIL1N-Dev-Toolbox')).to_have_attribute('data-load-state','ready')
   assert p.locator('.app-window').count()==3
   # Untrusted native Calculator iframe cannot request another launch.
   window('Calculator').locator('iframe').evaluate("""frame=>frame.contentWindow.eval('parent.postMessage({channel:"mil1n.native.v1",type:"open-apps",version:1,requestId:"untrusted1234567890",apps:["MIL1N-Finance"]},location.origin)')""")
   p.wait_for_timeout(300)
   assert window('MIL1N-Finance').count()==0
   # Close windows without touching any app data; open Flow with a simple plan.
   for repo in ['MIL1N-Dev-Toolbox','Calculator','MIL1N-Command-Center']:
    w=window(repo)
    if w.count():p.evaluate('(id)=>close(win.get(id))',repo)
   flow,f=launcher('MIL1N-Flow')
   f.locator('#clearDraft').click()
   f.locator('#appPicker').select_option('MIL1N-Vault')
   f.locator('#addApp').click()
   f.locator('#preparePlan').click()
   expect(f.locator('#planSteps li')).to_have_count(1)
   assert window('MIL1N-Vault').count()==0
   f.locator('#confirmPlan').check();f.locator('#runPlan').click()
   expect(window('MIL1N-Vault')).to_have_attribute('data-load-state','ready')
   assert not errors,errors
   print(width,'confirmed command, sender rejection, confirmed Flow launch: PASS',flush=True)
   c.close()
  b.close()
finally:server.shutdown()
