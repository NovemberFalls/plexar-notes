// Plexar Notes app shell: fetches the folder tree and notes from the server, renders the
// tree in the sidebar and the open note in the main pane, and keeps the URL hash
// (`#/path/to/note.md`) in sync so a reload reopens the same note. Wiki links resolve
// against the tree, missing ones can be created, and a "Linked from" list under the note
// comes from /api/links. Ctrl+P opens a quick-open palette over the tree's `.md` paths
// (ranked by `quickOpen` from lib/search.js) and the sidebar search box asks /api/search
// for full-text hits. Editing existing notes is not here yet.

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

  const state = {
    tree: null,
    links: null, // {links, backlinks, unresolved} from /api/links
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
    hideBacklinks();
    markCurrentFile();
  }

  function showNote(path, content) {
    el.title.textContent = noteTitle(path);
    el.title.classList.remove("note-error");
    el.body.innerHTML = window.PlexarRender.renderMarkdown(content, { notePath: path });
    markMissingLinks();
    renderBacklinks(); // from the cached index; openNote refetches right after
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
    hideBacklinks();
    el.empty.hidden = true;
    el.note.hidden = false;
  }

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
    el.backlinks.hidden = false;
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
      return;
    }
    await loadLinks();
  }

  // Creates `Name.md` next to the open note with a heading, reloads the tree and opens it.
  async function createNote(target) {
    const name = String(target).trim();
    const rel = `${parentFolder(state.currentPath)}${name}.md`;
    const heading = name.slice(name.lastIndexOf("/") + 1);
    try {
      const res = await fetch(`/api/file?path=${encodeURIComponent(rel)}`, {
        method: "PUT",
        headers: { "Content-Type": "text/markdown; charset=utf-8" },
        body: `# ${heading}\n\n`,
      });
      if (!res.ok) {
        let data = null;
        try {
          data = await res.json();
        } catch {
          // Non-JSON answer: fall through to the status text.
        }
        throw new Error((data && data.error) || `${res.status} ${res.statusText}`);
      }
    } catch (err) {
      alert(`Could not create the file: ${err.message}`);
      return;
    }
    await loadTree();
    navigateTo(rel);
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
  // (Cmd+Shift+F) focuses the search box.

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
    }
  });

  // ---------- start ----------

  loadInfo();
  loadTree();
  syncFromHash();
})();
