const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { createServer } = require("../server.js");

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "plexar-notes-search-"));
const server = createServer(tmp);
let base;

function write(rel, content) {
  const abs = path.join(tmp, rel);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, content, "utf8");
}

async function search(q) {
  const res = await fetch(`${base}/api/search?q=${encodeURIComponent(q)}`);
  assert.strictEqual(res.status, 200);
  return res.json();
}

test.before(async () => {
  write("Index.md", "# Index\n\nNothing to see here.\n");
  write("Projects/Alpha.md", "# Alpha\n\nThe quick brown fox.\n\nA Purple Elephant walks by.\n");
  write("notes.txt", "quick brown fox in a text file must not count");
  write(".hidden/Secret.md", "quick brown fox inside a dotfolder must not count");
  write(".Draft.md", "quick brown fox in a dotfile must not count");
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});

test.after(async () => {
  await new Promise(resolve => server.close(resolve));
  fs.rmSync(tmp, { recursive: true, force: true });
});

test("GET /api/search?q= answers a hit with the right path and line", async () => {
  const data = await search("brown fox");
  assert.deepStrictEqual(data, {
    results: [{ path: "Projects/Alpha.md", line: 3, text: "The quick brown fox." }],
  });
});

test("search is case-insensitive", async () => {
  const data = await search("purple ELEPHANT");
  assert.strictEqual(data.results.length, 1);
  assert.strictEqual(data.results[0].path, "Projects/Alpha.md");
  assert.strictEqual(data.results[0].line, 5);
  assert.strictEqual(data.results[0].text, "A Purple Elephant walks by.");
});

test("an empty query answers no results", async () => {
  assert.deepStrictEqual(await search(""), { results: [] });
  assert.deepStrictEqual(await search("   "), { results: [] });
  const res = await fetch(`${base}/api/search`);
  assert.strictEqual(res.status, 200);
  assert.deepStrictEqual(await res.json(), { results: [] });
});

test("app.js wires the search API, quick open and the Ctrl+P shortcut", () => {
  const src = fs.readFileSync(path.join(__dirname, "..", "app.js"), "utf8");
  assert.match(src, /\/api\/search/);
  assert.match(src, /quickOpen/);
  assert.match(src, /KeyP/);
  assert.doesNotMatch(src, /vault/i);
});
