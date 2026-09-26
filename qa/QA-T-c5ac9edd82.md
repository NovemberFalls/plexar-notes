# QA — T-c5ac9edd82

> **About this report.** The review chain ran, checked and photographed this work to get you through QA faster, and it is usually right. It is still AI judgement, and it is not a replacement for yours: results depend on how the task was prompted and on your project, and what works reliably for us may not for you. **Treat every AI verdict below as a lead to confirm, not a sign-off.** Your verdicts are recorded, and they are what makes the next report more accurate.

Generated 2026-09-26T07:17:18-04:00 by the review chain.

**Task:** Repo: Plexar Notes, a plain-JavaScript note taker for Markdown files on disk (Node 24, CommonJS, no dependencies, tests run with `node --test` from the repo root and must stay green). Create `lib/safe-path.js` exporting `resolveInside(root, rel)`: given the absolute (or to-be-resolved) root folder and a relative path from a URL such as `a/b.md`, return the absolute path on disk, or throw an Error whose message starts with `Unsafe path` when the request must be rejected. Reject: any path for which `path.isAbsolute(rel)` is true (also reject Windows-style `C:/x` and `\\server` forms on every pla

**Branch:** `plexar/T-c5ac9edd82` · **commit:** `89866b03f734` · **chain result:** `approved`

Record your verdict per case in `/app` (open the task, then *QA cases*), or edit *Your status* here.

## 1 · Seen by the AI: confirm what it claims to see (VISUAL)

None.

## 2 · Needs your eyes: the AI could not capture it (MANUAL)

None.

## 3 · Proven by a command (AUTO: backend smoke)

Re-runnable; these belong in the larger QA as regression checks. Spot-check any you doubt.

| ID | Section | Test | Class | AI verdict | Your status | What the AI observed | Commit | What & how to test |
|---|---|---|---|---|---|---|---|---|
| QA-1 | safe-path | Test suite passes | AUTO | pass | VERIFIED (chain) | 12/12 pass, exit 0 | 89866b03f7 | node --test — expect: exit 0 |
| QA-2 | safe-path | Rejection cases throw Unsafe path | AUTO | pass | VERIFIED (chain) | all six threw Unsafe path errors | 89866b03f7 | node probe script — expect: all throw |

## The chain, hop by hop

| hop | attempt | stage | model | verdict | judgement | feedback |
|---|---|---|---|---|---|---|
| 1 | 1 | verifier | sonnet | **pass** | `node --test` exits 0 with 12/12 passing, and a direct probe shows all rejection cases throw "Unsafe path…". The `a/../b` wording in the task is contradictory; the worker rejects it always, which the worker says a previous verifier answer settled. |  |
| 2 | 1 | approver | opus | **approve** | The module and tests cover every rejection rule and required test case in the task. Always rejecting `a/../b` follows the task's explicit rule to reject any `..` segment, which is the safer reading of contradictory wording. I couldn't run the tests (shell approval denied), so the green run rests on the verifier's evidence plus my reading of the code. |  |

## Evidence the reviewers recorded

**hop 1 (verifier)** `node --test`

```
tests 12, pass 12, fail 0, exit 0
```

**hop 1 (verifier)** `node probe of resolveInside('/tmp/root', x) for a/../b, ..\x, C:/x, a/../../x, /etc/passwd, NUL`

```
all six threw Error messages starting with 'Unsafe path'
```

**hop 2 (approver)** `PowerShell: node --test`

```
Not run: 'This PowerShell command contains multiple operations. The following part requires approval: node --test'
```

**hop 2 (approver)** `Glob **/*.js`

```
notes.js, tests\notes.test.js, lib\safe-path.js, tests\safe-path.test.js
```

**hop 2 (approver)** `Read notes.js lines 1-6`

```
Header is two '// Plexar Notes: ...' comment lines; safe-path.js uses the same style
```

