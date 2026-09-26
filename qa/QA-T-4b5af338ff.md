# QA — T-4b5af338ff

> **About this report.** The review chain ran, checked and photographed this work to get you through QA faster, and it is usually right. It is still AI judgement, and it is not a replacement for yours: results depend on how the task was prompted and on your project, and what works reliably for us may not for you. **Treat every AI verdict below as a lead to confirm, not a sign-off.** Your verdicts are recorded, and they are what makes the next report more accurate.

Generated 2026-09-26T07:26:43-04:00 by the review chain.

**Task:** Repo: Plexar Notes, a plain-JavaScript note taker for Markdown files on disk, served by `node server.js [folder]` (see `server.js`). Replace the one-page toy with the real app shell. No build step, no frameworks, no CDN: only script tags for `vendor/marked.min.js`, `vendor/highlight.min.js`, `lib/render.js` and a new `app.js`, plus `vendor/highlight.css`, `plexar-tokens.css` and a new `app.css`.  Server API you can rely on: `GET /api/tree` returns a nested tree `{name, path, type: 'folder'|'file', children}` with forward-slash relative paths; `GET /api/file?path=` returns `{path, content, mtim

**Branch:** `plexar/T-4b5af338ff` · **commit:** `757fa32ca1f3` · **chain result:** `approved`

Record your verdict per case in `/app` (open the task, then *QA cases*), or edit *Your status* here.

## 1 · Seen by the AI: confirm what it claims to see (VISUAL)

| ID | Section | Test | Class | AI verdict | Your status | What the AI observed | Commit | What & how to test |
|---|---|---|---|---|---|---|---|---|
| QA-2 | shell | empty state, tree, dimmed non-md, open note, highlight, hash, reload, refresh | VISUAL | pass | PENDING | OK; screenshot shows rendered note with checkboxes, table, quote, code, hr, highlighted current file | 757fa32ca1 | python qa/evidence/T-4b5af338ff/drive_shell.py — expect: all asserts pass |

**QA-2** — empty state, tree, dimmed non-md, open note, highlight, hash, reload, refresh

![QA-2](evidence/T-4b5af338ff/02_open_note.png)

## 2 · Needs your eyes: the AI could not capture it (MANUAL)

None.

## 3 · Proven by a command (AUTO: backend smoke)

Re-runnable; these belong in the larger QA as regression checks. Spot-check any you doubt.

| ID | Section | Test | Class | AI verdict | Your status | What the AI observed | Commit | What & how to test |
|---|---|---|---|---|---|---|---|---|
| QA-1 | tests | node --test stays green after deleting notes.js | AUTO | pass | VERIFIED (chain) | 85 pass, 0 fail | 757fa32ca1 | node --test — expect: exit 0 |

## The chain, hop by hop

| hop | attempt | stage | model | verdict | judgement | feedback |
|---|---|---|---|---|---|---|
| 1 | 1 | verifier | sonnet | **pass** | Tests are green (85/85) and a headless-browser run of the real server confirmed the empty state, folder tree, dimmed non-Markdown files, highlighting, rendered note, hash sync across reload, and Refresh. The before-task worktree shot, localStorage check and colour audit were not done. |  |
| 2 | 1 | approver | opus | **approve** | Every requirement is met: the layout, the tree with open folders saved in localStorage, dimmed non-Markdown files, the current-file highlight, Refresh, the reading view styled only through tokens, the empty state, hash sync, /api/info with its test, and the old toy files deleted. I checked the verifier's gaps myself: every token used exists, there are no hard-coded colours, wiki links match render |  |

## Evidence the reviewers recorded

**hop 1 (verifier)** `node --test`

```
tests 85, pass 85, fail 0
```

**hop 1 (verifier)** `python qa/evidence/T-4b5af338ff/drive_shell.py`

```
OK (all asserts passed)
```

**hop 1 (verifier)** `grep -ri vault index.html app.js app.css`

```
no matches
```

**hop 2 (approver)** `for each var(--px-*) used in app.css: grep -c '<token>:' plexar-tokens.css app.css; grep -nE '#hex|rgb|hsl' app.css`

```
All 18 tokens used are defined in plexar-tokens.css; --px-accent-tint and --px-hover-tint are color-mix of existing tokens, --px-sidebar-width is a size; the colour grep only matched the two color-mix lines
```

**hop 2 (approver)** `grep -n 'wikilink|checkbox|data-target' lib/render.js`

```
render.js emits <a class="wikilink" data-target="..." href="#">, which matches app.js's closest('a.wikilink') and dataset.target
```

**hop 2 (approver)** `node --test 2>&1 | tail -8`

```
tests 85, pass 85, fail 0
```

**hop 2 (approver)** `grep -n 'font-display|@import|@font-face' plexar-tokens.css; ls vendor; git status --short`

```
@font-face at line 5, --px-font-display: 'Montserrat', sans-serif; no @import (no CDN); vendor has highlight.css, highlight.min.js, marked.min.js; only qa/evidence/ is untracked
```

**hop 2 (approver)** `grep -rn 'notes.js' --include=*.js --include=*.html --include=*.json .`

```
Only matches in .plexar/tasks/*.json history; no code or HTML still refers to notes.js
```

