const test = require("node:test");
const assert = require("node:assert");
const { addNote, removeNote, editNote, tagsOf, filterNotes, sortNewest } = require("../notes.js");

test("addNote appends a trimmed note with the next id", () => {
  const a = addNote([], "  first  ", 1);
  assert.deepStrictEqual(a, [{ id: 1, text: "first", created: 1 }]);
  assert.strictEqual(addNote(a, "second", 2)[1].id, 2);
});

test("addNote ignores empty text", () => {
  assert.deepStrictEqual(addNote([], "   "), []);
});

test("removeNote drops only that id", () => {
  const a = addNote(addNote([], "a", 1), "b", 2);
  assert.deepStrictEqual(removeNote(a, 1).map(n => n.text), ["b"]);
});

test("editNote replaces and trims the text, keeping id and created", () => {
  const a = addNote(addNote([], "a", 1), "b", 2);
  assert.deepStrictEqual(editNote(a, 1, "  changed  "), [
    { id: 1, text: "changed", created: 1 },
    { id: 2, text: "b", created: 2 },
  ]);
});

test("editNote ignores empty or whitespace text", () => {
  const a = addNote([], "a", 1);
  assert.deepStrictEqual(editNote(a, 1, ""), a);
  assert.deepStrictEqual(editNote(a, 1, "   "), a);
  assert.deepStrictEqual(editNote(a, 1, null), a);
});

test("editNote ignores an unknown id", () => {
  const a = addNote([], "a", 1);
  assert.deepStrictEqual(editNote(a, 99, "x"), a);
});

test("editNote does not mutate the input array or its notes", () => {
  const a = addNote(addNote([], "a", 1), "b", 2);
  const snapshot = JSON.stringify(a);
  const r = editNote(a, 1, "changed");
  assert.notStrictEqual(r, a);
  assert.notStrictEqual(r[0], a[0]);
  assert.strictEqual(JSON.stringify(a), snapshot);
});

test("tagsOf lowercases and de-duplicates tags in order of first appearance", () => {
  assert.deepStrictEqual(tagsOf("buy milk #home #Work #home"), ["home", "work"]);
});

test("tagsOf returns [] for text with no tags", () => {
  assert.deepStrictEqual(tagsOf("buy milk"), []);
});

test("tagsOf returns [] for empty or non-string input", () => {
  assert.deepStrictEqual(tagsOf(""), []);
  assert.deepStrictEqual(tagsOf(undefined), []);
  assert.deepStrictEqual(tagsOf(null), []);
  assert.deepStrictEqual(tagsOf(42), []);
});

test("tagsOf ignores a lone #", () => {
  assert.deepStrictEqual(tagsOf("#"), []);
  assert.deepStrictEqual(tagsOf("a # b"), []);
});

test("tagsOf finds a tag at the start of the text", () => {
  assert.deepStrictEqual(tagsOf("#todo first"), ["todo"]);
});

test("tagsOf requires whitespace before the #", () => {
  assert.deepStrictEqual(tagsOf("a#b c#d"), []);
  assert.deepStrictEqual(tagsOf("a\t#b\n#c"), ["b", "c"]);
});

const sample = [
  { id: 1, text: "Buy Milk #home", created: 1 },
  { id: 2, text: "fix bug #work", created: 2 },
  { id: 3, text: "milk the goat #work", created: 3 },
];
const ids = r => r.map(n => n.id);

test("filterNotes matches the query case-insensitively and trims it", () => {
  assert.deepStrictEqual(ids(filterNotes(sample, "MILK", "")), [1, 3]);
  assert.deepStrictEqual(ids(filterNotes(sample, "  bug  ", "")), [2]);
});

test("filterNotes with an empty or missing query returns every note", () => {
  assert.deepStrictEqual(ids(filterNotes(sample, "", undefined)), [1, 2, 3]);
  assert.deepStrictEqual(ids(filterNotes(sample, undefined, "")), [1, 2, 3]);
  assert.deepStrictEqual(ids(filterNotes(sample, "   ", null)), [1, 2, 3]);
});

test("filterNotes with only a tag keeps notes carrying that tag (case-insensitive)", () => {
  assert.deepStrictEqual(ids(filterNotes(sample, undefined, "work")), [2, 3]);
  assert.deepStrictEqual(ids(filterNotes(sample, "", "HOME")), [1]);
});

test("filterNotes requires both query and tag to match", () => {
  assert.deepStrictEqual(ids(filterNotes(sample, "milk", "work")), [3]);
  assert.deepStrictEqual(ids(filterNotes(sample, "bug", "home")), []);
});

test("filterNotes returns [] when nothing matches", () => {
  assert.deepStrictEqual(filterNotes(sample, "zzz", ""), []);
  assert.deepStrictEqual(filterNotes(sample, "", "nope"), []);
});

test("filterNotes returns a new array and does not mutate the input", () => {
  const snapshot = JSON.stringify(sample);
  const r = filterNotes(sample, "", "");
  assert.notStrictEqual(r, sample);
  assert.deepStrictEqual(r, sample);
  assert.strictEqual(JSON.stringify(sample), snapshot);
});

test("sortNewest orders notes by created descending", () => {
  const a = [
    { id: 1, text: "old", created: 10 },
    { id: 2, text: "newest", created: 30 },
    { id: 3, text: "middle", created: 20 },
  ];
  assert.deepStrictEqual(ids(sortNewest(a)), [2, 3, 1]);
});

test("sortNewest breaks created ties by id descending", () => {
  const a = [
    { id: 1, text: "a", created: 5 },
    { id: 2, text: "b", created: 9 },
    { id: 3, text: "c", created: 9 },
  ];
  assert.deepStrictEqual(ids(sortNewest(a)), [3, 2, 1]);
});

test("sortNewest returns a new array and does not mutate the input", () => {
  const a = [
    { id: 1, text: "a", created: 1 },
    { id: 2, text: "b", created: 2 },
  ];
  const snapshot = JSON.stringify(a);
  const r = sortNewest(a);
  assert.notStrictEqual(r, a);
  assert.deepStrictEqual(ids(r), [2, 1]);
  assert.strictEqual(JSON.stringify(a), snapshot);
  assert.deepStrictEqual(sortNewest([]), []);
});
