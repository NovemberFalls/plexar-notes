# QA — T-a50da38f5a

> **About this report.** The review chain ran, checked and photographed this work to get you through QA faster, and it is usually right. It is still AI judgement, and it is not a replacement for yours: results depend on how the task was prompted and on your project, and what works reliably for us may not for you. **Treat every AI verdict below as a lead to confirm, not a sign-off.** Your verdicts are recorded, and they are what makes the next report more accurate.

Generated 2026-09-26T07:59:34-04:00 by the review chain.

**Task:** Repo: Plexar Notes, a plain-JavaScript note taker for Markdown files on disk, served by `node server.js [folder]`. The app shell (`index.html`, `app.js`, `app.css`) already opens a note (`GET /api/file?path=` -> `{path, content, mtime}`) and renders it in a reading view with `window.PlexarRender.renderMarkdown(md, {notePath})`. `PUT /api/file?path=` with the raw text body saves and answers `{ok: true, mtime}`. Tests run with `node --test` and must stay green.  1. Create `lib/autosave.js` in the same dual Node/browser style as `lib/tree.js` (comment header, `module.exports` guard, and `window.P

**Branch:** `plexar/T-a50da38f5a` · **commit:** `d649565e6690` · **chain result:** `approved`

Record your verdict per case in `/app` (open the task, then *QA cases*), or edit *Your status* here.

## 1 · Seen by the AI: confirm what it claims to see (VISUAL)

| ID | Section | Test | Class | AI verdict | Your status | What the AI observed | Commit | What & how to test |
|---|---|---|---|---|---|---|---|---|
| QA-2 | editor UI | Toggle Edit, type, autosave, Ctrl+S, switch to Read, switch notes, save error | VISUAL | pass | PENDING | Unsaved changes -> Saved at HH:MM, file written, Ctrl+S saves, Read re-renders, note switch flushes, error shown in red | d649565e66 | python qa/evidence/T-a50da38f5a/drive_edit.py — expect: statuses and disk contents as specified |

**QA-2** — Toggle Edit, type, autosave, Ctrl+S, switch to Read, switch notes, save error

![QA-2](evidence/T-a50da38f5a/03_saved.png)

## 2 · Needs your eyes: the AI could not capture it (MANUAL)

None.

## 3 · Proven by a command (AUTO: backend smoke)

Re-runnable; these belong in the larger QA as regression checks. Spot-check any you doubt.

| ID | Section | Test | Class | AI verdict | Your status | What the AI observed | Commit | What & how to test |
|---|---|---|---|---|---|---|---|---|
| QA-1 | autosave lib | Unit tests plus app.js contract check | AUTO | pass | VERIFIED (chain) | 114/114 pass | d649565e66 | node --test — expect: all green |

## The chain, hop by hop

| hop | attempt | stage | model | verdict | judgement | feedback |
|---|---|---|---|---|---|---|
| 1 | 1 | verifier | sonnet | **pass** | node --test passes 114/114, and a Playwright run against a live server confirmed Ctrl+E toggling, debounced autosave to disk, Saved-at status, Ctrl+S, flush on switching to Read and to another note, and the red error status. The mode-in-sessionStorage and beforeunload flush were not exercised end to end. |  |
| 2 | 1 | approver | opus | **approve** | The autosave module, its tests, the Read/Edit toolbar, Ctrl+E/Ctrl+S, the status line, flushing on mode and note switches, per-tab mode in sessionStorage and beforeunload are all in place. Tests stay green and all CSS tokens are defined. The only gap is an edge case: a save already running when the tab closes may drop the newest text. |  |

## Evidence the reviewers recorded

**hop 1 (verifier)** `node --test`

```
tests 114, pass 114, fail 0
```

**hop 1 (verifier)** `python qa/evidence/T-a50da38f5a/drive_edit.py`

```
All asserts passed; a.md on disk showed the edited text; error status 'Could not save: boom' with color rgb(226, 87, 76)
```

**hop 2 (approver)** `node --test`

```
tests 114, pass 114, fail 0
```

**hop 2 (approver)** `grep token definitions in plexar-tokens.css (px-text, px-fg, px-elev, px-border-strong, px-radius-sm, px-error, px-font-mono, px-surface, px-muted)`

```
each defined once (count 1)
```

**hop 2 (approver)** `grep -ic vault app.js index.html app.css lib/autosave.js`

```
0 in every file
```

**hop 2 (approver)** `grep -n -A12 'function request' app.js`

```
async function request calls fetch(url, options) immediately as its first statement, so the keepalive PUT starts synchronously during beforeunload
```

