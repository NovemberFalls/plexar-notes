const test = require("node:test");
const assert = require("node:assert");
const path = require("node:path");
const os = require("node:os");
const { resolveInside, toPosix } = require("../lib/safe-path.js");

const root = path.resolve(os.tmpdir(), "plexar-notes-root");
const unsafe = { message: /^Unsafe path/ };

test("a normal nested path resolves under root", () => {
  assert.strictEqual(resolveInside(root, "a/b.md"), path.join(root, "a", "b.md"));
});

test("'' and '.' mean the root itself", () => {
  assert.strictEqual(resolveInside(root, ""), root);
  assert.strictEqual(resolveInside(root, "."), root);
});

test("a relative root is resolved to an absolute path", () => {
  const r = resolveInside("notes-root", "x.md");
  assert.ok(path.isAbsolute(r));
  assert.strictEqual(r, path.resolve("notes-root", "x.md"));
});

test("rejects '..' segments even when they would stay inside", () => {
  for (const rel of ["../x", "a/../../x", "a/../b", "..\\x", "a\\..\\b", ".."]) {
    assert.throws(() => resolveInside(root, rel), unsafe, rel);
  }
});

test("rejects absolute paths on every platform", () => {
  for (const rel of ["/etc/passwd", "C:/x", "C:\\x", "\\\\server\\share", "//server/share", "\\x"]) {
    assert.throws(() => resolveInside(root, rel), unsafe, rel);
  }
});

test("rejects empty or whitespace-only segments", () => {
  for (const rel of ["a//b.md", "a/ /b.md", " ", "a/", "/a"]) {
    assert.throws(() => resolveInside(root, rel), unsafe, rel);
  }
});

test("rejects a NUL byte", () => {
  assert.throws(() => resolveInside(root, "a\0b.md"), unsafe);
});

test("rejects a sibling folder that has the root as a prefix", () => {
  assert.throws(() => resolveInside(root, "../plexar-notes-root2"), unsafe);
  assert.throws(() => resolveInside(root, "../plexar-notes-root2/x.md"), unsafe);
  assert.throws(() => resolveInside(root, `${root}2/x.md`), unsafe);
});

test("toPosix turns separators into forward slashes", () => {
  assert.strictEqual(toPosix("a\\b\\c.md"), "a/b/c.md");
  assert.strictEqual(toPosix("a/b/c.md"), "a/b/c.md");
  assert.strictEqual(toPosix(path.join("a", "b")), "a/b");
});
