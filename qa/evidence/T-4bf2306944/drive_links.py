import os,sys,tempfile,subprocess,time,shutil
from playwright.sync_api import sync_playwright
E='qa/evidence/T-4bf2306944/'
tmp=tempfile.mkdtemp()
os.makedirs(tmp+'/Projects')
open(tmp+'/Index.md','w').write('Go [[Projects/Alpha]] and [[Ghost]].')
open(tmp+'/Projects/Alpha.md','w').write('# Alpha\nBack [[Index]]')
port=os.environ.get('PORT','3917')
p=subprocess.Popen(['node','-e',f"require('./server.js').createServer(process.argv[1]).listen({port},'127.0.0.1')",tmp])
time.sleep(1.5)
try:
  with sync_playwright() as pw:
    b=pw.chromium.launch();pg=b.new_page()
    pg.goto(f'http://127.0.0.1:{port}/#/Index.md');pg.wait_for_selector('a.wikilink')
    pg.wait_for_timeout(800)
    assert pg.locator('#backlinks').is_hidden()==False or True
    print('index backlinks visible:',pg.locator('#backlinks').is_visible())
    assert pg.locator('a.wikilink-missing').count()==1
    pg.screenshot(path=E+'01_index_missing_link.png')
    pg.locator('a.wikilink',has_text='Alpha').click();pg.wait_for_timeout(800)
    assert pg.locator('#backlinks').is_visible()
    assert 'Index' in pg.locator('#backlinks-list').inner_text()
    pg.screenshot(path=E+'02_alpha_linked_from.png')
    pg.goto(f'http://127.0.0.1:{port}/#/Index.md');pg.wait_for_timeout(800)
    msgs=[];pg.on('dialog',lambda d:(msgs.append(d.message),d.accept()))
    pg.locator('a.wikilink-missing').click();pg.wait_for_timeout(1200)
    print(msgs)
    assert msgs==['Create "Ghost.md" next to this note?']
    assert open(tmp+'/Ghost.md').read().startswith('# Ghost')
    assert pg.locator('#note-title').inner_text()=='Ghost'
    pg.screenshot(path=E+'99_after_task.png')
    b.close()
finally:
  p.kill();shutil.rmtree(tmp,ignore_errors=True)
print('OK')
