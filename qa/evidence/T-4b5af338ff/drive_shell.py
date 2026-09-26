import subprocess,tempfile,os,time,sys
from playwright.sync_api import sync_playwright
E=os.path.dirname(os.path.abspath(__file__))
d=tempfile.mkdtemp(prefix="pxnotes")
os.makedirs(d+"/Proj/Deep")
open(d+"/Proj/Deep/Plan.md","w").write("# Plan\n\n- [x] done\n- [ ] todo\n\n| a | b |\n|---|---|\n| 1 | 2 |\n\n> quote\n\n```js\nlet x=1\n```\n\n---\n")
open(d+"/Top.md","w").write("# Top\nhello")
open(d+"/pic.png","wb").write(b"x")
p=subprocess.Popen(["node","server.js",d,"--port","4577"],cwd=os.path.join(E,"../../.."),env={**os.environ,"PORT":"4577"})
time.sleep(1.5)
U="http://localhost:4577/"
try:
  with sync_playwright() as pw:
    b=pw.chromium.launch();pg=b.new_page(viewport={"width":1200,"height":800});pg.goto(U)
    pg.wait_for_selector(".tree-row")
    assert pg.inner_text("#empty")=="Open a note from the folder tree"
    assert "Plexar Notes" in pg.inner_text(".app-name") and os.path.basename(d) in pg.inner_text("#folder-name")
    pg.screenshot(path=E+"/01_empty.png")
    assert pg.is_disabled(".tree-file.is-other")
    pg.click(".tree-folder >> text=Proj"); pg.click(".tree-folder >> text=Deep")
    pg.click(".tree-file >> text=Plan.md")
    pg.wait_for_selector("#note-body table")
    assert pg.inner_text("#note-title")=="Plan"; assert pg.url.endswith("#/Proj/Deep/Plan.md")
    assert pg.locator(".is-current").count()==1
    pg.screenshot(path=E+"/02_open_note.png")
    pg.reload(); pg.wait_for_selector("#note-body table")
    assert pg.inner_text("#note-title")=="Plan" and pg.locator(".tree-file.is-current").count()==1
    pg.screenshot(path=E+"/99_after_task.png")
    open(d+"/New.md","w").write("n")
    pg.click("#refresh"); pg.wait_for_selector("text=New.md")
    pg.screenshot(path=E+"/03_refreshed.png")
    b.close()
  print("OK")
finally: p.terminate()
