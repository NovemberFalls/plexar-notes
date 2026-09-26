# QA — T-f18c0ae43a

> **About this report.** The review chain ran, checked and photographed this work to get you through QA faster, and it is usually right. It is still AI judgement, and it is not a replacement for yours: results depend on how the task was prompted and on your project, and what works reliably for us may not for you. **Treat every AI verdict below as a lead to confirm, not a sign-off.** Your verdicts are recorded, and they are what makes the next report more accurate.

Generated 2026-09-26T04:36:22-04:00 by the review chain.

**Task:** Plexar Notes is a one-page notes app: index.html (inline UI script) + notes.js (pure functions addNote/removeNote/editNote/tagsOf, exported via module.exports when `module` exists) + storage.js + tests in tests/ run with `node --test`. The UI already has a tag filter (clicking a tag chip filters the list to that tag). Add a search box that combines with it.  Do this: 1. In notes.js add a pure `filterNotes(notes, query, tag)` and export it. `query` (string, may be empty/undefined) is trimmed and matched case-insensitively as a substring of each note's text; empty query matches everything. `tag`

**Branch:** `plexar/T-f18c0ae43a` · **commit:** `041d5faba4e4` · **chain result:** `approved`

Record your verdict per case in `/app` (open the task, then *QA cases*), or edit *Your status* here.

## 1 · Seen by the AI: confirm what it claims to see (VISUAL)

None.

## 2 · Needs your eyes: the AI could not capture it (MANUAL)

| ID | Section | Test | Class | AI verdict | Your status | What the AI observed | Commit | What & how to test |
|---|---|---|---|---|---|---|---|---|
| QA-3 | index.html UI | typing in the search box filters the list and combines with the tag chip filter | MANUAL | pass | PENDING | I did not run a browser. By inspection the input sits between the form and the list, its oninput calls render(), and render() uses filterNotes(notes, searchValue, activeTag). The new CSS uses only var(--px-*) tokens. | 041d5faba4 | Open index.html, add notes 'Buy Milk #home' and 'milk the goat #work', type 'milk' in the search box, then click the #work chip — expect: typing narrows the list; the #work chip then leaves only the second note |

## 3 · Proven by a command (AUTO: backend smoke)

Re-runnable; these belong in the larger QA as regression checks. Spot-check any you doubt.

| ID | Section | Test | Class | AI verdict | Your status | What the AI observed | Commit | What & how to test |
|---|---|---|---|---|---|---|---|---|
| QA-1 | notes.js | filterNotes behaviour and tests | AUTO | pass | VERIFIED (chain) | 23/23 pass, including the 6 new filterNotes tests | 041d5faba4 | node --test — expect: all tests pass |
| QA-2 | gate assertions | the gate's filterNotes assertions run without the typo | AUTO | pass | VERIFIED (chain) | ok | 041d5faba4 | node -e with the same assertions — expect: no assertion errors |

## The chain, hop by hop

| hop | attempt | stage | model | verdict | judgement | feedback |
|---|---|---|---|---|---|---|
| 1 | 1 | verifier | sonnet | **pass** | node --test passes 23/23 and the gate's filterNotes assertions hold. The gate's exit 1 was a quoting typo in the gate command, not a defect in the work. The UI wiring (search input, oninput, tag filter routed through filterNotes) was checked by inspection only, with no browser run. |  |
| 2 | 1 | approver | opus | **approve** | filterNotes matches the spec and has tests for every case asked for, and node --test passes 23/23. index.html has the search input in the right place, re-renders on input through filterNotes(notes, searchValue, activeTag) with the old tag filter replaced, and the base `input` rule styles it with --px-* tokens and no hard-coded colours. |  |

## Evidence the reviewers recorded

**hop 1 (verifier)** `node --test`

```
tests 23, pass 23, fail 0
```

**hop 1 (verifier)** `node -e (gate assertions for filterNotes, with the quoting typo removed)`

```
ok
```

**hop 1 (verifier)** `grep id="search" and filterNotes in index.html; grep for hard-coded colours`

```
input present at line 34; filterNotes called at line 51; no hex/rgb colours found; notes.js loaded via script tag
```

**hop 2 (approver)** `sed -n 1,35p index.html && grep -n 'search|filterNotes|setFilter|activeTag' index.html && node --test | tail -8`

```
base rule `input{... border:1px solid var(--px-border); background:var(--px-surface); color:var(--px-fg)}` applies to #search; #search adds only width/box-sizing/font and focus border-color var(--px-accent); input#search at line 34 between form#add and #filter/#list; line 51 `const shown = filterNotes(notes, searchValue, activeTag);`; line 86 `search.oninput = () => render()`; node --test: tests 23, pass 23, fail 0
```

