// Plexar Notes: turns a relative path from a URL into a path on disk that stays inside the notes root.
// resolveInside(root, rel) returns the absolute path or throws an Error starting with "Unsafe path".

const path = require("node:path");

function unsafe(rel, why) {
  return new Error(`Unsafe path ${JSON.stringify(String(rel))}: ${why}`);
}

// True for POSIX absolute paths, Windows drive paths (C:/x, C:\x) and UNC-style
// paths (\\server, //server) on every platform.
function looksAbsolute(rel) {
  return path.isAbsolute(rel) || /^[A-Za-z]:/.test(rel) || /^[\\/]/.test(rel);
}

function resolveInside(root, rel) {
  if (typeof rel !== "string") throw unsafe(rel, "not a string");
  if (rel.includes("\0")) throw unsafe(rel, "contains a NUL byte");
  if (looksAbsolute(rel)) throw unsafe(rel, "absolute paths are not allowed");

  const rootAbs = path.resolve(root);
  if (rel === "" || rel === ".") return rootAbs;

  for (const seg of rel.split(/[\\/]/)) {
    if (seg === "..") throw unsafe(rel, "'..' segments are not allowed");
    if (seg.trim() === "") throw unsafe(rel, "empty segment");
  }

  const resolved = path.resolve(rootAbs, rel);
  if (resolved !== rootAbs && !resolved.startsWith(rootAbs + path.sep)) {
    throw unsafe(rel, "resolves outside the root");
  }
  return resolved;
}

// Relative path with forward slashes, the form the API uses.
function toPosix(p) {
  return String(p).split(/[\\/]/).join("/");
}

module.exports = { resolveInside, toPosix };
