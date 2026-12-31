"""Private market summary import: actual OS desktop, synthetic data and no outside network."""
import os,json,time
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from threading import Thread
from functools import partial
from datetime import datetime,timezone,timedelta
from playwright.sync_api import sync_playwright,expect
ROOT=Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*a): pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=ROOT));Thread(target=server.serve_forever,daemon=True).start();base=f'http://127.0.0.1:{server.server_port}'
now=datetime.now(timezone.utc)
sample=dict(schema='mil1n-market-summary-v1',region='RU',createdAt=now.isoformat(),sourceAt=(now-timedelta(minutes=2)).isoformat(),freshVariants=63,catalogVariants=120,qualifiedLots=7,bestScenarioProfit=835000)
key='mil1n-desktop:market-summary-v1:personal'
def file(obj):return {'name':'summary.json','mimeType':'application/json','buffer':json.dumps(obj).encode()}
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM','/tmp/chromium'),args=['--no-sandbox','--mute-audio'])
  for viewport in [{'width':1536,'height':864},{'width':390,'height':844}]:
   p=b.new_page(viewport=viewport,reduced_motion='reduce',service_workers='block')
   p.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base+'/') else r.abort())
   errs=[];p.on('pageerror',lambda e:errs.append(str(e)))
   p.goto(base+'/desktop/#widgets');panel=p.locator('.app-window[data-repo="@widgets"] .nwx-studio');panel.wait_for()
   panel.locator('.nwx-editor-row[data-widget=market] input[type=checkbox]').check()
   preview=panel.locator('.nwx-preview [data-widget=market]')
   expect(preview).to_contain_text('Выгрузи сводку')
   preview.locator('input[type=file]').set_input_files(file(sample))
   expect(preview).to_contain_text('подходящих лотов')
   assert p.evaluate("k=>JSON.parse(localStorage.getItem(k))",key)==sample
   preview.locator('input[type=file]').set_input_files(file(dict(sample,token='do-not-store')))
   assert p.evaluate("k=>JSON.parse(localStorage.getItem(k))",key)==sample
   assert p.locator('#widget-stack [data-widget=market]').count()==1
   if viewport['width']>1000:p.screenshot(path='/tmp/intel-os-widget.png')
   p.reload();panel.wait_for();expect(preview).to_contain_text('Сценарная прибыль')
   assert p.evaluate("k=>JSON.parse(localStorage.getItem(k))",key)==sample
   panel.locator('..').locator('..').count()
   p.once('dialog',lambda d:d.accept());preview.get_by_role('button',name='Удалить локальную сводку').click()
   assert p.evaluate("k=>localStorage.getItem(k)",key)==None
   expect(preview).to_contain_text('Выгрузи сводку')
   assert not errs,errs
   assert p.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
   print('Market widget',viewport,'PASS',flush=True)
   p.close()
  b.close()
finally: server.shutdown()
