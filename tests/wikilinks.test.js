const test = require("node:test");
const assert = require("node:assert");
const { parseLinks, resolveTarget, buildLinkIndex } = require("../lib/wikilinks.js");

test("parses plain links in order of appearance", () => {
  assert.deepStrictEqual(parseLinks("see [[Alpha]] then [[Beta]]"), ["Alpha", "Beta"]);
});

test("alias after | is dropped", () => {
  assert.deepStrictEqual(parseLinks("[[sub/Beta|the beta]]"), ["sub/Beta"]);
});

test("heading after # is dropped", () => {
  assert.deepStrictEqual(parseLinks("[[Alpha#Top]] [[Gamma#Sec|shown]]"), ["Alpha", "Gamma"]);
});

test("targets are trimmed and duplicates removed", () => {
  assert.deepStrictEqual(parseLinks("[[ Alpha ]] [[Alpha]] [[Alpha|x]] [[Alpha#h]]"), ["Alpha"]);
});

test("links inside fenced code blocks are ignored", () => {
  const md = [
    "[[Before]]",
    "```",
    "[[InFence]]",
    "```",
    "~~~md",
    "[[InTilde]]",
    "~~~",
    "[[After]]",
  ].join("\n");
  assert.deepStrictEqual(parseLinks(md), ["Before", "After"]);
});

test("links inside inline code spans are ignored", () => {
  assert.deepStrictEqual(parseLinks("`[[Code]]` [[Real]] ``x `[[Double]]` y`` [[Also]]"), ["Real", "Also"]);
});

test("empty or missing input gives no links", () => {
  assert.deepStrictEqual(parseLinks(""), []);
  assert.deepStrictEqual(parseLinks(undefined), []);
});

test("resolves by full relative path without .md", () => {
  const paths = ["Beta.md", "sub/Beta.md"];
  assert.strictEqual(resolveTarget("sub/Beta", paths), "sub/Beta.md");
});

test("resolves by basename without .md", () => {
  assert.strictEqual(resolveTarget("Beta", ["a.md", "sub/Beta.md"]), "sub/Beta.md");
});

test("resolution is case-insensitive", () => {
  assert.strictEqual(resolveTarget("SUB/beta", ["sub/Beta.md"]), "sub/Beta.md");
  assert.strictEqual(resolveTarget("beta", ["sub/Beta.md"]), "sub/Beta.md");
});

test("full path match wins over a basename match", () => {
  const paths = ["Beta.md", "sub/Beta.md"];
  assert.strictEqual(resolveTarget("Beta", paths), "Beta.md");
});

test("shortest path is preferred among several basename matches", () => {
  const paths = ["deep/nested/Beta.md", "sub/Beta.md", "x/Beta.md"];
  assert.strictEqual(resolveTarget("Beta", paths), "x/Beta.md");
});

test("unmatched target resolves to null", () => {
  assert.strictEqual(resolveTarget("Nope", ["a.md"]), null);
  assert.strictEqual(resolveTarget("", ["a.md"]), null);
});

test("builds links and backlinks in both directions", () => {
  const idx = buildLinkIndex([
    { path: "a.md", content: "[[beta]] [[Missing]]" },
    { path: "sub/Beta.md", content: "[[a]]" },
    { path: "lonely.md", content: "no links" },
  ]);
  assert.deepStrictEqual(idx.links, { "a.md": ["sub/Beta.md"], "sub/Beta.md": ["a.md"], "lonely.md": [] });
  assert.deepStrictEqual(idx.backlinks, { "a.md": ["sub/Beta.md"], "sub/Beta.md": ["a.md"], "lonely.md": [] });
  assert.deepStrictEqual(idx.unresolved, { "a.md": ["Missing"] });
});

test("backlinks are sorted and unique", () => {
  const idx = buildLinkIndex([
    { path: "z.md", content: "[[t]] [[T|alias]]" },
    { path: "m.md", content: "[[t]]" },
    { path: "t.md", content: "" },
  ]);
  assert.deepStrictEqual(idx.backlinks["t.md"], ["m.md", "z.md"]);
  assert.deepStrictEqual(idx.links["z.md"], ["t.md"]);
});

test("unresolved keys only appear for files with unresolved names", () => {
  const idx = buildLinkIndex([
    { path: "a.md", content: "[[b]]" },
    { path: "b.md", content: "[[Ghost]] [[Phantom]]" },
  ]);
  assert.deepStrictEqual(Object.keys(idx.unresolved), ["b.md"]);
  assert.deepStrictEqual(idx.unresolved["b.md"], ["Ghost", "Phantom"]);
});
