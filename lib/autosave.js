// Plexar Notes: debounced autosave for the editor, kept free of the DOM and of real timers
// so `node --test` can check it. `createAutosave({delayMs, save, setTimeout, clearTimeout,
// onStatus, initialText})` returns {changed(text), flush(), cancel(), isDirty()}.
// `changed` marks the text dirty and (re)starts the timer; when it fires `save(text)` is
// awaited and `onStatus('saving')` then `onStatus('saved', when)` (or `onStatus('error',
// err)`) are emitted. `flush()` saves right away when dirty and returns the promise. A
// change during an in-flight save schedules another save once it finishes. Text equal to
// the last saved text is never saved again. Loaded in the browser as a plain script
// (window.PlexarAutosave) and required in Node for the tests.

function createAutosave(options) {
  const opts = options || {};
  const delayMs = typeof opts.delayMs === "number" ? opts.delayMs : 800;
  const save = opts.save;
  const setTimer = opts.setTimeout || globalThis.setTimeout;
  const clearTimer = opts.clearTimeout || globalThis.clearTimeout;
  const onStatus = typeof opts.onStatus === "function" ? opts.onStatus : () => {};
  if (typeof save !== "function") throw new TypeError("createAutosave needs a save(text) function");

  let lastSaved = typeof opts.initialText === "string" ? opts.initialText : undefined;
  let pending = lastSaved;
  let dirty = false;
  let timer = null;
  let inflight = null;

  function stopTimer() {
    if (timer === null) return;
    clearTimer(timer);
    timer = null;
  }

  function startTimer() {
    stopTimer();
    timer = setTimer(() => {
      timer = null;
      return run();
    }, delayMs);
  }

  // Saves the pending text once. While a save is in flight, later calls share its promise;
  // the change-during-save case is picked up when it settles.
  function run() {
    if (inflight) return inflight;
    if (!dirty) return Promise.resolve();
    const text = pending;
    dirty = false;
    let saved = false;
    inflight = (async () => {
      onStatus("saving");
      try {
        await save(text);
        lastSaved = text;
        saved = true;
        onStatus("saved", new Date());
      } catch (err) {
        dirty = true; // keep the change; the next change or flush retries it
        onStatus("error", err);
      }
    })().finally(() => {
      inflight = null;
      // A change that arrived while saving gets its own (debounced) save.
      if (saved && dirty && timer === null && pending !== lastSaved) startTimer();
    });
    return inflight;
  }

  function changed(text) {
    pending = String(text);
    if (pending === lastSaved) {
      dirty = false;
      stopTimer();
      return;
    }
    dirty = true;
    startTimer();
  }

  function flush() {
    stopTimer();
    if (inflight) return inflight.then(flush);
    if (!dirty) return Promise.resolve();
    return run();
  }

  // Drops the pending change; a save already in flight still finishes.
  function cancel() {
    stopTimer();
    dirty = false;
    pending = lastSaved;
  }

  function isDirty() {
    return dirty;
  }

  return { changed, flush, cancel, isDirty };
}

if (typeof module !== "undefined") module.exports = { createAutosave };
if (typeof window !== "undefined") window.PlexarAutosave = { createAutosave };
