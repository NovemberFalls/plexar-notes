// Plexar Notes app shell: fetches the folder tree and notes from the server, renders the
// tree in the sidebar and the open note in the main pane, and keeps the URL hash
// (`#/path/to/note.md`) in sync so a reload reopens the same note. Wiki links resolve
// against the tree, missing ones can be created, and a "Linked from" list under the note
// comes from /api/links. Ctrl+P opens a quick-open palette over the tree's `.md` paths
// (ranked by `quickOpen` from lib/search.js) and the sidebar search box asks /api/search
// for full-text hits. The sidebar header creates notes and folders, and each tree item has
// a context menu (hover "⋯", right-click, Delete/F2) to rename, move or delete it; the
// path arithmetic for those lives in lib/paths-ui.js. A toolbar above the note switches
// between Read (rendered) and Edit (a raw Markdown textarea, Ctrl+E toggles); edits are
// saved by `createAutosave` from lib/autosave.js (debounced, Ctrl+S saves now) and the
// toolbar's status line reports "Unsaved changes", "Saving..." or "Saved at 14:05".

(function () {
  const OPEN_FOLDERS_KEY = "plexar-notes.open-folders";
  const MODE_KEY = "plexar-notes.mode";
  const paths = window.PlexarPathsUi;
  const { createAutosave } = window.PlexarAutosave;

  const el = {
    folderName: document.getElementById("folder-name"),
    refresh: document.getElementById("refresh"),
    newNote: document.getElementById("new-note"),
    newFolder: document.getElementById("new-folder"),
    status: document.getElementById("sidebar-status"),
    tree: document.getElementById("tree"),
    empty: document.getElementById("empty"),
    note: document.getElementById("note"),
    title: document.getElementById("note-title"),
    body: document.getElementById("note-body"),
    toolbar: document.getElementById("note-toolbar"),
    modeRead: document.getElementById("mode-read"),
    modeEdit: document.getElementById("mode-edit"),
    saveStatus: document.getElementById("save-status"),
    editor: document.getElementById("note-editor"),
    backlinks: document.getElementById("backlinks"),
    backlinksList: document.getElementById("backlinks-list"),
    quickOpen: document.getElementById("quick-open"),
    palette: document.getElementById("palette"),
    paletteInput: document.getElementById("palette-input"),
    paletteList: document.getElementById("palette-list"),
    searchInput: document.getElementById("search-input"),
    searchResults: document.getElementById("search-results"),
  };

  const SEARCH_DEBOUNCE_MS = 250;
  const PALETTE_LIMIT = 20;
  const AUTOSAVE_DELAY_MS = 800;

  const state = {
    tree: null,
    links: null, // {links, backlinks, unresolved} from /api/links
    currentPath: "",
    openFolders: loadOpenFolders(),
    mode: loadMode(), // "read" | "edit", kept per tab in sessionStorage
    content: "", // raw Markdown of the open note, as last typed or loaded
    autosave: null, // createAutosave instance for the open note
    unloading: false, // set by beforeunload so the last save can outlive the page
  };

  // ---------- persistence ----------

  function loadMode() {
    try {
      return sessionStorage.getItem(MODE_KEY) === "edit" ? "edit" : "read";
    } catch {
      return "read";
    }
  }

  function saveMode() {
    try {
      sessionStorage.setItem(MODE_KEY, state.mode);
    } catch {
      // Storage may be unavailable; the mode still holds for this page.
    }
  }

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

  function parentFolder(path) {
    const i = path.lastIndexOf("/");
    return i === -1 ? "" : path.slice(0, i + 1);
  }

  // Every `.md` path in the current tree, used to resolve [[wiki links]] with
  // `resolveTarget` from lib/wikilinks.js (loaded as a plain script).
  function markdownPaths() {
    const out = [];
    (function walk(n) {
      if (!n) return;
      if (n.type === "file" && isMarkdown(n.name)) out.push(n.path);
      for (const child of n.children || []) walk(child);
    })(state.tree);
    return out;
  }

  function resolveWikiTarget(target) {
    return resolveTarget(target || "", markdownPaths());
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
      markMissingLinks();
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

  // The row's hover button that opens the item's context menu. It sits next to the row
  // button (not inside it: a button cannot contain a button).
  function renderMoreButton(node) {
    const more = document.createElement("button");
    more.type = "button";
    more.className = "tree-more";
    more.title = `Actions for ${node.name}`;
    more.setAttribute("aria-label", `Actions for ${node.name}`);
    more.setAttribute("aria-haspopup", "menu");
    more.textContent = "⋯";
    more.addEventListener("click", event => {
      event.stopPropagation();
      const box = more.getBoundingClientRect();
      openMenu(node, box.left, box.bottom);
    });
    return more;
  }

  function renderLine(node, button) {
    const line = document.createElement("div");
    line.className = "tree-line";
    line.append(button, renderMoreButton(node));
    return line;
  }

  function renderFolder(node) {
    const li = document.createElement("li");
    li.className = "tree-item tree-item-folder";
    li.dataset.path = node.path;
    li.dataset.type = "folder";
    const open = state.openFolders.has(node.path);

    const button = document.createElement("button");
    button.type = "button";
    button.className = "tree-row tree-folder";
    button.setAttribute("aria-expanded", open ? "true" : "false");
    button.title = node.path;
    button.dataset.path = node.path;
    button.dataset.type = "folder";

    const chevron = document.createElement("span");
    chevron.className = "tree-chevron";
    chevron.setAttribute("aria-hidden", "true");
    chevron.textContent = "▶";

    const name = document.createElement("span");
    name.className = "name";
    name.textContent = node.name;

    button.append(chevron, name);
    li.append(renderLine(node, button));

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
    li.dataset.path = node.path;
    li.dataset.type = "file";

    const button = document.createElement("button");
    button.type = "button";
    button.className = "tree-row tree-file";
    button.dataset.path = node.path;
    button.dataset.type = "file";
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

    li.append(renderLine(node, button));
    return li;
  }

  // The tree node for a rendered row, from the `data-path`/`data-type` it carries.
  function nodeFromElement(element) {
    const item = element && element.closest ? element.closest("[data-path]") : null;
    if (!item || !item.dataset.type) return null;
    const path = item.dataset.path;
    return { path, type: item.dataset.type, name: paths.baseName(path) };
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
    flushCurrent(); // the note being left keeps its path; nothing typed is lost
    dropAutosave();
    el.note.hidden = true;
    el.toolbar.hidden = true;
    el.empty.hidden = false;
    el.title.textContent = "";
    el.body.textContent = "";
    el.editor.value = "";
    hideBacklinks();
    markCurrentFile();
  }

  function showNote(path, content) {
    el.title.textContent = noteTitle(path);
    el.title.classList.remove("note-error");
    state.content = content;
    startAutosave(path, content);
    el.empty.hidden = true;
    el.toolbar.hidden = false;
    el.note.hidden = false;
    applyMode();
    el.note.closest(".main").scrollTop = 0;
  }

  // Renders `state.content` into the reading view.
  function renderNote() {
    el.body.innerHTML = window.PlexarRender.renderMarkdown(state.content, { notePath: state.currentPath });
    markMissingLinks();
    renderBacklinks(); // from the cached index; openNote refetches right after
  }

  function showError(path, message) {
    dropAutosave();
    el.title.textContent = noteTitle(path);
    el.title.classList.add("note-error");
    el.body.textContent = "";
    const p = document.createElement("p");
    p.className = "note-error";
    p.textContent = `Could not open this note: ${message}`;
    el.body.append(p);
    hideBacklinks();
    el.empty.hidden = true;
    el.toolbar.hidden = true;
    el.body.hidden = false;
    el.editor.hidden = true;
    el.note.classList.remove("is-editing");
    el.note.hidden = false;
  }

  // ---------- editing ----------
  // The toolbar's Read | Edit control swaps the rendered view for a raw Markdown textarea.
  // Every keystroke goes to the note's autosave (lib/autosave.js), which PUTs the text to
  // /api/file once typing pauses; Ctrl+S saves now, switching to Read or to another note
  // and closing the tab flush first.

  function setSaveStatus(text, isError) {
    el.saveStatus.textContent = text || "";
    el.saveStatus.classList.toggle("is-error", Boolean(isError));
  }

  function clockTime(when) {
    const pad = n => String(n).padStart(2, "0");
    return `${pad(when.getHours())}:${pad(when.getMinutes())}`;
  }

  function putFile(path, text) {
    return request(`/api/file?path=${encodeURIComponent(path)}`, {
      method: "PUT",
      headers: { "Content-Type": "text/markdown; charset=utf-8" },
      body: text,
      // Lets the beforeunload flush finish after the tab closes. Only then: keepalive
      // requests are capped at 64 KB, which a long note would exceed.
      keepalive: state.unloading,
    });
  }

  // One autosave per opened note, so a save always goes to the path it was typed for.
  function startAutosave(path, content) {
    if (state.autosave) state.autosave.flush(); // anything typed while this note loaded
    const autosave = createAutosave({
      delayMs: AUTOSAVE_DELAY_MS,
      initialText: content,
      save: async text => {
        await putFile(path, text);
        if (state.autosave === autosave) loadLinks(); // the note's links may have changed
      },
      onStatus: (kind, detail) => {
        if (state.autosave !== autosave) return; // a later note owns the status line
        if (kind === "saving") setSaveStatus("Saving...", false);
        else if (kind === "saved") setSaveStatus(`Saved at ${clockTime(detail)}`, false);
        else if (kind === "error") setSaveStatus(`Could not save: ${detail.message}`, true);
      },
    });
    state.autosave = autosave;
    setSaveStatus("", false);
  }

  function dropAutosave() {
    state.autosave = null;
    state.content = "";
    setSaveStatus("", false);
  }

  // Saves the open note's pending change, if any; resolves once the save has settled.
  function flushCurrent() {
    return state.autosave ? state.autosave.flush() : Promise.resolve();
  }

  // Shows the reading view or the editor for `state.mode` and marks the control.
  function applyMode() {
    const editing = state.mode === "edit";
    el.modeRead.setAttribute("aria-pressed", editing ? "false" : "true");
    el.modeEdit.setAttribute("aria-pressed", editing ? "true" : "false");
    el.note.classList.toggle("is-editing", editing);
    if (editing) {
      if (el.editor.value !== state.content) el.editor.value = state.content;
      el.body.hidden = true;
      el.backlinks.hidden = true;
      el.editor.hidden = false;
    } else {
      el.editor.hidden = true;
      el.body.hidden = false;
      renderNote();
    }
  }

  async function setMode(mode) {
    if (mode === state.mode) return;
    state.mode = mode;
    saveMode();
    if (!state.autosave) return; // no note open (or it failed to open): nothing to show
    if (mode === "read") await flushCurrent(); // so the rendered view matches the disk
    applyMode();
    if (mode === "edit") el.editor.focus();
  }

  function toggleMode() {
    setMode(state.mode === "edit" ? "read" : "edit");
  }

  el.modeRead.addEventListener("click", () => setMode("read"));
  el.modeEdit.addEventListener("click", () => setMode("edit"));

  el.editor.addEventListener("input", () => {
    if (!state.autosave) return;
    state.content = el.editor.value;
    state.autosave.changed(state.content);
    // Typing back to the saved text cancels the pending save, so say nothing then.
    setSaveStatus(state.autosave.isDirty() ? "Unsaved changes" : "", false);
  });

  window.addEventListener("beforeunload", () => {
    state.unloading = true;
    flushCurrent();
  });

  // Flags wiki links in the open note that match no `.md` file in the tree.
  function markMissingLinks() {
    if (!state.tree) return;
    for (const link of el.body.querySelectorAll("a.wikilink")) {
      const missing = resolveWikiTarget(link.dataset.target) === null;
      link.classList.toggle("wikilink-missing", missing);
      if (missing) link.title = "This note does not exist yet. Click to create it";
      else link.removeAttribute("title");
    }
  }

  // ---------- backlinks ----------

  function hideBacklinks() {
    el.backlinks.hidden = true;
    el.backlinksList.textContent = "";
  }

  // Fetches the link index for the whole folder. Called when a note opens; call again
  // after a note is saved so the "Linked from" list stays current.
  async function loadLinks() {
    try {
      state.links = await getJson("/api/links");
    } catch {
      state.links = null;
    }
    renderBacklinks();
  }

  function renderBacklinks() {
    const sources = state.links && state.currentPath ? state.links.backlinks[state.currentPath] || [] : [];
    el.backlinksList.textContent = "";
    if (sources.length === 0) {
      el.backlinks.hidden = true;
      return;
    }
    for (const source of sources) {
      const li = document.createElement("li");
      const a = document.createElement("a");
      a.className = "backlink";
      a.href = hashFor(source);
      a.title = source;
      a.textContent = noteTitle(source);
      const where = parentFolder(source);
      if (where) {
        const small = document.createElement("span");
        small.className = "backlink-folder";
        small.textContent = where;
        a.append(" ", small);
      }
      a.addEventListener("click", event => {
        event.preventDefault();
        navigateTo(source);
      });
      li.append(a);
      el.backlinksList.append(li);
    }
    el.backlinks.hidden = state.mode === "edit"; // the list waits under the reading view
  }

  let openSeq = 0;

  async function openNote(path) {
    const seq = ++openSeq;
    await flushCurrent(); // the note being left keeps nothing unsaved
    if (seq !== openSeq) return;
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
      return;
    }
    await loadLinks();
  }

  // ---------- file operations ----------
  // New note / new folder from the header, and rename / move / delete per tree item.
  // Every operation talks to the server, reloads the tree from disk, and reports any
  // server error in the status line under the sidebar header.

  function setStatus(message, isError) {
    el.status.textContent = message || "";
    el.status.classList.toggle("is-error", Boolean(isError));
    el.status.hidden = !message;
  }

  function clearStatus() {
    setStatus("", false);
  }

  // A fetch that turns non-2xx answers ({error} JSON or status text) into an Error.
  async function request(url, options) {
    const res = await fetch(url, options);
    let data = null;
    try {
      data = await res.json();
    } catch {
      // Non-JSON answer: fall through to the status text.
    }
    if (!res.ok) throw new Error((data && data.error) || `${res.status} ${res.statusText}`);
    return data;
  }

  // Runs one operation and reports its failure; resolves true when it succeeded.
  async function attempt(label, work) {
    clearStatus();
    try {
      await work();
      return true;
    } catch (err) {
      setStatus(`${label}: ${err.message}`, true);
      return false;
    }
  }

  // Asks for a single file or folder name; returns "" when cancelled or invalid.
  function askName(question, initial) {
    const answer = prompt(question, initial || "");
    if (answer === null) return "";
    const name = answer.trim();
    if (!name) return "";
    if (!paths.isValidName(name)) {
      setStatus("A name cannot contain slashes or be . or ..", true);
      return "";
    }
    return name;
  }

  // Reloads the tree (and the link index when a note is open) after a change on disk.
  async function refreshAfterChange() {
    await loadTree();
    if (state.currentPath) await loadLinks();
  }

  // Creates `Name.md` next to the open note with a heading, reloads the tree and opens it.
  async function createNote(target) {
    const name = String(target).trim();
    const rel = paths.newPathFor(state.currentPath, name);
    const heading = paths.baseName(rel).replace(/\.md$/i, "");
    const ok = await attempt("Could not create the note", () =>
      request(`/api/file?path=${encodeURIComponent(rel)}`, {
        method: "PUT",
        headers: { "Content-Type": "text/markdown; charset=utf-8" },
        body: `# ${heading}\n\n`,
      })
    );
    if (!ok) return;
    await refreshAfterChange();
    navigateTo(rel);
  }

  async function createFolder(name) {
    const rel = paths.newFolderPathFor(state.currentPath, name);
    const ok = await attempt("Could not create the folder", () =>
      request(`/api/folder?path=${encodeURIComponent(rel)}`, { method: "POST" })
    );
    if (!ok) return;
    state.openFolders.add(rel);
    for (const folder of parentFolders(rel)) state.openFolders.add(folder);
    saveOpenFolders();
    await refreshAfterChange();
  }

  // Moves `from` to `to` (rename and "Move to..." both end here), then follows the open
  // note if it, or a folder above it, was what moved.
  async function moveItem(node, to) {
    const from = node.path;
    if (!to || to === from) return;
    if (state.currentPath && paths.isInside(state.currentPath, from)) await flushCurrent();
    const ok = await attempt(`Could not move ${node.name}`, () =>
      request("/api/move", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ from, to }),
      })
    );
    if (!ok) return;

    if (node.type === "folder") {
      const open = [...state.openFolders];
      state.openFolders = new Set(open.map(p => paths.rebasePath(p, from, to) || p));
      for (const folder of parentFolders(to)) state.openFolders.add(folder);
      saveOpenFolders();
    }

    const followed = state.currentPath ? paths.rebasePath(state.currentPath, from, to) : null;
    if (!followed) {
      await refreshAfterChange();
      return;
    }
    // Follow the open note: point the hash at its new path without a hashchange, reload
    // the tree so the new row is marked current, then reopen it (which reloads the links).
    state.currentPath = followed;
    history.replaceState(null, "", hashFor(followed));
    await loadTree();
    navigateTo(followed);
  }

  function renameItem(node) {
    const name = askName(`Rename the ${node.type} ${node.name} to:`, node.name);
    if (!name) return;
    const to = paths.siblingPath(node.path, name);
    moveItem(node, to);
  }

  async function deleteItem(node) {
    if (!confirm(paths.deleteQuestion(node.name, node.type))) return;
    // A pending edit of a note about to go must not recreate the file after the delete.
    if (state.autosave && state.currentPath && paths.isInside(state.currentPath, node.path)) state.autosave.cancel();
    const ok = await attempt(`Could not delete ${node.name}`, () =>
      request(`/api/file?path=${encodeURIComponent(node.path)}`, { method: "DELETE" })
    );
    if (!ok) return;

    if (node.type === "folder") {
      for (const p of [...state.openFolders]) if (paths.isInside(p, node.path)) state.openFolders.delete(p);
      saveOpenFolders();
    }

    const lostCurrent = state.currentPath && paths.isInside(state.currentPath, node.path);
    if (lostCurrent) {
      showEmpty();
      if (location.hash) history.replaceState(null, "", location.pathname + location.search);
    }
    await refreshAfterChange();
  }

  el.newNote.addEventListener("click", () => {
    const name = askName("Name of the new note:", "");
    if (name) createNote(name);
  });

  el.newFolder.addEventListener("click", () => {
    const name = askName("Name of the new folder:", "");
    if (name) createFolder(name);
  });

  // ---------- item context menu ----------
  // One menu element, built once from DOM nodes and moved to where it was asked for.

  const menu = {
    element: null,
    node: null,
    returnFocus: null,
  };

  function buildMenu() {
    const box = document.createElement("div");
    box.className = "context-menu";
    box.setAttribute("role", "menu");
    box.hidden = true;
    const actions = [
      ["Rename", n => renameItem(n)],
      ["Move to...", n => openMovePicker(n)],
      ["Delete", n => deleteItem(n)],
    ];
    for (const [label, run] of actions) {
      const item = document.createElement("button");
      item.type = "button";
      item.className = "context-menu-item";
      item.setAttribute("role", "menuitem");
      item.textContent = label;
      item.addEventListener("click", () => {
        const node = menu.node;
        closeMenu();
        if (node) run(node);
      });
      box.append(item);
    }
    box.addEventListener("keydown", event => {
      const items = [...box.querySelectorAll(".context-menu-item")];
      const at = items.indexOf(document.activeElement);
      if (event.key === "ArrowDown") {
        event.preventDefault();
        items[(at + 1 + items.length) % items.length].focus();
      } else if (event.key === "ArrowUp") {
        event.preventDefault();
        items[(at - 1 + items.length) % items.length].focus();
      } else if (event.key === "Escape") {
        event.preventDefault();
        closeMenu();
      }
    });
    document.body.append(box);
    return box;
  }

  function openMenu(node, x, y) {
    if (!menu.element) menu.element = buildMenu();
    closeMovePicker();
    menu.node = node;
    menu.returnFocus = document.activeElement;
    const box = menu.element;
    box.hidden = false;
    // Keep the menu inside the viewport.
    const width = box.offsetWidth;
    const height = box.offsetHeight;
    box.style.left = `${Math.max(4, Math.min(x, window.innerWidth - width - 4))}px`;
    box.style.top = `${Math.max(4, Math.min(y, window.innerHeight - height - 4))}px`;
    box.querySelector(".context-menu-item").focus();
  }

  function closeMenu() {
    if (!menu.element || menu.element.hidden) return;
    menu.element.hidden = true;
    menu.node = null;
    const back = menu.returnFocus;
    menu.returnFocus = null;
    if (back && typeof back.focus === "function" && document.contains(back)) back.focus();
  }

  el.tree.addEventListener("contextmenu", event => {
    const node = nodeFromElement(event.target);
    if (!node) return;
    event.preventDefault();
    openMenu(node, event.clientX, event.clientY);
  });

  // Delete asks first (inside deleteItem); F2 renames the focused item.
  el.tree.addEventListener("keydown", event => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key !== "Delete" && event.key !== "F2") return;
    const node = nodeFromElement(event.target);
    if (!node) return;
    event.preventDefault();
    if (event.key === "Delete") deleteItem(node);
    else renameItem(node);
  });

  document.addEventListener("mousedown", event => {
    if (menu.element && !menu.element.hidden && !menu.element.contains(event.target)) closeMenu();
  });

  el.tree.addEventListener("scroll", closeMenu);

  // ---------- move picker ----------
  // A small dialog listing every folder the item can go to, the root included.

  const picker = {
    element: null,
    list: null,
    heading: null,
    node: null,
    returnFocus: null,
  };

  function buildPicker() {
    const backdrop = document.createElement("div");
    backdrop.className = "picker-backdrop";
    backdrop.hidden = true;

    const dialog = document.createElement("div");
    dialog.className = "picker";
    dialog.setAttribute("role", "dialog");
    dialog.setAttribute("aria-modal", "true");
    dialog.setAttribute("aria-labelledby", "picker-title");

    const heading = document.createElement("h2");
    heading.className = "picker-title";
    heading.id = "picker-title";

    const list = document.createElement("ul");
    list.className = "picker-list";

    const footer = document.createElement("div");
    footer.className = "picker-footer";
    const cancel = document.createElement("button");
    cancel.type = "button";
    cancel.className = "button";
    cancel.textContent = "Cancel";
    cancel.addEventListener("click", closeMovePicker);
    footer.append(cancel);

    dialog.append(heading, list, footer);
    backdrop.append(dialog);
    backdrop.addEventListener("mousedown", event => {
      if (event.target === backdrop) closeMovePicker();
    });
    backdrop.addEventListener("keydown", event => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeMovePicker();
      }
    });
    document.body.append(backdrop);
    picker.element = backdrop;
    picker.list = list;
    picker.heading = heading;
  }

  function openMovePicker(node) {
    if (!picker.element) buildPicker();
    picker.node = node;
    picker.returnFocus = document.activeElement;
    picker.heading.textContent = `Move the ${node.type} ${node.name} to`;
    picker.list.textContent = "";

    const targets = paths.moveTargets(state.tree, node.path, node.type);
    if (targets.length === 0) {
      const li = document.createElement("li");
      li.className = "picker-empty";
      li.textContent = "There is no other folder to move this to";
      picker.list.append(li);
    }
    for (const folder of targets) {
      const li = document.createElement("li");
      const button = document.createElement("button");
      button.type = "button";
      button.className = "picker-item";
      button.textContent = folder === "" ? "Root folder" : folder;
      button.title = folder === "" ? "The open folder itself" : folder;
      button.style.paddingLeft = `${12 + 14 * (folder ? folder.split("/").length : 0)}px`;
      button.addEventListener("click", () => {
        const target = picker.node;
        closeMovePicker();
        if (target) moveItem(target, paths.movedPath(target.path, folder));
      });
      li.append(button);
      picker.list.append(li);
    }

    picker.element.hidden = false;
    const first = picker.list.querySelector(".picker-item") || picker.element.querySelector(".button");
    if (first) first.focus();
  }

  function closeMovePicker() {
    if (!picker.element || picker.element.hidden) return;
    picker.element.hidden = true;
    picker.node = null;
    picker.list.textContent = "";
    const back = picker.returnFocus;
    picker.returnFocus = null;
    if (back && typeof back.focus === "function" && document.contains(back)) back.focus();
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
  // an existing note in the tree, or offer to create the note next to the open one.
  el.body.addEventListener("click", event => {
    const link = event.target.closest("a.wikilink");
    if (!link) return;
    event.preventDefault();
    const target = (link.dataset.target || "").trim();
    if (!target) return;
    const hit = resolveWikiTarget(target);
    if (hit) {
      navigateTo(hit);
      return;
    }
    if (confirm(`Create "${target}.md" next to this note?`)) createNote(target);
  });

  el.refresh.addEventListener("click", () => {
    loadTree();
  });

  window.addEventListener("hashchange", syncFromHash);

  // ---------- quick open palette ----------
  // An overlay listing the tree's `.md` paths ranked by `quickOpen` from lib/search.js.

  const palette = {
    items: [],
    selected: 0,
    returnFocus: null,
  };

  function paletteIsOpen() {
    return !el.palette.hidden;
  }

  function openPalette() {
    palette.returnFocus = document.activeElement;
    el.palette.hidden = false;
    el.paletteInput.value = "";
    renderPalette();
    el.paletteInput.focus();
  }

  function closePalette() {
    if (!paletteIsOpen()) return;
    el.palette.hidden = true;
    el.paletteList.textContent = "";
    palette.items = [];
    const back = palette.returnFocus;
    palette.returnFocus = null;
    if (back && typeof back.focus === "function" && document.contains(back)) back.focus();
  }

  function renderPalette() {
    palette.items = quickOpen(markdownPaths(), el.paletteInput.value, PALETTE_LIMIT);
    palette.selected = 0;
    el.paletteList.textContent = "";
    if (palette.items.length === 0) {
      const li = document.createElement("li");
      li.className = "palette-empty";
      li.textContent = markdownPaths().length === 0 ? "This folder has no notes yet" : "No matches";
      el.paletteList.append(li);
      return;
    }
    palette.items.forEach((path, index) => {
      const li = document.createElement("li");
      li.className = "palette-item";
      li.id = `palette-item-${index}`;
      li.setAttribute("role", "option");
      li.dataset.index = String(index);

      const name = document.createElement("span");
      name.className = "palette-name";
      name.textContent = noteTitle(path);
      li.append(name);

      const where = parentFolder(path);
      if (where) {
        const folder = document.createElement("span");
        folder.className = "palette-folder";
        folder.textContent = where;
        li.append(folder);
      }

      li.addEventListener("mousemove", () => {
        if (palette.selected !== index) selectPaletteItem(index);
      });
      li.addEventListener("click", () => {
        choosePaletteItem(index);
      });
      el.paletteList.append(li);
    });
    selectPaletteItem(0);
  }

  function selectPaletteItem(index) {
    if (palette.items.length === 0) return;
    palette.selected = (index + palette.items.length) % palette.items.length;
    for (const li of el.paletteList.querySelectorAll(".palette-item")) {
      const current = Number(li.dataset.index) === palette.selected;
      li.classList.toggle("is-selected", current);
      li.setAttribute("aria-selected", current ? "true" : "false");
      if (current) {
        el.paletteInput.setAttribute("aria-activedescendant", li.id);
        li.scrollIntoView({ block: "nearest" });
      }
    }
  }

  function choosePaletteItem(index) {
    const path = palette.items[index];
    if (!path) return;
    closePalette();
    navigateTo(path);
  }

  el.paletteInput.addEventListener("input", renderPalette);

  el.paletteInput.addEventListener("keydown", event => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      selectPaletteItem(palette.selected + 1);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      selectPaletteItem(palette.selected - 1);
    } else if (event.key === "Enter") {
      event.preventDefault();
      choosePaletteItem(palette.selected);
    } else if (event.key === "Escape") {
      event.preventDefault();
      closePalette();
    }
  });

  // Clicking the dimmed backdrop (outside the dialog) closes the palette.
  el.palette.addEventListener("mousedown", event => {
    if (event.target === el.palette) closePalette();
  });

  el.quickOpen.addEventListener("click", openPalette);

  // ---------- full-text search ----------
  // The sidebar box asks /api/search?q= once typing pauses and lists hits grouped by file.

  const search = {
    timer: 0,
    seq: 0,
  };

  function scheduleSearch() {
    clearTimeout(search.timer);
    search.timer = setTimeout(runSearch, SEARCH_DEBOUNCE_MS);
  }

  async function runSearch() {
    const query = el.searchInput.value.trim();
    const seq = ++search.seq;
    if (query.length === 0) {
      renderSearchResults([], "");
      return;
    }
    let data;
    try {
      data = await getJson(`/api/search?q=${encodeURIComponent(query)}`);
    } catch (err) {
      if (seq !== search.seq) return;
      renderSearchMessage(`Search failed: ${err.message}`, true);
      return;
    }
    if (seq !== search.seq) return; // a newer search won
    renderSearchResults(data.results || [], query);
  }

  function renderSearchMessage(text, isError) {
    el.searchResults.textContent = "";
    const p = document.createElement("p");
    p.className = isError ? "search-error" : "search-empty";
    p.textContent = text;
    el.searchResults.append(p);
    el.searchResults.hidden = false;
  }

  // Builds the line text with every matched word wrapped in <mark>, using DOM nodes so the
  // note's own text is never parsed as HTML.
  function highlightedText(text, query) {
    const frag = document.createDocumentFragment();
    let at = 0;
    for (const [start, end] of highlightRanges(text, query)) {
      if (start < at) continue; // overlapping range already covered
      if (start > at) frag.append(document.createTextNode(text.slice(at, start)));
      const mark = document.createElement("mark");
      mark.textContent = text.slice(start, end);
      frag.append(mark);
      at = end;
    }
    if (at < text.length) frag.append(document.createTextNode(text.slice(at)));
    return frag;
  }

  function renderSearchResults(results, query) {
    el.searchResults.textContent = "";
    if (!query) {
      el.searchResults.hidden = true;
      return;
    }
    if (results.length === 0) {
      renderSearchMessage("No matches", false);
      return;
    }

    const groups = new Map();
    for (const hit of results) {
      if (!groups.has(hit.path)) groups.set(hit.path, []);
      groups.get(hit.path).push(hit);
    }

    for (const [path, hits] of groups) {
      const section = document.createElement("section");
      section.className = "search-group";

      const heading = document.createElement("h3");
      heading.className = "search-file";
      heading.title = path;
      heading.textContent = noteTitle(path);
      const where = parentFolder(path);
      if (where) {
        const folder = document.createElement("span");
        folder.className = "search-folder";
        folder.textContent = where;
        heading.append(" ", folder);
      }
      section.append(heading);

      const ul = document.createElement("ul");
      ul.className = "search-hits";
      for (const hit of hits) {
        const li = document.createElement("li");
        const button = document.createElement("button");
        button.type = "button";
        button.className = "search-hit";
        button.title = `${path}:${hit.line}`;

        const line = document.createElement("span");
        line.className = "search-line";
        line.textContent = String(hit.line);

        const text = document.createElement("span");
        text.className = "search-text";
        text.append(highlightedText(hit.text, query));

        button.append(line, text);
        button.addEventListener("click", () => {
          navigateTo(path);
        });
        li.append(button);
        ul.append(li);
      }
      section.append(ul);
      el.searchResults.append(section);
    }
    el.searchResults.hidden = false;
  }

  function focusSearch() {
    closePalette();
    el.searchInput.focus();
    el.searchInput.select();
  }

  el.searchInput.addEventListener("input", scheduleSearch);

  el.searchInput.addEventListener("keydown", event => {
    if (event.key === "Escape" && el.searchInput.value) {
      event.preventDefault();
      el.searchInput.value = "";
      clearTimeout(search.timer);
      search.seq++;
      renderSearchResults([], "");
    } else if (event.key === "Enter") {
      event.preventDefault();
      clearTimeout(search.timer);
      runSearch();
    }
  });

  // ---------- keyboard shortcuts ----------
  // Ctrl+P (Cmd+P on Mac) opens quick open instead of the print dialog; Ctrl+Shift+F
  // (Cmd+Shift+F) focuses the search box; Ctrl+E toggles Read | Edit and Ctrl+S saves now.

  window.addEventListener("keydown", event => {
    const mod = event.ctrlKey || event.metaKey;
    if (!mod || event.altKey) return;
    if (event.code === "KeyP" && !event.shiftKey) {
      event.preventDefault();
      if (paletteIsOpen()) closePalette();
      else openPalette();
    } else if (event.code === "KeyF" && event.shiftKey) {
      event.preventDefault();
      focusSearch();
    } else if (event.code === "KeyE" && !event.shiftKey) {
      if (!state.autosave) return; // no note open: leave the browser's shortcut alone
      event.preventDefault();
      toggleMode();
    } else if (event.code === "KeyS" && !event.shiftKey) {
      event.preventDefault();
      flushCurrent();
    }
  });

  // ---------- start ----------

  loadInfo();
  loadTree();
  syncFromHash();
})();
