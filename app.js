// Plexar Notes app shell: fetches the folder tree and notes from the server, renders the
// tree in the sidebar and the open note in the main pane, and keeps the URL hash
// (`#/path/to/note.md`) in sync so a reload reopens the same note. Read-only for now.

(function () {
  const OPEN_FOLDERS_KEY = "plexar-notes.open-folders";

  const el = {
    folderName: document.getElementById("folder-name"),
    refresh: document.getElementById("refresh"),
    tree: document.getElementById("tree"),
    empty: document.getElementById("empty"),
    note: document.getElementById("note"),
    title: document.getElementById("note-title"),
    body: document.getElementById("note-body"),
  };

  const state = {
    tree: null,
    currentPath: "",
    openFolders: loadOpenFolders(),
  };

  // ---------- persistence ----------

  function loadOpenFolders() {
    try {
      const raw = localStorage.getItem(OPEN_FOLDERS_KEY);
      const list = raw ? JSON.parse(raw) : [];
      return new Set(Array.isArray(list) ? list.filter(p => typeof p === "string") : []);
    } catch {
      return new Set();
    }
  }

  function saveOpenFolders() {
    try {
      localStorage.setItem(OPEN_FOLDERS_KEY, JSON.stringify([...state.openFolders]));
    } catch {
      // Storage may be unavailable (private mode, quota); the tree still works.
    }
  }

  // ---------- helpers ----------

  function isMarkdown(name) {
    return /\.md$/i.test(name);
  }

  function noteTitle(path) {
    const name = path.slice(path.lastIndexOf("/") + 1);
    return name.replace(/\.md$/i, "");
  }

  function parentFolders(path) {
    const out = [];
    const parts = path.split("/");
    for (let i = 1; i < parts.length; i++) out.push(parts.slice(0, i).join("/"));
    return out;
  }

  function hashFor(path) {
    return "#/" + path.split("/").map(encodeURIComponent).join("/");
  }

  function pathFromHash() {
    const hash = location.hash || "";
    if (!hash.startsWith("#/")) return "";
    try {
      return decodeURIComponent(hash.slice(2));
    } catch {
      return "";
    }
  }

  async function getJson(url) {
    const res = await fetch(url);
    let data = null;
    try {
      data = await res.json();
    } catch {
      // Non-JSON answer: fall through to the status check.
    }
    if (!res.ok) {
      throw new Error((data && data.error) || `${res.status} ${res.statusText}`);
    }
    return data;
  }

  // Finds the first `.md` file whose name (without the extension) matches `target`,
  // case-insensitively; used to resolve [[wiki links]] to an existing note.
  function findNoteByName(node, target) {
    const want = String(target).replace(/\.md$/i, "").toLowerCase();
    let hit = null;
    (function walk(n) {
      if (hit || !n) return;
      if (n.type === "file" && isMarkdown(n.name) && noteTitle(n.path).toLowerCase() === want) {
        hit = n;
        return;
      }
      for (const child of n.children || []) walk(child);
    })(node);
    return hit;
  }

  // ---------- sidebar ----------

  async function loadInfo() {
    try {
      const info = await getJson("/api/info");
      el.folderName.textContent = info.folder || "";
      document.title = info.folder ? `${info.folder} - Plexar Notes` : "Plexar Notes";
    } catch {
      el.folderName.textContent = "";
    }
  }

  async function loadTree() {
    el.refresh.disabled = true;
    try {
      state.tree = await getJson("/api/tree");
      renderTree();
    } catch (err) {
      el.tree.textContent = "";
      const p = document.createElement("p");
      p.className = "tree-error";
      p.textContent = `Could not load the folder: ${err.message}`;
      el.tree.append(p);
    } finally {
      el.refresh.disabled = false;
    }
  }

  function renderTree() {
    el.tree.textContent = "";
    const root = state.tree;
    if (!root || !root.children || root.children.length === 0) {
      const p = document.createElement("p");
      p.className = "tree-empty";
      p.textContent = "This folder has no files yet";
      el.tree.append(p);
      return;
    }
    el.tree.append(renderChildren(root.children));
  }

  function renderChildren(children) {
    const ul = document.createElement("ul");
    for (const child of children) {
      ul.append(child.type === "folder" ? renderFolder(child) : renderFile(child));
    }
    return ul;
  }

  function renderFolder(node) {
    const li = document.createElement("li");
    li.className = "tree-item tree-item-folder";
    const open = state.openFolders.has(node.path);

    const button = document.createElement("button");
    button.type = "button";
    button.className = "tree-row tree-folder";
    button.setAttribute("aria-expanded", open ? "true" : "false");
    button.title = node.path;

    const chevron = document.createElement("span");
    chevron.className = "tree-chevron";
    chevron.setAttribute("aria-hidden", "true");
    chevron.textContent = "▶";

    const name = document.createElement("span");
    name.className = "name";
    name.textContent = node.name;

    button.append(chevron, name);
    li.append(button);

    const children = renderChildren(node.children || []);
    children.hidden = !open;
    li.append(children);

    button.addEventListener("click", () => {
      const nowOpen = children.hidden;
      children.hidden = !nowOpen;
      button.setAttribute("aria-expanded", nowOpen ? "true" : "false");
      if (nowOpen) state.openFolders.add(node.path);
      else state.openFolders.delete(node.path);
      saveOpenFolders();
    });

    return li;
  }

  function renderFile(node) {
    const li = document.createElement("li");
    li.className = "tree-item tree-item-file";

    const button = document.createElement("button");
    button.type = "button";
    button.className = "tree-row tree-file";
    button.dataset.path = node.path;
    button.title = node.path;

    const name = document.createElement("span");
    name.className = "name";
    name.textContent = node.name;
    button.append(name);

    if (isMarkdown(node.name)) {
      if (node.path === state.currentPath) {
        button.classList.add("is-current");
        button.setAttribute("aria-current", "page");
      }
      button.addEventListener("click", () => {
        navigateTo(node.path);
      });
    } else {
      button.classList.add("is-other");
      button.disabled = true;
      button.setAttribute("aria-disabled", "true");
    }

    li.append(button);
    return li;
  }

  function markCurrentFile() {
    for (const row of el.tree.querySelectorAll(".tree-file")) {
      const current = row.dataset.path === state.currentPath;
      row.classList.toggle("is-current", current);
      if (current) row.setAttribute("aria-current", "page");
      else row.removeAttribute("aria-current");
    }
  }

  // Opens every folder above `path` so the current note is visible in the tree.
  function revealPath(path) {
    let changed = false;
    for (const folder of parentFolders(path)) {
      if (!state.openFolders.has(folder)) {
        state.openFolders.add(folder);
        changed = true;
      }
    }
    if (changed) {
      saveOpenFolders();
      if (state.tree) renderTree();
    }
  }

  // ---------- main pane ----------

  function showEmpty() {
    state.currentPath = "";
    el.note.hidden = true;
    el.empty.hidden = false;
    el.title.textContent = "";
    el.body.textContent = "";
    markCurrentFile();
  }

  function showNote(path, content) {
    el.title.textContent = noteTitle(path);
    el.title.classList.remove("note-error");
    el.body.innerHTML = window.PlexarRender.renderMarkdown(content, { notePath: path });
    el.empty.hidden = true;
    el.note.hidden = false;
    el.note.closest(".main").scrollTop = 0;
  }

  function showError(path, message) {
    el.title.textContent = noteTitle(path);
    el.title.classList.add("note-error");
    el.body.textContent = "";
    const p = document.createElement("p");
    p.className = "note-error";
    p.textContent = `Could not open this note: ${message}`;
    el.body.append(p);
    el.empty.hidden = true;
    el.note.hidden = false;
  }

  let openSeq = 0;

  async function openNote(path) {
    const seq = ++openSeq;
    state.currentPath = path;
    markCurrentFile();
    revealPath(path);
    try {
      const file = await getJson(`/api/file?path=${encodeURIComponent(path)}`);
      if (seq !== openSeq) return; // a newer open won
      showNote(path, file.content);
    } catch (err) {
      if (seq !== openSeq) return;
      showError(path, err.message);
    }
  }

  // Sets the hash; the hashchange listener does the actual opening so that direct URL
  // edits, back/forward and clicks all go through one path.
  function navigateTo(path) {
    const next = hashFor(path);
    if (location.hash === next) {
      openNote(path);
      return;
    }
    location.hash = next;
  }

  function syncFromHash() {
    const path = pathFromHash();
    if (!path || !isMarkdown(path)) {
      showEmpty();
      return;
    }
    openNote(path);
  }

  // Wiki links rendered by lib/render.js point at `#` with a data-target; resolve them to
  // an existing note in the tree. Creating missing notes is out of scope for now.
  el.body.addEventListener("click", event => {
    const link = event.target.closest("a.wikilink");
    if (!link) return;
    event.preventDefault();
    const hit = findNoteByName(state.tree, link.dataset.target || "");
    if (hit) navigateTo(hit.path);
  });

  el.refresh.addEventListener("click", () => {
    loadTree();
  });

  window.addEventListener("hashchange", syncFromHash);

  // ---------- start ----------

  loadInfo();
  loadTree();
  syncFromHash();
})();
