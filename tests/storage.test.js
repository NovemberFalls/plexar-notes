const test = require("node:test");
const assert = require("node:assert");
const { loadNotes, saveNotes, STORAGE_KEY } = require("../storage.js");

function fakeStore(initial = {}) {
  const m = { ...initial };
  return {
    getItem: k => (k in m ? m[k] : null),
    setItem: (k, v) => { m[k] = String(v); },
  };
}

test("saveNotes then loadNotes round-trips the array", () => {
  const store = fakeStore();
  const notes = [{ id: 1, text: "a", created: 1 }, { id: 2, text: "b", created: 2 }];
  saveNotes(notes, store);
  assert.deepStrictEqual(loadNotes(store), notes);
});

test("loadNotes returns [] when nothing is saved", () => {
  assert.deepStrictEqual(loadNotes(fakeStore()), []);
});

test("loadNotes returns [] for corrupt JSON", () => {
  assert.deepStrictEqual(loadNotes(fakeStore({ [STORAGE_KEY]: "not json{" })), []);
});

test("loadNotes returns [] when the saved value is not an array", () => {
  assert.deepStrictEqual(loadNotes(fakeStore({ [STORAGE_KEY]: '{"id":1}' })), []);
});
