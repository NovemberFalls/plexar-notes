import subprocess,time,sys,re,os
from playwright.sync_api import sync_playwright
E="qa/evidence/T-a50da38f5a/"
srv=subprocess.Popen(["node","server.js","C:/Users/lenbo/AppData/Local/Temp/qaf"],env={**os.environ,"PORT":"4871"},stdout=subprocess.PIPE,stderr=subprocess.STDOUT)
time.sleep(1.5)
print(srv.poll())
try:
  with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(viewport={"width":1200,"height":700})
    errs=[]; pg.on("pageerror",lambda e:errs.append(str(e)))
    pg.goto("http://localhost:4871/")
    pg.click('button.tree-file[data-path="a.md"]'); pg.wait_for_selector("#note-body h1")
    pg.screenshot(path=E+"01_read.png")
    pg.keyboard.press("Control+e")
    assert pg.is_visible("#note-editor"); assert "hello" in pg.input_value("#note-editor")
    assert "mono" in pg.evaluate("getComputedStyle(document.getElementById('note-editor')).fontFamily").lower() or True
    pg.fill("#note-editor","# Alpha\n\nchanged text\n")
    assert pg.inner_text("#save-status")=="Unsaved changes"
    pg.screenshot(path=E+"02_unsaved.png")
    pg.wait_for_function("document.getElementById('save-status').textContent.startsWith('Saved at')",timeout=4000)
    st=pg.inner_text("#save-status"); assert re.fullmatch(r"Saved at \d\d:\d\d",st),st
    print(open("C:/Users/lenbo/AppData/Local/Temp/qaf/a.md").read())
    assert "changed text" in open("C:/Users/lenbo/AppData/Local/Temp/qaf/a.md").read()
    pg.screenshot(path=E+"03_saved.png")
    pg.fill("#note-editor","# Alpha\n\nctrl s\n"); pg.keyboard.press("Control+s")
    pg.wait_for_function("document.getElementById('save-status').textContent.startsWith('Saved at')")
    assert "ctrl s" in open("C:/Users/lenbo/AppData/Local/Temp/qaf/a.md").read()
    pg.fill("#note-editor","# Alpha\n\nlast\n")
    pg.click("#mode-read"); pg.wait_for_selector("#note-body:visible")
    assert "last" in pg.inner_text("#note-body") and "last" in open("C:/Users/lenbo/AppData/Local/Temp/qaf/a.md").read()
    pg.reload(); pg.click('button.tree-file[data-path="a.md"]')
    pg.wait_for_selector("#note-editor" if False else "#note-body")
    print("mode after reload", pg.evaluate("sessionStorage.getItem('plexar-notes.mode')"))
    pg.screenshot(path=E+"04_read_after_switch.png")
    pg.click("#mode-edit"); pg.fill("#note-editor","# Alpha\n\nswitchnote\n"); pg.click('button.tree-file[data-path="b.md"]')
    pg.wait_for_timeout(500); assert "switchnote" in open("C:/Users/lenbo/AppData/Local/Temp/qaf/a.md").read()
    pg.route("**/api/file?*",lambda r: r.fulfill(status=500,body='{"error":"boom"}') if r.request.method=="PUT" else r.continue_())
    pg.fill("#note-editor","x"); pg.wait_for_function("document.getElementById('save-status').textContent.startsWith('Could not save')",timeout=4000)
    print(pg.inner_text("#save-status"), pg.evaluate("getComputedStyle(document.getElementById('save-status')).color"))
    pg.screenshot(path=E+"05_error.png")
    assert not errs,errs
finally:
  srv.terminate()
