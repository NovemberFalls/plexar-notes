# QA — T-427dac44ee

> **About this report.** The review chain ran, checked and photographed this work to get you through QA faster, and it is usually right. It is still AI judgement, and it is not a replacement for yours: results depend on how the task was prompted and on your project, and what works reliably for us may not for you. **Treat every AI verdict below as a lead to confirm, not a sign-off.** Your verdicts are recorded, and they are what makes the next report more accurate.

Generated 2026-09-26T07:50:46-04:00 by the review chain.

**Task:** Repo: Plexar Notes, a plain-JavaScript note taker for Markdown files on disk, served by `node server.js [folder]`. The app shell (`index.html`, `app.js`, `app.css`) already shows a sidebar folder tree from `GET /api/tree` and opens notes; it has a refresh function for the tree and a function that opens a note by path. The server API already supports: `PUT /api/file?path=` (raw text body, creates parent folders), `POST /api/folder?path=`, `POST /api/move` (JSON `{from, to}`, 409 if the target exists), `DELETE /api/file?path=` (file, or folder recursively). Paths are forward-slash relative. Test

**Branch:** `plexar/T-427dac44ee` · **commit:** `f9cea5e5ad00` · **chain result:** `approved`

Record your verdict per case in `/app` (open the task, then *QA cases*), or edit *Your status* here.

## 1 · Seen by the AI: confirm what it claims to see (VISUAL)

| ID | Section | Test | Class | AI verdict | Your status | What the AI observed | Commit | What & how to test |
|---|---|---|---|---|---|---|---|---|
| QA-2 | sidebar ops | New note/folder, move, inline 409 error, Delete key, folder delete | VISUAL | pass | PENDING | All asserts passed; the screenshot shows the inline red error under the header | f9cea5e5ad | python qa/evidence/T-427dac44ee/drive_verify.py — expect: files change on disk, hash follows, status line shows the error, empty state after delete, no alert |

**QA-2** — New note/folder, move, inline 409 error, Delete key, folder delete

![QA-2](evidence/T-427dac44ee/22_error_inline.png)

## 2 · Needs your eyes: the AI could not capture it (MANUAL)

None.

## 3 · Proven by a command (AUTO: backend smoke)

Re-runnable; these belong in the larger QA as regression checks. Spot-check any you doubt.

| ID | Section | Test | Class | AI verdict | Your status | What the AI observed | Commit | What & how to test |
|---|---|---|---|---|---|---|---|---|
| QA-1 | tests | Full test suite | AUTO | pass | VERIFIED (chain) | 106 pass, 0 fail | f9cea5e5ad | node --test — expect: exit 0 |

## The chain, hop by hop

| hop | attempt | stage | model | verdict | judgement | feedback |
|---|---|---|---|---|---|---|
| 1 | 1 | verifier | sonnet | **fail** | The context-menu actions Rename, Move to... and Delete are broken: `closeMenu()` nulls `menu.node` before the action closure reads it, so choosing any of them throws a TypeError and does nothing. | In app.js buildMenu, the item click handler calls closeMenu() (which sets menu.node = null) and then run(), but the action closures read menu.node (`renameItem(menu.node)`, `openMovePicker(menu.node)`, `deleteItem(menu.node)`). Change the actions to take the captured node, e.g. `run(node)` with `["Rename", n => renameItem(n)]` etc. Also fix the header layout so the title is not covered by the wrap |
| 2 | 2 | verifier | sonnet | **pass** | node --test is green (106/106), and a Playwright run against a throwaway folder exercised new note, new folder, move to root, a 409 shown inline, Delete-key confirm, and folder delete, all with the expected files on disk and no alert or page errors. |  |
| 3 | 2 | approver | opus | **approve** | All required features are present and correct. Rename and move follow the open note to its new path, deleting it shows the empty state, and server errors go to the inline status line. Tests are green and every CSS token used is defined. |  |

## Evidence the reviewers recorded

**hop 1 (verifier)** `node --test`

```
tests 106, pass 106, fail 0
```

**hop 1 (verifier)** `python /tmp/d2.py (Playwright: right-click a.md, click 'Move to...')`

```
Picker never opens; pageerror: Cannot read properties of null (reading 'type'); .picker-item count 0
```

**hop 1 (verifier)** `python qa/evidence/T-427dac44ee/drive_ops.py`

```
New note and New folder work from the header buttons (Fresh.md and Fresh/ created on disk); the script then timed out waiting for the move picker
```

**hop 2 (verifier)** `node --test`

```
tests 106, pass 106, fail 0
```

**hop 2 (verifier)** `python qa/evidence/T-427dac44ee/drive_verify.py`

```
note created in dir/, status line: Could not move Fresh.md: "a.md" already exists; dialogs: prompt, prompt, prompt, confirm 'Delete the file Fresh.md?', confirm 'Delete the folder dir and everything in it?'; exit 0
```

**hop 3 (approver)** `node --test`

```
tests 106, pass 106, fail 0
```

**hop 3 (approver)** `grep navigateTo/showEmpty/moveItem in app.js`

```
moveItem calls history.replaceState(hashFor(followed)) then navigateTo(followed); navigateTo calls openNote directly when location.hash === next; showEmpty sets state.currentPath = ""
```

**hop 3 (approver)** `grep hover-tint/shadow-tint/backdrop-tint definitions`

```
app.css:7-9 defines --px-hover-tint, --px-backdrop-tint, --px-shadow-tint as color-mix of --px tokens
```

**hop 3 (approver)** `grep 'alert(\|vault' app.js app.css index.html`

```
no matches
```

