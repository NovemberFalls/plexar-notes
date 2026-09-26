import subprocess, os, time, shutil
from playwright.sync_api import sync_playwright

D = "qa/evidence/T-427dac44ee/"
ROOT = "C:/tmp/qn2"

if os.path.exists(ROOT):
    shutil.rmtree(ROOT)
os.makedirs(os.path.join(ROOT, "dir"), exist_ok=True)
with open(os.path.join(ROOT, "a.md"), "w") as f:
    f.write("# A")
with open(os.path.join(ROOT, "dir", "b.md"), "w") as f:
    f.write("# B")

env = dict(os.environ, PORT="3918")
p = subprocess.Popen(["node", "server.js", ROOT], env=env)
time.sleep(1.5)

dl = []
prompt_answer = {"value": "renamed"}
page_errors = []
console_errors = []

try:
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        pg = b.new_page()

        def on_dialog(d):
            dl.append((d.type, d.message))
            if d.type == "prompt":
                d.accept(prompt_answer["value"])
            else:
                d.accept()

        pg.on("dialog", on_dialog)
        pg.on("pageerror", lambda e: page_errors.append(str(e)))
        pg.on("console", lambda m: console_errors.append(m.text) if m.type == "error" else None)

        pg.goto("http://localhost:3918/#a.md")
        pg.wait_for_selector(".tree-file")

        # Rename
        prompt_answer["value"] = "renamed"
        pg.click(".tree-file[data-path='a.md']", button="right")
        pg.click("text=Rename")
        pg.wait_for_timeout(500)
        pg.screenshot(path=D + "10_renamed.png")
        assert os.path.exists(os.path.join(ROOT, "renamed.md")), "renamed.md not found"
        assert not os.path.exists(os.path.join(ROOT, "a.md")), "a.md still exists"
        pg.wait_for_function("location.hash.includes('renamed')")

        # Move
        pg.click(".tree-file[data-path='renamed.md']", button="right")
        pg.click("text=Move to...")
        pg.screenshot(path=D + "11_picker.png")
        pg.click(".picker-item:has-text('dir')")
        pg.wait_for_timeout(500)
        assert os.path.exists(os.path.join(ROOT, "dir", "renamed.md")), "dir/renamed.md not found"
        pg.wait_for_function("location.hash.includes('dir/renamed')")
        pg.screenshot(path=D + "12_moved.png")

        # F2 rename
        prompt_answer["value"] = "again"
        pg.click(".tree-file[data-path='dir/renamed.md']")
        pg.focus(".tree-file[data-path='dir/renamed.md']")
        pg.keyboard.press("F2")
        pg.wait_for_timeout(500)
        assert any(t == "prompt" and "Rename" in m for t, m in dl), f"no rename prompt seen: {dl}"
        assert os.path.exists(os.path.join(ROOT, "dir", "again.md")), "dir/again.md not found"

        # Delete key
        pg.focus(".tree-file[data-path='dir/again.md']")
        pg.keyboard.press("Delete")
        pg.wait_for_timeout(500)
        assert any(t == "confirm" and m == "Delete the file again.md?" for t, m in dl), f"no matching delete confirm: {dl}"
        assert not os.path.exists(os.path.join(ROOT, "dir", "again.md")), "dir/again.md still exists"
        assert pg.locator(".tree-file[data-path='dir/again.md']").count() == 0
        h = pg.evaluate("location.hash")
        assert h in ("", "#"), f"hash not empty after delete: {h}"
        pg.screenshot(path=D + "13_deleted.png")

        # Folder delete via menu
        pg.click(".tree-folder[data-path='dir']", button="right")
        pg.click("text=Delete")
        pg.wait_for_timeout(500)
        assert any(t == "confirm" and m == "Delete the folder dir and everything in it?" for t, m in dl), f"no matching folder delete confirm: {dl}"
        assert not os.path.exists(os.path.join(ROOT, "dir")), "dir still exists"

        # Header layout
        sidebar_box = pg.locator(".sidebar-actions").bounding_box()
        appname_box = pg.locator(".app-name").bounding_box()

        def intersects(a, b):
            return not (a["x"] + a["width"] <= b["x"] or b["x"] + b["width"] <= a["x"] or
                        a["y"] + a["height"] <= b["y"] or b["y"] + b["height"] <= a["y"])

        assert not intersects(sidebar_box, appname_box), f"sidebar-actions and app-name overlap: {sidebar_box} {appname_box}"
        pg.screenshot(path=D + "14_header.png")

        assert not page_errors, f"page errors: {page_errors}"
        assert not console_errors, f"console errors: {console_errors}"

        b.close()
finally:
    p.terminate()

print("ok", dl)
