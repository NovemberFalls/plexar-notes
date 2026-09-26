import sys,json
from playwright.sync_api import sync_playwright
D="qa/evidence/T-fc681a17fa/"
def seed(p,url):
    p.goto(url); p.evaluate("localStorage.clear()"); p.reload()
with sync_playwright() as s:
    b=s.chromium.launch(); p=b.new_page()
    errs=[]; p.on("pageerror",lambda e:errs.append(str(e)))
    p.goto("file:///C:/Users/lenbo/AppData/Local/Temp/pxbefore/index.html"); p.evaluate("localStorage.clear()"); p.reload()
    for t in ["old #a","mid","new #a"]:
        p.fill("#text",t); p.click("#add button")
    p.screenshot(path=D+"00_before_task.png")
    u="file:///C:/Code/Personal/plexar-notes/index.html"
    p.goto(u); p.evaluate("localStorage.clear()"); p.reload()
    assert p.inner_text("#empty").strip()=="No notes yet" and p.is_visible("#empty"), p.inner_text("#empty")
    p.screenshot(path=D+"01_empty.png")
    for t in ["first #a","second","third #a"]:
        p.fill("#text",t); p.click("#add button")
    assert not p.is_visible("#empty")
    assert p.inner_text("#count").strip()=="3 notes"
    tx=p.eval_on_selector_all("#list .text","e=>e.map(x=>x.textContent)")
    assert tx==["third #a","second","first #a"],tx
    p.fill("#search","first"); assert p.inner_text("#count").strip()=="1 of 3 notes"
    p.fill("#search","zzz"); assert p.inner_text("#empty").strip()=="Nothing matches" and p.is_visible("#empty")
    p.screenshot(path=D+"02_nomatch.png")
    p.fill("#search",""); p.click("#list .chip"); assert p.inner_text("#count").strip()=="2 of 3 notes"
    p.screenshot(path=D+"99_after_task.png")
    p.click("#filter-clear")
    for i in range(3): p.click("#list li button:has-text('Delete')")
    assert p.inner_text("#empty").strip()=="No notes yet"
    p.fill("#text","x"); p.click("#add button"); assert p.inner_text("#count").strip()=="1 note"
    assert not errs,errs
    print("OK"); b.close()
