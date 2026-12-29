"""MIL1N OS virtual Drive: UI and backward-compatible IndexedDB tests (no external requests)."""
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
from threading import Thread
import os
from playwright.sync_api import sync_playwright, expect
ROOT=Path(__file__).resolve().parents[1]
class Handler(SimpleHTTPRequestHandler):
    def log_message(self,*_): pass
server=ThreadingHTTPServer(("127.0.0.1",0),partial(Handler,directory=ROOT));Thread(target=server.serve_forever,daemon=True).start()
base=f"http://127.0.0.1:{server.server_port}/"
try:
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.getenv("CHROMIUM","/tmp/chromium"),args=["--no-sandbox","--disable-dev-shm-usage","--mute-audio"])
        for width,height in [(1536,730),(390,844)]:
            p=browser.new_page(viewport={"width":width,"height":height},service_workers="block",locale="ru-RU",reduced_motion="reduce")
            errors=[]
            p.on("pageerror",lambda e: errors.append(str(e)))
            p.route("**/*",lambda r:r.continue_() if r.request.url.startswith(base) or r.request.url.startswith(("data:","blob:")) else r.abort())
            p.goto(base+"desktop/")
            p.wait_for_function("typeof Mil1nDrive !== 'undefined'")
            # Synthetic data created through the public virtual Drive API only.
            ids=p.evaluate("""async()=>{const f=await Mil1nDrive.create('root','folder','Project');const sub=await Mil1nDrive.create(f.id,'folder','Nested');const md=await Mil1nDrive.create(sub.id,'file','Notes.md','# Heading\\n<script>alert(1)</script>\\n- Item');const js=await Mil1nDrive.create(f.id,'file','Data.json','{"a":1}');return {f,sub,md,js}}""")
            shortcut=p.locator('.desktop-icon[data-repo="@drive"]')
            if shortcut.count()==0: 
                # Shell system app is accessible via the app launcher, too.
                p.evaluate("openApp('@drive')")
            else: shortcut.click()
            win=p.locator('.app-window[data-repo="@drive"]')
            expect(win).to_be_visible(timeout=15000)
            expect(win.get_by_role('button',name='Открыть Project')).to_be_visible(timeout=10000)
            win.get_by_role('button',name='Открыть Project').click()
            win.get_by_role('button',name='Открыть Nested').click()
            win.get_by_role('button',name='Открыть Notes.md').click()
            expect(win.locator('.drive-preview')).to_be_visible()
            expect(win.locator('.drive-preview h1')).to_have_text('Heading')
            assert win.locator('.drive-preview script').count()==0
            expect(win.locator('.drive-preview')).to_contain_text('<script>alert(1)</script>')
            win.get_by_role('button',name='Редактор',exact=True).click()
            expect(win.get_by_label('Текст файла')).to_have_value('# Heading\n<script>alert(1)</script>\n- Item')
            win.get_by_label('Текст файла').fill('# Updated')
            expect(win.locator('.drive-editor')).to_contain_text('Сохранено локально')
            win.get_by_role('button',name='Мой Drive',exact=True).first.click()
            win.locator('input[type=checkbox]').check()
            win.get_by_label('Тип файла').select_option('md')
            expect(win.get_by_role('button',name='Открыть Notes.md')).to_be_visible()
            assert win.get_by_role('button',name='Открыть Data.json').count()==0
            win.get_by_role('button',name='Мой Drive',exact=True).first.click()
            win.get_by_role('button',name='Открыть Project').click()
            # Prompt explicitly accepted for this synthetic recursive trash operation.
            p.once("dialog",lambda d:d.accept())
            win.get_by_role('button',name='В корзину',exact=True).click()
            expect(win.get_by_role('button',name='Открыть Project')).to_have_count(0)
            win.get_by_role('button',name='Корзина',exact=True).click()
            expect(win.get_by_role('button',name='Открыть Project')).to_be_visible()
            assert p.evaluate("async()=> (await Mil1nDrive.read()).length")==0
            keys=p.evaluate("""async()=>{const db=await new Promise((ok,no)=>{const r=indexedDB.open('mil1n-drive-v1',1);r.onsuccess=()=>ok(r.result);r.onerror=no});return await new Promise((ok,no)=>{const t=db.transaction('files'),s=t.objectStore('files'),a=s.get('tree'),b=s.get('trash');t.oncomplete=()=>{db.close();ok([a.result.length,b.result.length])};t.onerror=no})}""")
            assert keys==[0,4],keys
            win.get_by_role('button',name='Открыть Project').click()
            expect(win.locator('.drive-editor')).to_contain_text('Элементов: 4')
            if width>750 and os.getenv('DRIVE_SCREENSHOTS'):
                folder=Path(os.environ['DRIVE_SCREENSHOTS']);folder.mkdir(parents=True,exist_ok=True)
                p.screenshot(path=str(folder/'drive-recycle-bin.png'))
            # Create an active same-name item, so restore must preserve that item.
            p.evaluate("async()=>Mil1nDrive.create('root','folder','Project')")
            win.get_by_role('button',name='Вернуть из корзины').click()
            expect(win.get_by_role('button',name='Открыть Project (2)')).to_be_visible()
            win.get_by_role('button',name='Открыть Project (2)').click()
            win.get_by_role('button',name='Открыть Data.json').click()
            win.get_by_role('button',name='JSON',exact=True).click()
            expect(win.locator('.drive-preview pre')).to_have_text('{\n  "a": 1\n}')
            win.get_by_role('button',name='Мой Drive',exact=True).first.click()
            win.get_by_role('button',name='Открыть Project (2)').click()
            # Check invalid moving into descendants and stale revision rejection.
            checks=p.evaluate("""async()=>{const a=await Mil1nDrive.read(),f=a.find(x=>x.name==='Project (2)'),sub=a.find(x=>x.name==='Nested');let cycle=false,stale=false;try{await Mil1nDrive.move(f.id,f.rev,sub.id)}catch{cycle=true}try{await Mil1nDrive.remove(f.id,f.rev-1)}catch{stale=true}return {cycle,stale}}""")
            assert checks=={"cycle":True,"stale":True},checks
            p.once('dialog',lambda d:d.accept())
            win.get_by_role('button',name='В корзину',exact=True).click()
            win.get_by_role('button',name='Корзина',exact=True).click()
            win.get_by_role('button',name='Открыть Project (2)').click()
            p.once('dialog',lambda d:d.dismiss())
            win.get_by_role('button',name='Удалить навсегда').click()
            expect(win.get_by_role('button',name='Открыть Project (2)')).to_be_visible()
            p.once('dialog',lambda d:d.accept())
            win.get_by_role('button',name='Удалить навсегда').click()
            expect(win.locator('.drive-list')).to_contain_text('Корзина пуста')
            assert p.evaluate("async()=> (await Mil1nDrive.read()).length")==1
            # Real UI move with destination selector; later restore to root when original
            # parent has been deleted, and atomic empty-trash guard.
            p.evaluate("""async()=>{const f=await Mil1nDrive.create('root','folder','Destination');await Mil1nDrive.create('root','file','Move.txt','file')}""")
            win.get_by_role('button',name='Мой Drive',exact=True).first.click()
            win.get_by_role('button',name='Открыть Move.txt').click()
            win.get_by_label('Папка назначения').select_option(label='/Destination')
            win.get_by_role('button',name='Переместить',exact=True).click()
            expect(win.locator('.drive-breadcrumb')).to_contain_text('Destination')
            expect(win.get_by_label('Текст файла')).to_have_value('file')
            p.once('dialog',lambda d:d.accept())
            win.get_by_role('button',name='В корзину',exact=True).click()
            p.once('dialog',lambda d:d.accept())
            win.get_by_role('button',name='В корзину',exact=True).click()
            win.get_by_role('button',name='Корзина',exact=True).click()
            win.get_by_role('button',name='Открыть Move.txt').click()
            win.get_by_role('button',name='Вернуть из корзины').click()
            expect(win.get_by_role('button',name='Открыть Move.txt')).to_be_visible()
            # Destination folder still trashed; restore went to root.
            expect(win.locator('.drive-breadcrumb')).not_to_contain_text('Destination')
            win.get_by_role('button',name='Корзина',exact=True).click()
            p.once('dialog',lambda d:d.accept())
            win.get_by_role('button',name='Очистить корзину').click()
            expect(win.locator('.drive-list')).to_contain_text('Корзина пуста')
            assert not errors,errors
            print(f"Drive UI, safe preview, hierarchy/trash restoration, old sync tree: {width} PASS",flush=True)
            p.close()
        browser.close()
finally: server.shutdown()
