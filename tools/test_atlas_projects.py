"""Actual desktop, isolated browser and synthetic project/Drive fixtures only."""
import os,json
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from threading import Thread
from functools import partial
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright,expect
ROOT=Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*a): pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=ROOT));Thread(target=server.serve_forever,daemon=True).start();base=f'http://127.0.0.1:{server.server_port}'
key='mil1n-desktop:atlas-projects-v1'
shots=Path(os.environ.get('ATLAS_PROJECT_SHOTS','/tmp/atlas-project-shots'));shots.mkdir(parents=True,exist_ok=True)
try:
 with TemporaryDirectory() as td,sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM','/tmp/chromium'),args=['--no-sandbox','--mute-audio'])
  c=b.new_context(viewport={'width':1536,'height':864},accept_downloads=True,service_workers='block',reduced_motion='reduce')
  p=c.new_page();p.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base+'/') else r.abort())
  errs=[];p.on('pageerror',lambda e:errs.append(str(e)))
  p.goto(base+'/desktop/');p.locator('.desktop-icon[data-repo="Calculator"]').wait_for()
  p.locator('.desktop-icon[data-repo="@projects"]').click();w=p.locator('.app-window[data-repo="@projects"]');w.locator('.atlas-projects').wait_for()
  w.locator('.max-control').click()
  w.locator('#atlas-project-new').fill('NEXUS 2027');w.get_by_role('button',name='＋ Создать',exact=True).click()
  w.locator('#atlas-project-notes').fill('План запуска новой версии MIL1N OS');w.locator('#atlas-project-deadline').fill('2027-01-15');w.get_by_role('button',name='Сохранить',exact=True).click()
  w.locator('[data-atlas-tab="tasks"]').click()
  w.locator('#atlas-project-task-title').fill('Подготовить релиз');w.locator('#atlas-project-task-deadline').fill('2027-01-10');w.get_by_role('button',name='＋ Добавить задачу',exact=True).click()
  w.locator('#atlas-project-task-title').fill('Проверить сборку');w.locator('#atlas-project-task-state').select_option('doing');w.get_by_role('button',name='＋ Добавить задачу',exact=True).click()
  w.get_by_role('button',name='✓',exact=True).first.click();expect(w.locator('.atlas-projects-metrics')).to_contain_text('1/2')
  w.locator('.window-body').evaluate('el=>el.scrollTop=0');p.screenshot(path=str(shots/'projects-tasks.png'))
  # Drive actual local API fixture, selected via UI without file bytes in project storage.
  file_id=p.evaluate("""async()=>{const f=new File(['demo'],'brief.txt',{type:'text/plain'});return (await Mil1nDriveV2.importFiles([f]))[0].id}""")
  w.locator('[data-atlas-tab="files"]').click();w.locator('#atlas-project-file-picker').select_option(file_id);w.get_by_role('button',name='＋ Связать файл').click()
  expect(w.locator('.atlas-project-row')).to_contain_text('brief.txt')
  record=p.evaluate('k=>JSON.parse(localStorage.getItem(k))',key);assert record['projects'][0]['files']==[{'id':file_id,'name':'brief.txt'}]
  w.get_by_role('button',name='Открыть ↗').click();drive=p.locator('.app-window[data-repo="@drive"]');expect(drive.locator('.drive2-detail')).to_contain_text('brief.txt')
  drive.locator('.window-controls .close').click()
  p.evaluate("""async id=>{const f=(await Mil1nDriveV2.list()).find(x=>x.id===id);await Mil1nDriveV2.trash(id,f.rev)}""",file_id)
  w.get_by_role('button',name='↻ Обновить').click();expect(w.locator('.atlas-project-row')).to_contain_text('Недоступен')
  w.locator('[data-atlas-tab="apps"]').click();w.locator('input[value="Calculator"]').check();w.locator('input[value="MIL1N-Planner"]').check();w.get_by_role('button',name='Сохранить приложения').click()
  assert p.locator('.app-window[data-repo="Calculator"]').count()==0
  p.evaluate("open(map.get('Calculator'))");calc=p.locator('.app-window[data-repo="Calculator"] iframe');calc.wait_for()
  p.evaluate("window.originalCalculator=document.querySelector('[data-repo=Calculator] iframe')")
  # Manager may be behind newly opened app; explicit focus on its dock item.
  p.evaluate("focus(win.get('@projects'))")
  w.locator('[data-atlas-tab="overview"]').click();w.locator('.window-body').evaluate('el=>el.scrollTop=0');p.screenshot(path=str(shots/'projects-overview.png'))
  with p.expect_download() as dl:w.get_by_role('button',name='↓ JSON').click()
  data=json.loads(Path(dl.value.path()).read_text());assert data['projects'][0]['files'][0]['id']==file_id
  file=Path(td)/'bad.json';file.write_text(json.dumps({**data,'projects':[dict(data['projects'][0],notes='conflict')]}));before=p.evaluate('k=>localStorage.getItem(k)',key)
  w.locator('#atlas-project-import').set_input_files(file);expect(w.locator('#atlas-project-status')).to_contain_text('Импорт отклонён');assert p.evaluate('k=>localStorage.getItem(k)',key)==before
  p.once('dialog',lambda d:d.dismiss());w.get_by_role('button',name='Запустить рабочий набор').click()
  assert p.locator('.app-window[data-repo="MIL1N-Planner"]').count()==0
  assert p.evaluate("!workspaceList.some(w=>w.name==='NEXUS 2027')")
  p.once('dialog',lambda d:d.accept());w.get_by_role('button',name='Запустить рабочий набор').click();expect(p.locator('#space-name')).to_have_text('NEXUS 2027')
  expect(p.locator('.app-window[data-repo="MIL1N-Planner"] iframe')).to_be_visible()
  assert p.evaluate("runtimeSpaces.get('personal').has('Calculator') && !win.has('Calculator') && win.has('MIL1N-Planner')")
  assert p.evaluate("document.querySelector('[data-repo=Calculator] iframe')===window.originalCalculator")
  assert p.locator('.app-window[data-repo="Calculator"]').count()==1
  assert p.locator('.desktop-icon[data-repo=Calculator]').count()==1
  assert p.locator('.app-window[data-repo="@projects"]').count()==1
  p.evaluate("minimize(win.get('MIL1N-Planner'))")
  p.locator('.desktop-icon[data-repo="@projects"]').click();nw=p.locator('.app-window[data-repo="@projects"]:not(.space-hidden)');expect(nw.locator('.atlas-projects')).to_be_visible()
  p.evaluate("""k=>{const data=JSON.parse(localStorage.getItem(k));data.projects[0].notes='External edit';localStorage.setItem(k,JSON.stringify(data))}""",key)
  nw.locator('#atlas-project-notes').fill('Stale edit');nw.get_by_role('button',name='Сохранить',exact=True).click();expect(nw.locator('#atlas-project-status')).to_contain_text('другой вкладке')
  nw.get_by_role('button',name='↻ Обновить').click();expect(nw.locator('#atlas-project-notes')).to_have_value('External edit')
  p.set_viewport_size({'width':390,'height':844});p.wait_for_timeout(300)
  assert nw.evaluate('el=>el.scrollWidth<=el.clientWidth+1');p.screenshot(path=str(shots/'projects-mobile.png'))
  assert p.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
  # OS-level language change rerenders Project Manager.
  p.evaluate("localStorage.setItem('mil1n-os:language','en')");p.reload();now=p.locator('.app-window[data-repo="@projects"]:not(.space-hidden)');expect(now.locator('.atlas-projects-hero')).to_contain_text('From idea to delivery.')
  assert not errs,errs
  b.close()
  print('Atlas Projects desktop integration PASS')
finally:server.shutdown()
