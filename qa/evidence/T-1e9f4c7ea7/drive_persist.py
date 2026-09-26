import sys,subprocess,time
from playwright.sync_api import sync_playwright
root=sys.argv[1]; shot=sys.argv[2]; port=sys.argv[3]
srv=subprocess.Popen([sys.executable,"-m","http.server",port,"-d",root],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
time.sleep(1.5)
try:
  with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(); errs=[]
    pg.on("pageerror",lambda e:errs.append(str(e)))
    pg.goto(f"http://localhost:{port}/index.html")
    for t in ("alpha","beta"):
        pg.fill("#text",t); pg.press("#text","Enter")
    pg.screenshot(path=shot+"_added.png")
    pg.reload()
    items=pg.locator("#list li").all_inner_texts(); print("after reload",items)
    pg.screenshot(path=shot+".png")
    ok=len(items)==2 and "alpha" in items[0]
    pg.locator("#list li button").first.click(); pg.reload()
    items2=pg.locator("#list li").all_inner_texts(); print("after delete+reload",items2)
    print("errors",errs)
    sys.exit(0 if (ok and len(items2)==1 and "beta" in items2[0] and not errs) else 1)
finally: srv.terminate()
