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

if (typeof module !== "undefined") module.exports = { addNote, removeNote, editNote };
