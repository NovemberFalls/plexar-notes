import subprocess,sys,time,pathlib
from playwright.sync_api import sync_playwright
D="qa/evidence/T-853da31a42/"
p=subprocess.Popen([sys.executable,"-m","http.server","8791"],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch();pg=b.new_page();pg.goto("http://localhost:8791/index.html")
  pg.fill("#text","hello");pg.press("#text","Enter");pg.fill("#text","other");pg.press("#text","Enter")
  pg.screenshot(path=D+"00_before_task.png")
  pg.click("li .text >> nth=0");assert pg.input_value("li input")=="hello"
  pg.screenshot(path=D+"01_editing.png")
  pg.fill("li input","  edited ");pg.press("li input","Enter")
  assert pg.inner_text("li .text >> nth=0")=="edited"
  assert "edited" in pg.evaluate("localStorage.getItem(Object.keys(localStorage)[0])")
  pg.click("li .text >> nth=1");pg.fill("li input","zzz");pg.press("li input","Escape")
  assert pg.inner_text("li .text >> nth=1")=="other"
  pg.click("li .text >> nth=1");pg.fill("li input","");pg.press("li input","Enter")
  assert pg.inner_text("li .text >> nth=1")=="other"
  pg.click("li .text >> nth=1");pg.fill("li input","q");pg.click("h1")
  assert pg.inner_text("li .text >> nth=1")=="other"
  pg.click("li button >> nth=0");assert pg.locator("li").count()==1
  pg.screenshot(path=D+"99_after_task.png");print("OK")
finally: p.kill()
