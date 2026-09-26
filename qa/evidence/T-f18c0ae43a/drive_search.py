from playwright.sync_api import sync_playwright
import pathlib
u=pathlib.Path("index.html").resolve().as_uri()
d="qa/evidence/T-f18c0ae43a/"
with sync_playwright() as p:
    b=p.chromium.launch();pg=b.new_page();pg.goto(u)
    for t in ["Buy Milk #home","fix bug #work","milk the goat #work"]:
        pg.fill("#text",t);pg.press("#text","Enter")
    n=lambda:pg.locator("#list li").count()
    assert n()==3
    pg.fill("#search","MILK");assert n()==2
    pg.screenshot(path=d+"99_after_task.png")
    pg.locator("#list .chip",has_text="#work").first.click();assert n()==1,n()
    pg.fill("#search","");assert n()==2
    pg.fill("#search","zzz");assert n()==0
    pg.screenshot(path=d+"nomatch.png")
    print("ok");b.close()
