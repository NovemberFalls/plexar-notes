# QA — T-f18c0ae43a

> **About this report.** The review chain ran, checked and photographed this work to get you through QA faster, and it is usually right. It is still AI judgement, and it is not a replacement for yours: results depend on how the task was prompted and on your project, and what works reliably for us may not for you. **Treat every AI verdict below as a lead to confirm, not a sign-off.** Your verdicts are recorded, and they are what makes the next report more accurate.

Generated 2026-09-26T04:57:11-04:00 by the review chain.

**Task:** Plexar Notes is a one-page notes app: index.html (inline UI script) + notes.js (pure functions addNote/removeNote/editNote/tagsOf, exported via module.exports when `module` exists) + storage.js + tests in tests/ run with `node --test`. The UI already has a tag filter (clicking a tag chip filters the list to that tag). Add a search box that combines with it.  Do this: 1. In notes.js add a pure `filterNotes(notes, query, tag)` and export it. `query` (string, may be empty/undefined) is trimmed and matched case-insensitively as a substring of each note's text; empty query matches everything. `tag`

**Branch:** `plexar/T-f18c0ae43a` · **commit:** `9cc48d6ab2fb` · **chain result:** `approved`

Record your verdict per case in `/app` (open the task, then *QA cases*), or edit *Your status* here.

## 1 · Seen by the AI: confirm what it claims to see (VISUAL)

| ID | Section | Test | Class | AI verdict | Your status | What the AI observed | Commit | What & how to test |
|---|---|---|---|---|---|---|---|---|
| QA-2 | index.html UI | search box combines with the tag chip filter | VISUAL | pass | PENDING | asserts held: 3 notes, 'MILK' gave 2, +#work chip gave 1, cleared search gave 2, 'zzz' gave 0. I did not open the screenshots. | 9cc48d6ab2 | python qa/evidence/T-f18c0ae43a/drive_search.py — expect: the list narrows as the user types, and the #work chip narrows it further |

**QA-2** — search box combines with the tag chip filter

![QA-2](evidence/T-f18c0ae43a/99_after_task.png)

## 2 · Needs your eyes: the AI could not capture it (MANUAL)

None.

## 3 · Proven by a command (AUTO: backend smoke)

Re-runnable; these belong in the larger QA as regression checks. Spot-check any you doubt.

| ID | Section | Test | Class | AI verdict | Your status | What the AI observed | Commit | What & how to test |
|---|---|---|---|---|---|---|---|---|
| QA-1 | notes.js | filterNotes behaviour and its tests | AUTO | pass | VERIFIED (chain) | 23/23 pass | 9cc48d6ab2 | node --test — expect: all tests pass |

## The chain, hop by hop

| hop | attempt | stage | model | verdict | judgement | feedback |
|---|---|---|---|---|---|---|
| 1 | 1 | verifier | sonnet | **pass** | filterNotes matches the spec and has tests for every requested case. A Playwright run showed the search box combining with the tag chip filter in the real page. |  |
| 2 | 1 | approver | opus | **approve** | filterNotes follows the spec (trimmed, case-insensitive query and tag, both must match, new array in original order, no DOM code) and has tests for every requested case. index.html sends both search and the tag filter through filterNotes, and a real Chromium run that I re-ran shows them working together. The new CSS adds no colours, and the base input rule styles the box with --px-* tokens. |  |

## Evidence the reviewers recorded

**hop 1 (verifier)** `node --test`

```
pass 23, fail 0
```

**hop 1 (verifier)** `python qa/evidence/T-f18c0ae43a/drive_search.py`

```
ok (search 'MILK' gave 2 notes; with the #work chip 1; cleared search 2; 'zzz' 0)
```

**hop 2 (approver)** `node --test`

```
tests 23, pass 23, fail 0
```

**hop 2 (approver)** `grep -n 'search|filterNotes|activeTag|input{' index.html`

```
line 11 base input rule uses var(--px-border/--px-surface/--px-fg); lines 23-24 #search rules have only width/box-sizing/font and focus border-color var(--px-accent); line 34 input#search between form#add and #filter/#list; line 51 const shown = filterNotes(notes, searchValue, activeTag); line 86 search.oninput = () => render()
```

**hop 2 (approver)** `python qa/evidence/T-f18c0ae43a/drive_search.py`

```
ok (script asserts 3 notes -> 'MILK' 2 -> #work chip 1 -> cleared search 2 -> 'zzz' 0)
```

**hop 2 (approver)** `Read qa/evidence/T-f18c0ae43a/99_after_task.png`

```
search box sits under the add form with the theme border and accent focus border; the list shows 'Buy Milk #home' and 'milk the goat #work' for query MILK
```

