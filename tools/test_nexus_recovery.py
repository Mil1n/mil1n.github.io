"""Actual desktop entry, bounded local checkpoints, export/import, safe restore."""
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from threading import Thread
from functools import partial
from playwright.sync_api import sync_playwright,expect
import os,json
root=Path(__file__).resolve().parents[1]
class Handler(SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=root));Thread(target=server.serve_forever,daemon=True).start();base=f'http://127.0.0.1:{server.server_port}'
doc={'version':1,'lang':'ru','selected':'demo1','items':[{'id':'demo1','title':'Локальный демодокумент','content':'Сохранённая версия','updated':100}]}
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM','/tmp/chromium'),args=['--no-sandbox','--mute-audio'])
  c=b.new_context(viewport={'width':1536,'height':864},locale='ru-RU',accept_downloads=True,service_workers='block')
  c.route('**/*',lambda route:route.continue_() if route.request.url.startswith(base+'/') else route.abort())
  p=c.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
  p.goto(base+'/desktop/');p.locator('.desktop-icon[data-repo="@recovery"]').wait_for()
  p.evaluate("d=>localStorage.setItem('mil1n-documents-v1',JSON.stringify(d))",doc)
  p.evaluate("localStorage.setItem('mil1n-vault-v1','sentinel-not-exported')")
  p.locator('.desktop-icon[data-repo="@recovery"]').click()
  window=p.locator('.app-window[data-repo="@recovery"]')
  expect(window.locator('#nexus-recovery-name')).to_be_visible()
  window.locator('.nexus-recovery-option').filter(has_text='Документы и презентации').locator('input').check()
  window.locator('#nexus-recovery-name').fill('Рабочая точка')
  window.get_by_role('button',name='＋ Создать точку').click()
  expect(window.locator('.nexus-recovery-row')).to_have_count(1)
  row=window.locator('.nexus-recovery-row').first
  expect(row).to_contain_text('Рабочая точка')
  with p.expect_download() as download:row.get_by_role('button',name='Скачать',exact=True).click()
  exported=json.loads(Path(download.value.path()).read_text())
  assert exported['format']=='mil1n-nexus-recovery-v1'
  assert any(x['key']=='mil1n-documents-v1' and x['value']==doc for x in exported['entries'])
  assert 'sentinel-not-exported' not in json.dumps(exported)
  # Import invalid data must not replace or create a recovery point.
  window.locator('#nexus-recovery-import').set_input_files({'name':'bad.json','mimeType':'application/json','buffer':b'{"format":"bogus"}'})
  expect(window.locator('#nexus-recovery-status')).to_contain_text('Неверный формат')
  expect(window.locator('.nexus-recovery-row')).to_have_count(1)
  row.get_by_role('button',name='Выбрать',exact=True).click()
  detail=window.locator('#nexus-recovery-detail')
  expect(detail).to_contain_text('Рабочая точка')
  detail.locator('label').filter(has_text='mil1n-documents-v1').locator('input').check()
  # Make genuine newer data, prove restore won't close open app windows.
  p.evaluate("()=>{const d=JSON.parse(localStorage.getItem('mil1n-documents-v1'));d.items[0].title='Новая версия';localStorage.setItem('mil1n-documents-v1',JSON.stringify(d))}")
  p.locator('#app-menu').click();p.locator('#library-search').fill('Calculator');p.locator('#library-search').press('Enter')
  calc=p.locator('.app-window[data-repo="Calculator"]');expect(calc).to_be_visible()
  p.locator('.app-window[data-repo="@recovery"] .win-title').click() if p.locator('.app-window[data-repo="@recovery"] .win-title').count() else p.evaluate("open(map.get('@recovery'))")
  detail.get_by_role('button',name='Восстановить выбранное').click()
  expect(detail).to_contain_text('Сначала закрой')
  calc.locator('.win-button.close').click()
  # Screenshot before restore; only synthetic fixtures.
  if os.environ.get('RECOVERY_SHOT'):p.screenshot(path=os.environ['RECOVERY_SHOT'])
  p.once('dialog',lambda dialog:dialog.accept())
  with p.expect_navigation(wait_until='domcontentloaded'):detail.get_by_role('button',name='Восстановить выбранное').click()
  p.locator('.desktop-icon[data-repo="@recovery"]').wait_for()
  assert p.evaluate("JSON.parse(localStorage.getItem('mil1n-documents-v1')).items[0].title")=='Локальный демодокумент'
  assert p.evaluate("localStorage.getItem('mil1n-vault-v1')")=='sentinel-not-exported'
  if not p.locator('.app-window[data-repo="@recovery"]').count():
   p.locator('#app-menu').click();p.locator('#library-search').fill('Recovery');p.locator('#library-search').press('Enter')
  expect(p.locator('.nexus-recovery-row')).to_have_count(2)
  assert 'До восстановления' in p.locator('.nexus-recovery-list').inner_text()
  assert not errors,errors
  c.close()
  m=b.new_context(viewport={'width':390,'height':844},locale='en-US',service_workers='block')
  m.add_init_script("localStorage.setItem('mil1n-os:language','en')")
  m.route('**/*',lambda route:route.continue_() if route.request.url.startswith(base+'/') else route.abort())
  q=m.new_page();q.goto(base+'/desktop/#recovery')
  expect(q.locator('.app-window[data-repo="@recovery"] .nexus-recovery-hero')).to_be_visible()
  assert q.evaluate("document.documentElement.scrollWidth")<=390
  assert 'New recovery point' in q.locator('.app-window[data-repo="@recovery"]').inner_text()
  m.close();b.close()
  print('NEXUS Recovery: actual desktop point/export/invalid import/selective restore/rollback, open-window block and mobile EN PASS')
finally:server.shutdown()
