---
title: "Tasks: Phase 7: step-search-and-depth"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "step search and depth tasks"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 7: step-search-and-depth

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:notation -->
## Task Notation

| Prefix | Meaning |
|--------|---------|
| `[ ]` | Pending |
| `[x]` | Completed |
| `[P]` | Parallelizable |
| `[B]` | Blocked |

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`.

Run every command from the worktree root. Set `M=.skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml` first.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Read the recorder of phase 003: where Codex edit steps are built, how records are cleaned and what the worker receives. Write the real names into the continuity notes (`.skilled/skills/system-skilled-bots/runtime/lib/run-steps-recorder.ts`). Verify: `rg -n "workerData" .skilled/skills/system-skilled-bots/runtime/lib/run-steps-recorder.ts` prints at least one line. Result: the reader is `readCodex`, the cleaning is `hide` in `createStepStream` and the worker gets `RecorderInput` as `workerData`.
- [ ] T002 Read the live view of phase 005: its state type, its picked step and its key context. Stop and report if find is already bound (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/keys/live.rs`). Verify: `rg -c "Ctrl\('f'\)" .skilled/skills/system-skilled-bots/runtime/bots-tui/src/keys/live.rs` prints nothing and exits 1.
- [x] T003 Record the baseline of the crate and the runtime suite before any edit (`.skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml`). Verify: `cargo test --locked --manifest-path $M` and `cd .skilled/skills/system-skilled-bots/runtime && npm test` print their totals, which you write down. Result: crate exit 0, 1,317 passed and 1 ignored. Runtime 3,672 passed and 10 skipped, from the report of its last merge. Both stand in `scratch/baseline.md`.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T004 Add to section 1: "A Codex run with its own worktree also carries `patch` on edit files. It starts with `# all changes so far`." (`specs/system-skilled-bots/008-live-run-view/shared-contract.md`). Add the same sentence to the steps file section of `specs/system-skilled-bots/003-openbot-parity-build/contracts/records.md`. Verify: `rg -c "all changes so far" specs/system-skilled-bots/008-live-run-view/shared-contract.md specs/system-skilled-bots/003-openbot-parity-build/contracts/records.md` prints 1 for each file. Result: rg prints 1 for each file.
- [x] T005 Create `fileDiff` with the seven steps of plan section 3. The file header and comments say why git never runs inside the tree (`.skilled/skills/system-skilled-bots/runtime/lib/run-steps-diff.ts`). Verify: `cd .skilled/skills/system-skilled-bots/runtime && npm run typecheck` exits 0. Result: typecheck exits 0.
- [x] T006 Write three tests with a temp repository and `git worktree add`: (a) a changed and a new file give patches that start with the label, (b) a link that leaves the tree and an ignored file give `null`, (c) a textconv and a filter set in the repository config write no marker file (`.skilled/skills/system-skilled-bots/runtime/tests/run-steps-diff.vitest.ts`). Verify: `cd .skilled/skills/system-skilled-bots/runtime && npm test -- tests/run-steps-diff.vitest.ts` prints `Tests  3 passed`. Result: the three tests pass. The file has four since T009.
- [x] T007 Call `fileDiff` for each file of a Codex edit step in state `ok` when the worker has a tree. Set `patch` before the record is cleaned and cut. A `null` or a thrown error keeps the path only. Give the files of one step 1 s together and keep the paths of those that are left (`.skilled/skills/system-skilled-bots/runtime/lib/run-steps-recorder.ts`). Verify: `cd .skilled/skills/system-skilled-bots/runtime && npm run typecheck` exits 0. Result: typecheck exits 0. The call comes in through the option `complete` of `createStepStream`, so `run-steps.ts` changed too.
- [x] T008 Pass `{ path, baseCommit }` of `tree` and `context.checkoutRoot` to the worker where it starts, beside the control timer (search for `startStepRecorder` in the file). Pass no tree when `tree` is null (`.skilled/skills/system-skilled-bots/runtime/lib/runner.ts`). Verify: `cd .skilled/skills/system-skilled-bots/runtime && npm run typecheck` exits 0. Result: typecheck exits 0. A runner test shows the patch of a run with its own worktree.
- [x] T009 Add the secret case: a stored secret of three lines is written into a new file in the tree. Drive the recorder as the phase 003 tests do. No line of the secret is in `events.jsonl` (`.skilled/skills/system-skilled-bots/runtime/tests/run-steps-diff.vitest.ts`). Verify: `cd .skilled/skills/system-skilled-bots/runtime && npm test -- tests/run-steps-diff.vitest.ts` prints `Tests  4 passed`. Result: four tests pass, also for a value of three short lines that stands beside a change.
- [x] T010 Add one table row for the new module (`.skilled/skills/system-skilled-bots/runtime/lib/README.md`). Verify: `rg -c "run-steps-diff.ts" .skilled/skills/system-skilled-bots/runtime/lib/README.md` prints 1. Result: rg prints 1.
- [ ] T011 Add `LiveFind`, `live_matches` (case aside, over every stored line of every kept step) and `step_text` (title, body, patches, cut notes, no folding) (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/live.rs`). Verify: `cargo check --manifest-path $M` exits 0.
- [ ] T012 Add rows to the live view context: `Ctrl+F` label `Ctrl+F Find`, `n` `n Next`, `N` `N Previous`, `c` `c Copy`. Add the hint `Ctrl+F Find` after `Enter Open` in the `LIVE` bar of `src/components/footer_keys.rs` (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/keys/live.rs`). Verify: `cargo check --manifest-path $M` exits 0.
- [ ] T013 Update the row count asserts for the new rows (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/keys/tests.rs`). Verify: `cargo test --locked --manifest-path $M --lib keys::` prints `0 failed`.
- [ ] T014 Add `live_find_key`, modelled on `transcript_search_key` (`update/chat.rs:187`): a jump opens a folded step, stops following and scrolls the line into view. `Esc` restores the place. `c` returns `Effect::Copy` with `step_text` of the picked step. Add tests `live_find_jumps_and_opens_folded_step`, `live_find_without_match_moves_nothing`, `live_copy_takes_whole_step`, `live_copy_on_empty_view_does_nothing` (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/live.rs`). Verify: `cargo test --locked --manifest-path $M --lib live_find_` and `cargo test --locked --manifest-path $M --lib live_copy_` each print `2 passed`.
- [ ] T015 Move the cell marking of `draw_search_marks` into `pub(crate) fn mark_rows` and call it from the old place (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/screens/mod.rs`). Verify: `cargo test --locked --manifest-path $M --test chat` prints `0 failed`.
- [ ] T016 Draw the find line in the footer place: `Find  <text>`, `<at> of <count>` or `no match`. Mark matches with `mark_rows`. All text goes through `text::printable` (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/screens/live_run.rs`). Verify: `cargo check --manifest-path $M` exits 0.
- [x] T017 Keep a first patch line `# all changes so far` in the folded preview, drawn as `all changes so far`. It does not count as a changed line. Add test `live_label_shows_folded_and_open` (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/step_row.rs`). Verify: `cargo test --locked --manifest-path $M --lib live_label_` prints `1 passed`. Result: 1 test passes.
- [ ] T018 Add the four keys to the table of the live view context, and to the key table of the crate's `README.md` (`.skilled/skills/system-skilled-bots/skilled-bot-status/references/terminal-screen.md`). Verify: `rg -c "Ctrl\+F Find|c Copy" .skilled/skills/system-skilled-bots/skilled-bot-status/references/terminal-screen.md` prints at least 2.
- [ ] T019 Regenerate the goldens with `BOTS_GOLDEN_WRITE=1` and keep only the changes these keys and the find line explain. If a file under `design/` changes, CI also compares a copy under `specs/` (`bots-runtime.yml:256-257`) (`.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/golden/keys.txt`). Verify: `cargo test --locked --manifest-path $M --test golden` prints `0 failed`.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T020 Run the crate gate (`.skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml`). Verify: `cargo fmt --check --manifest-path $M`, `cargo clippy --locked --manifest-path $M --all-targets -- -D warnings` and `cargo test --locked --manifest-path $M` all exit 0.
- [x] T021 Run the runtime gate and compare with the baseline (`.skilled/skills/system-skilled-bots/runtime/package.json`). Verify: `cd .skilled/skills/system-skilled-bots/runtime && npm run typecheck && npm test` shows no failure that the baseline did not have. Result: four shards of the suite gave 3672 passed, 0 failed and 10 skipped of 3682, and the typecheck exits 0.
- [x] T022 Check the new comments for spec paths and ids (`.skilled/skills/system-skilled-bots/runtime/lib/run-steps-diff.ts`). Verify: `rg -n "REQ-|AC-|specs/|[Pp]hase [0-9]" .skilled/skills/system-skilled-bots/runtime/lib/run-steps-diff.ts .skilled/skills/system-skilled-bots/runtime/tests/run-steps-diff.vitest.ts` prints nothing. Result: rg prints nothing.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] Both gates pass from the final state
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
<!-- /ANCHOR:cross-refs -->

---

## Verification Checklist

<!-- ANCHOR:protocol -->
## Verification Protocol

| Priority | Handling | Completion Impact |
|----------|----------|-------------------|
| **[P0]** | HARD BLOCKER | Cannot claim done until complete |
| **[P1]** | Required | Must complete OR get user approval |
| **[P2]** | Optional | Can defer with documented reason |
<!-- /ANCHOR:protocol -->

---

<!-- ANCHOR:pre-impl -->
## Pre-Implementation

- [ ] CHK-001 [P0] `rg -c "REQ-00" spec.md` shows the requirements
- [ ] CHK-002 [P0] `plan.md` section 3 names the seven diff steps
- [ ] CHK-003 [P1] T001 and T002 passed
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [ ] CHK-010 [P0] `cargo clippy` with `-D warnings` and `npm run typecheck` exit 0
- [ ] CHK-011 [P0] The crate tests print no panic
- [ ] CHK-012 [P1] A failed diff keeps the path and the run goes on
- [ ] CHK-013 [P1] `tests/architecture.rs` passes
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [ ] CHK-020 [P0] Every row of `acceptance-criteria.md` is Met
- [ ] CHK-022 [P1] The link, ignored file, no match and empty view tests pass
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:security -->
## Security

- [ ] CHK-030 [P0] The several line secret test passes
- [ ] CHK-031 [P0] `rg -n "'-C', *(input\.)?treePath|cwd: *(input\.)?treePath" .skilled/skills/system-skilled-bots/runtime/lib/run-steps-diff.ts` prints nothing, so git never runs in the tree
- [ ] CHK-032 [P1] Copied text is the cleaned stored text
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [ ] CHK-040 [P1] `shared-contract.md`, `terminal-screen.md` and this folder agree on the keys and the label
- [ ] CHK-041 [P1] Code comments say why
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [ ] CHK-050 [P1] Temp files only in a `mktemp -d` folder
- [ ] CHK-051 [P1] That folder is removed before completion
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 7 | 0/7 |
| P1 Items | 9 | 0/9 |
| P2 Items | 0 | 0/0 |

**Verification Date**: not yet verified
<!-- /ANCHOR:summary -->

---
