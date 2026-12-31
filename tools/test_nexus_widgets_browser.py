"""Widget Studio integration through real desktop icons; external network blocked."""
import os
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
  for viewport in [{'width':1536,'height':864},{'width':1280,'height':720},{'width':390,'height':844}]:
   p=b.new_page(viewport=viewport,service_workers='block',reduced_motion='reduce')
   p.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base+'/') else r.abort())
   errs=[];p.on('pageerror',lambda e:errs.append(str(e)))
   p.add_init_script("""localStorage.setItem('weatherPulseRecent',JSON.stringify([{name:'Test City',latitude:12,longitude:34}]));localStorage.setItem('weatherPulseForecast:Test City|12|34',JSON.stringify({savedAt:Date.now()-60000,weather:{current:{temperature_2m:14}}}));""")
   p.goto(base+'/desktop/');p.locator('.desktop-icon[data-repo="@widgets"]').wait_for()
   def launch():
    p.locator('.desktop-icon[data-repo="@widgets"]').click()
    p.locator('.app-window[data-repo="@widgets"]:not(.space-hidden) .nwx-studio').wait_for()
    return p.locator('.app-window[data-repo="@widgets"]:not(.space-hidden)')
   panel=launch()
   assert panel.locator('.nwx-editor-row input:checked').count()==0
   for name in ['clock','calendar','weather','notes','radio']:
    panel.locator(f'.nwx-editor-row[data-widget="{name}"] input').check()
   panel.locator('.nwx-editor-row[data-widget=calendar] select').select_option('large')
   panel.locator('.nwx-editor-row[data-widget=weather] button[data-control=up]').click()
   assert panel.locator('.nwx-editor-row').nth(1).get_attribute('data-widget')=='weather'
   if viewport['width']>=1280:
    panel.locator('.nwx-editor-row[data-widget=radio] .nwx-grip').drag_to(panel.locator('.nwx-editor-row[data-widget=notes]'))
    assert panel.locator('.nwx-editor-row').nth(4).get_attribute('data-widget')=='radio'
   assert '14 °C' in panel.locator('.nwx-preview [data-widget=weather]').inner_text()
   panel.locator('.nwx-preview .nwx-note').fill('Local note <safe>')
   assert p.locator('#widget-stack .nwx-note').input_value()=='Local note <safe>'
   assert p.locator('#widget-stack .nwx-card').count()==5
   panel.locator('.nwx-studio > .nwx-switch input').uncheck()
   assert p.locator('#widget-stack .welcome').evaluate("(x)=>x.classList.contains('nwx-legacy-off')")
   if os.environ.get('WIDGET_SCREENSHOTS'):
    p.screenshot(path=f'/tmp/nexus-widgets-panel-{viewport["width"]}.png')
   panel.locator('.close').click()
   if os.environ.get('WIDGET_SCREENSHOTS') and viewport['width']>=1500:p.screenshot(path='/tmp/nexus-widgets-desktop.png')
   p.reload();p.locator('.desktop-icon[data-repo="@widgets"]').wait_for();panel=launch()
   assert panel.locator('.nwx-preview .nwx-note').input_value()=='Local note <safe>'
   panel.locator('.close').click()
   p.locator('#spaces-open').click()
   p.locator('.space-card').filter(has_text='Учёба').get_by_role('button',name='Открыть').click()
   p.wait_for_function("document.querySelector('#space-name').textContent==='Учёба'")
   assert p.locator('#widget-stack .nwx-card').count()==0
   p.locator('#spaces-open').click();p.locator('.space-card').filter(has_text='Личный').get_by_role('button',name='Открыть').click()
   p.wait_for_function("document.querySelector('#space-name').textContent==='Личный'")
   assert p.locator('#widget-stack .nwx-card').count()==5
   assert not errs,errs
   assert p.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
   print('Widget Studio:',viewport,'PASS',flush=True)
   p.close()
  b.close()
finally: server.shutdown()
