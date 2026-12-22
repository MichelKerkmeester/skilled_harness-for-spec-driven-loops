---
title: "Implementation Plan: Phase 1: pr-pushed-status-line"
description: "Mark a pushed branch in the pull request line, then carry the line and the evidence into bots runs show, plain and JSON. Proven by a pinned line, a table case over every end and a CLI case on a fake record."
trigger_phrases:
  - "pr pushed status line plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 1: pr-pushed-status-line

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript runtime, the CommonJS CLI `.skilled/bin/bots.cjs` |
| **Framework** | The run record module and the run history reader |
| **Storage** | None new. The run record under the state root already holds `evidence.pullRequest` |
| **Testing** | vitest with hand-built evidence, a temp state root and the existing loopback GitHub fake |

### Overview
One function body changes: `pullRequestLine` in `run-record.ts` inserts ` (branch pushed)` after `pr-<state>` when `pushed` is true and the step neither opened nor updated a pull request. The run message picks that up with no edit, because `delivery.ts:278` already calls the function. `runDetail` in `run-history.ts` then copies the evidence and the line, so `bots runs show` prints it and `--json` carries both, with no change to `bots.cjs`.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] The build runs in its own numbered worktree off `worktrees/679-bots-claude-code-dark-match`. Evidence: goal log row `Build`.
- [x] The baseline: `(cd $R && npx vitest run --no-coverage tests/pull-request.vitest.ts tests/run-history.vitest.ts tests/cli-logic.vitest.ts tests/cli-golden-output.vitest.ts)` passed count is written in `goal.md` section 4. Evidence: goal log row `Baseline`: 51 passed.

### Definition of Done
- [x] Every row of `acceptance-criteria.md` is Met. Evidence: every row in `acceptance-criteria.md` reads Met.
- [x] The four targeted test files print 0 failed and `npm --prefix $R run typecheck` exits 0. Evidence: goal log row `Phase 3 verification`: 70 passed, typecheck exit 0.
- [x] `tests/cli-golden-output.vitest.ts` passes with no golden update. Evidence: goal log: 1 passed, no golden move.
- [x] The full bots suite is left to the coordinator's merge gate, as the parent's build rules say. Evidence: whole bots suite 2026-12-21, on `82630f56658` plus the open-ends closeout edits: 3,558 passed, 10 skipped, 0 failed, 148 files.
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
One formatter, many readers.

### Key Components
- **`pullRequestLine` (`run-record.ts:277-282`)**: The only place the words are made. Every surface reuses it, so the run message and the run detail cannot drift.
- **`runDetail` and `formatRunDetail` (`run-history.ts:160-204`)**: Copy the evidence and the line into the detail, and print the line once.

### Data Flow
The pull request step writes `evidence.pullRequest` with `pushed` (`pull-request.ts:601`). The runner stores it on the record (`runner.ts:2630`). `deliveryMessage` reads it into the run message (`delivery.ts:278`). `findRunRecord` and `runDetail` read it for `bots runs show` (`bots.cjs:4169-4180`), which prints `formatRunDetail` or writes the detail as JSON.

The new form for a pushed branch is `pr-<state> (branch pushed): <reason>[: <detail>]`. The marker sits between the state and the colon, so the line still starts with `pr-failed` and the cause after the first `: ` is unchanged.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

This phase fixes a confirmed wording gap, so the addendum lists the producer and every reader of the line.

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `pullRequestLine` (`run-record.ts:277`) | Makes the line | update | The pinned case and the table case in `pull-request.vitest.ts` |
| `deliveryMessage` (`delivery.ts:278`) | Puts the line in the run message | unchanged, picks up the new words | The run message case in `pull-request.vitest.ts` |
| `runDetail` and `formatRunDetail` (`run-history.ts:160-204`) | Prints one run for `bots runs show` | update | The detail cases in `run-history.vitest.ts` |
| `bots runs show` (`bots.cjs:4175-4180`) | Writes the detail as text or JSON | unchanged, prints the new keys | The CLI case in `cli-logic.vitest.ts` |
| `formatStatus` (`status.ts:1019`) and the `bots show <bot>` timeline | Status list and bot timeline | not a consumer, they read no pull request evidence | `rg -c "pullRequest" $L/status.ts $L/timeline.ts` exits 1 |
| CLI golden (`tests/fixtures/golden/cli-plain-output.txt`) | Pins plain output of the main verbs | unchanged, no golden bot declares a pull request | `tests/cli-golden-output.vitest.ts` passes with no update |
| bots-tui | Will read `bots runs show --json` in 020/014 | not a consumer yet | 020/014 reads `pullRequestLine` when it is built |
| `USER-GUIDE.md` pull request table and `runs show` paragraph | Tells the operator what each line means | update | `rg -n "branch pushed" $S/USER-GUIDE.md` |

Required inventories:
- Same-class producers: `rg -n "pr-\\$\{|pullRequestLine" $L` shows the one formatter.
- Consumers of the changed symbol: `rg -n "pullRequestLine|pr-failed" .skilled --glob '*.ts' --glob '*.cjs' --glob '*.md'` lists `delivery.ts`, `run-record.ts`, the tests and the USER-GUIDE.
- Matrix axes: state (opened, updated, none, skipped, refused, failed) by `pushed` (true, false) by detail (text, null, empty). The table case covers every state with both `pushed` values and the null and empty detail on a pushed failure.
- Invariant: the marker appears if and only if `pushed` is true and the state is not `opened`, `updated` or `none`.
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup records the baseline of the four targeted test files and writes the failing tests first. Implementation changes `pullRequestLine`, then `runDetail` and `formatRunDetail`, then the USER-GUIDE. Verification reruns the targeted files, the golden test and typecheck, then checks the diff for labels and secrets.

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.

### Seams in shared files

| Shared file | This phase's edit | Siblings that may touch it | Merge note |
|-------------|-------------------|----------------------------|------------|
| `run-record.ts` | The body and doc comment of `pullRequestLine` only | 008-run-end-time-and-output-ceiling (an `output-capped` end), 022/010 credential gateway (Draft, a `cost-capped` end), 020/011 schedule and queue guards (Draft, `misfire-skipped`) | They add exit reasons in other parts of the file. A conflict here is textual, not semantic |
| `run-history.ts` | Two keys on `RunDetail`, two lines in `runDetail`, one line in `formatRunDetail` | 007-withdrawn-and-success-line (status reads, may add a run detail line), 008 (a run end time) | Keep the `pr` line right after the delivery lines, so a sibling's new line goes elsewhere |
| `pull-request.vitest.ts` | One changed expectation and two new cases | None known | Append cases at the end of the existing `describe` |
| `cli-logic.vitest.ts` | One new case under `bots runs show` | 007 and 009-bot-readiness-report may add CLI cases | Each adds its own `it` block |
| `USER-GUIDE.md` | One table row and one paragraph sentence | Most 024 siblings edit their own sections | Different sections |

The sibling folders 002 to 012 are scaffolds at the time of writing, so the sibling column is read from their titles and the research ranks they carry. The builder confirms it with `git log` on each file before the merge.

### Sibling seams from the completeness check

Every file below is also changed by the 024 siblings named in its row, per each sibling's spec.md Files to Change. Whichever child merges second rebases onto the first and keeps both changes. Doc files take appended rows or sections only.

| File | Also changed by |
|------|-----------------|
| `USER-GUIDE.md` | 024/003, 024/004, 024/006, 024/007, 024/008, 024/009, 024/010, 024/011, 024/012 |
| `cli-logic.vitest.ts` | 024/007 |
| `run-history.ts` | 024/007 |
| `run-history.vitest.ts` | 024/007 |
| `run-record.ts` | 024/005, 024/006, 024/007, 024/008 |

<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | `pullRequestLine` over every state by `pushed`, the run message body, `runDetail` and `formatRunDetail` with and without evidence | vitest, hand-built `PullRequestEvidence` and a record from `status-support.ts` `writeRecord` |
| Integration | The existing 422 case through `deliverPullRequest` against the loopback GitHub fake and a bare local remote, and `bots runs show` on a record rewritten to hold pushed, failed evidence | vitest, `runner-support.ts` `botWorld`, `runCli` |
| Regression | The CLI golden output, unchanged | `tests/cli-golden-output.vitest.ts` |

Each new or changed case must fail on the code at HEAD before the change. The builder runs the new cases once before the code edit and records the failure in `goal.md`.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| None | Internal | Green | No package, no service, no other phase |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A reader outside the repository parses `pr-failed:` as a prefix and breaks, or the golden output changes.
- **Procedure**: Revert the phase's commit with `git revert <sha>`. No record, index or state root holds the new words, since the line is made at read time, so nothing needs migrating back.
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | Nothing, it starts at once | Implementation |
| Implementation | Setup's baseline and failing tests | Verification |
| Verification | Implementation | The coordinator's merge gate, and the run-detail view in 020/014 |
<!-- /ANCHOR:phase-deps -->

---

## AI EXECUTION PROTOCOL

### Pre-Task Checklist
1. Confirm the build runs in this phase's own numbered worktree, never in the coordinator's checkout.
2. Read `spec.md`, this plan and `tasks.md`, and find the first open task.
3. Confirm no task needs a real GitHub account, credential, remote or message. Each external surface has its fake.

### Execution Rules

| Rule | Description |
|------|-------------|
| TASK-SEQ | Run tasks in the order `tasks.md` lists them |
| TASK-SCOPE | Change only the files in spec.md's Files to Change. Note anything else as a follow-up |
| TASK-VERIFY | Mark a task `[x]` only after its Verify command printed the stated result |
| TASK-FAIL-FIRST | Run each new case against HEAD before the code edit and record that it failed |

### Status Reporting Format
One line per task in `goal.md` section 4: the task id, Done or Blocked, and the verify command's observed output.
