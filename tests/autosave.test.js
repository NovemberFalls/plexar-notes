const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const { createAutosave } = require("../lib/autosave.js");

// Hand-driven timers: `fire()` runs every pending callback and returns their promises.
function fakeTimers() {
  let nextId = 0;
  const timers = new Map();
  return {
    setTimeout(fn, ms) {
      nextId += 1;
      timers.set(nextId, { fn, ms });
      return nextId;
    },
    clearTimeout(id) {
      timers.delete(id);
    },
    count() {
      return timers.size;
    },
    delays() {
      return [...timers.values()].map(t => t.ms);
    },
    fire() {
      const due = [...timers.values()];
      timers.clear();
      return Promise.all(due.map(t => t.fn()));
    },
  };
}

// Lets every pending microtask settle (setImmediate runs after them all).
async function until(condition) {
  for (let i = 0; i < 50 && !condition(); i++) {
    await new Promise(resolve => setImmediate(resolve));
  }
  assert.ok(condition(), "condition was not reached");
}

function setup(extra) {
  const timers = fakeTimers();
  const saves = [];
  const statuses = [];
  const autosave = createAutosave({
    delayMs: 800,
    save: async text => {
      saves.push(text);
    },
    setTimeout: timers.setTimeout,
    clearTimeout: timers.clearTimeout,
    onStatus: (kind, detail) => statuses.push([kind, detail]),
    ...(extra || {}),
  });
  return { timers, saves, statuses, autosave };
}

test("debounces: only the last text is saved, once, when the timer fires", async () => {
  const { timers, saves, statuses, autosave } = setup();
  autosave.changed("a");
  autosave.changed("ab");
  autosave.changed("abc");
  assert.strictEqual(timers.count(), 1, "the timer is restarted, not stacked");
  assert.deepStrictEqual(timers.delays(), [800]);
  assert.deepStrictEqual(saves, []);
  assert.strictEqual(autosave.isDirty(), true);

  await timers.fire();
  assert.deepStrictEqual(saves, ["abc"]);
  assert.strictEqual(autosave.isDirty(), false);
  assert.strictEqual(statuses[0][0], "saving");
  assert.strictEqual(statuses[1][0], "saved");
  assert.ok(statuses[1][1] instanceof Date, "saved carries the time");
  assert.strictEqual(timers.count(), 0);
});

test("does not save text equal to the last saved text", async () => {
  const { timers, saves, autosave } = setup({ initialText: "same" });
  autosave.changed("same");
  assert.strictEqual(autosave.isDirty(), false);
  assert.strictEqual(timers.count(), 0);
  await autosave.flush();
  assert.deepStrictEqual(saves, []);

  autosave.changed("other");
  await timers.fire();
  assert.deepStrictEqual(saves, ["other"]);

  // Editing back to what was just saved cancels the pending save.
  autosave.changed("other!");
  autosave.changed("other");
  assert.strictEqual(autosave.isDirty(), false);
  assert.strictEqual(timers.count(), 0);
  await timers.fire();
  assert.deepStrictEqual(saves, ["other"]);
});

test("flush saves immediately and clears the timer", async () => {
  const { timers, saves, autosave } = setup();
  autosave.changed("now");
  assert.strictEqual(timers.count(), 1);
  await autosave.flush();
  assert.deepStrictEqual(saves, ["now"]);
  assert.strictEqual(timers.count(), 0);
  assert.strictEqual(autosave.isDirty(), false);

  // A clean flush is a no-op that still resolves.
  await autosave.flush();
  assert.deepStrictEqual(saves, ["now"]);
});

test("cancel drops the pending change", async () => {
  const { timers, saves, autosave } = setup();
  autosave.changed("dropped");
  autosave.cancel();
  assert.strictEqual(autosave.isDirty(), false);
  assert.strictEqual(timers.count(), 0);
  await autosave.flush();
  assert.deepStrictEqual(saves, []);
});

test("reports an error status and stays dirty so the change is retried", async () => {
  const timers = fakeTimers();
  const statuses = [];
  let fail = true;
  const saves = [];
  const autosave = createAutosave({
    save: async text => {
      if (fail) throw new Error("disk full");
      saves.push(text);
    },
    setTimeout: timers.setTimeout,
    clearTimeout: timers.clearTimeout,
    onStatus: (kind, detail) => statuses.push([kind, detail]),
  });
  autosave.changed("x");
  await timers.fire();
  assert.deepStrictEqual(statuses.map(s => s[0]), ["saving", "error"]);
  assert.strictEqual(statuses[1][1].message, "disk full");
  assert.strictEqual(autosave.isDirty(), true);
  assert.deepStrictEqual(saves, []);
  assert.strictEqual(timers.count(), 0, "no automatic retry loop");

  fail = false;
  await autosave.flush();
  assert.deepStrictEqual(saves, ["x"]);
  assert.strictEqual(autosave.isDirty(), false);
  assert.strictEqual(statuses[statuses.length - 1][0], "saved");
});

test("a change during an in-flight save schedules another save", async () => {
  const timers = fakeTimers();
  const saves = [];
  let release;
  const autosave = createAutosave({
    save: text =>
      new Promise(resolve => {
        saves.push(text);
        release = resolve;
      }),
    setTimeout: timers.setTimeout,
    clearTimeout: timers.clearTimeout,
  });
  autosave.changed("first");
  const firing = timers.fire();
  assert.deepStrictEqual(saves, ["first"], "the save started");

  autosave.changed("second");
  assert.strictEqual(autosave.isDirty(), true);
  release();
  await firing;
  assert.deepStrictEqual(saves, ["first"], "not saved twice at once");
  assert.strictEqual(timers.count(), 1, "another save is scheduled");

  const second = timers.fire();
  assert.deepStrictEqual(saves, ["first", "second"]);
  release();
  await second;
  await autosave.flush();
  assert.strictEqual(autosave.isDirty(), false);
  assert.strictEqual(timers.count(), 0);
});

test("flush during an in-flight save waits for it, then saves the newer text", async () => {
  const timers = fakeTimers();
  const saves = [];
  const releases = [];
  const autosave = createAutosave({
    save: text =>
      new Promise(resolve => {
        saves.push(text);
        releases.push(resolve);
      }),
    setTimeout: timers.setTimeout,
    clearTimeout: timers.clearTimeout,
  });
  autosave.changed("one");
  timers.fire();
  autosave.changed("two");
  const flushed = autosave.flush();
  assert.deepStrictEqual(saves, ["one"], "flush waits for the running save");
  releases[0]();
  await until(() => saves.length === 2);
  assert.deepStrictEqual(saves, ["one", "two"]);
  releases[1]();
  await flushed;
  assert.strictEqual(autosave.isDirty(), false);
  assert.strictEqual(timers.count(), 0);
});

test("app.js wires the editor: createAutosave, Ctrl+E and the saved status", () => {
  const source = fs.readFileSync(path.join(__dirname, "..", "app.js"), "utf8");
  assert.ok(source.includes("createAutosave"), "app.js uses createAutosave");
  assert.ok(source.includes("KeyE"), "app.js binds Ctrl+E");
  assert.ok(source.includes("Saved at"), "app.js shows the saved-at status");
});
