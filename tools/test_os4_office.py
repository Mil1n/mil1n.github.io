"""Actual browser smoke for local Documents and Slides, including XSS and persistence."""
from pathlib import Path
import tempfile, json, os
from functools import partial
from threading import Thread
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
with tempfile.TemporaryDirectory() as tmp:
    class Handler(SimpleHTTPRequestHandler):
        def log_message(self,*a):pass
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=ROOT));port=server.server_port;Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as pw:
            browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM','/tmp/chromium'),args=['--no-sandbox'])
            context=browser.new_context(viewport={'width':1330,'height':920},accept_downloads=True)
            page=context.new_page()
            errors=[]
            page.on('pageerror',lambda e: errors.append(str(e)))
            shots=Path(os.environ.get('OFFICE_SCREENSHOTS','/tmp/mil1n-os4/office-shots'));shots.mkdir(parents=True,exist_ok=True)
            page.goto(f'http://127.0.0.1:{port}/apps/documents/')
            page.locator('#new').click()
            page.locator('#title').fill('Документ — план проекта')
            page.locator('#content').fill('# Цели проекта\n\n**Главная цель** — удобный рабочий стол.\n\n## Очередь задач\n- Новый офис\n- Автосохранение\n- Экспорт файлов\n\n> Все данные локальны.')
            page.locator('#preview h1').wait_for()
            page.screenshot(path=str(shots/'documents.png'),full_page=True)
            page.locator('#content').fill('# Заголовок\n- <img src=x onerror=alert(1)>\n- **safe**')
            assert page.locator('#preview img').count()==0
            assert '<img src=x' in page.locator('#preview').inner_text()
            assert page.locator('#preview strong').text_content()=='safe'
            page.locator('#lang').click();assert page.locator('html').get_attribute('lang')=='en'
            item=page.evaluate("JSON.parse(localStorage.getItem('mil1n-documents-v1')).selected")
            page.reload();assert page.locator('#title').input_value()=='Документ — план проекта'
            for ext in ['txt','md','html']:
                with page.expect_download() as downloaded:page.locator('#'+ext).click()
                d=downloaded.value;assert d.suggested_filename.endswith('.'+ext)
                content=Path(d.path()).read_text()
                if ext=='html':assert '&lt;img' in content and '<img src=x' not in content
            f=Path(tmp)/'new.md';f.write_text('# imported')
            page.locator('#import').set_input_files(str(f));page.wait_for_function("document.querySelector('#title').value==='new'")
            assert page.locator('#preview h1').text_content()=='imported'
            page.evaluate("(x)=>location.hash='id='+x",item);page.wait_for_function("document.querySelector('#title').value==='Документ — план проекта'")
            assert page.locator('#content').input_value().startswith('# Заголовок')
            page.set_viewport_size({'width':390,'height':844});assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
            page.goto(f'http://127.0.0.1:{port}/apps/slides/')
            page.set_viewport_size({'width':1330,'height':920});page.locator('#new').click();page.locator('#title').fill('MIL1N OS — презентация')
            page.locator('#slide-title').fill('Новая эра MIL1N')
            page.locator('#slide-body').fill('Документы и презентации\nБезопасное локальное сохранение\nЕдиная рабочая среда')
            page.locator('#theme').select_option('cosmic')
            page.locator('#layout').select_option('bullets')
            page.screenshot(path=str(shots/'slides.png'),full_page=True)
            page.locator('#add-slide').click();page.locator('#slide-title').fill('Second')
            page.locator('#slide-body').fill('<img src=x onerror=alert(1)>');assert page.locator('#preview img').count()==0
            page.locator('#up').click();assert page.locator('#slide-title').input_value()=='Second'
            page.locator('#duplicate').click();page.once('dialog',lambda dialog:dialog.accept());page.locator('#remove-slide').click()
            page.locator('#present').click();page.locator('#presentation').wait_for()
            page.keyboard.press('ArrowLeft');assert page.locator('#counter').inner_text()=='1 / 2'
            page.keyboard.press('ArrowRight');assert page.locator('#counter').inner_text()=='2 / 2'
            page.screenshot(path=str(shots/'slides-present.png'))
            page.keyboard.press('Escape');assert not page.locator('#presentation').is_visible()
            key=page.evaluate("JSON.parse(localStorage.getItem('mil1n-slides-v1')).selected")
            with page.expect_download() as dl:page.locator('#json').click()
            path=Path(tmp)/'deck.json';path.write_bytes(Path(dl.value.path()).read_bytes());deck=json.loads(path.read_text());assert len(deck['deck']['slides'])==2
            with page.expect_download() as dl:page.locator('#html').click()
            html=Path(dl.value.path()).read_text();assert '&lt;img' in html and '<img src=x' not in html
            page.locator('#import').set_input_files(str(path));page.wait_for_function("(x)=>JSON.parse(localStorage.getItem('mil1n-slides-v1')).selected!==x",arg=key)
            assert page.evaluate("JSON.parse(localStorage.getItem('mil1n-slides-v1')).items.length")==3
            page.evaluate("(x)=>location.hash='id='+x",key);page.wait_for_function("(x)=>JSON.parse(localStorage.getItem('mil1n-slides-v1')).selected===x",arg=key)
            page.reload();assert page.locator('#title').input_value()=='MIL1N OS — презентация'
            page.set_viewport_size({'width':390,'height':844});assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
            assert not errors,errors
            # A second tab shares the exact storage area. It must not be able to
            # clobber the first tab's newer edits, even when changing selection.
            for app,key,field,export,expected in [
                ('documents','mil1n-documents-v1','#content','#md','Draft from tab B'),
                ('slides','mil1n-slides-v1','#slide-body','#json','Draft from tab B'),
            ]:
                a=context.new_page();b=context.new_page()
                a.goto(f'http://127.0.0.1:{port}/apps/{app}/')
                b.goto(f'http://127.0.0.1:{port}/apps/{app}/')
                a.locator(field).fill('Committed from tab A')
                saved=a.evaluate('(k)=>localStorage.getItem(k)',key)
                b.locator(field).fill(expected)
                assert b.locator('#save').inner_text()=='ERROR'
                assert 'другой вкладке' in b.locator('#status').inner_text() or 'another tab' in b.locator('#status').inner_text()
                assert b.evaluate('(k)=>localStorage.getItem(k)',key)==saved
                with b.expect_download() as dl:b.locator(export).click()
                assert expected in Path(dl.value.path()).read_text()
                # Switching selection does not replace newer localStorage.
                b.locator('#list button').last.click()
                assert b.evaluate('(k)=>localStorage.getItem(k)',key)==saved
                b.reload();assert b.locator('#save').inner_text()!='ERROR'
                a.close();b.close()
            # Fresh local app picks shared OS locale, but does not touch corrupt data.
            for app,key in [('documents','mil1n-documents-v1'),('slides','mil1n-slides-v1')]:
                c=context.new_page();c.goto(f'http://127.0.0.1:{port}/')
                c.evaluate("(k)=>{localStorage.setItem('mil1n-os:language','en');localStorage.removeItem(k)}",key)
                c.goto(f'http://127.0.0.1:{port}/apps/{app}/')
                assert c.locator('html').get_attribute('lang')=='en'
                c.evaluate("(k)=>localStorage.setItem(k,'bad-storage')",key);c.reload()
                assert c.locator('#save').inner_text()=='ERROR'
                assert c.evaluate('(k)=>localStorage.getItem(k)',key)=='bad-storage'
                c.close()
            browser.close()
        print('OS4 Documents + Slides: local persistence, export/import, safe escaping, hash routing, keyboard presentation, mobile layout PASS')
    finally:server.shutdown();server.server_close()
