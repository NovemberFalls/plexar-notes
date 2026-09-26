# Vendored libraries

Plexar Notes has no npm install, no build step and no CDN at runtime, so the
two third-party libraries it uses are committed here as plain files. Each was
downloaded once and is loaded with `require()` in Node or as a `<script>` tag
in the browser. Do not edit these files; replace them wholesale when upgrading
and update the version and URL below.

## marked 15.0.12

- `marked.min.js`: UMD minified build. Exposes `parse`, `use` and `Renderer`
  via `require()`; defines the global `marked` when loaded as a script tag.
  Downloaded from <https://cdn.jsdelivr.net/npm/marked@15/marked.min.js>
  (resolved to 15.0.12 at download time).
- `LICENSE-marked.txt`: MIT licence. Downloaded from
  <https://cdn.jsdelivr.net/npm/marked@15.0.12/LICENSE.md>, which is the
  `LICENSE.md` shipped in the npm package (the raw GitHub URL returned 404).
  The file opens with the project's "License information" / "Contribution
  License Agreement" preamble; the MIT text follows under the "Marked" heading.
- Project: <https://github.com/markedjs/marked>

## highlight.js 11.11.1

- `highlight.min.js`: the "common" UMD build, which registers the common
  languages including javascript, python, xml (HTML), css, json and bash.
  Exposes `hljs` via `require()` and as a browser global.
  Downloaded from
  <https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.11.1/highlight.min.js>
- `highlight.css`: the github-dark theme (`styles/github-dark.min.css`).
  Downloaded from
  <https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.11.1/styles/github-dark.min.css>
- `LICENSE-highlightjs.txt`: BSD-3-Clause licence. Downloaded from
  <https://raw.githubusercontent.com/highlightjs/highlight.js/main/LICENSE>
- Project: <https://github.com/highlightjs/highlight.js>
