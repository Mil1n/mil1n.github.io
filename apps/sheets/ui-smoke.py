"""Local end-to-end browser test with synthetic data only. Requires openpyxl & Playwright."""
from functools import partial
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from threading import Thread
from pathlib import Path
from tempfile import TemporaryDirectory
import os,json
from openpyxl import Workbook,load_workbook
from playwright.sync_api import sync_playwright,expect
ROOT=Path(__file__).parent.resolve()
class Handler(SimpleHTTPRequestHandler):
 def log_message(self,*_):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=ROOT));Thread(target=server.serve_forever,daemon=True).start()
BASE=f'http://127.0.0.1:{server.server_port}'
def cell(page,addr,value):
 x=page.locator(f'#grid input[data-key="{addr}"]');x.fill(value);x.press('Enter');return x
def download(page,id,path):
 with page.expect_download() as e:page.locator(id).click()
 e.value.save_as(path)
def shot(page,name):
 d=os.environ.get('SHOTS')
 if d:Path(d).mkdir(exist_ok=True,parents=True);page.screenshot(path=str(Path(d)/name))
def replace(page,filename):
 page.locator('#import').set_input_files(str(filename));expect(page.locator('#preview')).to_be_visible(timeout=20000);assert page.locator('#confirm').is_disabled();page.locator('#confirm-check').check();page.locator('#confirm').click();expect(page.locator('#preview')).to_be_hidden()
try:
 with TemporaryDirectory() as td,sync_playwright() as pw:
  td=Path(td);fixture=td/'synthetic.xlsx';b=Workbook();s=b.active;s['A1']='Safe synthetic';s['B1']=7;s['C1']='=1+2';b.create_sheet('ignored');b.save(fixture)
  browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox','--mute-audio'])
  for w,h in [(1536,730),(390,844)]:
   page=browser.new_page(viewport={'width':w,'height':h},accept_downloads=True,service_workers='block',reduced_motion='reduce')
   errors=[];blocked=[];page.on('pageerror',lambda e: errors.append(str(e)));page.on('dialog',lambda d:d.accept())
   page.route('**/*',lambda r:r.continue_() if r.request.url.startswith(BASE+'/') else (blocked.append(r.request.url),r.abort()))
   page.goto(BASE+'/');expect(page.locator('#grid input')).to_have_count(240)
   cell(page,'A1','Demo (synthetic)');cell(page,'B1','7');cell(page,'B2','5');cell(page,'C1','=SUM(B1:B2)');expect(page.locator('#grid input[data-key=C1]')).to_have_value('12')
   page.locator('#chart-column').select_option('1');expect(page.locator('#chart-summary')).to_contain_text('12')
   page.locator('#table-wrap').evaluate('e=>{e.scrollTop=0;e.scrollLeft=0}');page.evaluate('scrollTo(0,0)');shot(page,f'sheets-demo-{w}.png')
   page.reload();expect(page.locator('#grid input[data-key=C1]')).to_have_value('12')
   xlsx=td/f'export-{w}.xlsx';download(page,'#xlsx',xlsx);out=load_workbook(xlsx);assert out.active['C1'].value=='=SUM(B1:B2)'
   csv=td/f'export-{w}.csv';download(page,'#csv',csv);assert 'Demo (synthetic),7,12' in csv.read_text(encoding='utf-8-sig')
   backup=td/f'backup-{w}.json';download(page,'#backup',backup);assert json.loads(backup.read_text())['cells']['C1']=='=SUM(B1:B2)'
   # A genuine XLSX from another application, formula must become inert literal.
   replace(page,fixture);expect(page.locator('#grid input[data-key=A1]')).to_have_value('Safe synthetic');expect(page.locator('#grid input[data-key=B1]')).to_have_value('7');expect(page.locator('#grid input[data-key=C1]')).to_have_value('=1+2')
   page.locator('#grid input[data-key=C1]').focus();expect(page.locator('#grid input[data-key=C1]')).to_have_value("'=1+2")
   replace(page,backup);expect(page.locator('#grid input[data-key=C1]')).to_have_value('12')
   replace(page,csv);expect(page.locator('#grid input[data-key=C1]')).to_have_value('12')
   page.locator('#template').click();expect(page.locator('#grid input[data-key=I2]')).to_have_value('')
   page.locator('#table-wrap').evaluate('e=>{e.scrollTop=0;e.scrollLeft=0}');page.evaluate('scrollTo(0,0)');shot(page,f'sheets-template-{w}.png')
   cell(page,'I2','100');cell(page,'B2','8');cell(page,'C2','16.5');cell(page,'D2','0.5');expect(page.locator('#grid input[data-key=G2]')).to_have_value('800')
   page.locator('#lang').click();expect(page.locator('html')).to_have_attribute('lang','en')
   assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1');assert not errors,errors;assert not blocked,blocked
   print(f'{w}x{h}: grid/formulas/chart, actual XLSX export+external import, JSON+CSV, generic hours template and RU/EN PASS',flush=True);page.close()
  browser.close()
finally:server.shutdown()
