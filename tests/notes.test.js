const test = require("node:test");
const assert = require("node:assert");
const { addNote, removeNote, editNote, tagsOf } = require("../notes.js");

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
