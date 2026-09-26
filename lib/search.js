// Plexar Notes: search helpers kept free of the DOM so `node --test` can check them.
//
//   quickOpen(paths, query, limit)      ranked paths for the file-name palette. The query is
//                                       matched case-insensitively as a subsequence, first
//                                       against the basename (higher score), then against the
//                                       full path (lower score). Exact basename prefixes,
//                                       matches at word starts (after space, "-", "_", "/")
//                                       and fewer gaps score higher; ties go to the shorter
//                                       path, then alphabetical. An empty query lists the
//                                       first `limit` paths alphabetically.
//   fullTextSearch(files, query, opts)  [{path, line, text}] over [{path, content}]; every
//                                       whitespace-separated query word must appear in the
//                                       line (case-insensitive), at most opts.perFile hits per
//                                       file, grouped by file in input order. Line numbers are
//                                       1-based and the text is the trimmed line cut to 200
//                                       characters around the first match.
//   highlightRanges(text, query)        [[start, end], ...] (end exclusive) for each
//                                       occurrence of each query word, sorted by start.
//
// Inputs are never mutated.

const WORD_SEPARATORS = " -_/";
const SNIPPET_LENGTH = 200;

const SCORE_PREFIX = 100; // query is an exact prefix of the text
const SCORE_WORD_START = 10; // matched character starts a word
const SCORE_CONSECUTIVE = 5; // matched character directly follows the previous match
const SCORE_BASENAME = 1000; // the match was found in the basename rather than the full path

function isWordStart(text, index) {
  return index === 0 || WORD_SEPARATORS.includes(text[index - 1]);
}

// Best subsequence score of `query` in `text` (both already lower-cased), or null when the
// query is not a subsequence. A gap is every skipped character between two matched ones.
function subsequenceScore(text, query) {
  if (query.length === 0) return 0;
  if (query.length > text.length) return null;
  const width = text.length + 1;
  const memo = new Map();

  // Best score for query[qi..] when the previous match ended right before `ti`.
  function best(qi, ti) {
    if (qi === query.length) return 0;
    const key = qi * width + ti;
    if (memo.has(key)) return memo.get(key);
    let result = null;
    for (let i = ti; i <= text.length - (query.length - qi); i++) {
      if (text[i] !== query[qi]) continue;
      const rest = best(qi + 1, i + 1);
      if (rest === null) break; // fewer characters remain for every later start
      let score = rest;
      if (isWordStart(text, i)) score += SCORE_WORD_START;
      if (qi > 0) {
        if (i === ti) score += SCORE_CONSECUTIVE;
        else score -= i - ti;
      }
      if (result === null || score > result) result = score;
    }
    memo.set(key, result);
    return result;
  }

  let score = best(0, 0);
  if (score !== null && text.startsWith(query)) score += SCORE_PREFIX;
  return score;
}

function basename(path) {
  const slash = path.lastIndexOf("/");
  return slash === -1 ? path : path.slice(slash + 1);
}

function comparePaths(a, b) {
  return a.localeCompare(b, undefined, { sensitivity: "base" }) || (a < b ? -1 : a > b ? 1 : 0);
}

function quickOpen(paths, query, limit = 20) {
  const list = (paths || []).map(p => String(p));
  const q = String(query || "").toLowerCase();
  if (q.length === 0) return list.slice().sort(comparePaths).slice(0, limit);

  const scored = [];
  for (const path of list) {
    const lower = path.toLowerCase();
    let score = subsequenceScore(basename(lower), q);
    if (score !== null) score += SCORE_BASENAME;
    else score = subsequenceScore(lower, q);
    if (score === null) continue;
    scored.push({ path, score });
  }
  scored.sort((a, b) => b.score - a.score || a.path.length - b.path.length || comparePaths(a.path, b.path));
  return scored.slice(0, limit).map(s => s.path);
}

function queryWords(query) {
  const words = String(query || "").toLowerCase().trim().split(/\s+/).filter(Boolean);
  return Array.from(new Set(words));
}

function snippet(line, lowerLine, firstWord) {
  if (line.length <= SNIPPET_LENGTH) return line;
  const at = lowerLine.indexOf(firstWord);
  let start = Math.max(0, at - Math.floor(SNIPPET_LENGTH / 2));
  if (start + SNIPPET_LENGTH > line.length) start = line.length - SNIPPET_LENGTH;
  return line.slice(start, start + SNIPPET_LENGTH);
}

function fullTextSearch(files, query, opts = { perFile: 5 }) {
  const words = queryWords(query);
  if (words.length === 0) return [];
  const perFile = opts && Number.isFinite(opts.perFile) ? opts.perFile : 5;
  const results = [];
  for (const file of files || []) {
    const lines = String(file.content || "").split(/\r?\n/);
    let hits = 0;
    for (let i = 0; i < lines.length && hits < perFile; i++) {
      const line = lines[i].trim();
      const lower = line.toLowerCase();
      if (!words.every(w => lower.includes(w))) continue;
      results.push({ path: file.path, line: i + 1, text: snippet(line, lower, words[0]) });
      hits++;
    }
  }
  return results;
}

function highlightRanges(text, query) {
  const lower = String(text || "").toLowerCase();
  const ranges = [];
  for (const word of queryWords(query)) {
    let at = lower.indexOf(word);
    while (at !== -1) {
      ranges.push([at, at + word.length]);
      at = lower.indexOf(word, at + word.length);
    }
  }
  ranges.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  return ranges;
}

if (typeof module !== "undefined") module.exports = { quickOpen, fullTextSearch, highlightRanges };
