import http.server, threading, functools, tempfile, sys, pathlib
from playwright.sync_api import sync_playwright
base=str(pathlib.Path(__file__).resolve().parents[2])
sys.path.insert(0,base+'/server-tools/sync')
from sync_server import Store,make_handler
h=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(http.server.SimpleHTTPRequestHandler,directory=base))
threading.Thread(target=h.serve_forever,daemon=True).start()
origin=f'http://127.0.0.1:{h.server_port}'
tmp=tempfile.TemporaryDirectory()
token='x'*40
api=http.server.ThreadingHTTPServer(('127.0.0.1',0),make_handler(Store(pathlib.Path(tmp.name)/'db'),token,origin))
threading.Thread(target=api.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{api.server_port}'
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=__import__('os').environ.get('CHROMIUM_PATH'),args=['--no-sandbox'])
 context=b.new_context(accept_downloads=True)
 page=context.new_page()
 page.add_init_script("localStorage.setItem('mil1n-os:language','en');localStorage.setItem('mil1n-hub:theme','dark');localStorage.setItem('authToken','hidden-secret');localStorage.setItem('mil1n-desktop:studio-v1',JSON.stringify({md:'Synthetic notes'}))")
 external=[]; errors=[]
 page.on('request',lambda r:external.append(r.url) if not r.url.startswith(origin) else None)
 page.on('pageerror',lambda e: errors.append(str(e)))
 page.goto(origin+'/apps/sync/')
 page.locator('#opt-language').check()
 page.locator('#opt-note').check()
 page.locator('#pass').fill('synthetic password 1234');page.locator('#repeat').fill('synthetic password 1234')
 with page.expect_download() as dl:page.locator('#export').click()
 f=pathlib.Path(tmp.name)/'test.mil1nsync';dl.value.save_as(f)
 assert 'hidden-secret' not in f.read_text() and 'Synthetic notes' not in f.read_text()
 assert external==[],external
 page.locator('#file').set_input_files(f)
 page.locator('#unlock').fill('wrong password 1234');page.locator('#previewLocal').click()
 page.locator('#status').filter(has_text='Wrong passphrase').wait_for()
 page.locator('#unlock').fill('synthetic password 1234');page.locator('#previewLocal').click()
 page.wait_for_selector('#copy-drive')
 assert not page.locator('#copy-drive').is_checked()
 page.locator('#copy-drive').check()
 page.once('dialog',lambda d:d.accept());page.locator('#apply').click()
 page.locator('#status').filter(has_text='Done.').wait_for()
 rows=page.evaluate("""async()=>{const {readDrive}=await import(location.href+'sync-core.mjs');return readDrive()}""")
 assert any(x['text']=='Synthetic notes' for x in rows)
 assert external==[],external
 page.locator('#url').fill(url);page.locator('#token').fill(token)
 page.once('dialog',lambda d:d.accept());page.locator('#download').click()
 page.locator('#revision').filter(has_text='Revision 0').wait_for()
 page.locator('#pass').fill('synthetic password 1234');page.locator('#repeat').fill('synthetic password 1234')
 page.once('dialog',lambda d:d.accept());page.locator('#upload').click()
 page.locator('#revision').filter(has_text='Revision 1').wait_for()
 assert external and all(x.startswith(url) for x in external),external
 assert not errors,errors

 print('Browser success: local encrypted download, wrong password, preview, copy, no automatic network; explicit loopback GET/PUT CAS revision 1.')
 b.close()
