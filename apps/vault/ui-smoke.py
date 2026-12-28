"""Synthetic local-only browser integration. CHROMIUM=/tmp/chromium python ui-smoke.py."""
from functools import partial
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from threading import Thread
from pathlib import Path
from tempfile import TemporaryDirectory
import os,json
from playwright.sync_api import sync_playwright,expect
ROOT=Path(__file__).parent.resolve()
class Handler(SimpleHTTPRequestHandler):
 def log_message(self,*_): pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=ROOT));Thread(target=server.serve_forever,daemon=True).start()
BASE=f'http://127.0.0.1:{server.server_port}'
KEY='mil1n-vault:encrypted-v1';PWD='synthetic-vault-secret'
def download(page,selector,path):
 with page.expect_download() as e:page.locator(selector).click()
 e.value.save_as(path)
def screenshot(page,name):
 dir=os.environ.get('SHOTS')
 if dir:Path(dir).mkdir(parents=True,exist_ok=True);page.screenshot(path=str(Path(dir)/name))
try:
 with TemporaryDirectory() as td,sync_playwright() as pw:
  td=Path(td);source=td/'synthetic.txt';source.write_text('Sample attachment only')
  browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox','--mute-audio'])
  for w,h in [(1536,730),(390,844)]:
   page=browser.new_page(viewport={'width':w,'height':h},accept_downloads=True,service_workers='block',reduced_motion='reduce')
   errors=[];blocked=[];page.on('pageerror',lambda e:errors.append(str(e)))
   page.route('**/*',lambda r:r.continue_() if r.request.url.startswith(BASE+'/') else (blocked.append(r.request.url),r.abort()))
   page.goto(BASE+'/');expect(page.locator('#auth-button')).to_have_text('Создать сейф')
   screenshot(page,f'vault-locked-{w}.png')
   page.locator('#password').fill(PWD);page.locator('#repeat').fill(PWD);page.locator('#auth-button').click();expect(page.locator('#unlocked')).to_be_visible(timeout=15000)
   page.locator('#new-note').click();page.locator('#note-title').fill('Synthetic private note');page.locator('#note-body').fill('Private sample text. No real secrets.');page.locator('#note-form button[type=submit]').click();expect(page.locator('.entry')).to_have_count(1)
   screenshot(page,f'vault-unlocked-{w}.png')
   page.locator('#attach').set_input_files(str(source));expect(page.locator('.entry')).to_have_count(2)
   download(page,'#download-file',td/f'copy-{w}.txt');assert (td/f'copy-{w}.txt').read_text()==source.read_text()
   raw=page.evaluate('(key)=>localStorage.getItem(key)',KEY);e=json.loads(raw);assert 'Synthetic private note' not in raw and 'Private sample text' not in raw and PWD not in raw and 'synthetic.txt' not in raw
   assert e['iterations']==600000 and e['cipher']=='AES-256-GCM'
   backup=td/f'backup-{w}.json';download(page,'#export',backup);assert backup.read_text()==raw
   page.reload();expect(page.locator('#locked')).to_be_visible();expect(page.locator('#unlocked')).to_be_hidden();assert page.locator('.entry').count()==0
   page.locator('#password').fill('wrong-synthetic-password');page.locator('#auth-button').click();expect(page.locator('#status')).to_have_attribute('data-error','true');expect(page.locator('#locked')).to_be_visible()
   page.locator('#password').fill(PWD);page.locator('#auth-button').click();expect(page.locator('.entry')).to_have_count(2,timeout=15000)
   # Create a third item then restore old backup only after preview/confirmation.
   page.locator('#new-note').click();page.locator('#note-title').fill('Temporary');page.locator('#note-body').fill('Temporary fixture');page.locator('#note-form button[type=submit]').click();expect(page.locator('.entry')).to_have_count(3)
   page.locator('#import').set_input_files(str(backup));expect(page.locator('#restore')).to_be_visible();page.locator('#restore-password').fill(PWD);page.locator('#verify').click();expect(page.locator('#restore-confirm')).to_be_visible(timeout=15000);assert page.locator('#replace').is_disabled();assert page.locator('.entry').count()==3
   page.locator('#replace-check').check();page.locator('#replace').click();expect(page.locator('#locked')).to_be_visible();assert page.evaluate('(key)=>localStorage.getItem(key)',KEY)==raw
   page.locator('#password').fill(PWD);page.locator('#auth-button').click();expect(page.locator('.entry')).to_have_count(2,timeout=15000)
   page.locator('#lang').click();expect(page.locator('html')).to_have_attribute('lang','en')
   assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1');assert not errors,errors;assert not blocked,blocked
   page.locator('#lock-now').click();expect(page.locator('#locked')).to_be_visible();assert page.locator('.entry').count()==0
   print(f'Vault {w}×{h}: encryption, reload lock, wrong password, attachment, verified restore, RU/EN PASS',flush=True);page.close()
  browser.close()
finally:server.shutdown()
