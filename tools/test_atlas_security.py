"""Loopback-only ATLAS UI + actual native sender policy checks."""
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from functools import partial
from threading import Thread
from playwright.sync_api import sync_playwright,expect
import os,json
root=Path(__file__).resolve().parents[1]
class H(SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(H,directory=root));Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}'
key='mil1n-desktop:atlas-security-v1'
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/tmp/chromium'),args=['--no-sandbox','--mute-audio'])
  for width,height,lang in [(1536,730,'ru'),(390,844,'en')]:
   ctx=b.new_context(viewport={'width':width,'height':height},locale='ru-RU' if lang=='ru' else 'en-US',service_workers='block',reduced_motion='reduce')
   ctx.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base+'/') else r.abort())
   p=ctx.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
   p.add_init_script(f"localStorage.setItem('mil1n-os:language','{lang}')")
   p.goto(base+'/desktop/');p.locator('.desktop-icon[data-repo="Calculator"]').wait_for()
   def win(repo):return p.locator('.app-window[data-repo="'+repo+'"]')
   def launch(repo,query=None):
    p.locator('#app-menu').click();p.locator('#library-search').fill(query or repo);p.locator('#library-search').press('Enter')
    w=win(repo);expect(w).to_be_visible()
    if not repo.startswith('@'):expect(w).to_have_attribute('data-load-state','ready')
    return w
   def close(repo):win(repo).locator('.close').click()
   def policy(repo,enabled):
    s=launch('@security')
    t=s.locator('[data-app="'+repo+'"]')
    t.set_checked(enabled);expect(t).to_be_checked() if enabled else expect(t).not_to_be_checked()
    close('@security')
   def send(repo,script):win(repo).locator('iframe').element_handle().content_frame().evaluate('()=>{'+script+'}')
   s=launch('@security')
   expect(s.locator('.atlas-security-capability input:checked')).to_have_count(4)
   assert p.evaluate("AtlasSecurity.allows('Calculator','launch')===false&&AtlasSecurity.allows('MIL1N-Flow','drive')===false")
   s.get_by_role('button',name='Check status' if lang=='en' else 'Проверить состояние').click()
   expect(s.locator('[data-metric="storage"] strong')).not_to_have_text('Checking…' if lang=='en' else 'Проверка…')
   # This unrelated synthetic cache is not reported or read.
   p.evaluate("async()=>{await caches.open('test-unrelated-private-cache');await caches.open('mil1n-os-offline-v1')}")
   s.get_by_role('button',name='Check status' if lang=='en' else 'Проверить состояние').click()
   expect(s.locator('[data-metric="cache"] strong')).to_have_text('1')
   path=os.environ.get('ATLAS_SECURITY_SHOTS')
   if path:
    Path(path).mkdir(parents=True,exist_ok=True);s.locator('.system-panel').evaluate('(x)=>x.scrollTop=0');p.screenshot(path=str(Path(path)/f'security-{width}.png'))
   s.locator('[data-app="MIL1N-Flow"]').uncheck()
   s.locator('[data-app="MIL1N-Documents"]').uncheck()
   close('@security')
   flow=launch('MIL1N-Flow')
   def send_launch(req):send('MIL1N-Flow',f'parent.postMessage({{channel:"mil1n.native.v1",type:"open-apps",version:1,requestId:"{req}",apps:["Calculator"]}},location.origin)')
   send_launch('denied123456789012')
   p.wait_for_timeout(350);assert win('Calculator').count()==0
   policy('MIL1N-Flow',True);p.evaluate("focus(win.get('MIL1N-Flow'))")
   send_launch('allowed12345678901')
   expect(win('Calculator')).to_have_attribute('data-load-state','ready')
   close('Calculator');close('MIL1N-Flow')
   doc=launch('MIL1N-Documents')
   def send_copy(req):send('MIL1N-Documents',f'parent.postMessage({{channel:"mil1n-drive-handoff-v1",action:"save-copy",requestId:"{req}",name:"ATLAS-test.md",blob:new Blob(["synthetic"],{{type:"text/markdown"}})}},location.origin)')
   send_copy('deniedCopy123456789')
   p.wait_for_timeout(350);assert p.locator('.drive-handoff-dialog').count()==0
   policy('MIL1N-Documents',True);p.evaluate("focus(win.get('MIL1N-Documents'))")
   send_copy('revokeCopy123456789')
   d=p.locator('.drive-handoff-dialog');expect(d).to_be_visible()
   # Cross-tab policy edit while parent confirmation dialog is open.
   other=ctx.new_page();other.goto(base+'/desktop/')
   other.locator('.desktop-icon[data-repo="Calculator"]').wait_for()
   other.locator('#app-menu').click();other.locator('#library-search').fill('@security');other.locator('#library-search').press('Enter')
   other.locator('.atlas-security [data-app="MIL1N-Documents"]').uncheck()
   other.close()
   d.get_by_role('button',name='Create copy' if lang=='en' else 'Создать копию').click()
   p.wait_for_timeout(350)
   assert p.evaluate("async()=>!(await Mil1nDriveV2.list({})).some(f=>f.name==='ATLAS-test.md')")
   policy('MIL1N-Documents',True);p.evaluate("focus(win.get('MIL1N-Documents'))")
   send_copy('allowedCopy123456789')
   expect(d).to_be_visible();d.get_by_role('button',name='Create copy' if lang=='en' else 'Создать копию').click()
   p.wait_for_function("async()=> (await Mil1nDriveV2.list({})).some(f=>f.name==='ATLAS-test.md')")
   close('MIL1N-Documents')
   p.evaluate("(key)=>localStorage.setItem(key,'corrupt')",key);s=launch('@security')
   expect(s.locator('.atlas-security-capability input:checked')).to_have_count(0)
   assert p.evaluate("!AtlasSecurity.allows('MIL1N-Flow','launch')")
   s.locator('[data-app="MIL1N-Flow"]').check()
   expect(s.locator('.atlas-security-capability input:checked')).to_have_count(1)
   assert not errors,errors
   print(f'{width} {lang}: policy, browser metadata, rejected/allowed launch and Drive handoff, revoked pending confirmation, fail-closed corruption PASS',flush=True)
   ctx.close()
  b.close()
finally:server.shutdown()
