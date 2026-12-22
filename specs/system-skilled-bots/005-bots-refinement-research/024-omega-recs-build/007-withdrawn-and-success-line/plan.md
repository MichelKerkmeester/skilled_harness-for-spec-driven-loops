---
title: "Implementation Plan: Phase 7: withdrawn-and-success-line"
description: "Derive a withdrawn needs-you state from three facts, refuse its answer and resume, stamp each run with an approval key, count runs since the current approval, and draw both on the one-screen terminal UI."
trigger_phrases:
  - "withdrawn and success line plan"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 7: withdrawn-and-success-line

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript runtime and the CLI, Rust 2021 with ratatui for the screen |
| **Framework** | The needs-you listing, the status report, the runner's approval step, the bots-tui state, update and screens split |
| **Storage** | No new file. One optional field on the run record and in the index summary JSON, so no index schema bump |
| **Testing** | vitest with temp state roots and fake checkouts, cargo test for panes, answer_flow, golden and render_keys, the headless capture harness |

### Overview
The runtime keeps `needsYouState()` pure and adds `withdrawnCause()`. It reads the bot's disabled switch, its approval and the parked run record, plus BOT.md when the caller passes a checkout root. `listNeedsYouItems` applies it, so every reader that already filters on the listing's state gets the new word: the holds, the board, the inbox and `bots show`. `bots answer` and the resume path ask `withdrawnCause()` directly and refuse `item-withdrawn`.

Each run stamps the key of the approval it ran under. The status report counts the snapshot's runs with the current key into the success line. On the screen, the fold that 020/014 built for expired questions takes withdrawn ones too. The question card gains one state word, and the run-detail sheet gains one row.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] 020/014's merge commit is an ancestor of this worktree's base. Evidence: goal log row `020/014 merged`.
- [x] The vitest, typecheck, crate and clippy baselines are recorded in `goal.md` section 4. Evidence: bots: goal log row `Baseline`: whole suite recorded at `5c64308c0ec`, which lacks this phase: 3,294 passed, 1 skipped, 0 failed. It was not run by this phase's builder. No crate or clippy baseline was captured before the edit, as the goal log says.

### Definition of Done
- [x] Every row of `acceptance-criteria.md` is Met. Evidence: every row in `acceptance-criteria.md` reads Met.
- [x] `(cd $R && npx vitest run --no-coverage)` reports 0 failed and `npm --prefix $R run typecheck` exits 0. Evidence: whole bots suite 2026-12-21, on `82630f56658` plus the open-ends closeout edits: 3,558 passed, 10 skipped, 0 failed, 148 files, `npm run typecheck` exit 0.
- [x] `(cd $C && cargo test --locked)` prints no FAILED line, and `cargo clippy --locked --all-targets -- -D warnings` and `cargo fmt --check` exit 0. Evidence: crate suite in UTC 2026-12-21: 1,258 passed, 0 failed, 1 ignored, `cargo fmt --check` and clippy with `--all-targets -D warnings` exit 0.
- [x] Changed frames reviewed by eye before they are accepted, and the pictures retaken with `--no-window`. Evidence: goal log rows `Reviewed golden frames` and `Pictures`.
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
A derived state, computed at read time from facts already on disk and never stored, the way expiry is derived today.

### Key Components
- **`approvalKeyOf()` in `approval.ts`**: One digest over what an approval pins, ignoring `approvedAt` and `approvedBy`, so a manual run that re-approves unchanged files keeps the key.
- **`withdrawnCause()` in `needs-you.ts`**: The three facts in a fixed order, cached per bot inside one listing.
- **The refusals**: `answer.ts` after its expiry check, and the runner right after `loadResumeItem`.
- **`sinceApproval` in `status.ts`**: A pure count over the snapshot's run summaries with the current key, using the activity read's own done and failed grouping.
- **The screen**: `item_expired` in `state/timeline.rs` becomes "takes no answer" and admits `Withdrawn`. `expired_line` takes two counts. The card and the sheet each get one row.

### Data Flow
Runner approval step, then `approvalKeyOf(readApproval())`, then `identity.approvalKey` on the record, then the index summary, then the `sinceApproval` count in `bots status` and `runs show`, then the run-detail sheet.

Item file, switch, approval and parked record, then `withdrawnCause()`, then the listing state, then the inbox JSON and `bots show`, then the screen's fold and card. The same cause feeds the answer and resume refusals.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

This packet fixes no reported finding, so the addendum lists every surface that reads the state or the record field this phase changes.

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `holdForBot`, `openItemForBot` (`$L/needs-you.ts:465`, `:503`) | An open decision item holds its bot | update: skip withdrawn | The hold case in `needs-you.vitest.ts` |
| `itemAwaitingResume` (`$L/needs-you.ts:540`) | An answered item with a pending resume holds runs | unchanged: the refused resume is quarantined, so it stops holding | The resume case in `resume.vitest.ts` |
| `buildBoard` (`$L/board.ts:171-172`) | Counts open items per bot | unchanged code: it already counts `open` only | The removed-bot case in `board.vitest.ts` |
| `openPrompts` in `$B` | Sends open items to chats | unchanged code: it filters on `open` | `rg -n "listing.state === 'open'" $B` prints its line |
| Inbox JSON ordering (`$B:3774`) | Lists open, expired, answered | update: add withdrawn after expired | The inbox case in `cli-logic.vitest.ts` |
| `itemRows`, `botRow`, `waitingElsewhere` (`$L/status.ts:388`, `:430`, `:584`) | Item state from expiry alone | update | `status.vitest.ts` |
| Routine-state, memory-proposal and failure-notice listings (`$L/routine-state.ts:504`, `$L/runner.ts:585`, `$L/needs-you.ts:908`) | Filter by kind and state | not a consumer of decision-item withdrawal, each filters a non-decision kind or `open` | The whole bots suite prints 0 failed |
| Screen item parse (`$C/src/model.rs:766-774`) | Unknown words kept as `Unknown` and drawn nowhere | update: `Withdrawn` | The model unit case |
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup checks the 020/014 merge and records the four baselines. Implementation goes test-first in three slices: the approval key and the success line, then the withdrawn state with its refusals and holds, then the screen. Verification re-records frames after an eye review, retakes the pictures headless and runs both whole suites.

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.

### Seams in shared files

| File | This phase's seam | Siblings touching the same file |
|------|-------------------|---------------------------------|
| `$L/status.ts` | `itemRows`, `botRow`'s `openItem` and a new `sinceApproval` field, one text part appended last | 024/001 (the pushed-branch line), 024/009 (readiness report) |
| `$L/runner.ts` | Two inserts: the key stamp after the approval step, the refusal after `loadResumeItem` | 024/006 (tool-result scan), 024/008 (end time and output ceiling), 020/011, 020/012 |
| `$L/needs-you.ts` | A new exported function and the listing loop | 024/003 (proposal sightings), 022/009 (approval narrowing) |
| `$L/approval.ts` | One new exported function, no change to existing ones | 022/009 |
| `$L/run-record.ts`, `$L/status-index.ts` | One optional field each | 024/001, 024/008, 022/010 |
| `$L/run-history.ts`, `$B` `runShowVerb` | One optional field and one text line, appended | 024/001 |
| `$C/src/state/timeline.rs`, `components/timeline_event.rs`, `state/health.rs`, `state/palette.rs` | The fold, the group line, one sheet row, one description | 020/014 (owner, merged first) |

Each text part is appended after every existing one, so a reader parsing by position sees no part move. That is also what keeps a three-way merge with 024/001 small.

### Sibling seams from the completeness check

Every file below is also changed by the 024 siblings named in its row, per each sibling's spec.md Files to Change. Whichever child merges second rebases onto the first and keeps both changes. Doc files take appended rows or sections only.

| File | Also changed by |
|------|-----------------|
| `USER-GUIDE.md` | 024/001, 024/003, 024/004, 024/006, 024/008, 024/009, 024/010, 024/011, 024/012 |
| `answer.ts` | 024/012 |
| `answer.vitest.ts` | 024/003 |
| `bots.cjs` | 024/003, 024/004, 024/009, 024/010, 024/012 |
| `cli-logic.vitest.ts` | 024/001 |
| `needs-you.ts` | 024/003, 024/012 |
| `needs-you.vitest.ts` | 024/003 |
| `resume.vitest.ts` | 024/008 |
| `run-history.ts` | 024/001 |
| `run-history.vitest.ts` | 024/001 |
| `run-record.ts` | 024/001, 024/005, 024/006, 024/008 |
| `runner.ts` | 024/003, 024/004, 024/005, 024/006, 024/008, 024/010 |
| `status.ts` | 024/010 |
| `status.vitest.ts` | 024/010 |

<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | `approvalKeyOf`, `withdrawnCause` order and fallbacks, the count, the model parse | vitest, cargo test --lib |
| Integration | Answer and resume refusals, holds, board, status text and JSON, inbox JSON, runs show, fold, card and sheet frames | vitest with temp state roots and fake checkouts, cargo test panes, answer_flow, golden, render_keys |
| Manual | Eye review of every changed frame, the retaken pictures | Frame diff, `capture.sh --no-window` |

Every new case is written first and run against the unchanged code, where it must fail. Each acceptance row names its case.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| 020/014 merged | Internal | Yellow: built in worktree 733 at `f98c526b3d3`, not merged | No fold, no `expired` command and no run-detail sheet to extend |
| 019 screen phases 002 to 006 | Internal | Green: Complete | None |
| The capture harness at `specs/system-skilled-bots/005-bots-refinement-research/012-tui-style-trials/scratch/harness/capture.sh` | Internal | Green | No headless pictures, copy it into this phase's `scratch/capture/` |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: An item that should be open reads withdrawn, a bot is held or freed wrongly, or a frame changes outside the fold, the card and the sheet.
- **Procedure**: Revert this phase's merge commit with `git revert -m 1 <sha>`. The state is derived and never stored, so no item file needs repair. Records written with `approvalKey` still read after the revert, because the record check keeps unknown optional fields.
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | 020/014 merged into the base | Implementation |
| Implementation | Setup baselines | Verification |
| Verification | Implementation | 008-run-end-time-and-output-ceiling's merge order only |
<!-- /ANCHOR:phase-deps -->

---

## AI EXECUTION PROTOCOL

### Pre-Task Checklist
1. Confirm the build runs in this phase's own numbered worktree off this branch, never in the coordinator's checkout.
2. Read `spec.md`, this plan and `tasks.md`, and find the first open task.
3. Confirm 020/014's merge commit is an ancestor of `HEAD`.
4. Confirm no task needs a paid API, a real credential, a real message or a real host. Every executor is a stub, and every checkout is a temp folder.

### Execution Rules

| Rule | Description |
|------|-------------|
| TASK-SEQ | Run tasks in the order `tasks.md` lists them |
| TASK-SCOPE | Change only the files in spec.md's Files to Change, note anything else as a follow-up |
| TASK-VERIFY | Mark a task `[x]` only after its Verify command printed the stated result |
| TASK-RED | Each new test is run on the unchanged code first and its failure line is logged in `goal.md` |

### Status Reporting Format
One line per task in `goal.md` section 4: the task id, Done or Blocked, and the verify command's observed output.

### Blocked Task Protocol
A task that cannot finish is marked `[B]` with its blocker named, and the phase reports the block instead of working around it.
