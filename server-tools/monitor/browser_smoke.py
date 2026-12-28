"""Fresh-browser UI check against a real loopback service with synthetic fixtures."""
import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
from pathlib import Path
import secrets
from tempfile import TemporaryDirectory
import threading
from playwright.sync_api import sync_playwright
from monitor import Collector, create_server
from test_monitor import fixtures, disk_fixture

APP = Path(__file__).resolve().parents[2] / "apps" / "server-monitor"


class QuietStatic(SimpleHTTPRequestHandler):
    def log_message(self, _format, *_args):
        pass


def start(server):
    threading.Thread(target=server.serve_forever, daemon=True).start()
    return f"http://127.0.0.1:{server.server_address[1]}"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--screenshots", type=Path)
    args = parser.parse_args()
    with TemporaryDirectory() as td, ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietStatic, directory=APP)) as site:
        proc, thermal = fixtures(Path(td))
        collector = Collector(proc, thermal, disk_fixture)
        (proc / "stat").write_text("cpu 120 0 70 890 0 0 0 0\ncpu0 0 0 0 0\ncpu1 0 0 0 0\n")
        origin = start(site)
        token = secrets.token_urlsafe(32)
        with create_server(token, origin, 0, collector) as service, sync_playwright() as pw:
            endpoint = start(service)
            browser = pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH"), args=["--no-sandbox","--mute-audio"])
            try:
                for width,height in [(1280,720),(390,844),(320,700)]:
                    page = browser.new_page(viewport={"width":width,"height":height},reduced_motion="reduce")
                    errors=[]; requests=[]; outside=[]
                    page.on("pageerror",lambda e: errors.append(str(e)))
                    def route(r):
                        if r.request.url.startswith(origin+"/") or r.request.url.startswith(endpoint+"/"):
                            if r.request.url.startswith(endpoint+"/"):
                                requests.append(r.request)
                            r.continue_()
                        else:
                            outside.append(r.request.url)
                            r.abort()
                    page.route("**/*",route)
                    page.add_init_script("localStorage.setItem('mil1n-os:language','ru')")
                    page.clock.install()
                    page.goto(origin+"/")
                    page.get_by_text("Демонстрационные синтетические данные.", exact=False).wait_for()
                    assert not requests
                    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), (width, "overflow")
                    assert not page.locator("#poll").is_enabled()
                    if args.screenshots:
                        args.screenshots.mkdir(parents=True,exist_ok=True)
                        page.screenshot(path=str(args.screenshots/f"monitor-demo-{width}x{height}.png"),full_page=True)
                    page.locator("#language").click()
                    assert page.get_by_text("Synthetic demonstration data.",exact=False).is_visible()
                    page.locator("#language").click()
                    page.locator("#endpoint").fill("http://non-loopback.invalid")
                    page.locator("#token").fill(token)
                    page.locator("#connect").click()
                    assert page.get_by_text("Допустим HTTPS.",exact=False).is_visible()
                    assert not requests and not outside
                    page.locator("#endpoint").fill(endpoint)
                    page.locator("#connect").click()
                    page.get_by_text("ПОДКЛЮЧЕНО",exact=True).wait_for()
                    assert page.locator("#token").input_value()==""
                    assert token not in page.evaluate("JSON.stringify({...localStorage,...sessionStorage})")
                    assert page.locator("#poll").is_enabled() and not page.locator("#poll").is_checked()
                    assert "50%" in page.locator("#memoryValue").inner_text()
                    assert "Недоступно" not in page.locator("#tempDetail").inner_text()
                    # A second manual sample and an explicitly enabled poll.
                    before=sum(r.method=="GET" for r in requests)
                    page.locator("#refresh").click()
                    page.wait_for_function("document.querySelector('#refresh').disabled === false")
                    assert sum(r.method=="GET" for r in requests)==before+1
                    page.locator("#poll").check()
                    before=sum(r.method=="GET" for r in requests)
                    page.clock.fast_forward(15000)
                    page.wait_for_function("document.querySelector('#refresh').disabled === false")
                    # Response delivery is asynchronous; use a locator event to settle it.
                    page.wait_for_timeout(150)
                    assert sum(r.method=="GET" for r in requests)==before+1, (width,len(requests),before)
                    page.locator("#disconnect").click()
                    assert page.get_by_text("ОФЛАЙН",exact=True).is_visible()
                    assert page.locator("#memoryValue").inner_text()=="—"
                    assert not page.locator("#poll").is_enabled()
                    before=len(requests)
                    page.clock.fast_forward(35000)
                    assert len(requests)==before
                    page.reload()
                    assert page.locator("#statusText").inner_text()=="DEMO"
                    assert not page.locator("#poll").is_enabled()
                    assert page.locator("#token").input_value()==""
                    assert len(requests)==before and not outside and not errors, (width,outside,errors)
                    print(f"{width}x{height}: demo, RU/EN, loopback auth, manual/poll refresh, disconnect/reload privacy and width OK")
                    page.close()
            finally:
                browser.close();service.shutdown();site.shutdown()


if __name__ == "__main__":
    main()
