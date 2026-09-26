const test = require("node:test");
const assert = require("node:assert");
const { buildTree } = require("../lib/tree.js");

test("nests files under their folders with full paths", () => {
  const t = buildTree([
    { path: "a", type: "folder" },
    { path: "a/c.md", type: "file" },
    { path: "b.md", type: "file" },
  ]);
  assert.deepStrictEqual(t, {
    name: "", path: "", type: "folder",
    children: [
      { name: "a", path: "a", type: "folder", children: [{ name: "c.md", path: "a/c.md", type: "file" }] },
      { name: "b.md", path: "b.md", type: "file" },
    ],
  });
});

test("creates missing parent folders implicitly", () => {
  const t = buildTree([{ path: "x/y/z.md", type: "file" }]);
  const x = t.children[0];
  assert.strictEqual(x.type, "folder");
  assert.strictEqual(x.path, "x");
  const y = x.children[0];
  assert.strictEqual(y.type, "folder");
  assert.strictEqual(y.path, "x/y");
  assert.deepStrictEqual(y.children, [{ name: "z.md", path: "x/y/z.md", type: "file" }]);
});

test("explicit folder after its children does not duplicate it", () => {
  const t = buildTree([
    { path: "a/c.md", type: "file" },
    { path: "a/d", type: "folder" },
    { path: "a", type: "folder" },
  ]);
  assert.strictEqual(t.children.length, 1);
  assert.deepStrictEqual(t.children[0].children.map(c => c.path), ["a/d", "a/c.md"]);
});

test("folders sort before files", () => {
  const t = buildTree([
    { path: "a.md", type: "file" },
    { path: "z", type: "folder" },
    { path: "m.md", type: "file" },
    { path: "b", type: "folder" },
  ]);
  assert.deepStrictEqual(t.children.map(c => c.name), ["b", "z", "a.md", "m.md"]);
});

test("sorting is alphabetical and case-insensitive", () => {
  const t = buildTree([
    { path: "banana.md", type: "file" },
    { path: "Apple.md", type: "file" },
    { path: "cherry.md", type: "file" },
    { path: "Zoo", type: "folder" },
    { path: "alpha", type: "folder" },
  ]);
  assert.deepStrictEqual(t.children.map(c => c.name), ["alpha", "Zoo", "Apple.md", "banana.md", "cherry.md"]);
});

test("skips entries with a dot-prefixed name or segment", () => {
  const t = buildTree([
    { path: ".git/x", type: "file" },
    { path: ".hidden.md", type: "file" },
    { path: "a/.secret/n.md", type: "file" },
    { path: "a/ok.md", type: "file" },
  ]);
  assert.deepStrictEqual(t.children.map(c => c.name), ["a"]);
  assert.deepStrictEqual(t.children[0].children.map(c => c.name), ["ok.md"]);
});

test("empty input gives an empty root", () => {
  assert.deepStrictEqual(buildTree([]), { name: "", path: "", type: "folder", children: [] });
});

test("does not mutate the input", () => {
  const input = [
    { path: "b.md", type: "file" },
    { path: "a/c.md", type: "file" },
    { path: "a", type: "folder" },
  ];
  const snapshot = JSON.stringify(input);
  buildTree(input);
  assert.strictEqual(JSON.stringify(input), snapshot);
  assert.strictEqual(input[0].path, "b.md");
});
