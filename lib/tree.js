// Plexar Notes: turn a flat listing of files and folders into a nested tree, kept free of
// the DOM so `node --test` can check it. Input entries are {path, type} with forward-slash
// relative paths; output is a root folder {name: '', path: '', type: 'folder', children}.
// Folders sort before files, each group alphabetical and case-insensitive. Entries with a
// dot-prefixed segment are skipped. The input is never mutated.

function compareNodes(a, b) {
  if (a.type !== b.type) return a.type === "folder" ? -1 : 1;
  return a.name.localeCompare(b.name, undefined, { sensitivity: "base" });
}

function buildTree(entries) {
  const root = { name: "", path: "", type: "folder", children: [] };
  const folders = new Map([["", root]]);

  function ensureFolder(segments) {
    const path = segments.join("/");
    let node = folders.get(path);
    if (node) return node;
    const parent = ensureFolder(segments.slice(0, -1));
    node = { name: segments[segments.length - 1], path, type: "folder", children: [] };
    parent.children.push(node);
    folders.set(path, node);
    return node;
  }

  for (const entry of entries || []) {
    const segments = String(entry.path || "").split("/").filter(Boolean);
    if (segments.length === 0) continue;
    if (segments.some(s => s.startsWith("."))) continue;
    if (entry.type === "folder") {
      ensureFolder(segments);
    } else {
      const parent = ensureFolder(segments.slice(0, -1));
      const path = segments.join("/");
      if (parent.children.some(c => c.path === path && c.type === "file")) continue;
      parent.children.push({ name: segments[segments.length - 1], path, type: "file" });
    }
  }

  function sortChildren(node) {
    node.children.sort(compareNodes);
    for (const child of node.children) if (child.type === "folder") sortChildren(child);
  }
  sortChildren(root);
  return root;
}

if (typeof module !== "undefined") module.exports = { buildTree };
