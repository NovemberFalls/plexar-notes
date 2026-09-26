// Plexar Notes: the note logic, kept free of the DOM so `node --test` can check it.
// A note is {id, text, created}. Every function returns a new list; none mutates its input.

function addNote(notes, text, now = Date.now()) {
  const t = String(text || "").trim();
  if (!t) return notes;
  const id = notes.reduce((m, n) => Math.max(m, n.id), 0) + 1;
  return [...notes, { id, text: t, created: now }];
}

function removeNote(notes, id) {
  return notes.filter(n => n.id !== id);
}

// Replace one note's text (trimmed). Empty text or an unknown id leaves the list untouched,
// so an accidental empty edit can never wipe a note.
function editNote(notes, id, text) {
  const t = String(text || "").trim();
  if (!t || !notes.some(n => n.id === id)) return notes;
  return notes.map(n => (n.id === id ? { ...n, text: t } : n));
}

// Inline tags: a `#` at the start of the text or after whitespace, followed by one or more
// of [A-Za-z0-9_-]. Returns lowercase tags without the `#`, de-duplicated, in first-seen order.
function tagsOf(text) {
  if (typeof text !== "string" || !text) return [];
  const seen = new Set();
  const re = /(^|\s)#([A-Za-z0-9_-]+)/g;
  let m;
  while ((m = re.exec(text)) !== null) seen.add(m[2].toLowerCase());
  return [...seen];
}

// Keep the notes matching both a free-text query (trimmed, case-insensitive substring of the
// text; empty matches all) and a tag (must appear in tagsOf(text); empty matches all).
// Returns a new array in the original order.
function filterNotes(notes, query, tag) {
  const q = String(query || "").trim().toLowerCase();
  const t = String(tag || "").trim().toLowerCase();
  return notes.filter(n => {
    const text = String(n.text || "");
    if (q && !text.toLowerCase().includes(q)) return false;
    if (t && !tagsOf(text).includes(t)) return false;
    return true;
  });
}

// Newest first: `created` descending, ties broken by `id` descending. Returns a new array.
function sortNewest(notes) {
  return [...notes].sort((a, b) => (b.created - a.created) || (b.id - a.id));
}

if (typeof module !== "undefined") module.exports = { addNote, removeNote, editNote, tagsOf, filterNotes, sortNewest };
