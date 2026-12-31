"""Browser integration for Drive 2.0 and complete separation from legacy v1."""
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
        browser=pw.chromium.launch(executable_path=os.getenv("CHROMIUM","/tmp/chromium"),args=["--no-sandbox","--disable-dev-shm-usage"])
        for width,height in [(1536,730),(390,844)]:
            p=browser.new_page(viewport={"width":width,"height":height},service_workers="block",locale="ru-RU",reduced_motion="reduce")
            errors=[]
            p.on("pageerror",lambda e: errors.append(str(e)))
            p.route("**/*",lambda r:r.continue_() if r.request.url.startswith(base) or r.request.url.startswith(("data:","blob:")) else r.abort())
            p.goto(base+"desktop/")
            p.wait_for_function("typeof Mil1nDrive !== 'undefined' && !!window.Mil1nDriveV2")
            before=p.evaluate("""async()=>{const f=await Mil1nDrive.create('root','file','Legacy.txt','legacy unchanged');const t=await Mil1nDrive.create('root','file','Trash.txt','old trash');await Mil1nDrive.remove(t.id,t.rev);return JSON.stringify([await Mil1nDrive.read(),await Mil1nDrive.readTrash()])}""")
            p.wait_for_function("typeof sys !== 'undefined'");p.evaluate("open(sys.find(x=>x.repo==='@drive'))")
            win=p.locator('.app-window[data-repo="@drive"]')
            expect(win.get_by_role('button',name='Drive 2.0 · Библиотека')).to_be_visible(timeout=15000)
            win.get_by_role('button',name='Drive 2.0 · Библиотека').click()
            win.get_by_label('Импорт Drive 2.0').set_input_files({"name":"Example.txt","mimeType":"text/plain","buffer":b'<script>invalid()</script>'})
            expect(win.locator('.drive2-preview-text')).to_have_text('<script>invalid()</script>')
            assert win.locator('.drive2-detail script').count()==0
            win.get_by_label('Новая версия файла').set_input_files({"name":"next.txt","mimeType":"text/plain","buffer":b'new text'})
            expect(win.locator('.drive2-preview-text')).to_have_text('new text')
            expect(win.locator('.drive2-version')).to_have_count(1)
            p.once('dialog',lambda d:d.accept())
            win.get_by_role('button',name='Вернуть',exact=True).click()
            expect(win.locator('.drive2-preview-text')).to_have_text('<script>invalid()</script>')
            expect(win.locator('.drive2-version')).to_have_count(2)
            result=p.evaluate("""async()=>{const D=window.Mil1nDriveV2, [f]=await D.list();let stale=false,invalid=false,oversize=false;
                try{await D.save(f.id,1,new Blob(['old']))}catch{stale=true}
                try{await D.importFiles([{name:'fake.png',blob:new Blob(['<svg>'])}])}catch{invalid=true}
                try{await D.importFiles([{name:'big.txt',blob:new Blob([new Uint8Array(524289)])}])}catch{oversize=true}
                const [pdf]=await D.importFiles([{name:'test.pdf',blob:new Blob(['%PDF-1.7\\n%%EOF'])}]);
                const v=await D.read(pdf.id);
                return {stale,invalid,oversize,pdf: (await D.list({kind:'pdf'})).length,signature:(await v.blob.text()).startsWith('%PDF'),versions:(await D.history(f.id)).length}
            }""")
            assert result=={"stale":True,"invalid":True,"oversize":True,"pdf":1,"signature":True,"versions":2},result
            p.once('dialog',lambda d:d.accept())
            win.get_by_role('button',name='В корзину',exact=True).click()
            win.get_by_role('button',name='Корзина 2.0').click()
            win.get_by_role('button',name='Example.txt',exact=False).click()
            win.get_by_role('button',name='Восстановить',exact=True).click()
            win.get_by_role('button',name='Библиотека',exact=True).click()
            expect(win.get_by_role('button',name='Example.txt',exact=False)).to_be_visible()
            assert p.evaluate("async()=>JSON.stringify([await Mil1nDrive.read(),await Mil1nDrive.readTrash()])")==before
            p.reload();p.wait_for_function("!!window.Mil1nDriveV2")
            assert p.evaluate("async()=> (await Mil1nDriveV2.list()).length")==2
            assert p.evaluate("async()=>JSON.stringify([await Mil1nDrive.read(),await Mil1nDrive.readTrash()])")==before
            assert not errors,errors
            p.close()
            print(f"Drive 2.0 desktop entry via {width}x{height}: PASS")
        browser.close()
finally: server.shutdown()
