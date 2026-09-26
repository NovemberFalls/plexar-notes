// Plexar Notes: pure path helpers behind the sidebar's file operations (new note, new
// folder, rename, move, delete), kept free of the DOM so `node --test` can check them.
// Paths are forward-slash relative; "" is the root folder. Names are single segments.
// Loaded in the browser as a plain script and required in Node for the tests.

function trimSlashes(path) {
  return String(path || "").replace(/^\/+|\/+$/g, "");
}

// The folder that holds `path` ("" for the root). A path is a file or folder path;
// the folder of "a/b/c.md" is "a/b" and the folder of "c.md" is "".
function folderOf(path) {
  const clean = trimSlashes(path);
  const i = clean.lastIndexOf("/");
  return i === -1 ? "" : clean.slice(0, i);
}

// The last segment of `path` ("" for the root).
function baseName(path) {
  const clean = trimSlashes(path);
  return clean.slice(clean.lastIndexOf("/") + 1);
}

function joinPath(folder, name) {
  const f = trimSlashes(folder);
  const n = trimSlashes(name);
  if (!f) return n;
  if (!n) return f;
  return `${f}/${n}`;
}

function isMarkdownName(name) {
  return /\.md$/i.test(String(name || ""));
}

// Appends `.md` unless the name already ends with it (any case).
function ensureMarkdown(name) {
  const n = String(name || "").trim();
  return isMarkdownName(n) ? n : `${n}.md`;
}

// True for a name a user typed that can become one path segment: not empty, no slashes,
// no backslashes, not "." or "..".
function isValidName(name) {
  const n = String(name || "").trim();
  if (!n || n === "." || n === "..") return false;
  return !/[\\/]/.test(n);
}

// Where a new note named `name` goes when `currentPath` is the open note ("" when no note
// is open): the same folder as the open note, with `.md` added when missing.
function newPathFor(currentPath, name) {
  return joinPath(folderOf(currentPath), ensureMarkdown(String(name).trim()));
}

// Where a new folder named `name` goes: next to the open note (or at the root).
function newFolderPathFor(currentPath, name) {
  return joinPath(folderOf(currentPath), String(name).trim());
}

// The path of `oldPath` renamed to `newName` in the same folder. Notes keep their `.md`
// even when the user leaves it off; folders and other files take the name as typed.
function siblingPath(oldPath, newName) {
  const name = String(newName).trim();
  const withExt = isMarkdownName(baseName(oldPath)) ? ensureMarkdown(name) : name;
  return joinPath(folderOf(oldPath), withExt);
}

// The path of `oldPath` moved into `targetFolder` ("" for the root), keeping its name.
function movedPath(oldPath, targetFolder) {
  return joinPath(targetFolder, baseName(oldPath));
}

// True when `path` is `folder` itself or lives somewhere below it. The root contains
// everything.
function isInside(path, folder) {
  const p = trimSlashes(path);
  const f = trimSlashes(folder);
  if (!f) return true;
  return p === f || p.startsWith(`${f}/`);
}

// After `from` was renamed or moved to `to`, the new location of `path`: `to` itself when
// `path` was `from`, the rebased path when `path` was inside the folder `from`, and null
// when `path` is unaffected.
function rebasePath(path, from, to) {
  const p = trimSlashes(path);
  const f = trimSlashes(from);
  const t = trimSlashes(to);
  if (!f) return null;
  if (p === f) return t;
  if (p.startsWith(`${f}/`)) return joinPath(t, p.slice(f.length + 1));
  return null;
}

// Every folder path in a tree from lib/tree.js, root ("") first, then in tree order.
function folderPaths(tree) {
  const out = [];
  (function walk(node) {
    if (!node || node.type !== "folder") return;
    out.push(node.path || "");
    for (const child of node.children || []) walk(child);
  })(tree);
  return out;
}

// Folders an item at `path` can be moved into: every folder except the one it is in
// already, and (for a folder) itself and anything below it.
function moveTargets(tree, path, type) {
  const here = folderOf(path);
  return folderPaths(tree).filter(folder => {
    if (folder === here) return false;
    if (type === "folder" && isInside(folder, path)) return false;
    return true;
  });
}

// The question `confirm(...)` asks before a delete.
function deleteQuestion(name, type) {
  return type === "folder"
    ? `Delete the folder ${name} and everything in it?`
    : `Delete the file ${name}?`;
}

const pathsUi = {
  folderOf,
  baseName,
  joinPath,
  isMarkdownName,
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
};

if (typeof module !== "undefined") module.exports = pathsUi;
if (typeof window !== "undefined") window.PlexarPathsUi = pathsUi;
