"""Actual desktop Drive PRO: folders, backward API, encrypted archive, copy-only legacy."""
from functools import partial
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from pathlib import Path
from threading import Thread
import os
from playwright.sync_api import sync_playwright,expect
ROOT=Path(__file__).resolve().parents[1]
class Handler(SimpleHTTPRequestHandler):
 def log_message(self,*_):pass
server=ThreadingHTTPServer(("127.0.0.1",0),partial(Handler,directory=ROOT));Thread(target=server.serve_forever,daemon=True).start()
base=f"http://127.0.0.1:{server.server_port}/"
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/tmp/chromium'),args=['--no-sandbox'])
  for width,height in [(1536,730),(390,844)]:
   p=b.new_page(viewport={'width':width,'height':height},service_workers='block',locale='ru-RU');errors=[]
   p.on('pageerror',lambda e:errors.append(str(e)))
   p.route('**/*',lambda r:r.continue_() if r.request.url.startswith((base,'blob:','data:')) else r.abort())
   p.goto(base+'desktop/');p.wait_for_function("typeof sys!=='undefined' && !!window.Mil1nDriveV2")
   checks=p.evaluate("""async()=>{const D=Mil1nDriveV2, L=Mil1nDrive;
    const before=await L.create('root','file','Legacy.txt','original');
    const f=await D.createFolder('Research'),sub=await D.createFolder('Nested',f.id);
    const [x]=await D.importFiles([{name:'Note.txt',blob:new Blob(['original'])}],sub.id);
    const next=await D.save(x.id,x.rev,new Blob(['updated']));
    const moved=await D.move(next.id,next.rev,f.id),renamed=await D.rename(moved.id,moved.rev,'Renamed.txt');
    const [pdf]=await D.importFiles([{name:'File.pdf',blob:new Blob(['%PDF-1.7'])}],sub.id);
    let cycle=false,wrong=false,tamper=false,replay=false;
    try{await D.moveFolder(f.id,f.rev,sub.id)}catch{cycle=true}
    await D.trashFolder(sub.id,sub.rev);
    const flat=(await D.list()).some(y=>y.id===renamed.id)&&!(await D.list({kind:'pdf'})).length;
    const arc=await D.exportArchive('Correct horse battery staple');
    try{await D.inspectArchive(arc,'Wrong password 1234')}catch{wrong=true}
    const bytes=new Uint8Array(await arc.arrayBuffer());bytes[bytes.length-1]^=1;
    try{await D.inspectArchive(new Blob([bytes]),'Correct horse battery staple')}catch{tamper=true}
    const malformed=async()=>{const enc=new TextEncoder(),head=enc.encode('MIL1N-DRIVE-PRO\\n1\\n'),salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));const aad=new Uint8Array(head.length+28);aad.set(head);aad.set(salt,head.length);aad.set(iv,head.length+16);
     const material=await crypto.subtle.importKey('raw',enc.encode('Correct horse battery staple'),'PBKDF2',false,['deriveKey']);const key=await crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:310000,hash:'SHA-256'},material,{name:'AES-GCM',length:256},false,['encrypt']);
     const id=crypto.randomUUID(),payload={version:1,folders:[{id,parent:id,name:'Cycle',rev:1,mtime:1,createdAt:1}],rows:[]};const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad},key,enc.encode(JSON.stringify(payload)));return new Blob([aad,cipher])};
    let schema=false;try{await D.inspectArchive(await malformed(),'Correct horse battery staple')}catch{schema=true}
    const token=await D.inspectArchive(arc,'Correct horse battery staple');
    const root=await D.importArchive(token);
    try{await D.importArchive(token)}catch{replay=true}
    const restored=(await D.list()).filter(y=>y.name==='Renamed.txt');
    const originalUnchanged=restored.some(y=>y.id===renamed.id);
    const clone=restored.find(y=>y.id!==renamed.id),history=await D.history(clone.id);
    const copy=await D.copyLegacy(await L.read()),legacy=await L.read();
    return {cycle,wrong,tamper,schema,replay,flat,archive:token.files===2&&token.versions===1&&token.trash===1,originalUnchanged,history:history.length===1,legacy:legacy[0].id===before.id,copy:!!copy.id,newRoot:!!root.id,clone:clone.id!==renamed.id}
   }""")
   assert all(checks.values()),checks
   p.evaluate("open(sys.find(x=>x.repo==='@drive'))")
   w=p.locator('.app-window[data-repo="@drive"]')
   w.get_by_role('button',name='Drive 2.0 · Библиотека').click()
   expect(w.get_by_role('heading',name='Drive PRO')).to_be_visible()
   w.get_by_role('button',name='Research',exact=False).first.click()
   expect(w.get_by_role('button',name='Renamed.txt',exact=False)).to_be_visible()
   w.get_by_role('button',name='Renamed.txt',exact=False).click()
   expect(w.locator('.drive2-preview-text')).to_have_text('updated')
   if width>750 and os.getenv('ATLAS_DRIVE_SCREENSHOT'):p.screenshot(path=os.environ['ATLAS_DRIVE_SCREENSHOT'])
   w.get_by_role('button',name='↓ Архив',exact=True).click()
   expect(w.get_by_label('Пароль архива')).to_be_visible()
   w.get_by_label('Пароль архива').fill('Another strong password')
   with p.expect_download() as downloaded:w.get_by_role('button',name='Скачать архив',exact=True).click()
   d=downloaded.value;path=d.path();assert path.read_bytes().startswith(b'MIL1N-DRIVE-PRO\n1\n')
   w.get_by_role('button',name='↑ Архив',exact=True).click()
   w.get_by_label('Файл архива').set_input_files(str(path))
   w.get_by_label('Пароль архива').fill('Another strong password')
   w.get_by_role('button',name='Проверить архив').click()
   expect(w.get_by_role('heading',name='Проверенный архив')).to_be_visible(timeout=20000)
   w.get_by_role('button',name='Отмена',exact=True).click()
   assert not errors,errors
   p.close();print(f'Drive PRO {width}x{height}: PASS')
  b.close()
finally:server.shutdown()
