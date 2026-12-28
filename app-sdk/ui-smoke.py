"""Real Chromium tests for both standalone tools and the same-origin SDK bridge.
An in-memory harness acts as the OS window map; no external site is opened.
"""
import json
import os
import threading
import time
from functools import partial
from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
shell_html=b'''<!doctype html><meta charset="utf-8"><iframe id="flow" src="/apps/flow/" style="width:100%;height:650px"></iframe><iframe id="commands" src="/apps/command-center/" style="width:100%;height:650px"></iframe><iframe id="wrong" src="/apps/flow/" style="width:100%;height:150px"></iframe><script type="module" src="/sdk-harness.mjs"></script>'''
shell_js=b'''import {installBridge} from "/app-sdk/bridge.mjs";
import {targetApp} from "/app-sdk/protocol.mjs";
window.opened=[];
installBridge({senderFor(source){for(const [dom,id] of [["flow","MIL1N-Flow"],["commands","MIL1N-Command-Center"]]){const frame=document.getElementById(dom);if(frame.contentWindow===source)return {id,path:frame.contentWindow.location.pathname}}return null;},
 targetFor(id){const a=targetApp(id);return a?.slug?{repo:id,slug:a.slug}:{repo:id,system:id.slice(1)}},openTarget(p){window.opened.push(p.repo);return true;}});
window.bridgeReady=true;'''
class Handler(SimpleHTTPRequestHandler):
 def log_message(self,*_):pass
 def do_GET(self):
  if self.path in ["/sdk-harness.html","/sdk-harness.mjs"]:
   data=shell_html if self.path.endswith(".html") else shell_js
   self.send_response(200);self.send_header("Content-Type","text/html" if self.path.endswith(".html") else "application/javascript");self.send_header("Content-Length",str(len(data)));self.end_headers();self.wfile.write(data)
  else:super().do_GET()
server=ThreadingHTTPServer(("127.0.0.1",0),partial(Handler,directory=ROOT));base=f"http://127.0.0.1:{server.server_port}"
threading.Thread(target=server.serve_forever,daemon=True).start()
try:
 with sync_playwright() as p:
  browser=p.chromium.launch(executable_path=os.getenv("CHROMIUM","/tmp/chromium"),headless=True,args=["--no-sandbox","--mute-audio"])
  context=browser.new_context(viewport={"width":1050,"height":650},locale="ru-RU")
  errors=[]; externals=[]
  def track(page):
   page.on("pageerror",lambda e: errors.append(str(e)))
   page.route("**/*",lambda route:route.continue_() if route.request.url.startswith(base+"/") else (externals.append(route.request.url),route.abort()))
   return page
  page=track(context.new_page());page.goto(base+"/apps/flow/")
  assert page.locator("#runPlan").is_disabled()
  page.locator("#preparePlan").click();assert page.locator("#planSteps li").count()==4
  assert page.locator("#runPlan").is_disabled()
  page.locator("#confirmPlan").check();assert page.locator("#runPlan").is_enabled()
  # A draft edit invalidates the previously confirmed plan.
  page.locator(".action .row-actions button").nth(1).click()
  assert page.locator("#runPlan").is_disabled() and not page.locator("#confirmPlan").is_checked()
  page.locator("#preparePlan").click();page.locator("#confirmPlan").check()
  if os.getenv("FLOW_SCREENSHOT"):page.screenshot(path=os.getenv("FLOW_SCREENSHOT"),full_page=True)
  page.locator("#runPlan").click()
  assert "Самостоятельный режим" in page.locator("#runStatus").inner_text()
  assert page.locator("#fallback a").count()==3 and page.locator("#localTimer").is_visible()
  assert len(context.pages)==1
  page.locator("#stopTimer").click()
  page.locator("#workflowName").fill("Тестовый сценарий")
  page.locator("#saveFlow").click();assert page.locator("#savedList .saved-row").count()==1
  page.reload();assert page.locator("#savedList .saved-row").count()==1
  page.locator("#savedList .load").click();assert page.locator("#runPlan").is_disabled()
  page.locator("#lang").click();assert page.locator("html").get_attribute("lang")=="en"
  for width in [320,390,720,1050]:
   page.set_viewport_size({"width":width,"height":650});assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"),width
  page.goto(base+"/apps/command-center/")
  page.locator("#command").fill("open calculator and https://evil.test")
  page.locator("#prepareCommand").click();assert page.locator("#runPlan").is_disabled()
  assert "Неизвестное" in page.locator("#draftStatus").inner_text()
  page.locator("#command").fill("открой задачи и калькулятор");page.locator("#prepareCommand").click()
  assert page.locator("#planSteps li").count()==2
  page.locator("#confirmPlan").check()
  if os.getenv("COMMAND_SCREENSHOT"):page.screenshot(path=os.getenv("COMMAND_SCREENSHOT"),full_page=True)
  page.locator("#command").fill("open weather");assert page.locator("#runPlan").is_disabled()
  page.locator("#prepareCommand").click();page.locator("#confirmPlan").check();page.locator("#runPlan").click()
  assert page.locator("#fallback a").count()==1 and len(context.pages)==1
  for width in [320,390,720,1050]:
   page.set_viewport_size({"width":width,"height":650});assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"),width
  # The same-origin iframe protocol with an actual browser postMessage roundtrip.
  page.goto(base+"/sdk-harness.html");assert page.evaluate("window.bridgeReady===true")
  f=page.frame_locator("#flow")
  f.locator("#preparePlan").click();assert page.evaluate("window.opened.length")==0
  f.locator("#confirmPlan").check();f.locator("#runPlan").click()
  deadline=time.monotonic()+3
  while page.evaluate("window.opened.length")<3 and time.monotonic()<deadline:time.sleep(.02)
  assert page.evaluate("window.opened")==["To-Do","Ultimate-Timer","Radio-Online"]
  f.locator("#runBadge").wait_for()
  c=page.frame_locator("#commands");c.locator("#command").fill("open Calculator and Weather")
  c.locator("#prepareCommand").click();assert page.evaluate("window.opened.length")==3
  c.locator("#confirmPlan").check();c.locator("#runPlan").click()
  deadline=time.monotonic()+3
  while page.evaluate("window.opened.length")<5 and time.monotonic()<deadline:time.sleep(.02)
  assert page.evaluate("window.opened")==["To-Do","Ultimate-Timer","Radio-Online","Calculator","Weather-Pulse"]
  wrong=page.frame_locator("#wrong");wrong.locator("#preparePlan").click();wrong.locator("#confirmPlan").check();wrong.locator("#runPlan").click()
  time.sleep(.25);assert page.evaluate("window.opened.length")==5
  assert errors==[] and externals==[],(errors,externals)
  print("Flow + Command Center Chromium: standalone explicit plan/confirm/run, save/load, RU/EN, widths 320/390/720/1050, no auto-popups/network; actual same-origin iframe postMessage opens only registered sources and approved app IDs")
  browser.close()
finally:server.shutdown();server.server_close()
