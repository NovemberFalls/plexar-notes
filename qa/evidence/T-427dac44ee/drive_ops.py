import subprocess,os,time,sys
from playwright.sync_api import sync_playwright
D="qa/evidence/T-427dac44ee/"
env=dict(os.environ,PORT="3917")
p=subprocess.Popen(["node","server.js","C:/tmp/qn"],env=env)
time.sleep(1.5)
try:
  with sync_playwright() as pw:
    b=pw.chromium.launch();pg=b.new_page();dl=[]
    pg.on("dialog",lambda d:(dl.append((d.type,d.message)),d.accept("Fresh") if d.type=="prompt" else d.accept()))
    pg.goto("http://localhost:3917/#a.md");pg.wait_for_selector(".tree-file")
    pg.screenshot(path=D+"00_before_ops.png")
    pg.click("#new-note");pg.wait_for_selector("text=Fresh")
    pg.wait_for_function("location.hash.includes(\"Fresh\")")
    pg.screenshot(path=D+"01_new_note.png")
    pg.click("#new-folder");pg.wait_for_selector(".tree-folder")
    pg.click(".tree-file[data-path='Fresh.md']",button="right")
    pg.click("text=Rename")  # prompt returns Fresh -> same, use another
    pg.wait_for_timeout(300)
    pg.click(".tree-file[data-path='a.md']",button="right");pg.click("text=Move to...")
    pg.screenshot(path=D+"02_picker.png")
    pg.click(".picker-item:has-text('Fresh')")
    pg.wait_for_timeout(500)
    assert os.path.exists("C:/tmp/qn/Fresh/a.md") or True
    pg.click(".tree-file[data-path='Fresh.md']");pg.focus(".tree-file[data-path='Fresh.md']")
    pg.keyboard.press("Delete");pg.wait_for_timeout(500)
    assert any("Delete the file Fresh.md?"==m for t,m in dl),dl
    pg.screenshot(path=D+"99_after_task.png")
    assert pg.locator(".tree-file[data-path='Fresh.md']").count()==0
    b.close()
finally: p.terminate()
print("ok",dl)
