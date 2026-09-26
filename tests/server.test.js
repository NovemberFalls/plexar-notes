const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { ensureFolder, createServer } = require("../server.js");

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "plexar-notes-server-"));
const server = createServer(tmp);
let base;

test.before(async () => {
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});

test.after(async () => {
  await new Promise(resolve => server.close(resolve));
  fs.rmSync(tmp, { recursive: true, force: true });
});

const q = rel => encodeURIComponent(rel);
const get = rel => fetch(`${base}/api/file?path=${q(rel)}`);
const put = (rel, body) => fetch(`${base}/api/file?path=${q(rel)}`, { method: "PUT", body });
const del = rel => fetch(`${base}/api/file?path=${q(rel)}`, { method: "DELETE" });
const mkdir = rel => fetch(`${base}/api/folder?path=${q(rel)}`, { method: "POST" });
const move = (from, to) =>
  fetch(`${base}/api/move`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ from, to }),
  });
const tree = async () => (await fetch(`${base}/api/tree`)).json();

function find(node, rel) {
  if (node.path === rel) return node;
  for (const child of node.children || []) {
    const hit = find(child, rel);
    if (hit) return hit;
  }
  return null;
}

test("ensureFolder creates the folder and Welcome.md only when missing", () => {
  const fresh = path.join(tmp, "fresh-folder");
  assert.ok(!fs.existsSync(fresh));
  assert.strictEqual(ensureFolder(fresh), true);
  const welcome = path.join(fresh, "Welcome.md");
  assert.ok(fs.existsSync(welcome));
  const text = fs.readFileSync(welcome, "utf8");
  assert.match(text, /\[\[/);
  assert.match(text, /Ctrl\+P/);
  assert.doesNotMatch(text, /vault/i);

  // Existing folder: nothing is written, an existing note is untouched.
  fs.rmSync(welcome);
  fs.writeFileSync(path.join(fresh, "Mine.md"), "mine", "utf8");
  assert.strictEqual(ensureFolder(fresh), false);
  assert.ok(!fs.existsSync(welcome));
  assert.strictEqual(fs.readFileSync(path.join(fresh, "Mine.md"), "utf8"), "mine");
  fs.rmSync(fresh, { recursive: true });
});

test("info returns the basename of the served folder", async () => {
  const r = await fetch(`${base}/api/info`);
  assert.strictEqual(r.status, 200);
  assert.deepStrictEqual(await r.json(), { folder: path.basename(tmp) });
});

test("tree lists a nested folder and file with posix paths", async () => {
  fs.mkdirSync(path.join(tmp, "Projects", "Deep"), { recursive: true });
  fs.writeFileSync(path.join(tmp, "Projects", "Deep", "Plan.md"), "# Plan", "utf8");
  fs.writeFileSync(path.join(tmp, ".hidden.md"), "secret", "utf8");
  const t = await tree();
  assert.strictEqual(t.type, "folder");
  const folder = find(t, "Projects/Deep");
  assert.ok(folder, "nested folder present");
  assert.strictEqual(folder.type, "folder");
  const file = find(t, "Projects/Deep/Plan.md");
  assert.ok(file, "nested file present");
  assert.strictEqual(file.type, "file");
  assert.strictEqual(find(t, ".hidden.md"), null, "dotfiles are skipped");
  const all = JSON.stringify(t);
  assert.ok(!all.includes("\\\\"), "no backslashes in paths");
});

test("write then read round-trips content", async () => {
  const content = "# Hello\n\nSome text with unicode: héllo → ✓\n";
  const w = await put("Sub/New Note.md", content);
  assert.strictEqual(w.status, 200);
  const wj = await w.json();
  assert.strictEqual(wj.ok, true);
  assert.ok(!Number.isNaN(Date.parse(wj.mtime)), "mtime is an ISO date");

  const r = await get("Sub/New Note.md");
  assert.strictEqual(r.status, 200);
  const rj = await r.json();
  assert.strictEqual(rj.path, "Sub/New Note.md");
  assert.strictEqual(rj.content, content);
  assert.ok(!Number.isNaN(Date.parse(rj.mtime)));

  assert.strictEqual((await get("does-not-exist.md")).status, 404);
});

test("create folder", async () => {
  const r = await mkdir("Archive");
  assert.strictEqual(r.status, 200);
  assert.deepStrictEqual(await r.json(), { ok: true });
  assert.ok(fs.statSync(path.join(tmp, "Archive")).isDirectory());
});

test("move a file into the new folder, 409 on an existing target", async () => {
  await put("Moving.md", "moving");
  const r = await move("Moving.md", "Archive/Moved.md");
  assert.strictEqual(r.status, 200);
  assert.ok(!fs.existsSync(path.join(tmp, "Moving.md")));
  assert.strictEqual(fs.readFileSync(path.join(tmp, "Archive", "Moved.md"), "utf8"), "moving");

  await put("Other.md", "other");
  const conflict = await move("Other.md", "Archive/Moved.md");
  assert.strictEqual(conflict.status, 409);
  assert.ok((await conflict.json()).error);
  assert.strictEqual(fs.readFileSync(path.join(tmp, "Archive", "Moved.md"), "utf8"), "moving");

  // Folders move too.
  const rf = await move("Archive", "Boxed");
  assert.strictEqual(rf.status, 200);
  assert.ok(fs.existsSync(path.join(tmp, "Boxed", "Moved.md")));
});

test("delete file and delete folder recursively", async () => {
  await put("Gone.md", "bye");
  const r = await del("Gone.md");
  assert.strictEqual(r.status, 200);
  assert.ok(!fs.existsSync(path.join(tmp, "Gone.md")));

  await put("Trash/inner/deep.md", "x");
  const rf = await del("Trash");
  assert.strictEqual(rf.status, 200);
  assert.ok(!fs.existsSync(path.join(tmp, "Trash")));

  assert.strictEqual((await del("Gone.md")).status, 404);
});

test("deleting root gives 400", async () => {
  const r = await del("");
  assert.strictEqual(r.status, 400);
  assert.ok((await r.json()).error);
  assert.ok(fs.existsSync(tmp));
});

test("unsafe paths give 400 on read, write, delete and move", async () => {
  for (const bad of ["../x", "/etc/passwd"]) {
    assert.strictEqual((await get(bad)).status, 400, `read ${bad}`);
    assert.strictEqual((await put(bad, "nope")).status, 400, `write ${bad}`);
    assert.strictEqual((await del(bad)).status, 400, `delete ${bad}`);
    assert.strictEqual((await move(bad, "ok.md")).status, 400, `move from ${bad}`);
    await put("Src.md", "src");
    assert.strictEqual((await move("Src.md", bad)).status, 400, `move to ${bad}`);
    assert.ok(fs.existsSync(path.join(tmp, "Src.md")), "source untouched");
    const j = await (await get(bad)).json();
    assert.match(j.error, /Unsafe path/);
  }
});

test("/files/ serves a raw file with its content type", async () => {
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 1, 2, 3]);
  fs.mkdirSync(path.join(tmp, "img"), { recursive: true });
  fs.writeFileSync(path.join(tmp, "img", "pic.png"), png);
  const r = await fetch(`${base}/files/img/pic.png`);
  assert.strictEqual(r.status, 200);
  assert.strictEqual(r.headers.get("content-type"), "image/png");
  assert.deepStrictEqual(Buffer.from(await r.arrayBuffer()), png);
  assert.strictEqual((await fetch(`${base}/files/img/missing.png`)).status, 404);
});

test("static / answers 200 with html", async () => {
  const r = await fetch(`${base}/`);
  assert.strictEqual(r.status, 200);
  assert.match(r.headers.get("content-type"), /text\/html/);
  assert.match(await r.text(), /<html/i);
  const css = await fetch(`${base}/plexar-tokens.css`);
  assert.strictEqual(css.status, 200);
  assert.match(css.headers.get("content-type"), /text\/css/);
  assert.strictEqual((await fetch(`${base}/server.js`)).status, 404);
});
