import sys
from playwright.sync_api import sync_playwright
D='qa/evidence/T-1c8fbec2fe/'
import pathlib; url=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else 'index.html').resolve().as_uri()
out=sys.argv[2] if len(sys.argv)>2 else '99_after_task.png'
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(); pg.goto(url)
    for t in ['buy milk #home #Work','call bob #work','plain note']:
        pg.fill('#text',t); pg.click('#add button')
    pg.screenshot(path=D+out)
    if 'before' in out: sys.exit(0)
    assert pg.locator('li').count()==3
    assert pg.locator('li .chip').count()==3
    pg.locator('li .chip',has_text='#work').first.click()
    assert pg.locator('li').count()==2
    assert pg.locator('#filter').is_visible()
    pg.screenshot(path=D+'50_filtered.png')
    pg.click('#filter-clear'); assert pg.locator('li').count()==3
    pg.reload(); assert pg.locator('li').count()==3
    pg.locator('li .text').nth(2).click(); pg.keyboard.press('Control+A'); pg.keyboard.type('plain #new'); pg.keyboard.press('Enter')
    assert pg.locator('li .chip',has_text='#new').count()==1
    pg.locator('li button',has_text='Delete').first.click(); assert pg.locator('li').count()==2
    pg.screenshot(path=D+out)
    print('ok')
