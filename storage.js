// Plexar Notes: persistence, kept separate from notes.js so the note logic stays pure.
// `store` is anything with getItem/setItem (localStorage in the browser, a fake in tests).

const STORAGE_KEY = "plexar-notes";

function loadNotes(store = localStorage) {
  try {
    const raw = store.getItem(STORAGE_KEY);
    if (raw === null || raw === undefined) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveNotes(notes, store = localStorage) {
  store.setItem(STORAGE_KEY, JSON.stringify(notes));
}

if (typeof module !== "undefined") module.exports = { loadNotes, saveNotes, STORAGE_KEY };
