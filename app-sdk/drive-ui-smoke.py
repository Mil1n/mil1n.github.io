"""Local live desktop smoke for the typed Drive handoff (synthetic files only)."""
import os
from functools import partial
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from threading import Thread
from pathlib import Path
from io import BytesIO
from reportlab.pdfgen import canvas
from playwright.sync_api import sync_playwright,expect
ROOT=Path(__file__).resolve().parents[1]
class Handler(SimpleHTTPRequestHandler):
 def log_message(self,*_): pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=ROOT));Thread(target=server.serve_forever,daemon=True).start()
BASE=f'http://127.0.0.1:{server.server_port}'
buf=BytesIO();c=canvas.Canvas(buf,pagesize=(200,300));c.drawString(10,260,'Test source');c.showPage();c.save()
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox','--mute-audio'])
  p=browser.new_page(viewport={'width':1536,'height':900},service_workers='block',reduced_motion='reduce')
  errors=[];blocked=[];downloads=[];p.on('pageerror',lambda e: errors.append(str(e)));p.on('download',lambda d:downloads.append(d.suggested_filename))
  p.route('**/*',lambda route:route.continue_() if route.request.url.startswith(BASE+'/') else (blocked.append(route.request.url),route.abort()))
  p.goto(BASE+'/desktop/')
  def launch(repo):
   p.locator('#app-menu').click();p.locator('#library-search').fill(repo);p.locator('#library-search').press('Enter')
   w=p.locator(f'.app-window[data-repo="{repo}"]');expect(w).to_have_attribute('data-load-state','ready',timeout=20000);return w,w.frame_locator('iframe')
  w,d=launch('MIL1N-Documents');d.locator('#title').fill('Nexus Example');d.locator('#content').fill('# Local markdown\nNo data leaves this browser.')
  d.locator('#drive-save').click();modal=p.locator('.drive-handoff-dialog');expect(modal).to_be_visible(timeout=10000)
  expect(modal.locator('strong')).to_have_text('Nexus Example.md');modal.locator('button').first.click();expect(d.locator('#status')).to_contain_text('отмен',timeout=5000)
  assert p.evaluate('Mil1nDriveV2.list()')==[]
  p.wait_for_timeout(900);d.locator('#drive-save').click();modal.locator('button').last.click();expect(d.locator('#status')).to_contain_text('сохранена',timeout=5000)
  assert len(p.evaluate('Mil1nDriveV2.list()'))==1
  assert p.evaluate('async()=>{const l=await Mil1nDriveV2.list();return (await Mil1nDriveV2.read(l[0].id)).blob.text()}')=='# Local markdown\nNo data leaves this browser.'
  p.screenshot(path=os.environ['DRIVE_DOC_SHOT']) if os.environ.get('DRIVE_DOC_SHOT') else None
  d.locator('#title').fill('Русский документ')
  d.locator('#content').fill('# Привет, мир!\nПроверка кириллицы и переноса строк.\n'+'Строка текста.\n'*45)
  d.locator('#drive-pdf').click();expect(modal).to_be_visible(timeout=25000);expect(modal.locator('strong')).to_have_text('Русский документ.pdf');modal.locator('button').last.click();expect(d.locator('#status')).to_contain_text('PDF-копия сохранена',timeout=10000)
  generated=p.evaluate("async()=>{const l=await Mil1nDriveV2.list({kind:'pdf'});const x=await Mil1nDriveV2.read(l[0].id);return {name:x.name,head:await x.blob.slice(0,5).text(),bytes:x.size}}");assert generated['head']=='%PDF-' and generated['bytes']>1000,generated
  w.locator('.win-button.close').click()
  p.evaluate("async bytes=>{const blob=new Blob([new Uint8Array(bytes)],{type:'application/pdf'});await Mil1nDriveV2.importFiles([{name:'Synthetic source.pdf',blob},{name:'Second source.pdf',blob}])}",list(buf.getvalue()))
  w,f=launch('MIL1N-PDF-Studio');f.locator('#drive-open').click();expect(modal).to_be_visible()
  expect(modal.locator('option')).to_have_count(4);assert 'Nexus Example.md' not in modal.inner_text()
  assert modal.locator('button').last.is_disabled()
  modal.locator('select').select_option(index=1);p.screenshot(path=os.environ['DRIVE_PICKER_SHOT']) if os.environ.get('DRIVE_PICKER_SHOT') else None;modal.locator('button').last.click()
  expect(f.locator('.file-row')).to_have_count(1,timeout=20000);expect(f.locator('#canvas')).to_be_visible(timeout=20000)
  expect(f.locator('.file-row strong')).to_have_text('Русский документ.pdf');expect(f.locator('#page-number')).to_have_text('1 / 2');assert f.locator('#canvas').evaluate('c=>Array.from(c.getContext("2d").getImageData(0,0,c.width,c.height).data).some((v,i)=>i%4!==3&&v<100)')
  f.locator('[data-mode=rotate]').click();f.locator('#turn').select_option('90');f.locator('#run').click()
  expect(f.locator('.result-row')).to_have_count(1,timeout=20000)
  f.locator('.drive-save').click();expect(modal).to_be_visible();p.screenshot(path=os.environ['DRIVE_PDF_SHOT']) if os.environ.get('DRIVE_PDF_SHOT') else None;modal.locator('button').last.click()
  expect(f.locator('#status')).to_contain_text('сохранена',timeout=10000)
  entries=p.evaluate('Mil1nDriveV2.list()'); assert len(entries)==5 and all(x['rev']==1 for x in entries),entries
  assert entries[-1]['mime']=='application/pdf'
  w.locator('.win-button.close').click();p.goto(BASE+'/apps/pdf-studio/');expect(p.locator('#drive-open')).to_be_hidden()
  assert not errors,errors;assert not blocked,blocked;assert not downloads,downloads;print('PASS Documents explicit cancel + MD exact save + two-page Cyrillic raster PDF export without downloads; PDF chooser no MD, only chosen generated PDF, rendered rotation and new copy; unchanged originals; standalone hidden; page errors:',errors,'blocked external:',len(blocked),flush=True)
  browser.close()
finally: server.shutdown()
