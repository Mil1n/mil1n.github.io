"""Browser regression with synthetic amounts. No external requests."""
import os, json, threading, functools
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[2]
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
server=ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Quiet,directory=str(ROOT)))
threading.Thread(target=server.serve_forever,daemon=True).start()
base=f"http://127.0.0.1:{server.server_port}/"
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=os.getenv("CHROMIUM") or None,args=['--no-sandbox','--mute-audio'])
 p=browser.new_page(viewport={"width":1280,"height":920},accept_downloads=True)
 errors=[];external=[]
 p.on("pageerror",lambda e: errors.append(str(e)))
 def route(r):
  if r.request.url.startswith(base):r.continue_()
  else:external.append(r.request.url);r.abort()
 p.route("**/*",route)
 p.add_init_script("if (!localStorage.getItem('mil1n-os:language')) localStorage.setItem('mil1n-os:language', 'en')")
 p.goto(base+"apps/finance/")
 assert p.locator("html").get_attribute("lang")=="en"
 p.locator("#lang").click()
 p.locator("#lang").click()
 assert p.locator("html").get_attribute("lang")=="en"
 p.locator("#month").fill("2026-12");p.locator("#month").dispatch_event("change")
 def fill(name,value):p.locator("#field-"+name).fill(str(value))
 def save():p.locator("#submit").click();assert not p.locator("#dialog").is_visible()
 def new_record(note,amount,date="2026-12-28",type="expense",category="food"):
  p.locator("#addRecord").click();p.locator("#field-type").select_option(type);p.locator("#field-category").select_option(category);fill("date",date);fill("amount",amount);fill("note",note);save()
 new_record("Synthetic groceries","123.45")
 new_record("Fixture salary","1000.00",type="income",category="salary")
 assert p.locator("#balance").inner_text().endswith("876.55")
 p.locator("#records .row").filter(has_text="Synthetic groceries").get_by_role("button",name="Edit").click();fill("amount","100.05");save()
 assert p.locator("#balance").inner_text().endswith("899.95")
 p.locator("#addBudget").click();p.locator("#field-category").select_option("food");fill("limit","75");save();assert "Limit exceeded" in p.locator("#budgets").inner_text()
 p.locator("#addGoal").click();fill("name","Fixture Goal");fill("target",500);fill("saved",123);save()
 p.locator("#addInstallment").click();fill("name","Fixture Plan");fill("total",600);fill("monthly",100);fill("initialPaid",0);fill("dueDay",15);save()
 p.locator("#installments").get_by_role("button",name="Record payment").click();fill("date","2026-12-28");save()
 assert p.locator("#remaining").inner_text().endswith("500.00")
 assert p.locator("#expense").inner_text().endswith("200.05")
 # Confirm before destructive actions; cancel leaves record present.
 row=p.locator("#records .row").filter(has_text="Fixture Plan")
 row.get_by_role("button",name="Delete").click();p.locator("#cancel").click();assert row.count()==1
 row.get_by_role("button",name="Edit").click();fill("amount",700);p.locator("#submit").click();assert p.locator("#dialog").is_visible();p.locator("#cancel").click()
 new_record("=1+2","0.01")
 with p.expect_download() as downloaded:p.locator("#csv").click()
 assert "'=1+2" in downloaded.value.path().read_text()
 with p.expect_download() as downloaded:p.locator("#export").click()
 backup=downloaded.value.path().read_bytes();assert len(json.loads(backup)["records"])==4
 p.reload();assert p.locator("html").get_attribute("lang")=="en"
 p.locator("#month").fill("2026-12");p.locator("#month").dispatch_event("change")
 assert p.locator("#expense").inner_text().endswith("200.06")
 p.locator("#clear").click();p.locator("#cancel").click();assert p.locator("#records .row").count()==4
 p.locator("#clear").click();save();assert p.locator("#records .row").count()==0
 p.locator("#file").set_input_files({"name":"backup.json","mimeType":"application/json","buffer":backup})
 p.locator("#dialog").wait_for();assert "Transactions: 4" in p.locator("#fields").inner_text()
 p.locator("#cancel").click();assert p.locator("#records .row").count()==0
 p.locator("#file").set_input_files({"name":"backup.json","mimeType":"application/json","buffer":backup});p.locator("#dialog").wait_for();save()
 assert p.locator("#records .row").count()==4
 p.locator("#file").set_input_files({"name":"invalid.json","mimeType":"application/json","buffer":b'{"version":1,"currency":"RUB","records":[]}'})
 p.locator("#status").filter(has_text="Unable").wait_for()
 assert p.locator("#records .row").count()==4
 p.locator("#lang").click()
 for width,height in [(1280,920),(900,700),(390,844),(320,620)]:
  p.set_viewport_size({"width":width,"height":height});assert p.evaluate("document.documentElement.scrollWidth <= innerWidth")
 if os.getenv("SCREENSHOTS"):
  p.locator("#file").set_input_files({"name":"backup.json","mimeType":"application/json","buffer":backup});p.locator("#dialog").wait_for();save()
  from PIL import Image
  import io
  for width,height,name in [(1280,920,"dashboard"),(390,844,"mobile")]:
   p.set_viewport_size({"width":width,"height":height});p.wait_for_timeout(100)
   Image.open(io.BytesIO(p.screenshot(full_page=True))).save(Path(__file__).parent/(name+".webp"),quality=86)
 assert not errors,errors
 assert not external,external
 browser.close()
server.shutdown()
print("Finance browser checks passed")
