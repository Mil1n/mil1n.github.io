"""Loopback-only UI smoke; requires Python Playwright and CHROMIUM executable."""
import os
import threading
from functools import partial
from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[2]
server = ThreadingHTTPServer(("127.0.0.1", 0), partial(SimpleHTTPRequestHandler, directory=root))
threading.Thread(target=server.serve_forever, daemon=True).start()
base = f"http://127.0.0.1:{server.server_port}"
try:
    with sync_playwright() as p:
        executable = os.getenv("CHROMIUM")
        b = p.chromium.launch(executable_path=executable, headless=True, args=["--no-sandbox","--mute-audio"])
        c = b.new_context(viewport={"width":1050,"height":650},locale="ru-RU")
        page = c.new_page()
        errors=[]; externals=[]
        page.on("pageerror",lambda e: errors.append(str(e)))
        page.route("**/*",lambda route: route.continue_() if route.request.url.startswith(base+"/") else (externals.append(route.request.url),route.abort()))
        page.add_init_script("window.launches=[];window.open=(...args)=>{window.launches.push(args);return null}")
        page.goto(base+"/apps/browser/")
        page.wait_for_function("document.querySelectorAll('.shortcut').length === 8")
        assert page.evaluate("window.launches.length")==0
        page.locator("#address").fill("javascript:alert(1)")
        page.locator("#address").press("Enter")
        assert page.locator("#status").get_attribute("data-error")=="true"
        assert page.evaluate("window.launches.length")==0
        page.locator("#historyEnabled").check()
        page.locator("#address").fill("https://example.org/a?token=hidden#x")
        page.locator("#address").press("Enter")
        assert page.evaluate("window.launches[0]")==["https://example.org/a?token=hidden#x","_blank","noopener,noreferrer"]
        page.locator("#bookmark").click()
        storage=page.evaluate("JSON.stringify(localStorage)")
        assert "hidden" not in storage and "/a?" not in storage
        assert page.locator("#bookmarks .row").count()==1
        page.locator("#address").fill("secret search term")
        page.locator("#address").press("Enter")
        assert "secret search" not in page.evaluate("JSON.stringify(localStorage)")
        assert page.locator("#bookmark").is_disabled()
        page.locator("#back").click()
        assert page.evaluate("window.launches.length")==2
        assert page.locator("#bookmark").is_enabled()
        page.locator("#forward").click()
        assert page.evaluate("window.launches.length")==2
        page.locator("#privacy").click()
        assert page.locator("#history .row").count()==0
        assert page.locator("#address").input_value()==""
        page.locator("#address").fill("private.example")
        page.locator("#address").press("Enter")
        assert "private.example" not in page.evaluate("JSON.stringify(localStorage)")
        page.locator("#privacy").click()
        assert page.locator("#history .row").count()==1
        page.locator("#shortcuts .shortcut").nth(0).click()
        assert page.evaluate("window.launches.at(-1)[0]")==base+"/apps/milo/"
        page.locator("#lang").click()
        assert page.locator("html").get_attribute("lang")=="en"
        page.reload()
        assert page.locator("html").get_attribute("lang")=="en"
        assert page.locator("#bookmarks .row").count()==1
        page.on("dialog",lambda dialog:dialog.accept())
        page.locator("#clearHistory").click()
        assert page.locator("#history .row").count()==0
        page.locator("#clearBookmarks").click()
        assert page.locator("#bookmarks .row").count()==0
        for width in [320,390,720,1050]:
            page.set_viewport_size({"width":width,"height":700})
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"),width
        assert errors==[],errors
        assert externals==[],externals
        print("Browser UI smoke passed: 320/390/720/1050 widths, RU/EN, persistence/clear/private, navigation, explicit mock launch, zero external requests/errors")
        if os.getenv("SCREENSHOT"):
            page.screenshot(path=os.getenv("SCREENSHOT"),full_page=True)
        b.close()
finally:
    server.shutdown()
