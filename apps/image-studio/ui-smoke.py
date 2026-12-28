"""Browser smoke: local generation/exports and paid-confirmation route through a mock gateway only."""
import os
import struct
import sys
import threading
import time
from functools import partial
from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[2]
sys.path.insert(0,str(root/"server-tools"/"image"))
import gateway
from test_gateway import png, TOKEN

class QuietStatic(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass

static = ThreadingHTTPServer(("127.0.0.1",0),partial(QuietStatic,directory=root))
base=f"http://127.0.0.1:{static.server_port}"
threading.Thread(target=static.serve_forever,daemon=True).start()
calls=[]
settings=gateway.config({"MIL1N_IMAGE_TOKEN":TOKEN,"MIL1N_IMAGE_ORIGIN":base,"OPENAI_API_KEY":"fixture","OPENAI_IMAGE_MODEL":"gpt-image-2.6-flare"})
def fake_generate(options,_):
    calls.append(options)
    return png()
server=ThreadingHTTPServer(("127.0.0.1",0),gateway.make_handler(settings,fake_generate))
gateway_base=f"http://127.0.0.1:{server.server_port}"
threading.Thread(target=server.serve_forever,daemon=True).start()
try:
 with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.getenv("CHROMIUM"),headless=True,args=["--no-sandbox","--mute-audio"])
    context=browser.new_context(viewport={"width":1050,"height":650},locale="ru-RU",accept_downloads=True)
    page=context.new_page(); errors=[]; externals=[]
    page.on("pageerror",lambda e: errors.append(str(e)))
    page.route("**/*",lambda route: route.continue_() if route.request.url.startswith((base+"/",gateway_base+"/","blob:","data:")) else (externals.append(route.request.url),route.abort()))
    def wait_js(predicate):
        deadline=time.monotonic()+10
        while time.monotonic()<deadline:
            if page.evaluate("() => "+predicate): return
            time.sleep(.025)
        raise AssertionError(predicate)
    page.goto(base+"/apps/image-studio/")
    wait_js("document.querySelector('#image').complete && document.querySelector('#image').naturalWidth===1920")
    assert page.locator("#imageSize").inner_text()=="1920 × 1080"
    assert page.locator("#aiFields").is_hidden()
    assert calls==[]
    page.locator("#prompt").fill("Космос, планета")
    page.locator("#seed").fill("123")
    page.locator("#ratio").select_option("1:1")
    page.locator("#generate").click()
    wait_js("document.querySelector('#image').naturalWidth===1080")
    assert "Космос" in page.locator("#resultInfo").inner_text()
    with page.expect_download() as downloaded: page.locator("#downloadSvg").click()
    svg=downloaded.value.path().read_bytes()
    assert svg.startswith(b"<svg ") and b"script" not in svg
    with page.expect_download() as downloaded: page.locator("#downloadPng").click()
    raw=downloaded.value.path().read_bytes()
    assert raw.startswith(gateway.PNG_SIGNATURE) and struct.unpack_from(">II",raw,16)==(1080,1080)
    old=page.locator("#seed").input_value()
    page.locator("#variant").click()
    assert page.locator("#seed").input_value()!=old
    if os.getenv("SCREENSHOT"):
        page.locator('[data-preset="mountain"]').click()
        page.locator("#ratio").select_option("16:9");page.locator("#generate").click()
        wait_js("document.querySelector('#image').naturalWidth===1920")
        page.screenshot(path=os.getenv("SCREENSHOT"),full_page=True)
    page.locator("#lang").click();assert page.locator("html").get_attribute("lang")=="en"
    page.locator("#aiPanel summary").click()
    page.locator("#aiEnabled").check()
    page.locator("#endpoint").fill(gateway_base+"/v1/generate")
    page.locator("#bearer").fill(TOKEN)
    page.locator("#prompt").fill("A unique landscape")
    page.once("dialog",lambda dialog:dialog.dismiss())
    page.locator("#generateAI").click()
    assert calls==[] and "not sent" in page.locator("#aiStatus").inner_text()
    page.once("dialog",lambda dialog:dialog.accept())
    page.locator("#generateAI").click()
    wait_js("document.querySelector('#aiStatus').textContent.includes('AI image received')")
    assert len(calls)==1 and calls[0]["prompt"]=="A unique landscape"
    assert page.locator("#downloadSvg").is_disabled()
    assert page.locator("#imageSize").inner_text()=="1024 × 1024"
    with page.expect_download() as downloaded: page.locator("#downloadPng").click()
    assert struct.unpack_from(">II",downloaded.value.path().read_bytes(),16)==(1024,1024)
    page.locator("#backLocal").click()
    assert page.locator("#downloadSvg").is_enabled()
    assert TOKEN not in page.evaluate("JSON.stringify(localStorage)") and "A unique landscape" not in page.evaluate("JSON.stringify(localStorage)")
    page.locator("#aiEnabled").uncheck();assert page.locator("#bearer").input_value()==""
    for width in [320,390,720,1050]:
      page.set_viewport_size({"width":width,"height":650})
      assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"),width
    page.reload();assert page.locator("html").get_attribute("lang")=="en"
    assert not page.locator("#aiEnabled").is_checked() and page.locator("#bearer").input_value()==""
    assert calls and len(calls)==1 and errors==[] and externals==[],(calls,errors,externals)
    print("Image Studio UI smoke passed: 320/390/720/1050 widths, RU/EN, deterministic scene, SVG and PNG downloads, deny/accept paid confirmation, mock PNG, no external traffic, no persisted token")
    browser.close()
finally:
 static.shutdown();server.shutdown()
