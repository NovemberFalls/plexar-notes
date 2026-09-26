// Plexar Notes: find `[[wikilinks]]` in Markdown and resolve them to note files, kept free of
// the DOM so `node --test` can check it. `parseLinks` returns the unique link targets of one
// document in order of first appearance ([[Target]], [[Target|alias]], [[Target#Heading]];
// alias and heading are dropped, targets trimmed) and ignores fenced code blocks and inline
// code spans. `resolveTarget` matches a target against forward-slash relative `.md` paths,
// case-insensitively: the full path without `.md` first, then the basename, shortest path
// winning ties. `buildLinkIndex` turns [{path, content}] into {links, backlinks, unresolved}.

const FENCE_RE = /^ {0,3}(`{3,}|~{3,})/;

// Drop every line that is part of a fenced code block (``` or ~~~), including the fences.
function stripFencedBlocks(markdown) {
  const kept = [];
  let fence = null; // {char, length} while inside a block
  for (const line of String(markdown).split("\n")) {
    const m = FENCE_RE.exec(line);
    if (fence) {
      if (m && m[1][0] === fence.char && m[1].length >= fence.length && line.trim() === m[1]) fence = null;
      continue;
    }
    if (m && !(m[1][0] === "`" && line.slice(m[0].length).includes("`"))) {
      fence = { char: m[1][0], length: m[1].length };
      continue;
    }
    kept.push(line);
  }
  return kept.join("\n");
}

// Remove inline code spans: a run of N backticks closed by the next run of exactly N.
function stripCodeSpans(text) {
  let out = "";
  let i = 0;
  while (i < text.length) {
    if (text[i] !== "`") {
      out += text[i++];
      continue;
    }
    let n = 0;
    while (text[i + n] === "`") n++;
    const opener = text.slice(i, i + n);
    let j = i + n;
    let close = -1;
    while (j < text.length) {
      const k = text.indexOf(opener, j);
      if (k === -1) break;
      let len = 0;
      while (text[k + len] === "`") len++;
      if (len === n) { close = k; break; }
      j = k + len;
    }
    if (close === -1) {
      out += opener;
      i += n;
    } else {
      out += " ";
      i = close + n;
    }
  }
  return out;
}

function parseLinks(markdown) {
  const text = stripCodeSpans(stripFencedBlocks(markdown || ""));
  const seen = new Set();
  const targets = [];
  const re = /\[\[([^[\]]+?)\]\]/g;
  let m;
  while ((m = re.exec(text)) !== null) {
    const target = m[1].split("|")[0].split("#")[0].trim();
    if (!target || seen.has(target)) continue;
    seen.add(target);
    targets.push(target);
  }
  return targets;
}

function withoutMd(path) {
  return path.replace(/\.md$/i, "");
}

function basename(path) {
  return path.slice(path.lastIndexOf("/") + 1);
}

function resolveTarget(target, paths) {
  const wanted = String(target || "").trim().toLowerCase();
  if (!wanted) return null;
  const list = paths || [];
  for (const p of list) {
    if (withoutMd(p).toLowerCase() === wanted) return p;
  }
  let best = null;
  for (const p of list) {
    if (withoutMd(basename(p)).toLowerCase() !== wanted) continue;
    if (best === null || p.length < best.length || (p.length === best.length && p < best)) best = p;
  }
  return best;
}

function buildLinkIndex(files) {
  const list = files || [];
  const paths = list.map(f => f.path);
  const links = {};
  const backlinks = {};
  const unresolved = {};
  for (const p of paths) backlinks[p] = [];

  for (const file of list) {
    const resolved = [];
    const missing = [];
    for (const target of parseLinks(file.content)) {
      const hit = resolveTarget(target, paths);
      if (hit === null) {
        missing.push(target);
      } else if (!resolved.includes(hit)) {
        resolved.push(hit);
        if (!backlinks[hit].includes(file.path)) backlinks[hit].push(file.path);
      }
    }
    links[file.path] = resolved;
    if (missing.length) unresolved[file.path] = missing;
  }

  for (const p of paths) backlinks[p].sort();
  return { links, backlinks, unresolved };
}

if (typeof module !== "undefined") module.exports = { parseLinks, resolveTarget, buildLinkIndex };
