const test = require("node:test");
const assert = require("node:assert");
const {
  folderOf,
  baseName,
  joinPath,
  ensureMarkdown,
  isValidName,
  newPathFor,
  newFolderPathFor,
  siblingPath,
  movedPath,
  isInside,
  rebasePath,
  folderPaths,
  moveTargets,
  deleteQuestion,
} = require("../lib/paths-ui.js");
const { buildTree } = require("../lib/tree.js");

test("folderOf and baseName split a path", () => {
  assert.strictEqual(folderOf("a/b/c.md"), "a/b");
  assert.strictEqual(folderOf("c.md"), "");
  assert.strictEqual(folderOf(""), "");
  assert.strictEqual(folderOf("/a/b/"), "a");
  assert.strictEqual(baseName("a/b/c.md"), "c.md");
  assert.strictEqual(baseName("c.md"), "c.md");
  assert.strictEqual(baseName(""), "");
});

test("joinPath treats the empty folder as the root", () => {
  assert.strictEqual(joinPath("", "x.md"), "x.md");
  assert.strictEqual(joinPath("a", "x.md"), "a/x.md");
  assert.strictEqual(joinPath("a/", "/x.md"), "a/x.md");
  assert.strictEqual(joinPath("a", ""), "a");
});

test("ensureMarkdown adds .md only when missing", () => {
  assert.strictEqual(ensureMarkdown("Todo"), "Todo.md");
  assert.strictEqual(ensureMarkdown("Todo.md"), "Todo.md");
  assert.strictEqual(ensureMarkdown("Todo.MD"), "Todo.MD");
  assert.strictEqual(ensureMarkdown("  Todo "), "Todo.md");
});

test("isValidName rejects empty names, dots and separators", () => {
  assert.strictEqual(isValidName("Todo"), true);
  assert.strictEqual(isValidName("Todo list.md"), true);
  assert.strictEqual(isValidName(""), false);
  assert.strictEqual(isValidName("   "), false);
  assert.strictEqual(isValidName("."), false);
  assert.strictEqual(isValidName(".."), false);
  assert.strictEqual(isValidName("a/b"), false);
  assert.strictEqual(isValidName("a\\b"), false);
  assert.strictEqual(isValidName(null), false);
});

test("newPathFor puts a new note next to the open note with .md", () => {
  assert.strictEqual(newPathFor("", "Todo"), "Todo.md");
  assert.strictEqual(newPathFor("projects/plan.md", "Todo"), "projects/Todo.md");
  assert.strictEqual(newPathFor("projects/plan.md", "Todo.md"), "projects/Todo.md");
  assert.strictEqual(newPathFor("a/b/c.md", " Notes "), "a/b/Notes.md");
});

test("newFolderPathFor puts a new folder next to the open note without .md", () => {
  assert.strictEqual(newFolderPathFor("", "Ideas"), "Ideas");
  assert.strictEqual(newFolderPathFor("projects/plan.md", "Ideas"), "projects/Ideas");
});

test("siblingPath renames in place and keeps .md on notes", () => {
  assert.strictEqual(siblingPath("projects/plan.md", "roadmap"), "projects/roadmap.md");
  assert.strictEqual(siblingPath("projects/plan.md", "roadmap.md"), "projects/roadmap.md");
  assert.strictEqual(siblingPath("plan.md", "roadmap"), "roadmap.md");
  assert.strictEqual(siblingPath("projects", "work"), "work");
  assert.strictEqual(siblingPath("a/projects", "work"), "a/work");
  assert.strictEqual(siblingPath("a/image.png", "photo.png"), "a/photo.png");
});

test("movedPath keeps the name and changes the folder", () => {
  assert.strictEqual(movedPath("projects/plan.md", ""), "plan.md");
  assert.strictEqual(movedPath("plan.md", "archive/2025"), "archive/2025/plan.md");
  assert.strictEqual(movedPath("a/projects", "b"), "b/projects");
});

test("isInside checks containment, with the root holding everything", () => {
  assert.strictEqual(isInside("a/b/c.md", "a"), true);
  assert.strictEqual(isInside("a/b/c.md", "a/b"), true);
  assert.strictEqual(isInside("a", "a"), true);
  assert.strictEqual(isInside("ab/c.md", "a"), false);
  assert.strictEqual(isInside("x.md", ""), true);
});

test("rebasePath follows a renamed note or a moved ancestor folder", () => {
  assert.strictEqual(rebasePath("plan.md", "plan.md", "roadmap.md"), "roadmap.md");
  assert.strictEqual(rebasePath("a/b/c.md", "a", "z"), "z/b/c.md");
  assert.strictEqual(rebasePath("a/b/c.md", "a/b", "q/r"), "q/r/c.md");
  assert.strictEqual(rebasePath("a/b/c.md", "a", ""), "b/c.md");
  assert.strictEqual(rebasePath("ab/c.md", "a", "z"), null);
  assert.strictEqual(rebasePath("other.md", "plan.md", "roadmap.md"), null);
  assert.strictEqual(rebasePath("x.md", "", "z"), null);
});

const tree = buildTree([
  { path: "archive", type: "folder" },
  { path: "archive/2025", type: "folder" },
  { path: "projects", type: "folder" },
  { path: "projects/plan.md", type: "file" },
  { path: "readme.md", type: "file" },
]);

test("folderPaths lists the root first then every folder", () => {
  assert.deepStrictEqual(folderPaths(tree), ["", "archive", "archive/2025", "projects"]);
  assert.deepStrictEqual(folderPaths(null), []);
});

test("moveTargets leaves out the current folder and a folder's own subtree", () => {
  assert.deepStrictEqual(moveTargets(tree, "projects/plan.md", "file"), ["", "archive", "archive/2025"]);
  assert.deepStrictEqual(moveTargets(tree, "readme.md", "file"), ["archive", "archive/2025", "projects"]);
  assert.deepStrictEqual(moveTargets(tree, "archive", "folder"), ["projects"]);
  assert.deepStrictEqual(moveTargets(tree, "archive/2025", "folder"), ["", "projects"]);
});

test("deleteQuestion names the file or folder", () => {
  assert.strictEqual(deleteQuestion("plan.md", "file"), "Delete the file plan.md?");
  assert.strictEqual(deleteQuestion("archive", "folder"), "Delete the folder archive and everything in it?");
});
