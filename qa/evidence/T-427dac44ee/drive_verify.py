import subprocess, os, time, shutil, tempfile
from playwright.sync_api import sync_playwright
D="qa/evidence/T-427dac44ee/"
R=tempfile.mkdtemp()
os.makedirs(R+"/dir"); open(R+"/a.md","w").write("# A"); open(R+"/dir/b.md","w").write("# B"); open(R+"/dir.md","w").write("# X")
p=subprocess.Popen(["node","server.js",R],env=dict(os.environ,PORT="3931")); time.sleep(1.5)
dl=[];ans={"v":"Fresh"};errs=[]
try:
  with sync_playwright() as pw:
    b=pw.chromium.launch();pg=b.new_page()
    pg.on("dialog",lambda d:(dl.append((d.type,d.message)),d.accept(ans["v"]) if d.type=="prompt" else d.accept()))
    pg.on("pageerror",lambda e:errs.append(str(e)))
    pg.goto("http://localhost:3931/#/dir/b.md");pg.wait_for_selector(".tree-folder");pg.wait_for_selector(".tree-file[data-path='dir/b.md']")
    pg.screenshot(path=D+"20_start.png")
    pg.click("#new-note");pg.wait_for_timeout(1000);print(pg.evaluate("location.hash"),os.listdir(R+"/dir"),pg.inner_text("#sidebar-status"));pg.wait_for_function("location.hash.includes('dir/Fresh.md')")
    assert open(R+"/dir/Fresh.md").read().startswith("# Fresh")
    pg.click("#new-folder");pg.wait_for_timeout(500)
    assert os.path.isdir(R+"/dir/Fresh")
    pg.screenshot(path=D+"21_created.png")
    # 409 error inline
    ans["v"]="a"
    pg.click(".tree-file[data-path='dir/Fresh.md']",button="right");pg.click("text=Move to...")
    pg.click(".picker-item:has-text('Root folder')");pg.wait_for_timeout(500)
    assert os.path.exists(R+"/Fresh.md") and "Fresh.md" in pg.evaluate("location.hash")
    ans["v"]="a.md"
    pg.click(".tree-file[data-path='Fresh.md']",button="right");pg.click("text=Rename");pg.wait_for_timeout(500)
    st=pg.inner_text("#sidebar-status");print("status:",st);assert st.strip()
    pg.screenshot(path=D+"22_error_inline.png")
    assert not any(t=="alert" for t,_ in dl)
    # delete open note
    pg.focus(".tree-file[data-path='Fresh.md']");pg.keyboard.press("Delete");pg.wait_for_timeout(500)
    assert not os.path.exists(R+"/Fresh.md")
    assert pg.is_visible("#empty")
    pg.click(".tree-folder[data-path='dir']",button="right");pg.click("text=Delete");pg.wait_for_timeout(500)
    assert not os.path.exists(R+"/dir")
    pg.screenshot(path=D+"99_after_task.png")
    assert not errs,errs
    print(dl)
finally: p.terminate()
