"""Loopback-only, RU desktop and EN mobile Theme Studio tests, no network requests."""
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from functools import partial
from threading import Thread
from playwright.sync_api import sync_playwright,expect
import os,json,base64,io
from PIL import Image
root=Path(__file__).resolve().parents[1]
class H(SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(H,directory=root));Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}'
im=Image.new('RGB',(16,10),'#14509c');buf=io.BytesIO();im.save(buf,format='WEBP');custom='data:image/webp;base64,'+base64.b64encode(buf.getvalue()).decode()
positions={'Calculator':{'x':330,'y':16}}
spaces={'current':'personal','spaces':[{'id':'personal','name':'Личный','wallpaper':'aurora','shortcuts':None,'pins':['Calculator'],'positions':positions,'sessions':[],'layout':'manual'},{'id':'study','name':'Учёба','wallpaper':'mono','shortcuts':['Calculator'],'pins':['Calculator'],'sessions':[]}]}
appearance={'accent':'blue','motion':False,'wall':{'personal':custom,'study':custom},'surface':{'study':{'dim':40,'mark':False}},'existingField':'untouched'}
def shot(page,name):
 path=os.environ.get('THEME_SCREENSHOTS')
 if path:
  Path(path).mkdir(parents=True,exist_ok=True)
  page.screenshot(path=str(Path(path)/(name+'.png')))
def read(page):return page.evaluate("JSON.parse(localStorage.getItem('mil1n-desktop:appearance-v1'))")
def spaces_now(page):return page.evaluate("JSON.parse(localStorage.getItem('mil1n-desktop:spaces-v1'))")['spaces']
def personal(page):return next(x for x in spaces_now(page) if x['id']=='personal')
def upload(page,studio,preset):
 with page.expect_file_chooser() as fc:studio.get_by_role('button',name='Импортировать тему JSON' if lang=='ru' else 'Import theme JSON').click()
 fc.value.set_files({'name':'test.json','mimeType':'application/json','buffer':json.dumps(preset).encode()})
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM','/tmp/chromium'),args=['--no-sandbox','--mute-audio'])
  for width,height,lang in [(1536,730,'ru'),(390,844,'en')]:
   ctx=b.new_context(viewport={'width':width,'height':height},locale='ru-RU' if lang=='ru' else 'en-US',service_workers='block',reduced_motion='reduce',accept_downloads=True)
   ctx.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base+'/') or r.request.url.startswith('data:') else r.abort())
   page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
   page.add_init_script(f"""if(!localStorage.getItem('theme-test')){{localStorage.setItem('theme-test','1');localStorage.setItem('mil1n-desktop:spaces-v1',JSON.stringify({json.dumps(spaces)}));localStorage.setItem('mil1n-desktop:appearance-v1',JSON.stringify({json.dumps(appearance)}));localStorage.setItem('mil1n-os:language','{lang}');localStorage.setItem('unrelated','remain')}}""")
   page.goto(base+'/desktop/');page.locator('.desktop-icon[data-repo="Calculator"]').wait_for()
   page.locator('#dock-settings').click();studio=page.locator('.theme-studio')
   expect(studio.locator('[data-theme-pack]')).to_have_count(6)
   prefs=read(page);studio.locator('[data-theme-pack="focus-grid"]').click()
   assert read(page)==prefs and personal(page)['wallpaper']=='aurora'
   assert page.locator('body').evaluate("(x)=>x.style.getPropertyValue('--custom-wall')").startswith('url(')
   expect(studio.locator('[data-theme-pack="focus-grid"]')).to_have_attribute('aria-pressed','true')
   shot(page,f'theme-store-{width}')
   with page.expect_download() as dl:studio.get_by_role('button',name='Скачать выбранную тему JSON' if lang=='ru' else 'Download selected theme JSON').click()
   data=json.loads(Path(dl.value.path()).read_text())
   assert data=={'format':'mil1n-theme-preset-1','name':'Focus Grid','wallpaper':'grid','accent':'mint','density':'compact','dock':'compact','effects':False,'dim':20,'mark':False}
   studio.get_by_role('button',name='Применить выбранную тему' if lang=='ru' else 'Apply selected theme').click()
   expect(studio.locator('[role=status]')).to_contain_text('Focus Grid')
   body=page.locator('body');assert body.get_attribute('data-wallpaper')=='grid' and body.get_attribute('data-icon-density')=='compact'
   p=read(page);assert p['wall']==appearance['wall'] and p['surface']['study']==appearance['surface']['study'] and p['motion']==False and p['existingField']=='untouched'
   assert p['surface']['personal']=={'dim':20,'mark':False} and p['display']=={'density':'compact','dock':'compact','effects':False}
   assert personal(page)['positions']==positions and personal(page)['pins']==['Calculator']
   assert body.evaluate("(x)=>x.style.getPropertyValue('--custom-wall')")=='none'
   for invalid in [dict(data,wallpaper='https://invalid.example/x'),dict(data,name='<script>'),dict(data,accent='constructor'),dict(data,unexpected='<svg/onload=alert(1)>')]:
    upload(page,studio,invalid)
    expect(studio.locator('[role=status]')).to_contain_text('Тема не импортирована' if lang=='ru' else 'Theme not imported')
    assert read(page)==p
   imported=dict(data,name='My Orbit',wallpaper='cosmic',accent='violet',density='large',dock='normal',dim=10,mark=True,effects=True)
   upload(page,studio,imported)
   expect(studio.locator('.theme-preview .muted').first).to_contain_text('My Orbit')
   assert read(page)==p
   studio.get_by_role('button',name='Применить выбранную тему' if lang=='ru' else 'Apply selected theme').click()
   assert read(page)['accent']=='violet' and body.get_attribute('data-wallpaper')=='cosmic'
   assert personal(page)['positions']==positions
   page.locator('.app-window[data-repo="@settings"] .close').click();page.reload();page.locator('.desktop-icon[data-repo="Calculator"]').wait_for()
   assert body.get_attribute('data-wallpaper')=='cosmic' and body.get_attribute('data-icon-density')=='large'
   page.evaluate("()=>switchSpace('study')")
   assert body.get_attribute('data-wallpaper')=='mono'
   assert body.evaluate("(x)=>x.style.getPropertyValue('--custom-wall')").startswith('url(')
   assert read(page)['surface']['study']==appearance['surface']['study']
   assert page.evaluate("localStorage.getItem('unrelated')")=='remain'
   assert not errors,errors
   print(f'{width} {lang}: preview, export, validated import, global/per-workspace settings, preservation and reload PASS',flush=True)
   ctx.close()
  b.close()
finally:server.shutdown()
