# QA — T-ce3dcc0763

> **About this report.** The review chain ran, checked and photographed this work to get you through QA faster, and it is usually right. It is still AI judgement, and it is not a replacement for yours: results depend on how the task was prompted and on your project, and what works reliably for us may not for you. **Treat every AI verdict below as a lead to confirm, not a sign-off.** Your verdicts are recorded, and they are what makes the next report more accurate.

Generated 2026-09-26T07:29:24-04:00 by the review chain.

**Task:** Repo: Plexar Notes, a plain-JavaScript note taker for Markdown files on disk. `server.js` now runs as `node server.js [folder]` (default `./notes`, created with a `Welcome.md` when missing; port from `PORT`, default 3000) and serves the app plus a JSON API over that folder; tests run with `node --test`. Rewrite `README.md` so the first screen tells a person what this is and how to use it: a short paragraph (a note taker for plain Markdown files in a folder you choose, no cloud, no plugins, no export), a "Run it" section with `node server.js` and `node server.js path/to/your/folder` and `node -

**Branch:** `plexar/T-ce3dcc0763` · **commit:** `eb46639fe0e5` · **chain result:** `approved`

Record your verdict per case in `/app` (open the task, then *QA cases*), or edit *Your status* here.

## 1 · Seen by the AI: confirm what it claims to see (VISUAL)

None.

## 2 · Needs your eyes: the AI could not capture it (MANUAL)

None.

## 3 · Proven by a command (AUTO: backend smoke)

Re-runnable; these belong in the larger QA as regression checks. Spot-check any you doubt.

| ID | Section | Test | Class | AI verdict | Your status | What the AI observed | Commit | What & how to test |
|---|---|---|---|---|---|---|---|---|
| QA-1 | README | Required content present, no 'vault' | AUTO | pass | VERIFIED (chain) | ok | eb46639fe0 | node -e string checks on README.md — expect: all required strings found, no 'vault' |
| QA-2 | Tests | Test suite stays green | AUTO | pass | VERIFIED (chain) | pass 85 fail 0 | eb46639fe0 | node --test — expect: 0 failures |

## The chain, hop by hop

| hop | attempt | stage | model | verdict | judgement | feedback |
|---|---|---|---|---|---|---|
| 1 | 1 | verifier | sonnet | **pass** | README.md has the intro paragraph, Run it, What it does, Keyboard shortcuts, a vendor/no-build note, and How it was built with the Plexar and showcase paragraph, all in sentence case with no 'vault'. Only README.md changed, and node --test passes 85 of 85. |  |
| 2 | 1 | approver | opus | **approve** | README.md contains every required section and item: intro paragraph, Run it with the three commands, What it does with the six features, the four-shortcut table, the vendor licences and no-build/no-npm-install note, and How it was built at the end with the Plexar and showcase paragraph. Headings are sentence case, 'vault' does not appear, the task commit only touches README.md, and node --test pas |  |

## Evidence the reviewers recorded

**hop 1 (verifier)** `node -e (checks for required strings, no 'vault', plus vendor/, build step, npm install, folder, file)`

```
ok
```

**hop 1 (verifier)** `grep -n '^#' README.md`

```
Plexar Notes; Run it; What it does; Keyboard shortcuts; Third-party code; How it was built
```

**hop 1 (verifier)** `node --test`

```
pass 85, fail 0
```

**hop 1 (verifier)** `git status --short`

```
clean, no code changes
```

**hop 2 (approver)** `git show --stat HEAD | tail -3`

```
README.md | 47 ++++++++++++++++++++++++++++++++++++++++++++--- 1 file changed, 44 insertions(+), 3 deletions(-)
```

**hop 2 (approver)** `grep -n '^#' README.md`

```
1:# Plexar Notes; 7:## Run it; 18:## What it does; 29:## Keyboard shortcuts; 38:## Third-party code; 45:## How it was built
```

**hop 2 (approver)** `grep -ni vault README.md`

```
(no output)
```

**hop 2 (approver)** `node --test | tail`

```
tests 85, pass 85, fail 0
```

**hop 2 (approver)** `ls vendor`

```
LICENSE-highlightjs.txt LICENSE-marked.txt README.md highlight.css highlight.min.js marked.min.js
```

**hop 2 (approver)** `grep -rniE 'ctrl|metaKey|key ===|e\.key' --include=*.js (excluding vendor/tests)`

```
./server.js:42:- **Quick open** with Ctrl+P: start typing a note name and press Enter.
```

