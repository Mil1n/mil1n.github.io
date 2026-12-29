"""Loopback-only smoke and export validation for Photo Studio and App Builder."""
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from threading import Thread
from functools import partial
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright,expect
from PIL import Image,ImageDraw
import os,json
root=Path(__file__).resolve().parents[1]
class Handler(SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
s=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=root));Thread(target=s.serve_forever,daemon=True).start();base=f'http://127.0.0.1:{s.server_port}/'
shots=Path(os.environ.get('CREATOR_SHOTS','/tmp/mil1n-os4/creator-shots'));shots.mkdir(parents=True,exist_ok=True)
with TemporaryDirectory() as td,sync_playwright() as pw:
 f=Path(td)/'demo.png'
 img=Image.new('RGB',(800,480),'#10233b');d=ImageDraw.Draw(img)
 for i in range(480):d.line((0,i,800,i),fill=(15+i//15,27+i//10,56+i//10))
 d.ellipse((520,42,700,221),fill='#cf79b8')
 d.polygon([(0,395),(158,150),(290,340),(398,225),(580,399),(714,257),(800,398),(800,480),(0,480)],fill='#196577')
 d.polygon([(0,441),(228,280),(370,440),(610,331),(800,432),(800,480),(0,480)],fill='#0a3854')
 d.polygon([(0,458),(270,400),(490,468),(735,416),(800,460),(800,480),(0,480)],fill='#183c48')
 img.save(f)
 b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM','/tmp/chromium'),args=['--no-sandbox'])
 c=b.new_context(viewport={'width':1536,'height':864},accept_downloads=True);c.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base) else r.abort())
 p=c.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
 p.goto(base+'apps/photo-studio/');p.locator('#file').set_input_files(f);expect(p.locator('#canvas')).to_be_visible();expect(p.locator('#meta')).to_contain_text('800×480')
 p.locator('#right').click();expect(p.locator('#meta')).to_contain_text('480×800')
 p.locator('#w').fill('240');p.locator('#resize').click();expect(p.locator('#meta')).to_contain_text('240×400')
 p.locator('#x').fill('790');p.locator('#cw').fill('40');p.locator('#crop').click();expect(p.locator('#status')).to_contain_text('внутри')
 p.locator('#full').click();p.locator('#reset').click();p.locator('#brightness').fill('120');p.wait_for_timeout(200)
 with p.expect_download() as dl:p.locator('#export').click()
 assert Image.open(dl.value.path()).size==(800,480)
 p.evaluate('scrollTo(0,0)');p.screenshot(full_page=False,path=str(shots/'photo-studio.png'),type='png')
 p.goto(base+'apps/app-builder/');frame=p.frame_locator('#preview')
 expect(frame.get_by_text('Добро пожаловать')).to_be_visible();p.locator('#kind').select_option('form');p.locator('#add').click();expect(frame.get_by_text('Новый блок')).to_be_visible()
 p.locator('#title').fill('Личный план');expect(frame.get_by_role('heading',name='Личный план')).to_be_visible()
 with p.expect_download() as dl:p.locator('#saveJson').click()
 exported=json.loads(Path(dl.value.path()).read_text());assert exported['project']['title']=='Личный план'
 p.reload();expect(p.locator('#title')).to_have_value('Личный план')
 # adversarial label is escaped, never interpreted and sandbox lacks permissions
 p.locator('#title').fill('<img src=x onerror=alert(1)>');expect(frame.get_by_role('heading',name='<img src=x onerror=alert(1)>')).to_be_visible();assert frame.locator('img').count()==0
 p.locator('#title').fill('Личный план');p.wait_for_timeout(300)
 with p.expect_download() as dl:p.locator('#saveHtml').click()
 assert 'Content-Security-Policy' in Path(dl.value.path()).read_text()
 p.evaluate('scrollTo(0,0)');p.screenshot(full_page=False,path=str(shots/'app-builder.png'))
 p.set_viewport_size({'width':390,'height':844});p.wait_for_timeout(200);assert p.evaluate('document.documentElement.scrollWidth <= innerWidth')
 p.goto(base+'apps/photo-studio/');assert p.evaluate('document.documentElement.scrollWidth <= innerWidth')
 # Invalid import has no persistent effect.
 before=p.evaluate("localStorage.getItem('mil1n-builder-v1')")
 p.goto(base+'apps/app-builder/')
 before=p.evaluate("localStorage.getItem('mil1n-builder-v1')")
 bad=Path(td)/'bad.json';bad.write_text('{"version":1,"project":{"title":"oops","theme":"midnight","widgets":[{"kind":"script"}]}}')
 p.locator('#import').set_input_files(bad);expect(p.locator('#status')).to_contain_text('Неизвестный тип блока')
 assert p.evaluate("localStorage.getItem('mil1n-builder-v1')")==before
 # Local storage externally updated: do not overwrite another tab's changes.
 p.evaluate("""()=>{const v=JSON.parse(localStorage.getItem('mil1n-builder-v1'));v.projects[0].title='External edit';localStorage.setItem('mil1n-builder-v1',JSON.stringify(v))}""")
 external=p.evaluate("localStorage.getItem('mil1n-builder-v1')")
 p.locator('#title').fill('Stale edit');expect(p.locator('#status')).to_contain_text('другом окне')
 assert p.evaluate("localStorage.getItem('mil1n-builder-v1')")==external
 p.evaluate("localStorage.setItem('mil1n-builder-v1','broken-data')");p.reload();expect(p.locator('#status')).to_contain_text('повреждены');assert p.evaluate("localStorage.getItem('mil1n-builder-v1')")=='broken-data'
 # New browser profile follows OS language, including child preview, and remains responsive.
 en=b.new_context(viewport={'width':390,'height':844});en.add_init_script("localStorage.setItem('mil1n-os:language','en')")
 q=en.new_page();q.goto(base+'apps/app-builder/');expect(q.get_by_role('heading',name='Build your own app.')).to_be_visible();expect(q.frame_locator('#preview').get_by_role('heading',name='My personal assistant')).to_be_visible();assert q.evaluate('document.documentElement.scrollWidth <= innerWidth')
 q.locator('#lang').click();expect(q.get_by_role('heading',name='Соберите своё приложение.')).to_be_visible()
 q.goto(base+'apps/photo-studio/');expect(q.get_by_role('heading',name='Frame. Color. Detail.')).to_be_visible();assert q.evaluate('document.documentElement.scrollWidth <= innerWidth')
 q.locator('#file').set_input_files(f);expect(q.locator('#status')).to_have_text('Image opened locally.')
 q.locator('#lang').click();expect(q.locator('#status')).to_have_text('Изображение открыто локально.')
 en.close()
 assert not errors,errors
 b.close()
s.shutdown()
print('Creator app loops, image export, builder persistence and safe preview: PASS')
