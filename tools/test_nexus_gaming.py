"""Gaming Hub test through the actual OS desktop. Network disabled except fixture origin."""
import json, os
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from threading import Thread
from functools import partial
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*a): pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=ROOT));Thread(target=server.serve_forever,daemon=True).start();base=f'http://127.0.0.1:{server.server_port}'
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM','/tmp/chromium' if Path('/tmp/chromium').exists() else '/usr/bin/chromium'),args=['--no-sandbox','--mute-audio'])
  for viewport in [{'width':1536,'height':864},{'width':390,'height':844}]:
   p=b.new_page(viewport=viewport,service_workers='block',reduced_motion='reduce')
   p.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base+'/') else r.abort())
   errs=[];p.on('pageerror',lambda e:errs.append(str(e)))
   p.goto(base+'/desktop/');p.locator('.desktop-icon[data-repo="Calculator"]').wait_for()
   p.locator('#dock-game').click()
   hub=p.locator('.app-window[data-repo="@games"]')
   hub.locator('.nexus-gaming').wait_for()
   assert hub.locator('.ng-card').count()>=8
   assert 'Нет данных' in hub.locator('.ng-overview').inner_text()
   assert hub.locator('.ng-history').count()==0
   fixture={'neon2':{'games':3,'time':123000,'best':120,'history':[10,120],'badges':['test'],'name':'PRIVATE NAME'},'neotac-v2':{'stats':{'wins':1,'losses':2,'draws':1},'history':[{'winner':'X','player':'X','at':1700000000000,'duration':22,'onlineId':'SECRET ROOM'}],'achievements':['test']},'vector-null:save:primary':{'stats':{'runs':2,'wins':1,'playTimeSeconds':90},'progression':{'runHistory':[{'victory':True,'duration':90,'score':200,'at':'2026-01-01T10:00:00Z'}]},'achievements':['test']},'mil1n-desktop:launches':{'Snake-Game':9}}
   p.evaluate('fixture=>{for(const [k,v] of Object.entries(fixture))localStorage.setItem(k,JSON.stringify(v))}',fixture)
   p.reload();p.locator('.desktop-icon[data-repo="Calculator"]').wait_for();p.locator('#dock-game').click();hub.locator('.nexus-gaming').wait_for()
   snake=hub.locator('.ng-card[data-repo="Snake-Game"]')
   assert '2 мин 3 с' in snake.inner_text(),snake.inner_text()
   assert '9' in snake.locator('.ng-metrics').inner_text()
   assert 'PRIVATE NAME' not in hub.inner_text() and 'SECRET ROOM' not in hub.inner_text()
   assert hub.locator('.ng-card[data-repo="3D-Game-Vector"]').locator('.ng-history').count()==1
   search=hub.locator('.ng-search');search.fill('Snake')
   assert hub.locator('.ng-card').count()==1
   # Periodic refresh must not clear filter, focus or collapse opened history.
   snake.locator('summary').click();search.focus();p.wait_for_timeout(5500)
   assert search.input_value()=='Snake' and snake.locator('details').evaluate('el=>el.open')
   assert search.evaluate('el=>document.activeElement===el')
   search.fill('');hub.locator('.ng-select').first.select_option('progress');assert hub.locator('.ng-card').count()==3
   hub.locator('.ng-select').first.select_option('all')
   hub.get_by_role('button',name='Достижения',exact=True).click();assert hub.locator('.ng-award').count()==8
   hub.get_by_role('button',name='Windows / Steam',exact=True).click()
   assert hub.locator('a[href="https://github.com/Mil1n/Steam-Achievement-Manager/releases/tag/gaming-studio-v2.0.0"]').count()==1
   assert hub.locator('a[href="https://github.com/Mil1n/Win11Tweaker/releases/tag/windows-studio-v1.0.1"]').count()==1
   hub.get_by_role('button',name='Библиотека',exact=True).click()
   # Genuine capture of actual OS UI; synthetic saved-game fixture disclosed.
   if os.environ.get('GAMING_SCREENSHOTS'):
    if viewport['width']>750:
     hub.locator('.max-control').click()
    p.screenshot(path=f'/tmp/nexus-gaming-{viewport["width"]}.png')
   assert p.evaluate('JSON.parse(localStorage.getItem("neon2")).name')=='PRIVATE NAME'
   assert hub.evaluate('e=>e.scrollWidth<=e.clientWidth+1')
   assert p.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
   # Clear minimal test-only profile before launching Snake itself.
   p.evaluate("localStorage.removeItem('neon2')")
   hub.locator('.ng-card[data-repo="Snake-Game"] button').click()
   p.locator('.app-window[data-repo="Snake-Game"] iframe').wait_for()
   assert p.evaluate('JSON.parse(localStorage.getItem("mil1n-desktop:launches"))["Snake-Game"]')==10
   p.wait_for_timeout(700)
   assert not errs,errs
   print('Gaming Hub',viewport,'PASS',flush=True)
   p.close()
  b.close()
finally: server.shutdown()
