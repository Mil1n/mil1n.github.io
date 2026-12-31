"""Actual desktop UI scenario test, synthetic local reminders, controllable civil clock."""
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from threading import Thread
from playwright.sync_api import sync_playwright,expect
import os,json
ROOT=Path(__file__).resolve().parents[1]
class Handler(SimpleHTTPRequestHandler):
 def log_message(self,*_): pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=ROOT));Thread(target=server.serve_forever,daemon=True).start()
BASE=f'http://127.0.0.1:{server.server_port}'
KEY='mil1n-desktop:atlas-automation-v1'
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox','--mute-audio'])
  ctx=browser.new_context(viewport={'width':1536,'height':900},service_workers='block',reduced_motion='reduce')
  ctx.add_init_script("""(()=>{const RealDate=Date;window.__atlasTestTime=new RealDate(2026,11,28,8,59,56).getTime();class TestDate extends RealDate{constructor(...a){super(...(a.length?a:[window.__atlasTestTime]))}static now(){return window.__atlasTestTime}}window.Date=TestDate})();""")
  errors=[];blocked=[]
  def setup(p):
   p.on('pageerror',lambda e: errors.append(str(e)))
   p.on('dialog',lambda d:d.accept())
   p.route('**/*',lambda route:route.continue_() if route.request.url.startswith(BASE+'/') else (blocked.append(route.request.url),route.abort()))
   p.goto(BASE+'/desktop/')
  p=ctx.new_page();setup(p)
  p.locator('#app-menu').click();p.locator('#library-search').fill('Automation Studio');p.locator('#library-search').press('Enter')
  w=p.locator('.app-window[data-repo="@automation"]');expect(w.locator('.atlas-auto-banner')).to_be_visible(timeout=20000)
  w.locator('.max-control').click()
  w.get_by_role('button',name='＋ Создать сценарий').click();editor=w.locator('.atlas-auto-editor')
  editor.get_by_role('textbox',name='Название сценария').fill('Утренняя работа')
  editor.get_by_role('combobox',name='Цель действия 1').select_option('MIL1N-Documents')
  editor.get_by_role('button',name='＋ Добавить действие').click();editor.get_by_role('textbox',name='Текст напоминания').fill('Написать новую страницу')
  editor.get_by_role('checkbox',name='Включить будущее расписание').check()
  editor.get_by_label('Локальное время').fill('09:00')
  if os.environ.get('ATLAS_AUTOMATION_EDITOR_SHOT'):p.screenshot(path=os.environ['ATLAS_AUTOMATION_EDITOR_SHOT'])
  editor.get_by_role('button',name='Проверить и сохранить').click()
  expect(w.locator('.atlas-auto-rule')).to_have_count(1)
  data=p.evaluate(f'JSON.parse(localStorage.getItem("{KEY}"))');assert data['rules'][0]['schedule']['enabled'] is True
  w.get_by_role('button',name='Проверить и запустить').click();expect(p.locator('.app-window[data-repo="MIL1N-Documents"]')).to_be_visible(timeout=20000)
  p.wait_for_function(f'JSON.parse(localStorage.getItem("{KEY}")).history[0]?.status==="complete"')
  assert p.evaluate("JSON.parse(localStorage.getItem('mil1n-desktop:notices-v1')).some(n=>n.detail==='Написать новую страницу')")
  p.locator('.app-window[data-repo="MIL1N-Documents"] .win-button.close').click()
  if os.environ.get('ATLAS_AUTOMATION_RUN_SHOT'):p.screenshot(path=os.environ['ATLAS_AUTOMATION_RUN_SHOT'])
  # Another tab sees local state, but no catch-up on startup. Deliberately
  # simulate two concurrently visible tabs to verify cross-tab claim locking.
  q=ctx.new_page();setup(q)
  for tab in [p,q]:
   tab.evaluate("Object.defineProperty(document,'visibilityState',{get:()=> 'visible'});document.hasFocus=()=>true")
  p.wait_for_timeout(5000)
  for tab in [p,q]:tab.evaluate('window.__atlasTestTime+=6000')
  p.wait_for_timeout(6000)
  actual=p.evaluate(f'JSON.parse(localStorage.getItem("{KEY}"))');scheduled=[h for h in actual['history'] if h['source']=='scheduled']
  assert len(scheduled)==1 and scheduled[0]['status']=='complete',actual
  assert p.evaluate("JSON.parse(localStorage.getItem('mil1n-desktop:notices-v1')).filter(n=>n.detail==='Написать новую страницу').length")==2
  # Refresh both tabs in an already claimed minute; no repeated effect.
  p.reload();p.evaluate('window.__atlasTestTime+=6000');p.wait_for_timeout(4200)
  assert len(p.evaluate(f'JSON.parse(localStorage.getItem("{KEY}")).history'))==2
  p.locator('#app-menu').click();p.locator('#library-search').fill('Automation Studio');p.locator('#library-search').press('Enter')
  w=p.locator('.app-window[data-repo="@automation"]');expect(w.locator('.atlas-auto-banner')).to_be_visible(timeout=20000)
  w.get_by_role('button',name='Пауза всех сценариев').click();expect(w.get_by_role('button',name='Проверить и запустить')).to_be_disabled()
  assert p.evaluate(f'JSON.parse(localStorage.getItem("{KEY}")).paused')
  assert not errors,errors;assert not blocked,blocked
  print('PASS desktop scenario editor + explicit run, manual persisted history, one scheduled execution across two visible tabs, local reminders, global pause, no external traffic or page errors.',flush=True)
  browser.close()
finally:server.shutdown()
