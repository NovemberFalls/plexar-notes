// Plexar Notes: turn a note's Markdown into HTML. Runs in Node (`require`) and in the
// browser (script tag after `vendor/marked.min.js` and `vendor/highlight.min.js`, which
// define the globals `marked` and `hljs`). Notes are local files the user wrote, so inline
// HTML is passed through unsanitised. On top of GFM this adds:
//
// - fenced code blocks highlighted by highlight.js, output as
//   `<pre><code class="hljs language-xxx">…</code></pre>`;
// - `[[Note name]]` / `[[Note name|shown text]]` wiki links rendered as
//   `<a class="wikilink" data-target="Note name" href="#">…</a>` (an inline marked
//   extension, so code spans and code blocks are naturally left alone);
// - relative image sources rewritten to `files/<path>` relative to the note's folder so
//   the server can serve them from the notes directory (see `rewriteImageSrc`).

(function () {
  const isNode = typeof module !== "undefined" && module.exports;
  const markedLib = isNode ? require("../vendor/marked.min.js") : window.marked;
  const hljs = isNode ? require("../vendor/highlight.min.js") : window.hljs;

  // Blocks without a usable language get `highlightAuto` only up to this many characters;
  // auto-detection is quadratic-ish over languages and long blocks are rarely worth it.
  const AUTO_DETECT_MAX_CHARS = 2000;

  function escapeHtml(text) {
    return String(text)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  // Sources with a scheme or an absolute path are left alone; everything else is taken to be
  // relative to the note's folder and served under `files/`.
  function isExternalSrc(src) {
    return /^(?:https?:|data:|\/)/i.test(src);
  }

  // Resolve `src` against the folder of `notePath` (forward-slash relative path of the note),
  // collapsing `.` and `..` segments, and prefix the result with `files/`.
  function rewriteImageSrc(src, notePath) {
    const raw = String(src == null ? "" : src).trim();
    if (raw === "" || isExternalSrc(raw)) return raw;
    const note = String(notePath || "").replace(/\\/g, "/");
    const dir = note.includes("/") ? note.slice(0, note.lastIndexOf("/")) : "";
    const parts = [];
    for (const seg of (dir ? dir + "/" + raw : raw).split("/")) {
      if (seg === "" || seg === ".") continue;
      if (seg === "..") {
        parts.pop();
        continue;
      }
      parts.push(seg);
    }
    return "files/" + parts.join("/");
  }

  function highlightBlock(code, lang) {
    const language = String(lang || "").trim().split(/\s+/)[0];
    if (language && hljs.getLanguage(language)) {
      try {
        return { html: hljs.highlight(code, { language, ignoreIllegals: true }).value, className: language };
      } catch (err) {
        // Fall through to the plain path below.
      }
    }
    if (code.length <= AUTO_DETECT_MAX_CHARS) {
      try {
        const auto = hljs.highlightAuto(code);
        return { html: auto.value, className: language || auto.language || "plaintext" };
      } catch (err) {
        // Fall through to the plain path below.
      }
    }
    return { html: escapeHtml(code), className: language || "plaintext" };
  }

  // The note path of the render in progress; `marked.parse` is synchronous so a single
  // module-level slot is enough for the image renderer to read.
  let currentNotePath = "";

  const wikilinkExtension = {
    name: "wikilink",
    level: "inline",
    start(src) {
      const i = src.indexOf("[[");
      return i === -1 ? undefined : i;
    },
    tokenizer(src) {
      const m = /^\[\[([^[\]|]+?)(?:\|([^[\]]*?))?\]\]/.exec(src);
      if (!m) return undefined;
      const target = m[1].trim();
      if (!target) return undefined;
      const alias = m[2] === undefined ? "" : m[2].trim();
      return { type: "wikilink", raw: m[0], target, text: alias || target };
    },
    renderer(token) {
      return `<a class="wikilink" data-target="${escapeHtml(token.target)}" href="#">${escapeHtml(token.text)}</a>`;
    },
  };

  const renderer = {
    code({ text, lang }) {
      const { html, className } = highlightBlock(text.replace(/\n$/, ""), lang);
      return `<pre><code class="hljs language-${escapeHtml(className)}">${html}</code></pre>\n`;
    },
    image({ href, title, text, tokens }) {
      // marked's text renderer returns the alt text unescaped, so escape it here.
      const alt = escapeHtml(tokens ? this.parser.parseInline(tokens, this.parser.textRenderer) : text || "");
      const src = rewriteImageSrc(href, currentNotePath);
      let out = `<img src="${escapeHtml(src)}" alt="${alt}"`;
      if (title) out += ` title="${escapeHtml(title)}"`;
      return out + ">";
    },
  };

  const engine = new markedLib.Marked({ gfm: true, breaks: false, pedantic: false });
  engine.use({ renderer, extensions: [wikilinkExtension] });

  function renderMarkdown(md, options) {
    const opts = options || {};
    currentNotePath = String(opts.notePath || "");
    try {
      return engine.parse(String(md == null ? "" : md));
    } finally {
      currentNotePath = "";
    }
  }

  const api = { renderMarkdown, rewriteImageSrc };
  if (isNode) module.exports = api;
  if (typeof window !== "undefined") window.PlexarRender = api;
})();
