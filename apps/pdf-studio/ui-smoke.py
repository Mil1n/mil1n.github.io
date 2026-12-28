"""Local end-to-end smoke: synthetic documents only, no external requests."""
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
from pathlib import Path
from tempfile import TemporaryDirectory
from io import BytesIO
import os
from pypdf import PdfWriter, PdfReader
from reportlab.pdfgen import canvas
from PIL import Image
from playwright.sync_api import sync_playwright, expect
ROOT=Path(__file__).parent.resolve()
class Handler(SimpleHTTPRequestHandler):
    def log_message(self,*_): pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=ROOT))
Thread(target=server.serve_forever,daemon=True).start()
BASE=f'http://127.0.0.1:{server.server_port}'
def make_pdf(path, widths):
    c=canvas.Canvas(str(path),pagesize=(widths[0],300))
    for i,w in enumerate(widths):
        c.setPageSize((w,300)); c.setFont('Helvetica',12);c.drawString(10,260,f'Test page {i+1}');c.setFillColorRGB(.2,.4,.7);c.rect(10,190,w-20,50,fill=1);c.showPage()
    c.save()
def output(page, dir, idx=0):
    a=page.locator('#result-list .result-row a').nth(idx)
    with page.expect_download() as e: a.click()
    target=dir/e.value.suggested_filename
    e.value.save_as(target)
    return PdfReader(target)
def run(page, mode, range_text=None, turn=None):
    page.locator(f'[data-mode={mode}]').click()
    if range_text is not None: page.locator('#range').fill(range_text)
    if turn is not None: page.locator('#turn').select_option(str(turn))
    page.locator('#run').click()
    page.locator('#result-list .result-row').first.wait_for(timeout=20000)
    assert page.locator('#status').get_attribute('data-error')=='false'
def preview(page):
    page.locator('#canvas').wait_for(timeout=20000)
    assert page.locator('#canvas').evaluate('c=>c.width>1&&c.height>1&&Array.from(c.getContext("2d").getImageData(0,0,c.width,c.height).data).some((v,i)=>i%4!==3&&v<100)')
try:
 with TemporaryDirectory() as d,sync_playwright() as pw:
    d=Path(d); a=d/'source-a.pdf';b=d/'source-b.pdf';png=d/'sample.png';jpeg=d/'sample.jpg'
    make_pdf(a,[111,222,333]);make_pdf(b,[444,555])
    Image.new('RGB',(90,40),(220,80,110)).save(png)
    Image.new('RGB',(40,90),(44,184,140)).save(jpeg)
    browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox','--mute-audio'])
    for w,h in [(1536,730),(390,844)]:
        page=browser.new_page(viewport={'width':w,'height':h},accept_downloads=True,service_workers='block',reduced_motion='reduce')
        errors=[];blocked=[];page.on('pageerror',lambda e: errors.append(str(e)))
        page.route('**/*',lambda route:route.continue_() if route.request.url.startswith(BASE+'/') else (blocked.append(route.request.url),route.abort()))
        page.goto(BASE+'/')
        page.locator('#files').set_input_files([str(a),str(b)])
        expect(page.locator(".file-row")).to_have_count(2,timeout=20000)
        preview(page)
        page.locator('#next').click();expect(page.locator("#page-number")).to_have_text("2 / 3");preview(page)
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
        shot=os.environ.get('PDF_SCREENSHOTS')
        if shot:
            Path(shot).mkdir(exist_ok=True,parents=True);page.screenshot(path=str(Path(shot)/f'pdf-{w}.png'),full_page=False)
        page.get_by_role('button',name='Выше source-b.pdf').click()
        run(page,'merge')
        assert [int(p.mediabox.width) for p in output(page,d).pages]==[444,555,111,222,333]
        run(page,'extract','2,1')
        assert len(output(page,d).pages)==2
        run(page,'split','1;2')
        assert page.locator('#result-list .result-row').count()==2
        assert len(output(page,d,0).pages)==1 and len(output(page,d,1).pages)==1
        run(page,'rotate','2',90)
        rotated=output(page,d);assert rotated.pages[0].rotation==0 and rotated.pages[1].rotation==90
        page.locator('#files').set_input_files([str(png),str(jpeg)])
        expect(page.locator(".file-row")).to_have_count(4,timeout=20000)
        assert page.locator('#image-preview').is_visible()
        run(page,'images');assert len(output(page,d).pages)==2
        page.locator('#lang').click();assert page.locator('html').get_attribute('lang')=='en'
        page.locator('#clear').click();assert page.locator('.file-row').count()==0
        # Reject a non-PDF disguised as PDF without retaining any file.
        page.locator('#files').set_input_files({'name':'fake.pdf','mimeType':'application/pdf','buffer':b'not pdf'})
        expect(page.locator("#status")).to_have_attribute("data-error","true")
        assert page.locator('.file-row').count()==0
        assert page.evaluate("Object.keys(localStorage).every(k=>k==='mil1n-os:language')")
        assert not errors,errors;assert not blocked,blocked
        print(f'{w}x{h}: preview + all PDF outputs + reorder + invalid file + language PASS',flush=True)
        page.close()
    browser.close()
finally: server.shutdown()
