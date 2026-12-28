"""Loopback-only desktop personalization regression. CHROMIUM=/tmp/chromium python tools/test_personalization.py."""
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from functools import partial
from threading import Thread
from playwright.sync_api import sync_playwright,expect
import os,json,base64,io
from PIL import Image
ROOT=Path(os.environ.get('PERSONAL_ROOT',Path(__file__).resolve().parents[1]))
SHOTS=os.environ.get('PERSONAL_SCREENSHOTS')
class Handler(SimpleHTTPRequestHandler):
 def log_message(self,*_):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=ROOT));Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}'
im=Image.new('RGB',(16,10),'#14509c');buf=io.BytesIO();im.save(buf,format='WEBP');custom='data:image/webp;base64,'+base64.b64encode(buf.getvalue()).decode()
OLD_POS={'Calculator':{'x':330,'y':16}}
OLD_PINS=['Calculator','Chat-Bot']
OLD={'current':'personal','spaces':[
 {'id':'personal','name':'Личный','wallpaper':'aurora','shortcuts':None,'pins':OLD_PINS,'positions':OLD_POS,'sessions':[],'layout':'manual'},
 {'id':'study','name':'Учёба','wallpaper':'mono','shortcuts':['Calculator'],'pins':['Calculator'],'sessions':[]}]}
APPEARANCE={'accent':'blue','motion':False,'wall':{'personal':custom,'study':custom},'existingField':'untouched'}
def shot(page,name):
 if SHOTS:
  Path(SHOTS).mkdir(parents=True,exist_ok=True)
  page.screenshot(path=str(Path(SHOTS)/(name+'.png')))
def open_settings(page):
 page.locator('#dock-settings').click()
 return page.locator('.app-window[data-repo="@settings"]')
def prefs(page):return page.evaluate("JSON.parse(localStorage.getItem('mil1n-desktop:appearance-v1'))")
def spaces(page):return page.evaluate("JSON.parse(localStorage.getItem('mil1n-desktop:spaces-v1'))")['spaces']
def active_space(page):return next(x for x in spaces(page) if x['id']=='personal')
try:
 with sync_playwright() as p:
  b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM') or None,headless=True,args=['--no-sandbox','--mute-audio'])
  for width,height,lang in [(1536,900,'ru'),(390,844,'en')]:
   context=b.new_context(viewport={'width':width,'height':height},locale='ru-RU' if lang=='ru' else 'en-US',service_workers='block',reduced_motion='reduce')
   context.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base+'/') or r.request.url.startswith('data:') else r.abort())
   page=context.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
   page.add_init_script(f"""if(!localStorage.getItem('personalization-test')){{localStorage.setItem('personalization-test','1');localStorage.setItem('mil1n-desktop:spaces-v1',JSON.stringify({json.dumps(OLD)}));localStorage.setItem('mil1n-desktop:appearance-v1',JSON.stringify({json.dumps(APPEARANCE)}));localStorage.setItem('mil1n-os:language','{lang}');localStorage.setItem('unrelated','keep')}}""")
   page.goto(base+'/desktop/');page.locator('.desktop-icon[data-repo="Calculator"]').wait_for()
   assert page.locator('body').evaluate("(x)=>x.style.getPropertyValue('--custom-wall')").startswith('url(')
   settings=open_settings(page);expect(settings.locator('.personal-gallery .wall-choice')).to_have_count(12)
   assert active_space(page)['positions']==OLD_POS
   assert prefs(page)['wall']['personal']==custom
   assert prefs(page)['accent']=='blue'
   settings.locator('[data-wall="cosmic"]').click()
   assert page.locator('body').get_attribute('data-wallpaper')=='cosmic'
   assert page.locator('body').evaluate("(x)=>x.style.getPropertyValue('--custom-wall')")=='none'
   assert prefs(page)['wall']['personal']==custom and prefs(page)['wall']['study']==custom
   assert prefs(page)['existingField']=='untouched'
   assert settings.locator('[data-wall="cosmic"]').get_attribute('aria-pressed')=='true'
   shot(page,f'gallery-{width}')
   settings.get_by_role('button',name='Показать сохранённое изображение' if lang=='ru' else 'Use saved custom image',exact=True).click()
   assert page.locator('body').evaluate("(x)=>x.style.getPropertyValue('--custom-wall')").startswith('url(')
   settings.locator('[data-wall="alpine"]').click()
   # Per-workspace dim, watermark. Shared accent/dock/density.
   shade=settings.locator('input[type=range]')
   shade.fill('35')
   assert prefs(page)['surface']['personal']['dim']==35
   settings.get_by_text('Показывать логотип MIL1N на обоях' if lang=='ru' else 'Show MIL1N wallpaper logo',exact=True).click()
   assert page.locator('body').evaluate("(x)=>x.classList.contains('hide-wall-mark')")
   settings.locator('.personal-option-row').nth(0).get_by_role('button',name='Компактно' if lang=='ru' else 'Compact',exact=True).click()
   settings.locator('.personal-option-row').nth(1).get_by_role('button',name='Компактный' if lang=='ru' else 'Compact',exact=True).click()
   settings.get_by_text('Эффекты прозрачности и размытия' if lang=='ru' else 'Transparency and blur effects',exact=True).click()
   assert prefs(page)['display']=={'density':'compact','dock':'compact','effects':False}
   assert page.locator('body').get_attribute('data-dock-size')=='compact'
   assert page.locator('body').evaluate("(x)=>x.classList.contains('reduce-effects')")
   # Backup clean roundtrip retains new metadata and original wallpaper.
   clean=page.evaluate("async()=>validateBackup('mil1n-desktop:appearance-v1',JSON.parse(localStorage.getItem('mil1n-desktop:appearance-v1')))")
   assert clean['wall']['personal']==custom and clean['surface']['personal']['dim']==35 and clean['display']['dock']=='compact'
   assert active_space(page)['positions']==OLD_POS and active_space(page)['pins']==OLD_PINS
   # Targeted reset requires confirmation; cancellation keeps changes.
   page.once('dialog',lambda d:d.dismiss())
   settings.get_by_role('button',name='Сбросить только оформление текущего пространства' if lang=='ru' else 'Reset only this workspace appearance',exact=True).click()
   assert prefs(page)['surface']['personal']['dim']==35
   # Gallery selection applies immediately on desktop. Close settings without losing data.
   settings.locator('.close').click()
   shot(page,f'alpine-{width}')
   page.reload();page.locator('.desktop-icon[data-repo="Calculator"]').wait_for()
   assert page.locator('body').get_attribute('data-wallpaper')=='alpine'
   assert page.locator('body').get_attribute('data-icon-density')=='compact'
   assert active_space(page)['positions']==OLD_POS
   assert page.evaluate("localStorage.getItem('unrelated')")=='keep'
   page.locator('#spaces-open').click()
   page.locator('.space-card').filter(has_text='Учёба' if lang=='ru' else 'Study').locator('.btn-secondary').first.click()
   assert page.locator('body').get_attribute('data-wallpaper')=='mono'
   assert page.locator('body').evaluate("(x)=>x.style.getPropertyValue('--custom-wall')").startswith('url(')
   assert page.locator('body').evaluate("(x)=>x.style.getPropertyValue('--wall-dim')")=='0'
   # Accept a targeted reset in Personal: its custom file and Study remain.
   page.evaluate("()=>switchSpace('personal')")
   settings=open_settings(page)
   page.once('dialog',lambda d:d.accept())
   settings.get_by_role('button',name='Сбросить только оформление текущего пространства' if lang=='ru' else 'Reset only this workspace appearance',exact=True).click()
   assert page.locator('body').get_attribute('data-wallpaper')=='aurora'
   assert prefs(page)['wall']['personal']==custom and prefs(page)['wall']['study']==custom
   assert 'personal' not in prefs(page)['surface']
   assert active_space(page)['positions']==OLD_POS and active_space(page)['pins']==OLD_PINS
   assert prefs(page)['display']['dock']=='compact' and prefs(page)['accent']=='blue'
   # Real custom upload, replacing only this workspace with explicit confirmation.
   png=io.BytesIO();Image.new('RGB',(32,20),'#a34f51').save(png,format='PNG')
   page.once('dialog',lambda d:d.accept())
   settings.locator('input[type=file]').set_input_files({'name':'test.png','mimeType':'image/png','buffer':png.getvalue()})
   expect(settings.locator('.personal-preview-caption strong')).to_have_text('Собственное изображение' if lang=='ru' else 'Custom image')
   assert prefs(page)['wall']['personal']!=custom and prefs(page)['wall']['study']==custom
   assert errors==[],errors
   print(width,lang,'old state, custom retention, wallpaper select/preview, dim/logo, display, backup, reload, per-space isolation PASS')
   context.close()
  # Fresh grouped desktop with new wallpaper; defaults remain grouped and normal.
  context=b.new_context(viewport={'width':1536,'height':900},locale='ru-RU',service_workers='block',reduced_motion='reduce')
  context.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base+'/') else r.abort())
  page=context.new_page();page.goto(base+'/desktop/');page.locator('.shortcut-group[data-category=games]').wait_for()
  assert page.locator('body').get_attribute('data-icon-density')=='normal'
  settings=open_settings(page);settings.locator('[data-wall="cosmic"]').click()
  settings.locator('.personal-gallery').evaluate("e=>e.scrollIntoView({block:'center'})")
  shot(page,'gallery-grouped-1536')
  settings.locator('.close').click();shot(page,'cosmic-grouped-1536')
  assert page.locator('.shortcut-group[data-category=games]').is_visible()
  context.close()
  b.close()
finally:server.shutdown()
