# QA — T-fc681a17fa

> **About this report.** The review chain ran, checked and photographed this work to get you through QA faster, and it is usually right. It is still AI judgement, and it is not a replacement for yours: results depend on how the task was prompted and on your project, and what works reliably for us may not for you. **Treat every AI verdict below as a lead to confirm, not a sign-off.** Your verdicts are recorded, and they are what makes the next report more accurate.

Generated 2026-09-26T05:00:45-04:00 by the review chain.

**Task:** Plexar Notes is a one-page notes app: index.html (inline UI script) + notes.js (pure functions addNote/removeNote/editNote/tagsOf/filterNotes, exported via module.exports when `module` exists) + storage.js + tests in tests/ run with `node --test`. It already supports add, delete, in-place edit, tag chips with a tag filter, a search box, and localStorage persistence. Make it look finished.  Do this: 1. In notes.js add a pure `sortNewest(notes)` and export it: returns a new array ordered by `created` descending, ties broken by `id` descending. Never mutates the input. 2. Add tests for sortNewest

**Branch:** `plexar/T-fc681a17fa` · **commit:** `e0efbfb0e24c` · **chain result:** `approved`

Record your verdict per case in `/app` (open the task, then *QA cases*), or edit *Your status* here.

## 1 · Seen by the AI: confirm what it claims to see (VISUAL)

| ID | Section | Test | Class | AI verdict | Your status | What the AI observed | Commit | What & how to test |
|---|---|---|---|---|---|---|---|---|
| QA-2 | index.html | Newest first, empty states, count, filter count | VISUAL | pass | PENDING | OK; screenshot shows a composed layout with '2 of 3 notes' | e0efbfb0e2 | python qa/evidence/T-fc681a17fa/drive_notes.py — expect: All asserts pass |

**QA-2** — Newest first, empty states, count, filter count

![QA-2](evidence/T-fc681a17fa/99_after_task.png)

## 2 · Needs your eyes: the AI could not capture it (MANUAL)

None.

## 3 · Proven by a command (AUTO: backend smoke)

Re-runnable; these belong in the larger QA as regression checks. Spot-check any you doubt.

| ID | Section | Test | Class | AI verdict | Your status | What the AI observed | Commit | What & how to test |
|---|---|---|---|---|---|---|---|---|
| QA-1 | notes.js | sortNewest sorts, breaks ties by id, and does not mutate | AUTO | pass | VERIFIED (chain) | 26/26 pass | e0efbfb0e2 | node --test — expect: 3 new sortNewest tests pass |

## The chain, hop by hop

| hop | attempt | stage | model | verdict | judgement | feedback |
|---|---|---|---|---|---|---|
| 1 | 1 | verifier | sonnet | **pass** | sortNewest is implemented, exported and tested. The page renders newest first, shows the correct empty states and note counts, uses only token colours, and the suite is green. |  |
| 2 | 1 | approver | opus | **approve** | All requirements are met: sortNewest is pure, exported and tested; the page renders newest-first with the correct singular/plural/filtered counts and the two empty-state messages; it uses only colour tokens that exist; and the tests pass. The screenshots show a tidy page in the tag-filter and no-match states. |  |

## Evidence the reviewers recorded

**hop 1 (verifier)** `node --test`

```
tests 26, pass 26, fail 0
```

**hop 1 (verifier)** `python qa/evidence/T-fc681a17fa/drive_notes.py`

```
OK (all asserts passed, no page errors)
```

**hop 1 (verifier)** `grep for hex/rgb colours in index.html`

```
none found
```

**hop 2 (approver)** `node --test`

```
tests 26, pass 26, fail 0
```

**hop 2 (approver)** `cat notes.js storage.js; sed -n 50,140p index.html`

```
sortNewest = [...notes].sort((a,b)=>(b.created-a.created)||(b.id-a.id)), exported; render() uses sortNewest(filterNotes(...)), sets #count to 'N note(s)' or 'X of N note(s)' when search or tag is active, toggles #empty with 'No notes yet' / 'Nothing matches'
```

**hop 2 (approver)** `grep var(--px-*) names in index.html against plexar-tokens.css; grep -nE '#hex|rgb|hsl' index.html`

```
every token used (accent,bg,border,dim,elev,fg,font-*,muted,radius*,surface,text) is defined; no hard-coded colour matches
```

**hop 2 (approver)** `Read qa/evidence/T-fc681a17fa/99_after_task.png and 02_nomatch.png`

```
tag filter #a shows '2 of 3 notes' with 'third #a' above 'first #a'; search 'zzz' shows '0 of 3 notes' and a dashed 'Nothing matches' box in muted text
```

