"""Browser acceptance for Planner, offline/loopback only."""
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from threading import Thread
from functools import partial
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright,expect
import os,json
root=Path(__file__).resolve().parents[1]
class Handler(SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
s=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=root));Thread(target=s.serve_forever,daemon=True).start();base=f'http://127.0.0.1:{s.server_port}/'
shots=Path(os.environ.get('PLANNER_SHOTS','/tmp/nexus-planner-shots'));shots.mkdir(parents=True,exist_ok=True)
with TemporaryDirectory() as td,sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox'])
 c=b.new_context(viewport={'width':1536,'height':864},accept_downloads=True);c.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base) else r.abort())
 p=c.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
 p.goto(base+'apps/planner/');expect(p.locator('#grid .cell')).to_have_count(42)
 day=p.evaluate('new Date().toLocaleDateString("sv-SE")')
 for title,kind,start,duration in [('Планирование релиза','block','09:00','90'),('Проверить сборку','task','12:00',''),('Обзор NEXUS','event','15:00','45')]:
  p.locator('#new').click();p.locator('#title').fill(title);p.locator('#kind').select_option(kind);p.locator('#start').fill(start)
  if duration:p.locator('#duration').fill(duration)
  p.locator('#category').select_option('work');p.locator('#form button[type=submit]').click();expect(p.locator('#editor')).not_to_be_visible()
 expect(p.locator('#timeline')).to_contain_text('Планирование релиза')
 p.get_by_role('button',name='Выполнено Проверить сборку').click()
 p.reload();expect(p.locator('#timeline .done')).to_have_count(1)
 p.evaluate("""d=>{localStorage.setItem('todo.v4.local',JSON.stringify({tasks:[{id:'one',title:'Дедлайн Task Studio',deadline:d,time:'17:00',completed:false}],studio:{blocks:[]}}));localStorage.setItem('better-state-v3',JSON.stringify({data:{version:4,habits:[{title:'Чтение',schedule:{type:'daily',startDate:d},entries:[{date:d,completed:true}]}]}}))}""",day)
 before=p.evaluate("localStorage.getItem('todo.v4.local')")
 expect(p.locator('#timeline')).not_to_contain_text('Дедлайн Task Studio')
 p.locator('#todo').check();p.locator('#habits').check();expect(p.locator('#timeline')).to_contain_text('Дедлайн Task Studio');expect(p.locator('#timeline')).to_contain_text('Чтение')
 assert p.evaluate("localStorage.getItem('todo.v4.local')")==before
 p.screenshot(path=str(shots/'planner-month.png'))
 p.locator('#week').click();expect(p.locator('#grid .cell')).to_have_count(7);p.screenshot(path=str(shots/'planner-week.png'))
 p.locator('#agenda').click();expect(p.locator('#grid .cell')).to_have_count(7)
 with p.expect_download() as dl:p.locator('#export').click()
 data=json.loads(Path(dl.value.path()).read_text());assert len(data['items'])==3;assert 'Чтение' not in str(data)
 with p.expect_download() as dl:p.locator('#ics').click()
 assert 'BEGIN:VEVENT' in Path(dl.value.path()).read_text();assert 'Дедлайн Task Studio' not in Path(dl.value.path()).read_text()
 file=Path(td)/'backup.json';file.write_text(json.dumps({**data,'items':[dict(data['items'][0],id='extra',title='Imported')]}))
 p.locator('#import').set_input_files(file);expect(p.locator('#timeline')).to_contain_text('Imported')
 saved=p.evaluate("localStorage.getItem('mil1n-planner-v1')")
 file.write_text(json.dumps({**data,'items':[dict(data['items'][0],title='Conflict')]}))
 p.locator('#import').set_input_files(file);expect(p.locator('#status')).to_contain_text('Импорт отклонён');assert p.evaluate("localStorage.getItem('mil1n-planner-v1')")==saved
 p.evaluate("""()=>{const v=JSON.parse(localStorage.getItem('mil1n-planner-v1'));v.items[0].title='External edit';localStorage.setItem('mil1n-planner-v1',JSON.stringify(v))}""")
 p.locator('#new').click();p.locator('#title').fill('Stale addition');p.locator('#form button[type=submit]').click();expect(p.locator('#formStatus')).to_contain_text('другой вкладке');p.locator('#cancel').click()
 p.reload();expect(p.locator('#timeline')).to_contain_text('External edit')
 p.set_viewport_size({'width':390,'height':844});p.locator('#lang').click();expect(p.locator('h1')).to_have_text('Make time for what matters.');assert p.evaluate('document.documentElement.scrollWidth <= innerWidth');p.screenshot(path=str(shots/'planner-mobile.png'),full_page=True)
 p.evaluate("localStorage.setItem('mil1n-planner-v1','broken-data')");p.reload();expect(p.locator('#status')).to_contain_text('повреждены');assert p.evaluate("localStorage.getItem('mil1n-planner-v1')")=='broken-data'
 assert not errors,errors
 b.close()
s.shutdown()
print('Planner browser: PASS')
