# QA — T-1c8fbec2fe

> **About this report.** The review chain ran, checked and photographed this work to get you through QA faster, and it is usually right. It is still AI judgement, and it is not a replacement for yours: results depend on how the task was prompted and on your project, and what works reliably for us may not for you. **Treat every AI verdict below as a lead to confirm, not a sign-off.** Your verdicts are recorded, and they are what makes the next report more accurate.

Generated 2026-09-26T04:34:18-04:00 by the review chain.

**Task:** Plexar Notes is a one-page notes app: index.html (inline UI script) + notes.js (pure functions addNote/removeNote/editNote, exported via module.exports when `module` exists) + storage.js + tests in tests/ run with `node --test`. Add inline tags.  A note can carry tags written inline as #words, for example "buy milk #home". Do this: 1. In notes.js add a pure `tagsOf(text)` and export it. A tag is a `#` that is at the start of the text or preceded by whitespace, followed by one or more of [A-Za-z0-9_-]. Return the tags as an array of lowercase strings without the `#`, de-duplicated, in order of 

**Branch:** `plexar/T-1c8fbec2fe` · **commit:** `2471305a1217` · **chain result:** `approved`

Record your verdict per case in `/app` (open the task, then *QA cases*), or edit *Your status* here.

## 1 · Seen by the AI: confirm what it claims to see (VISUAL)

| ID | Section | Test | Class | AI verdict | Your status | What the AI observed | Commit | What & how to test |
|---|---|---|---|---|---|---|---|---|
| QA-2 | index.html | chips, click-to-filter, clear (x), persistence, edit, delete | VISUAL | pass | PENDING | All asserts passed. The filtered screenshot shows the filter bar and pill chips styled with the design tokens. | 2471305a12 | python qa/evidence/T-1c8fbec2fe/drive_tags.py — expect: 3 chips render; clicking #work leaves 2 notes and shows the filter bar; clear restores 3; reload keeps 3; edit adds a #new chip; delete removes a note |

**QA-2** — chips, click-to-filter, clear (x), persistence, edit, delete

![QA-2](evidence/T-1c8fbec2fe/50_filtered.png)

## 2 · Needs your eyes: the AI could not capture it (MANUAL)

None.

## 3 · Proven by a command (AUTO: backend smoke)

Re-runnable; these belong in the larger QA as regression checks. Spot-check any you doubt.

| ID | Section | Test | Class | AI verdict | Your status | What the AI observed | Commit | What & how to test |
|---|---|---|---|---|---|---|---|---|
| QA-1 | notes.js | tagsOf behaviour and tests | AUTO | pass | VERIFIED (chain) | 17/17 pass, including the tagsOf cases | 2471305a12 | node --test — expect: all pass |

## The chain, hop by hop

| hop | attempt | stage | model | verdict | judgement | feedback |
|---|---|---|---|---|---|---|
| 1 | 1 | verifier | sonnet | **pass** | tagsOf is implemented and tested, `node --test` passes 17/17, and the driver confirmed chips, click-to-filter, the clear control, persistence, edit and delete all work in a real browser. The CSS uses var(--px-*) tokens only, and a grep for hex/rgb colours in index.html found none. |  |
| 2 | 1 | approver | opus | **approve** | tagsOf matches the spec and the required tests are present and passing. The UI adds chips, click-to-filter and a clear control using only --px-* tokens, and add, edit, delete and persistence are still wired through the pure functions and saveNotes. |  |

## Evidence the reviewers recorded

**hop 1 (verifier)** `node --test`

```
tests 17, pass 17, fail 0
```

**hop 1 (verifier)** `python qa/evidence/T-1c8fbec2fe/drive_tags.py`

```
ok (all asserts passed)
```

**hop 2 (approver)** `node --test`

```
tests 17, pass 17, fail 0
```

**hop 2 (approver)** `grep -nE '#[0-9a-fA-F]{3,8}\b|rgb|hsl' index.html`

```
no matches
```

**hop 2 (approver)** `sed -n 80,120p index.html`

```
startEdit(parent,...) calls parent.replaceChild(box,text), saves via editNote+saveNotes then render(); add form uses addNote+saveNotes; filter-clear calls setFilter(null)
```

