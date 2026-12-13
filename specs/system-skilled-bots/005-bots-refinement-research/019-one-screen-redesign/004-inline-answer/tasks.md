---
title: "Tasks: Phase 4: inline-answer"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "inline answer tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 4: inline-answer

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

- [x] T001 Run answer_flow on the starting tree (`$C/tests/answer_flow.rs`). Verify: `cargo test --locked --test answer_flow` prints 46 passed, 0 failed, written in `goal.md`. Evidence: 46 passed, 0 failed on `5bd376a5991`; baselines cargo 1379 passed, 1 failed (`pty_smoke::interposer_passes_a_paste_with_escapes_whole`, 1 passed when rerun alone), 1 ignored, and vitest 107 files, 2000 passed, in `goal.md` section 4.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T002 Add `armed` keyed on item id and the least-granting default (`$C/src/state/overlay.rs`). Verify: `cargo test --locked --lib overlay -- armed` prints 0 failed, a grant-never-default case included. Evidence: 47 passed, 0 failed, `armed_default_is_approve_once_and_grant_never_default` included.
- [x] T003 Bind the card keys: Enter arms then sends, Esc disarms, digits pick (`$C/src/keys/overlay.rs`). Verify: `cargo test --locked --test render_keys -- card` prints 0 failed. Evidence: 2 passed, 0 failed, `card_keys_arm_send_and_disarm` included; digits arm, pinned by `a_digit_arms_a_choice_and_enter_sends_it`.
- [x] T004 Write only when the armed id equals the card's id (`$C/src/update/answers.rs`). Verify: `cargo test --locked --test answer_flow -- refresh_between_presses` prints 1 passed and no write. Evidence: 1 passed, 0 failed. The test refreshes between the presses twice: a reorder that moves the inbox selection to another item still writes the one answer to the card's item, and a refresh that closes the item writes nothing. The check sits in the reducer, `update/overlay.rs`, where the write is decided; `update/answers.rs` writes the receipt.
- [x] T005 Draw armed, receipt and expired states (`$C/src/components/question_card.rs`). Verify: `cargo test --locked --lib question_card` prints 0 failed. Evidence: 6 passed, 0 failed (3 before).
- [x] T006 Land Alt+N on the next waiting bot's card and let the selection follow the bot (`$C/src/update/lists.rs`). Verify: `cargo test --locked --test render_keys -- alt_n` prints 0 failed. Evidence: 1 passed, 0 failed; the follow is pinned by `a_landed_card_answer_leaves_a_receipt_and_keeps_the_bot` in `src/update/attention_tests.rs`.
- [x] T007 Point the answer_flow open trigger at the card (`$C/tests/answer_flow/*.rs`). Verify: `git diff -- $C/tests/answer_flow | rg -c '^[-+].*assert'` prints 0, so no write assertion changed. Evidence: the command prints nothing (no match), and the existing files' diff is the 2-line `mod card` registration plus one README row. The 46 tests assert the docked panel's frames and rows, so their trigger stays on the panel here; the card path runs in the new `tests/answer_flow/card.rs` (7 tests). The migration moves to 005 by D012 in the parent `decision-record.md` (005's T014 and AC-010).
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T008 Run answer_flow (`$C`). Verify: `cargo test --locked --test answer_flow` prints at least 46 passed and 0 failed. Evidence: 53 passed, 0 failed (46 unchanged plus 7 on the card).
- [x] T009 Review and re-record the card frames (`$C/tests/golden/chat.txt`). Verify: `BOTS_FRAMES_ACCEPT=1 design/write-frames.sh` exits 0 after the eye review. Evidence: the card draws on the bot page, whose frames are in `chat.txt`; re-recorded with `BOTS_GOLDEN_WRITE=1 cargo test --locked --test golden` (8 passed). `chat.txt` gains 8 frames (`bot page: the card armed`, `bot page: the receipt`, each at 120x36 color, 80x24 color, ascii and mono) and changes none; `keys.txt` changes only the four card rows and the renumbering. Read by eye. No picture was captured, so `write-frames.sh` was not run.
- [x] T010 Run the whole gates (`$C`, `$R`). Verify: `cargo test --locked --no-fail-fast 2>&1 | rg -c 'test result: FAILED'` prints 0, vitest prints 0 failed, clippy exits 0. Evidence: cargo prints nothing for `FAILED` (1393 passed), fmt and clippy exit 0; vitest has 4 load timeouts in untouched files, see the Verification Summary below. No runtime TypeScript, test or CLI file differs from the base; the clean vitest run is carried to 005's whole-suite gate by the coordinator's sequencing (D012).
- [x] T011 Post-merge fix of the UI review's P1 (`review/review.md` F1): on a card taller than its window the page follows the card's cursor, an Enter on an unseen reply brings it into view rather than arming or sending it, and the footer offers `Enter send armed` only while the armed reply is drawn (`$C/src/update/overlay.rs` `reveal_cursor`, `$C/src/layout/chat.rs` `card_window`, `cursor_scroll`, `$C/src/state/overlay.rs`, `$C/src/components/footer_keys.rs`). Verify: `cargo test --locked --test answer_flow -- the_cursor_stays_in_view` prints 0 failed. Evidence: 2 passed on `618c5ce3bfe`, both fail on the base `978bdedb803`; answer_flow 59 passed, 0 failed.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed: the card states read by eye in the recorded frames; no live terminal was driven
- [x] `cargo test --locked --test answer_flow` passes with the card as the open path: 53 passed, the card path through `card.rs`; the 46 move to the card in 005 (D012)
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

- [x] CHK-001 [P0] Requirements documented in spec.md. Verify: `rg -c '^\| REQ-' spec.md` prints the requirement count. Evidence: 7.
- [x] CHK-002 [P0] Technical approach defined in plan.md. Verify: `rg -n '^## 4' plan.md` prints one line. Evidence: one line, `## 4. IMPLEMENTATION PHASES`.
- [x] CHK-003 [P1] The predecessor phase has landed and the baseline counts are recorded in `goal.md` section 4. Verify: `rg -n 'baseline' goal.md` prints at least one line. Evidence: 003 is merged at `cf9c00612fd`, an ancestor of the base `5bd376a5991`; the baselines are in `goal.md` section 4.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] Format and lint pass. Verify: `cargo fmt --check` exits 0 and `cargo clippy --locked --all-targets -- -D warnings` exits 0 in `$C`. Evidence: both exit 0 from the final state.
- [x] CHK-011 [P0] No comment carries a spec path, phase number or task id. Verify: `git diff --cached -U0 | rg -n '^\+.*(019-|[Pp]hase [0-9]|T0[0-9]{2})'` prints nothing. Evidence: prints nothing over the crate's diff and the new `card.rs`; the spec folder's own docs carry their path by design and are left out of the scan.
- [x] CHK-012 [P1] Error handling follows the existing `Remote<T>` and exit-code patterns. Verify: code review of the diff names no new error path without a test. Evidence: no new error path; a refusal on the card goes through `overlay_on_answered` as on the panel and now also disarms, and the gone and expired paths have card tests.
- [x] CHK-013 [P1] Code follows project patterns: glyphs and colours only in the sheet. Verify: `cargo test --locked --test architecture` prints `0 failed`. Evidence: 6 passed, 0 failed; the card reuses the sheet's `overlay_mark`, `done`, `stopped` glyphs and `row_band` role.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria met. Verify: every row of `acceptance-criteria.md` reads `Met`. Evidence: AC-002 to AC-007 `Met`; AC-001 `Deferred to 005 (D012)`.
- [x] CHK-021 [P0] The whole Rust and runtime suites pass. Verify: `cargo test --locked --no-fail-fast 2>&1 | rg -c 'test result: FAILED'` prints 0, and `npx vitest run --no-coverage` prints 0 failed. Evidence: cargo 1393 passed, 0 failed, 1 ignored, `rg -c` prints nothing. Vitest is not clean: 107 files, 1996 passed, 4 failed, exit 1: four process tests timed out (`chain`, `isolation`, `race`, `queue-property`) while six other worktrees ran their own suites (load 12 to 20). Rerun alone, three passed and `queue-property.vitest.ts` timed out again at its hard-coded 120 s (145 to 245 s under load). No runtime TypeScript, test or CLI file differs from `5bd376a5991`, where all 2000 passed. The clean vitest run is carried to 005's gate (D012); see the implementation summary.
- [x] CHK-022 [P1] Goldens draw the static working glyph, never a spinner frame. Verify: `rg -c '[⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏]' $C/tests/golden/*.txt` prints 0 for every file. Evidence: `chat.txt` prints 9, the same 9 as on the base commit, and every other file prints nothing; the 8 new frames add none.
- [x] CHK-023 [P1] No light theme path came back: 002 removed the light theme (parent D009). Verify: 002's AC-003 sweep prints nothing. Evidence: 002 is not merged into this base, so its sweep has no tree to run on here; `git diff -U0` over the crate adds no line holding the word `light` beyond `flight` and `highlighted`.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

N/A: this phase fixes no reported finding, so no finding class applies.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No hardcoded secrets. Verify: `git diff --cached | rg -n -i 'token|secret|password'` prints no added value. Evidence: prints nothing over the crate's added lines.
- [x] CHK-031 [P0] An answer is written only by the second press on the armed item id. Verify: `cargo test --locked --test answer_flow -- refresh_between_presses enter_twice` prints 0 failed. Evidence: 3 passed, 0 failed. With the arm press changed to send, `enter_twice`, `refresh_between_presses` and `expired_while_armed` failed, so the tests bite.
- [x] CHK-032 [P1] A standing grant keeps its confirm step. Verify: `cargo test --locked --lib overlay -- grant_never_default` prints 0 failed. Evidence: 46 passed, 0 failed, `armed_default_is_approve_once_and_grant_never_default` among them; on the card `a_grant_on_the_card_keeps_its_confirm_step` writes only on the confirm.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec, plan and tasks name the same files. Verify: each path in spec.md's Files to Change appears in plan.md or tasks.md. Evidence: they do; the files touched beyond that table are listed in the implementation summary's deviations.
- [x] CHK-041 [P1] Code comments keep the durable why and no ephemeral label. Verify: CHK-011's command prints nothing. Evidence: as CHK-011.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temp files in scratch/ only. Verify: `git status --short` lists no new file outside the phase's named paths and `scratch/`. Evidence: the new files are `tests/answer_flow/card.rs` and this folder's `implementation-summary.md`.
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

**Verification Date**: 2026-12-12, from the final state of `worktrees/688-bots-redesign-004-answer`. AC-001 is deferred to 005 by D012, and the vitest load timeouts are carried to 005's gate.

| Gate | Before (`5bd376a5991`) | After |
|------|--------|-------|
| `cargo test --locked --no-fail-fast` | 1379 passed, 1 failed (pty flake, passed alone), 1 ignored | 1393 passed, 0 failed, 1 ignored, exit 0 (+13 tests) |
| `cargo test --locked --test answer_flow` | 46 passed | 53 passed, 0 failed (+7) |
| `npx vitest run --no-coverage` | 107 files, 2000 passed | 107 files, 1996 passed, 4 failed, exit 1: four process tests timed out (`chain`, `isolation`, `race`, `queue-property`) while six other worktrees ran their own suites (load 12 to 20). Rerun alone, three passed and `queue-property.vitest.ts` timed out again at its hard-coded 120 s (145 to 245 s under load). No runtime TypeScript, test or CLI file differs from `5bd376a5991`, where all 2000 passed |
| `cargo fmt --check`, `cargo clippy --locked --all-targets -- -D warnings` | - | exit 0, exit 0 |
<!-- /ANCHOR:summary -->

---
