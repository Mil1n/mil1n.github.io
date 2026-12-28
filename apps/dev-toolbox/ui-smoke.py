"""Loopback-only UI integration test, using optional CHROMIUM executable path."""
import os
import re
import threading
from functools import partial
from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright, expect
root=Path(__file__).resolve().parents[2]
server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=root))
threading.Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}'
try:
 with sync_playwright() as p:
  b=p.chromium.launch(executable_path=os.getenv('CHROMIUM'),headless=True,args=['--no-sandbox','--mute-audio'])
  c=b.new_context(viewport={'width':1050,'height':650},locale='ru-RU',accept_downloads=True)
  page=c.new_page();errors=[];external=[]
  page.on('pageerror',lambda e: errors.append(str(e)))
  page.route('**/*',lambda route: route.continue_() if route.request.url.startswith(base+'/') else (external.append(route.request.url),route.abort()))
  page.goto(base+'/apps/dev-toolbox/')
  page.locator('#json-example').click()
  page.locator('[data-json=format]').click()
  assert '  "project": "MIL1N"' in page.locator('#json-output').input_value()
  with page.expect_download() as downloaded: page.locator('[data-download=json-output]').click()
  assert downloaded.value.suggested_filename=='formatted.json'
  page.locator('#json-input').fill('bad json')
  page.locator('[data-json=validate]').click()
  assert page.locator('#json-status').get_attribute('data-error')=='true'
  assert page.locator('#json-output').input_value()==''
  page.locator('[data-view=diff]').click()
  page.locator('#diff-before').fill('same\nold')
  page.locator('#diff-after').fill('same\n<img src=x onerror=alert(1)>')
  page.locator('#compare').click()
  assert page.locator('#diff-preview .add code').inner_text()=='<img src=x onerror=alert(1)>'
  assert page.locator('#diff-preview img').count()==0
  page.locator('[data-view=regex]').click()
  page.locator('#regex-example').click()
  page.locator('#test-regex').click()
  expect(page.locator("#regex-output")).to_have_value(re.compile("MIL1N OS"))
  page.locator('#pattern').fill('(a+)+$')
  page.locator('#regex-input').fill('a'*1200+'!')
  page.locator('#test-regex').click()
  expect(page.locator("#regex-status")).to_contain_text("превышено время",timeout=5000)
  assert page.locator('#test-regex').is_enabled()
  page.locator('#regex-example').click()
  page.locator('#test-regex').click()
  expect(page.locator("#regex-output")).to_have_value(re.compile("MIL1N OS"))
  page.locator('[data-view=codec]').click()
  page.locator('#codec-input').fill('abc')
  page.locator('[data-codec=sha]').click()
  expect(page.locator("#codec-output")).to_have_value("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad")
  page.locator('#codec-input').fill('Привет 🌐')
  page.locator('[data-codec=b64e]').click()
  page.locator('#reuse').click()
  page.locator('[data-codec=b64d]').click()
  assert page.locator('#codec-output').input_value()=='Привет 🌐'
  page.locator('#lang').click()
  assert page.locator('html').get_attribute('lang')=='en'
  page.locator('[data-clear=codec]').click()
  assert page.locator('#codec-input').input_value()==''
  assert page.locator('#codec-output').input_value()==''
  assert page.evaluate('localStorage.length')==0
  for width in [320,390,720,1050]:
   page.set_viewport_size({'width':width,'height':700})
   for view in ['json','diff','regex','codec']:
    page.locator('[data-view='+view+']').click()
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'),(width,view)
  assert errors==[],errors
  assert external==[],external
  if os.getenv('SCREENSHOT'):
   page.locator('[data-view=json]').click()
   page.locator('#json-example').click()
   page.locator('[data-json=format]').click()
   page.screenshot(path=os.getenv('SCREENSHOT'),full_page=True)
  print('UI smoke passed: four tools, timeout and worker recovery, XSS fixture rendered as text, hash, download, RU/EN, 320/390/720/1050 widths, zero external requests/errors')
  b.close()
finally:server.shutdown()
