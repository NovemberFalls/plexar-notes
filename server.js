// Plexar Notes: a small HTTP server that serves the app and a JSON API over one folder of
// Markdown files on disk. Run as `node server.js [folder]`; the default folder is ./notes.
// Only Node's standard library is used.

const http = require("node:http");
const fs = require("node:fs");
const fsp = require("node:fs/promises");
const path = require("node:path");
const { resolveInside, toPosix } = require("./lib/safe-path.js");
const { buildTree } = require("./lib/tree.js");
const { buildLinkIndex } = require("./lib/wikilinks.js");
const { fullTextSearch } = require("./lib/search.js");

const REPO_DIR = __dirname;
const MAX_BODY = 20 * 1024 * 1024; // 20 MB cap on written note bodies

const CONTENT_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
};

const WELCOME = `# Welcome to Plexar Notes

Thanks for opening a folder! Here is the short version of how this works.

- **Notes are plain files.** Every note is a regular \`.md\` (Markdown) file in the folder
  you opened, so you can edit them with any tool you like.
- **Link notes together** by writing the name of another note in double brackets, like
  [[Welcome]]. Click a link to jump to that note; a link to a note that does not exist yet
  creates it.
- **Quick open** with Ctrl+P: start typing a note name and press Enter.
- **Folders are folders.** Make sub-folders to group notes; the tree on the left mirrors
  the folder on disk.

Feel free to edit or delete this note. Happy writing!
`;

// Creates the folder if it is missing. When it was just created, writes Welcome.md so the
// first open is not an empty screen. Returns true when the folder was created.
function ensureFolder(folder) {
  const abs = path.resolve(folder);
  if (fs.existsSync(abs)) return false;
  fs.mkdirSync(abs, { recursive: true });
  fs.writeFileSync(path.join(abs, "Welcome.md"), WELCOME, "utf8");
  return true;
}

function contentTypeFor(file) {
  return CONTENT_TYPES[path.extname(file).toLowerCase()] || "application/octet-stream";
}

function sendJson(res, status, body) {
  res.writeHead(status, { "Content-Type": CONTENT_TYPES[".json"] });
  res.end(JSON.stringify(body));
}

// Maps a thrown error to the JSON error answer: unsafe paths are 400, missing files 404,
// existing targets 409, anything else 500.
function sendError(res, err) {
  const message = err && err.message ? err.message : String(err);
  if (err && err.status) return sendJson(res, err.status, { error: message });
  if (/^Unsafe path/.test(message)) return sendJson(res, 400, { error: message });
  if (err && err.code === "ENOENT") return sendJson(res, 404, { error: "Not found" });
  return sendJson(res, 500, { error: message });
}

function httpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    let tooBig = false;
    req.on("data", chunk => {
      if (tooBig) return; // keep draining so the 413 answer can be sent
      size += chunk.length;
      if (size > limit) {
        tooBig = true;
        chunks.length = 0;
        reject(httpError(413, `Body larger than ${limit} bytes`));
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

// Streams a file from disk with its content type. Resolves false when the path is not a file.
async function sendFile(res, abs) {
  const st = await fsp.stat(abs);
  if (!st.isFile()) throw Object.assign(new Error("Not found"), { code: "ENOENT" });
  res.writeHead(200, { "Content-Type": contentTypeFor(abs), "Content-Length": st.size });
  await new Promise((resolve, reject) => {
    fs.createReadStream(abs).on("error", reject).on("end", resolve).pipe(res);
  });
}

// Recursive walk of the folder, skipping dotfiles, yielding {path, type} with posix paths.
async function walk(rootAbs, rel, out) {
  const abs = rel ? path.join(rootAbs, rel) : rootAbs;
  const entries = await fsp.readdir(abs, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.name.startsWith(".")) continue;
    const childRel = rel ? `${rel}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      out.push({ path: childRel, type: "folder" });
      await walk(rootAbs, childRel, out);
    } else if (entry.isFile()) {
      out.push({ path: childRel, type: "file" });
    }
  }
  return out;
}

async function exists(abs) {
  try {
    await fsp.lstat(abs);
    return true;
  } catch (err) {
    if (err.code === "ENOENT") return false;
    throw err;
  }
}

// Static files served from the repo directory: index.html at /, plus the app's own assets.
const STATIC_FILES = new Set(["app.js", "app.css", "plexar-tokens.css"]);
const STATIC_DIRS = ["lib/", "vendor/", "fonts/"];

function staticPathFor(pathname) {
  if (pathname === "/") return "index.html";
  const rel = pathname.replace(/^\/+/, "");
  if (STATIC_FILES.has(rel)) return rel;
  if (STATIC_DIRS.some(dir => rel.startsWith(dir))) return rel;
  return null;
}

function createServer(folder) {
  const rootAbs = path.resolve(folder);

  const api = {
    info() {
      return { folder: path.basename(rootAbs) };
    },
    async tree() {
      return buildTree(await walk(rootAbs, "", []));
    },
    // Reads every `.md` file under the folder (dotfiles already skipped by walk) as
    // [{path, content}] with posix-relative paths.
    async markdownFiles() {
      const entries = await walk(rootAbs, "", []);
      const files = [];
      for (const entry of entries) {
        if (entry.type !== "file" || !/\.md$/i.test(entry.path)) continue;
        const content = await fsp.readFile(path.join(rootAbs, entry.path), "utf8");
        files.push({ path: entry.path, content });
      }
      return files;
    },
    // The link index: {links, backlinks, unresolved} keyed by posix-relative paths.
    async links() {
      return buildLinkIndex(await api.markdownFiles());
    },
    // Full-text search over every `.md` file: {results: [{path, line, text}]}. An empty
    // query answers no results without touching the disk.
    async search(query) {
      const q = String(query || "").trim();
      if (q.length === 0) return { results: [] };
      return { results: fullTextSearch(await api.markdownFiles(), q) };
    },
    async readFile(rel) {
      const abs = resolveInside(rootAbs, rel);
      const st = await fsp.stat(abs);
      if (!st.isFile()) throw httpError(400, "Not a file");
      const content = await fsp.readFile(abs, "utf8");
      return { path: toPosix(rel), content, mtime: st.mtime.toISOString() };
    },
    async writeFile(rel, body) {
      const abs = resolveInside(rootAbs, rel);
      await fsp.mkdir(path.dirname(abs), { recursive: true });
      await fsp.writeFile(abs, body, "utf8");
      const st = await fsp.stat(abs);
      return { ok: true, mtime: st.mtime.toISOString() };
    },
    async createFolder(rel) {
      const abs = resolveInside(rootAbs, rel);
      await fsp.mkdir(abs, { recursive: true });
      return { ok: true };
    },
    async move(from, to) {
      const fromAbs = resolveInside(rootAbs, from);
      const toAbs = resolveInside(rootAbs, to);
      if (fromAbs === rootAbs || toAbs === rootAbs) throw httpError(400, "Cannot move the root folder");
      if (await exists(toAbs)) throw httpError(409, `"${toPosix(to)}" already exists`);
      await fsp.mkdir(path.dirname(toAbs), { recursive: true });
      await fsp.rename(fromAbs, toAbs);
      return { ok: true };
    },
    async remove(rel) {
      const abs = resolveInside(rootAbs, rel);
      if (abs === rootAbs) throw httpError(400, "Refusing to delete the root folder");
      const st = await fsp.lstat(abs);
      if (st.isDirectory()) await fsp.rm(abs, { recursive: true, force: false });
      else await fsp.unlink(abs);
      return { ok: true };
    },
  };

  async function handle(req, res) {
    const url = new URL(req.url, "http://localhost");
    const { pathname } = url;
    const method = req.method;
    const pathParam = url.searchParams.get("path");

    if (pathname.startsWith("/api/")) {
      if (pathname === "/api/info" && method === "GET") {
        return sendJson(res, 200, api.info());
      }
      if (pathname === "/api/tree" && method === "GET") {
        return sendJson(res, 200, await api.tree());
      }
      if (pathname === "/api/links" && method === "GET") {
        return sendJson(res, 200, await api.links());
      }
      if (pathname === "/api/search" && method === "GET") {
        return sendJson(res, 200, await api.search(url.searchParams.get("q")));
      }
      if (pathname === "/api/file") {
        if (pathParam === null) throw httpError(400, "Missing path");
        if (method === "GET") return sendJson(res, 200, await api.readFile(pathParam));
        if (method === "PUT") {
          const body = await readBody(req, MAX_BODY);
          return sendJson(res, 200, await api.writeFile(pathParam, body.toString("utf8")));
        }
        if (method === "DELETE") return sendJson(res, 200, await api.remove(pathParam));
      }
      if (pathname === "/api/folder" && method === "POST") {
        if (pathParam === null) throw httpError(400, "Missing path");
        return sendJson(res, 200, await api.createFolder(pathParam));
      }
      if (pathname === "/api/move" && method === "POST") {
        const raw = await readBody(req, MAX_BODY);
        let body;
        try {
          body = JSON.parse(raw.toString("utf8"));
        } catch {
          throw httpError(400, "Body must be JSON {from, to}");
        }
        if (!body || typeof body.from !== "string" || typeof body.to !== "string") {
          throw httpError(400, "Body must be JSON {from, to}");
        }
        return sendJson(res, 200, await api.move(body.from, body.to));
      }
      throw httpError(404, "Not found");
    }

    if (method !== "GET" && method !== "HEAD") throw httpError(405, "Method not allowed");

    let decoded;
    try {
      decoded = decodeURIComponent(pathname);
    } catch {
      throw httpError(400, "Malformed URL");
    }

    // Raw files from the open folder, so images inside notes can display.
    if (decoded.startsWith("/files/")) {
      const rel = decoded.slice("/files/".length);
      return sendFile(res, resolveInside(rootAbs, rel));
    }

    const staticRel = staticPathFor(decoded);
    if (staticRel === null) throw httpError(404, "Not found");
    return sendFile(res, resolveInside(REPO_DIR, staticRel));
  }

  return http.createServer((req, res) => {
    handle(req, res).catch(err => {
      if (res.headersSent) return res.destroy();
      sendError(res, err);
    });
  });
}

module.exports = { ensureFolder, createServer, WELCOME };

if (require.main === module) {
  const folder = path.resolve(process.argv[2] || "./notes");
  ensureFolder(folder);
  const port = Number(process.env.PORT) || 3000;
  createServer(folder).listen(port, () => {
    console.log(`Plexar Notes at http://localhost:${port}`);
    console.log(`Serving folder ${folder}`);
  });
}
