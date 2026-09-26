const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { createServer } = require("../server.js");

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "plexar-notes-links-"));
const server = createServer(tmp);
let base;

function write(rel, content) {
  const abs = path.join(tmp, rel);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, content, "utf8");
}

test.before(async () => {
  write("Index.md", "Start at [[Projects/Alpha]] and [[Beta]]. Also [[Nowhere]].");
  write("Projects/Alpha.md", "# Alpha\n\nSee [[Beta]] and [[Index]].");
  write("Projects/Beta.md", "# Beta\n\nBack to [[Alpha]].");
  write("notes.txt", "[[Index]] in a text file must not count");
  write(".hidden/Secret.md", "[[Index]] inside a dotfolder must not count");
  write(".Draft.md", "[[Index]] in a dotfile must not count");
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});

test.after(async () => {
  await new Promise(resolve => server.close(resolve));
  fs.rmSync(tmp, { recursive: true, force: true });
});

test("GET /api/links answers {links, backlinks, unresolved} over every .md file", async () => {
  const res = await fetch(`${base}/api/links`);
  assert.strictEqual(res.status, 200);
  const data = await res.json();
  assert.deepStrictEqual(Object.keys(data).sort(), ["backlinks", "links", "unresolved"]);

  // Only .md files outside dotfiles are indexed.
  assert.deepStrictEqual(Object.keys(data.backlinks).sort(), ["Index.md", "Projects/Alpha.md", "Projects/Beta.md"]);
  assert.deepStrictEqual(data.links["Index.md"], ["Projects/Alpha.md", "Projects/Beta.md"]);
});

test("backlinks for a nested note list every note that links to it", async () => {
  const data = await (await fetch(`${base}/api/links`)).json();
  assert.deepStrictEqual(data.backlinks["Projects/Beta.md"], ["Index.md", "Projects/Alpha.md"]);
  assert.deepStrictEqual(data.backlinks["Projects/Alpha.md"], ["Index.md", "Projects/Beta.md"]);
  // Dotfiles and non-Markdown files never contribute backlinks.
  assert.deepStrictEqual(data.backlinks["Index.md"], ["Projects/Alpha.md"]);
});

test("unresolved names are reported per source note", async () => {
  const data = await (await fetch(`${base}/api/links`)).json();
  assert.deepStrictEqual(data.unresolved, { "Index.md": ["Nowhere"] });
});

test("app.js wires the links API and wiki link handling", () => {
  const src = fs.readFileSync(path.join(__dirname, "..", "app.js"), "utf8");
  assert.match(src, /\/api\/links/);
  assert.match(src, /wikilink/);
  assert.match(src, /wikilink-missing/);
  assert.match(src, /resolveTarget/);
  assert.doesNotMatch(src, /vault/i);
});
