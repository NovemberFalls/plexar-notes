const test = require("node:test");
const assert = require("node:assert");
const { renderMarkdown, rewriteImageSrc } = require("../lib/render.js");

test("heading renders as an h1", () => {
  const html = renderMarkdown("# Title");
  assert.match(html, /<h1[^>]*>Title<\/h1>/);
});

test("nested unordered and ordered lists", () => {
  const html = renderMarkdown("- one\n  - two\n    1. three\n- four");
  assert.match(html, /<ul>\s*<li>one\s*<ul>\s*<li>two\s*<ol>\s*<li>three<\/li>\s*<\/ol>/);
  assert.match(html, /<li>four<\/li>\s*<\/ul>/);
});

test("task list items become disabled checkboxes", () => {
  const html = renderMarkdown("- [x] done\n- [ ] todo");
  const boxes = html.match(/<input [^>]*type="checkbox"[^>]*>/g);
  assert.strictEqual(boxes.length, 2);
  for (const box of boxes) assert.match(box, /disabled/);
  assert.match(boxes[0], /checked/);
  assert.doesNotMatch(boxes[1], /checked/);
});

test("GFM table", () => {
  const html = renderMarkdown("| a | b |\n|---|---|\n| 1 | 2 |");
  assert.match(html, /<table>/);
  assert.match(html, /<th>a<\/th>/);
  assert.match(html, /<td>2<\/td>/);
});

test("block quote", () => {
  const html = renderMarkdown("> quoted");
  assert.match(html, /<blockquote>\s*<p>quoted<\/p>\s*<\/blockquote>/);
});

test("horizontal rule", () => {
  assert.match(renderMarkdown("above\n\n---\n\nbelow"), /<hr>/);
});

test("links and images render", () => {
  const html = renderMarkdown("[site](https://example.com) ![pic](https://example.com/a.png)");
  assert.match(html, /<a href="https:\/\/example\.com">site<\/a>/);
  assert.match(html, /<img src="https:\/\/example\.com\/a\.png" alt="pic">/);
});

test("inline HTML is passed through unchanged", () => {
  const html = renderMarkdown('<div class="note">hi <b>there</b></div>');
  assert.ok(html.includes('<div class="note">hi <b>there</b></div>'));
  const inline = renderMarkdown("text with <kbd>Ctrl</kbd> inside");
  assert.ok(inline.includes("<kbd>Ctrl</kbd>"));
});

test("JavaScript code block gets hljs classes", () => {
  const html = renderMarkdown("```js\nconst x = 1;\n```");
  assert.match(html, /<pre><code class="hljs language-js">/);
  assert.match(html, /class="hljs-keyword">const</);
  assert.match(html, /<\/code><\/pre>/);
});

test("Python code block gets hljs classes", () => {
  const html = renderMarkdown("```python\ndef f():\n    return 1\n```");
  assert.match(html, /<pre><code class="hljs language-python">/);
  assert.match(html, /class="hljs-keyword">def</);
});

test("unknown language falls back without throwing", () => {
  let html;
  assert.doesNotThrow(() => {
    html = renderMarkdown("```nosuchlang\nfoo <bar> & baz\n```");
  });
  assert.match(html, /<pre><code class="hljs language-nosuchlang">/);
  assert.ok(html.includes("&lt;"));
  assert.ok(html.includes("&amp;"));
  assert.ok(!html.includes("<bar>"));
});

test("long block with no language is escaped, not auto-detected", () => {
  const body = "x <y> ".repeat(1000);
  const html = renderMarkdown("```\n" + body + "\n```");
  assert.match(html, /<pre><code class="hljs language-plaintext">/);
  assert.ok(html.includes("&lt;y&gt;"));
});

test("wiki link without alias", () => {
  const html = renderMarkdown("see [[Other note]] here");
  assert.ok(html.includes('<a class="wikilink" data-target="Other note" href="#">Other note</a>'));
});

test("wiki link with alias", () => {
  const html = renderMarkdown("see [[Other note|the other one]]");
  assert.ok(html.includes('<a class="wikilink" data-target="Other note" href="#">the other one</a>'));
});

test("wiki link attribute text is escaped", () => {
  const html = renderMarkdown('[[A "b" <c>|x & y]]');
  assert.ok(html.includes('data-target="A &quot;b&quot; &lt;c&gt;"'));
  assert.ok(html.includes(">x &amp; y</a>"));
});

test("wiki link inside a code span is left alone", () => {
  const html = renderMarkdown("`[[Not a link]]` but [[Real]]");
  assert.ok(html.includes("<code>[[Not a link]]</code>"));
  assert.ok(!html.includes('data-target="Not a link"'));
  assert.ok(html.includes('data-target="Real"'));
});

test("wiki link inside a fenced code block is left alone", () => {
  const html = renderMarkdown("```\n[[In fence]]\n```");
  assert.ok(html.includes("[[In fence]]"));
  assert.ok(!html.includes("wikilink"));
});

test("rewriteImageSrc resolves relative to the note folder", () => {
  assert.strictEqual(rewriteImageSrc("pic.png", "sub/note.md"), "files/sub/pic.png");
  assert.strictEqual(rewriteImageSrc("./img/pic.png", "a/b/note.md"), "files/a/b/img/pic.png");
  assert.strictEqual(rewriteImageSrc("../pic.png", "a/b/note.md"), "files/a/pic.png");
  assert.strictEqual(rewriteImageSrc("pic.png", "note.md"), "files/pic.png");
  assert.strictEqual(rewriteImageSrc("pic.png"), "files/pic.png");
});

test("rewriteImageSrc leaves absolute and external sources alone", () => {
  assert.strictEqual(rewriteImageSrc("https://x.io/a.png", "sub/note.md"), "https://x.io/a.png");
  assert.strictEqual(rewriteImageSrc("http://x.io/a.png", "sub/note.md"), "http://x.io/a.png");
  assert.strictEqual(rewriteImageSrc("data:image/png;base64,AAAA", "sub/note.md"), "data:image/png;base64,AAAA");
  assert.strictEqual(rewriteImageSrc("/static/a.png", "sub/note.md"), "/static/a.png");
});

test("renderMarkdown rewrites relative image src for a note in a subfolder", () => {
  const html = renderMarkdown("![diagram](images/d.png \"A title\")", { notePath: "projects/plan.md" });
  assert.ok(html.includes('<img src="files/projects/images/d.png" alt="diagram" title="A title">'));
  const noPath = renderMarkdown("![d](d.png)");
  assert.ok(noPath.includes('<img src="files/d.png" alt="d">'));
});
