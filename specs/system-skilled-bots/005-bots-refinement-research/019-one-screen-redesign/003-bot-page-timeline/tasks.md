---
title: "Tasks: Phase 3: bot-page-timeline"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "bot page timeline tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 3: bot-page-timeline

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

`C` is `.skilled/skills/system-skilled-bots/runtime/bots-tui`, the crate. `R` is `.skilled/skills/system-skilled-bots/runtime`, the runtime. `L` is `$R/lib`. `B` is `.skilled/bin/bots.cjs`, the CLI. Run every verify command from the worktree root with these set, every `cargo` command from `$C` and every `npx vitest` command from `$R`. The baseline on `7b5485c2759` is `cargo test --locked --no-fail-fast` 1350 passed, 0 failed, 1 ignored, and the runtime `npx vitest run --no-coverage` 1975 passed, both from that commit's message.

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Record the chat frame names and the baselines (`$C/tests/golden/chat.txt`). Verify: `grep -c '^=== ' $C/tests/golden/chat.txt` prints 141, written in `goal.md`. Evidence: 141 on `f5f7317da10`; baselines cargo 1354 passed, 0 failed, 1 ignored and vitest 1990 passed, in `goal.md` section 4.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T002 Read `show <bot> --json` for the shown bot (`$C/src/update/reads.rs`). Verify: `cargo test --locked --lib reads -- show` prints 0 failed. Evidence: 60 passed, 0 failed, `show_read_supersedes_and_keeps_the_last_good_page` among them.
- [x] T003 Add the timeline window state (`$C/src/state/timeline.rs`). Verify: `cargo test --locked --lib timeline` prints 0 failed, an equal-time tie-break case included. Evidence: 11 passed, 0 failed, `timeline_breaks_an_equal_time_tie_by_kind` included; the window itself stays in `layout/chat.rs` (implementation-summary Deviations).
- [x] T004 Add the schedule line (`$C/src/components/schedule_line.rs`). Verify: `cargo test --locked --lib schedule_line` prints 0 failed, a no-schedule case included. Evidence: 3 passed, 0 failed, `schedule_line_says_a_bot_with_no_schedule_runs_when_asked` included.
- [x] T005 Add run events (`$C/src/components/timeline_event.rs`). Verify: `cargo test --locked --lib timeline_event` prints 0 failed for working, done, failed and stopped. Evidence: 4 passed, 0 failed.
- [x] T006 Add the read-only question card (`$C/src/components/question_card.rs`). Verify: `cargo test --locked --lib question_card` prints 0 failed. Evidence: 3 passed, 0 failed.
- [x] T007 Draw the page from the timeline (`$C/src/screens/bot_page.rs`). Verify: `cargo test --locked --test chat` prints 0 failed. Evidence: 225 passed, 0 failed (218 before).
- [x] T008 Split the band ink into `row_band` and `turn_band` (`$C/src/style/sheet.rs`). Verify: `cargo test --locked --lib sheet -- bands_differ` prints 1 passed. Evidence: the two inks were already apart (`#2a2726` selection, `#373737` band); `bands_differ` pins it and failed when the band was set to `#2a2726`. The command as written also matches every `sheet` test: 16 passed, 0 failed; `--lib bands_differ` alone prints 1 passed.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T009 Review every changed chat frame by eye, then re-record (`$C/tests/golden/chat.txt`). Verify: `BOTS_FRAMES_ACCEPT=1 design/write-frames.sh` exits 0 and the changed names are in the summary. Evidence: re-recorded with `BOTS_GOLDEN_WRITE=1 cargo test --locked --test golden` (8 passed); the diff adds 8 frames and changes none, read by eye, names in the implementation summary. No picture was captured, so `write-frames.sh` was not run.
- [x] T010 Run the whole gates (`$C`, `$R`). Verify: `cargo test --locked --no-fail-fast 2>&1 | rg -c 'test result: FAILED'` prints 0, vitest prints 0 failed, clippy exits 0. Evidence: see the Verification Summary below.
- [x] T011 Post-merge fix of the UI review's P1 (`review/review.md` F1): day lines and their names follow the operator's local day through `state.local_offset`, not UTC (`$C/src/state/timeline.rs` `local_day`, `$C/src/layout/chat.rs`, `$C/src/components/timeline_event.rs`). Verify: `cargo test --locked --test chat -- day_lines_follow_the_operators_own_day` prints 0 failed. Evidence: 1 passed on `618c5ce3bfe`, fails on the base `978bdedb803`; the whole suite also passes under `TZ=America/Los_Angeles` and `TZ=Pacific/Kiritimati`, 1150 passed each.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed: the eight new frames read by eye
- [x] The page frame for `hello` at 120x36 matches the approved mockup's structure: schedule line, day line, turns, run events, card, composer
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Acceptance Criteria**: See `acceptance-criteria.md`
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

A `[B]` task names its blocker, and the phase cannot close until that blocker clears.
<!-- /ANCHOR:protocol -->

---

<!-- ANCHOR:pre-impl -->
## Pre-Implementation

- [x] CHK-001 [P0] Requirements documented in spec.md. Verify: `rg -c '^\| REQ-' spec.md` prints the requirement count. Evidence: 6.
- [x] CHK-002 [P0] Technical approach defined in plan.md. Verify: `rg -n '^## 4' plan.md` prints one line. Evidence: one line.
- [x] CHK-003 [P1] The predecessor phase has landed and the baseline counts are recorded in `goal.md` section 4. Verify: `rg -n 'baseline' goal.md` prints at least one line. Evidence: 001 landed at `f5f7317da10`; 002 is built in parallel by direction, recorded as a seam.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] Format and lint pass. Verify: `cargo fmt --check` exits 0 and `cargo clippy --locked --all-targets -- -D warnings` exits 0 in `$C`. Evidence: both exit 0.
- [x] CHK-011 [P0] No comment carries a spec path, phase number or task id. Verify: `git diff --cached -U0 | rg -n '^\+.*(019-|[Pp]hase [0-9]|T0[0-9]{2})'` prints nothing. Evidence: the same pattern over the phase diff printed nothing.
- [x] CHK-012 [P1] Error handling follows the existing `Remote<T>` and exit-code patterns. Verify: code review of the diff names no new error path without a test. Evidence: the one new path, a failed `show`, keeps the last payload and is tested by `show_read_supersedes_and_keeps_the_last_good_page` and the two `runs_unavailable` tests.
- [x] CHK-013 [P1] Code follows project patterns: glyphs and colours only in the sheet. Verify: `cargo test --locked --test architecture` prints `0 failed`. Evidence: 6 passed, 0 failed; the new components hold no colour or glyph literal.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria met. Verify: every row of `acceptance-criteria.md` reads `Met`. Evidence: six of six.
- [x] CHK-021 [P0] The whole Rust and runtime suites pass. Verify: `cargo test --locked --no-fail-fast 2>&1 | rg -c 'test result: FAILED'` prints 0, and `npx vitest run --no-coverage` prints 0 failed. Evidence: see the Verification Summary.
- [x] CHK-022 [P1] Goldens draw the static working glyph, never a spinner frame. Verify: `rg -c '[⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏]' $C/tests/golden/*.txt` prints 0 for every file. Evidence: four files print 0; `chat.txt` prints 9, all nine on `f5f7317da10` before this phase (the send's working line), and the diff adds 0. The run marks draw the static glyph.
- [x] CHK-023 [P1] No light theme path came back: 002 removed the light theme (parent D009). Verify: 002's AC-003 sweep prints nothing. Evidence: no light path, light sheet line or light golden was written; 002's sweep runs at the merge.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

N/A: this phase fixes no reported finding, so no finding class applies.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No hardcoded secrets. Verify: `git diff --cached | rg -n -i 'token|secret|password'` prints no added value. Evidence: the same pattern over the phase diff printed nothing.
- [x] CHK-031 [P0] Input validation: drawn text from the runtime is sanitized as before. Verify: `cargo test --locked --test panes -- sanitize` prints `0 failed`. Evidence: 1 passed, 0 failed; every new string passes `printable`.
- [x] CHK-032 [P1] Auth/authz: N/A, the screen calls the same CLI verbs with the same identity filter. Evidence: `show` is read with the same `--repo` as every read.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec, plan and tasks name the same files. Verify: each path in spec.md's Files to Change appears in plan.md or tasks.md. Evidence: the extra files the read needed are listed in the implementation summary's Deviations.
- [x] CHK-041 [P1] Code comments keep the durable why and no ephemeral label. Verify: CHK-011's command prints nothing. Evidence: printed nothing.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temp files in scratch/ only. Verify: `git status --short` lists no new file outside the phase's named paths and `scratch/`. Evidence: the new files are the named components, the timeline state, the test groups and the `show-hello.json` fixture.
- [x] CHK-051 [P1] scratch/ cleaned before completion. Verify: `find scratch -type f` prints only `.gitkeep` or files the summary names. Evidence: `scratch/.gitkeep` only.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 8 | 8/8 |
| P1 Items | 10 | 10/10 |
| P2 Items | 0 | 0/0 |

**Verification Date**: 2026-12-12

| Gate | Before (`f5f7317da10`) | After |
|------|--------|-------|
| `cargo test --locked --no-fail-fast` | 1354 passed, 0 failed, 1 ignored | 1380 passed, 0 failed, 1 ignored, exit 0 (+26) |
| `npx vitest run --no-coverage` | 106 files, 1990 passed | 106 files, 1990 passed, exit 0 |
| `cargo fmt --check` | - | exit 0 |
| `cargo clippy --locked --all-targets -- -D warnings` | - | exit 0 |
<!-- /ANCHOR:summary -->

---
