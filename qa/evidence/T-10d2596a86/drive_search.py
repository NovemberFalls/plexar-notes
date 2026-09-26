import subprocess,tempfile,os,time,sys
from playwright.sync_api import sync_playwright
E=os.path.dirname(os.path.abspath(__file__)); root=os.path.abspath(os.path.join(E,"..","..",".."))
tmp=tempfile.mkdtemp(); os.makedirs(tmp+"/Sub")
open(tmp+"/Alpha.md","w").write("# Alpha\nThe quick brown fox <b>x</b>\n")
open(tmp+"/Sub/Beta.md","w").write("# Beta\nAnother Fox here\n")
port=os.environ.get("PORT","4599")
env=dict(os.environ,PORT=port)
p=subprocess.Popen(["node","-e",f"require('./server.js').createServer(process.argv[1]).listen({port},'127.0.0.1')",tmp],cwd=root)
time.sleep(1.5)
try:
  with sync_playwright() as pw:
    b=pw.chromium.launch(); pg=b.new_page(viewport={"width":1200,"height":750})
    errs=[]; pg.on("pageerror",lambda e:errs.append(str(e)))
    pg.goto(f"http://127.0.0.1:{port}/"); pg.wait_for_selector(".tree-row")
    pg.screenshot(path=E+"/00_start.png")
    pg.keyboard.press("Control+p"); pg.wait_for_selector("#palette:not([hidden])")
    pg.keyboard.type("beta"); pg.screenshot(path=E+"/01_palette.png")
    assert pg.locator(".palette-item").count()==1
    pg.keyboard.press("Enter"); pg.wait_for_function("location.hash.includes('Beta')")
    assert pg.locator("#palette").is_hidden()
    pg.click("#quick-open"); assert pg.locator("#palette").is_visible()
    pg.keyboard.press("Escape"); assert pg.locator("#palette").is_hidden()
    pg.keyboard.press("Control+Shift+F"); pg.keyboard.type("fox")
    pg.wait_for_selector(".search-hit mark"); pg.screenshot(path=E+"/02_search.png")
    assert pg.locator(".search-group").count()==2
    assert pg.locator("#search-results b").count()==0
    pg.locator(".search-hit").first.click(); pg.wait_for_function("location.hash.includes('Alpha')")
    pg.fill("#search-input","zzzq"); pg.wait_for_selector("text=No matches"); pg.screenshot(path=E+"/03_none.png")
    assert not errs,errs
    b.close()
  print("OK")
finally: p.terminate()
