const test = require("node:test");
const assert = require("node:assert");
const { quickOpen, fullTextSearch, highlightRanges } = require("../lib/search.js");

const PATHS = [
  "notes/Meeting notes.md",
  "ideas/Recipes.md",
  "Meta.md",
  "mountain.md",
  "misc/mtn-pass.md",
  "todo.md",
];

test("quickOpen: mtn finds Meeting notes.md first", () => {
  const paths = ["ideas/Recipes.md", "Meta.md", "mountain.md", "notes/Meeting notes.md", "todo.md"];
  assert.strictEqual(quickOpen(paths, "mtn")[0], "notes/Meeting notes.md");
});

test("quickOpen: is case-insensitive", () => {
  assert.deepStrictEqual(quickOpen(["notes/Meeting notes.md"], "MEETING"), ["notes/Meeting notes.md"]);
  assert.deepStrictEqual(quickOpen(["notes/MEETING.md"], "meeting"), ["notes/MEETING.md"]);
});

test("quickOpen: drops paths that do not match as a subsequence", () => {
  assert.deepStrictEqual(quickOpen(PATHS, "zzz"), []);
  const r = quickOpen(PATHS, "mtn");
  assert.ok(!r.includes("ideas/Recipes.md"));
  assert.ok(!r.includes("Meta.md"));
  assert.ok(!r.includes("todo.md"));
  // out-of-order characters are not a match
  assert.deepStrictEqual(quickOpen(["todo.md"], "ot"), []);
});

test("quickOpen: an exact basename prefix wins", () => {
  const r = quickOpen(["a/meeting-agenda.md", "b/team-meeting.md", "zz-meeting.md"], "meeting");
  assert.strictEqual(r[0], "a/meeting-agenda.md");
});

test("quickOpen: matches at word starts beat matches inside words", () => {
  const r = quickOpen(["fabric.md", "foo-bar.md", "foo_bar.md", "foo bar.md"], "fb");
  assert.strictEqual(r[r.length - 1], "fabric.md");
  assert.strictEqual(r.length, 4);
});

test("quickOpen: fewer gaps rank higher", () => {
  const r = quickOpen(["xabcx.md", "xaxbxcx.md"], "abc");
  assert.deepStrictEqual(r, ["xabcx.md", "xaxbxcx.md"]);
});

test("quickOpen: a basename match outranks a full-path match", () => {
  const r = quickOpen(["notes/x.md", "y/notes.md"], "notes");
  assert.deepStrictEqual(r, ["y/notes.md", "notes/x.md"]);
});

test("quickOpen: ties go to the shorter path then alphabetical", () => {
  const r = quickOpen(["b/zeta/plan.md", "b/plan.md", "a/plan.md"], "plan");
  assert.deepStrictEqual(r, ["a/plan.md", "b/plan.md", "b/zeta/plan.md"]);
});

test("quickOpen: empty query lists paths alphabetically up to the limit", () => {
  const paths = ["c.md", "a.md", "B.md", "d.md"];
  assert.deepStrictEqual(quickOpen(paths, ""), ["a.md", "B.md", "c.md", "d.md"]);
  assert.deepStrictEqual(quickOpen(paths, "", 2), ["a.md", "B.md"]);
  assert.deepStrictEqual(quickOpen(paths, undefined, 1), ["a.md"]);
});

test("quickOpen: honours the limit for ranked results", () => {
  const paths = Array.from({ length: 30 }, (_, i) => `note-${String(i).padStart(2, "0")}.md`);
  assert.strictEqual(quickOpen(paths, "note").length, 20);
  assert.strictEqual(quickOpen(paths, "note", 3).length, 3);
});

test("quickOpen: does not mutate the input", () => {
  const paths = ["c.md", "a.md", "b.md"];
  quickOpen(paths, "");
  quickOpen(paths, "a");
  assert.deepStrictEqual(paths, ["c.md", "a.md", "b.md"]);
});

const FILES = [
  { path: "a.md", content: "one\nTWO fish\nthree\ntwo more" },
  { path: "b.md", content: "nothing here" },
  { path: "c.md", content: "  Two red fish  \nred\nfish two" },
];

test("fullTextSearch: case-insensitive hits with 1-based lines and trimmed text", () => {
  assert.deepStrictEqual(fullTextSearch([FILES[0], FILES[1]], "two"), [
    { path: "a.md", line: 2, text: "TWO fish" },
    { path: "a.md", line: 4, text: "two more" },
  ]);
  assert.deepStrictEqual(fullTextSearch([FILES[2]], "two"), [
    { path: "c.md", line: 1, text: "Two red fish" },
    { path: "c.md", line: 3, text: "fish two" },
  ]);
});

test("fullTextSearch: every word of the query must appear in the line (AND)", () => {
  assert.deepStrictEqual(fullTextSearch(FILES, "red  fish"), [{ path: "c.md", line: 1, text: "Two red fish" }]);
  assert.deepStrictEqual(fullTextSearch(FILES, "fish nothing"), []);
});

test("fullTextSearch: results are grouped by file in input order", () => {
  const r = fullTextSearch([FILES[2], FILES[1], FILES[0]], "fish");
  assert.deepStrictEqual(r.map(h => h.path), ["c.md", "c.md", "a.md"]);
});

test("fullTextSearch: caps hits per file", () => {
  const files = [{ path: "many.md", content: Array.from({ length: 10 }, (_, i) => `hit ${i}`).join("\n") }];
  assert.strictEqual(fullTextSearch(files, "hit").length, 5);
  assert.strictEqual(fullTextSearch(files, "hit", { perFile: 2 }).length, 2);
  assert.deepStrictEqual(fullTextSearch(files, "hit", { perFile: 2 }).map(h => h.line), [1, 2]);
  assert.strictEqual(fullTextSearch(files, "hit", { perFile: 50 }).length, 10);
});

test("fullTextSearch: empty or whitespace-only query returns []", () => {
  assert.deepStrictEqual(fullTextSearch(FILES, ""), []);
  assert.deepStrictEqual(fullTextSearch(FILES, "   \t "), []);
  assert.deepStrictEqual(fullTextSearch(FILES, undefined), []);
});

test("fullTextSearch: long lines are cut to 200 characters around the match", () => {
  const line = "x".repeat(500) + "needle" + "y".repeat(500);
  const [hit] = fullTextSearch([{ path: "long.md", content: line }], "needle");
  assert.strictEqual(hit.text.length, 200);
  assert.ok(hit.text.includes("needle"));
  const [early] = fullTextSearch([{ path: "long.md", content: "needle" + "y".repeat(500) }], "needle");
  assert.strictEqual(early.text.length, 200);
  assert.ok(early.text.startsWith("needle"));
});

test("fullTextSearch: handles CRLF content", () => {
  const r = fullTextSearch([{ path: "w.md", content: "a\r\nb\r\nc" }], "c");
  assert.deepStrictEqual(r, [{ path: "w.md", line: 3, text: "c" }]);
});

test("highlightRanges: every occurrence of every word, case-insensitive", () => {
  assert.deepStrictEqual(highlightRanges("a Two b two", "two"), [[2, 5], [8, 11]]);
  assert.deepStrictEqual(highlightRanges("red fish, blue fish", "fish red"), [[0, 3], [4, 8], [15, 19]]);
});

test("highlightRanges: ranges slice back to the matched text", () => {
  const text = "Meeting NOTES about notes";
  for (const [s, e] of highlightRanges(text, "notes")) assert.strictEqual(text.slice(s, e).toLowerCase(), "notes");
});

test("highlightRanges: empty query or no occurrences give []", () => {
  assert.deepStrictEqual(highlightRanges("some text", ""), []);
  assert.deepStrictEqual(highlightRanges("some text", "   "), []);
  assert.deepStrictEqual(highlightRanges("some text", "zzz"), []);
});
