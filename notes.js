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

if (typeof module !== "undefined") module.exports = { addNote, removeNote, editNote, tagsOf };
