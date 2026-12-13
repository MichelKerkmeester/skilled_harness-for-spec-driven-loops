---
title: "Review: 001-pr-pushed-status-line"
description: "Independent review of the built child before merge."
trigger_phrases:
  - "001-pr-pushed-status-line review"
importance_tier: "normal"
contextType: "general"
---

# Review: 001-pr-pushed-status-line

APPROVED, with no P0 and no P1 findings. The change does what the packet froze. A failed, refused or skipped pull request end whose branch reached the remote now leads with ` (branch pushed)`, the run message and `bots runs show` both print that one line, `--json` carries the evidence and the line, and the record schema, the pull request step and the CLI golden output are untouched. Two P2 notes follow, neither of them blocking.

Reviewed `git diff 5dcd4443e40..HEAD` in this worktree, 5 production files and docs, 3 test files, 292 insertions and 115 deletions.

- Delta under review, code and docs: `.skilled/skills/system-skilled-bots/runtime/lib/run-record.ts`, `.skilled/skills/system-skilled-bots/runtime/lib/run-history.ts`, `.skilled/skills/system-skilled-bots/runtime/tests/pull-request.vitest.ts`, `.skilled/skills/system-skilled-bots/runtime/tests/run-history.vitest.ts`, `.skilled/skills/system-skilled-bots/runtime/tests/cli-logic.vitest.ts`, `.skilled/skills/system-skilled-bots/USER-GUIDE.md`.
- Surface evidence used: SKILLED. Rule sources: `default` and `hub-surface` checklists the quality runner resolved for all five code files. Overrides: `review.todo-tracking` from `hub-surface`, not triggered because the diff adds no TODO, FIXME or HACK. Refused: none. Ignored: none. Conflicts: none.
- Quality gate evidence: absent. No `sk-code-quality` verdict was handed to this review, so every baseline check ran here.

## 1. Findings

| ID | Severity | File:line | What is wrong | Why it matters | Suggested fix |
|----|----------|-----------|---------------|----------------|---------------|
| F-001 | P2 | `.skilled/skills/system-skilled-bots/runtime/tests/pull-request.vitest.ts:179-183`, table rows `:191` and `:193` | The table's doc comment says the marker appears "on a failed, refused or skipped end whose branch was pushed", and two rows pin a `skipped` end and a `refused` end with `pushed: true`. The step cannot emit either shape. All three `refused` returns run before the push (`.skilled/skills/system-skilled-bots/runtime/lib/pull-request.ts:563`, `:565`, `:579`), the two `skipped` returns run before it too (`:581`, `:627`), and `pushed` becomes true only at `:601`, after git accepts the push. | A later reader takes two impossible states for reachable behaviour and may hunt for a step bug when the suite asserts them. | Say in the comment that the table covers every state the line accepts, including two combinations the step cannot reach today, and mark those two rows as such. |
| F-002 | P2 | `.skilled/skills/system-skilled-bots/runtime/lib/runner.ts:2617-2627` | A throw inside the step after a successful push is recorded with `pushed: false`, so `pr-failed (branch pushed)` never appears on that path and the operator still is not told the branch landed. | The child's objective says the operator is told whenever the step fails after its push. This is a failure after the push that stays silent. The packet records it as an open question in `spec.md` section 10 and scopes it out, so it is a known gap rather than a regression in this diff. | A follow-up child that returns the step's partial evidence on a throw, or that has the runner read `pushed` from the evidence the step already held. |

No finding is an instance of the class the child set out to fix. The defect the packet names, a pushed failure reading as if nothing landed, is fixed on every surface it reaches.

## 2. What I verified, and how

### The state and pushed matrix

I did not take the test table's word for the matrix. A throwaway script in my own scratch folder imported the shipped `pullRequestLine` and printed all twelve state and pushed combinations plus the detail edge cases. Observed:

```text
opened   pushed=true  => pr: opened #3 https://github.com/acme/tool/pull/3
opened   pushed=false => pr: opened #3 https://github.com/acme/tool/pull/3
updated  pushed=true  => pr: updated #3 https://github.com/acme/tool/pull/3
updated  pushed=false => pr: updated #3 https://github.com/acme/tool/pull/3
none     pushed=true  => pr: none (pr api failed)
none     pushed=false => pr: none (pr api failed)
skipped  pushed=true  => pr-skipped (branch pushed): pr-api-failed: HTTP 422: Validation Failed
skipped  pushed=false => pr-skipped: pr-api-failed: HTTP 422: Validation Failed
refused  pushed=true  => pr-refused (branch pushed): pr-api-failed: HTTP 422: Validation Failed
refused  pushed=false => pr-refused: pr-api-failed: HTTP 422: Validation Failed
failed   pushed=true  => pr-failed (branch pushed): pr-api-failed: HTTP 422: Validation Failed
failed   pushed=false => pr-failed: pr-api-failed: HTTP 422: Validation Failed
null detail   => pr-failed (branch pushed): pr-api-failed
empty detail  => pr-failed (branch pushed): pr-api-failed
no reason     => pr-failed (branch pushed): unknown
```

The marker appears on exactly the six rows that decide it, never on `opened`, `updated` or `none`, and a null or empty detail leaves no trailing colon. The two rows the step cannot reach today are the ones F-001 names, and their output is still correct for the function as written.

### The change reverted, to prove the tests bite

I did not edit the worktree. I copied the runtime to my scratch folder in a mirror of the CLI layout, restored only `lib/run-record.ts` and `lib/run-history.ts` from `5dcd4443e40`, kept the new tests, and ran the new cases there.

```text
pull-request, filter "reads |names the pushed branch":  6 failed | 10 passed | 30 skipped, exit 1
run-history, filter on the two new cases:               2 failed | 9 skipped, exit 1
cli-logic, filter on the new case:                      1 failed | 11 skipped, exit 1
```

The six pull request failures are the five pushed table rows and the run message case, and the error text shows the old words arriving where the new ones are expected, such as `expected 'pr-failed: pr-api-failed: HTTP 422: V…' to be 'pr-failed (branch pushed): pr-api-fai…'`. The two run detail failures are `expected undefined to be null` on the missing `pullRequest` key and `expected -1 to be greater than -1` on the missing line. The CLI case printed a run body with no `pr` line. Every new case fails without the change and passes with it.

### The four named suites and the typecheck, on this commit

```text
npx vitest run --no-coverage tests/pull-request.vitest.ts       Test Files 1 passed (1)  Tests 46 passed (46)  exit 0
npx vitest run --no-coverage tests/run-history.vitest.ts        Test Files 1 passed (1)  Tests 11 passed (11)  exit 0
npx vitest run --no-coverage tests/cli-logic.vitest.ts          Test Files 1 passed (1)  Tests 12 passed (12)  exit 0
npx vitest run --no-coverage tests/cli-golden-output.vitest.ts  Test Files 1 passed (1)  Tests  1 passed  (1)  exit 0
npm --prefix .skilled/skills/system-skilled-bots/runtime run typecheck                                   exit 0, no diagnostic
```

All five ran from `.skilled/skills/system-skilled-bots/runtime`. The golden run had `BOTS_GOLDEN_UPDATE` unset, and `git status --porcelain` printed nothing before and after it, so `tests/fixtures/golden/cli-plain-output.txt` did not move. The golden call list holds `['runs']` and no `runs show`, which is why an additive run detail cannot reach the file.

Packet validation, run for completeness: `validate.sh <packet> --strict` printed `Summary: Errors: 0  Warnings: 0` and `RESULT: PASSED`.

### The two surfaces and one place for the words

`pullRequestLine` has one definition at `.skilled/skills/system-skilled-bots/runtime/lib/run-record.ts:281` and exactly two call sites, the run message at `.skilled/skills/system-skilled-bots/runtime/lib/delivery.ts:278` and the run detail at `.skilled/skills/system-skilled-bots/runtime/lib/run-history.ts:181`. `delivery.ts` is not in the diff, so the message gained the marker only because the words are made once. `formatRunDetail` pushes the line after the delivery entries and before the worktree and run folder lines, which is what the USER-GUIDE paragraph now says. `bots runs show --json` needs no CLI change because `.skilled/bin/bots.cjs:4175-4180` serialises the whole `RunDetail`, so both new keys arrive unmodified.

### Secrets and the line

The diff adds one literal and reads one boolean. Every field the line prints was printed before this change, so the change cannot expose anything that was not already on that surface. I traced the two fields a failure can carry anyway. A push failure's detail is git's own last non-hint stderr line, whitespace-collapsed and clipped (`runtime/lib/pull-request.ts:161-166`), and the push URL is built without credentials at `:577`, with the App token supplied by the bots credential helper. An API failure's detail is `HTTP <status>: <message>` from the response body (`:526-530`). No path puts a token, an authorization header or a credential in either field. The record validator still requires `pushed` to be a boolean and `state` to be one of the six names (`runtime/lib/run-record.ts:612-627`), so a corrupt record is refused at read time rather than reaching the formatter.

### Compatibility

The record schema, `validateRunRecord` and the pull request step are unchanged, so a record written before this commit reads the same way. `bots runs show` plain output gains one line, only for a record that holds pull request evidence, and the USER-GUIDE documents that line. The JSON payload gains `pullRequest` and `pullRequestLine` under the same `version: 2`, which is additive, and no consumer in this repository parses that payload: `runtime/bots-tui/src` holds no `runs show` call and no `deny_unknown_fields`.

### Comment hygiene

`git diff -U0 5dcd4443e40..HEAD -- .../runtime/lib | grep -E "^\+.*(024-|[Pp]hase [0-9]|T0[0-9]{2}|REQ-0|AC-0|\[SOURCE)"` printed nothing, exit 1. The 17 added library lines carry three comments, all about behaviour: the marker's meaning and its cause, the line being made in one place so the two surfaces cannot drift, and the interface fields. None names a spec path, a phase or a task id, and the diff adds no TODO, FIXME or HACK.

### Tests use fakes only

The new cases build evidence by hand, write records into a temp state root through the existing test helpers, and the only CLI process they start is the repository's own, pointed at a throwaway world. No case reaches a network, a real remote or a credential, and the pull request step's own suite keeps its loopback GitHub fake and its bare local remote.

## 3. Noted, not raised as a finding

- `bots runs show` prints the pull request line before the `worktree` line, while the run message prints the worktree line before it. Both match what the docs promise, which is a position after the delivery lines, so this is cosmetic and not worth a change.
- One row of the matrix, a `none` end, prints its reason with dashes turned into spaces, so a reason such as `no-commits` reads `pr: none (no commits)`. That is pre-existing behaviour the diff does not touch.

## 4. Verification gaps

- The three named suites were run one file at a time rather than as one combined invocation, because the combined run exceeded this session's command budget. Each file passed with 0 failed, which is the same set of 69 cases the combined command would run.
- The full suite was not run, by instruction. A sibling test outside the four named files that pins the old wording would not have been seen. A repository-wide search found no other pinned expectation for `pr-failed: pr-api-failed`. The USER-GUIDE rows that keep `pr-failed:` without the marker are the ones whose push genuinely never happened, so they are correct as they stand.

Review status: APPROVED

COUNTS p0=0 p1=0
