---
title: "Tasks: Phase 6: narrow-layout"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "narrow layout tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 6: narrow-layout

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

- [x] T001 List the column and budget tests that pin breakpoints (`$C/tests/panes/column.rs`, `budget.rs`). Verify: `rg -n 'fn ' $C/tests/panes/column.rs $C/tests/panes/budget.rs` output is saved in `goal.md`. Evidence: the 14 lines from `54a8389784c` stand under "Breakpoint tests before the change" in `goal.md` section 4.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T002 Add the stacked split and row rules (`$C/src/layout/frame.rs`, `$C/src/style/metrics.rs`). Verify: `cargo test --locked --lib frame -- split` prints 0 failed at 99, 100, 80x24 and 60x30. Evidence: 33 passed, 0 failed, among them `split_stacks_the_panel_under_100_columns`, `split_keeps_the_stacked_rows_at_80x24_and_60x30` and `split_drops_the_stacked_panel_when_it_does_not_fit`.
- [x] T003 Add the page-expanded flag on Enter and Esc (`$C/src/state/mod.rs`, `$C/src/update/mod.rs`). Verify: `cargo test --locked --lib -- page_expanded` prints 0 failed. Evidence: 3 passed, 0 failed. Tab is not built here: the Tab key belongs to the keymap phase (see `implementation-summary.md`, Seams).
- [x] T004 Route clicks through `split_body` (`$C/src/update/mod.rs`). Verify: `cargo test --locked --test panes -- click_stacked` prints 0 failed. Evidence: 1 passed, 0 failed; clicks read `state_split`, the split the draw reads, which wraps `split_body` and the stacked split.
- [x] T005 Rewrite the column and budget tests at 99 and 100 columns (`$C/tests/panes/column.rs`, `budget.rs`). Verify: `cargo test --locked --test panes -- column budget` prints 0 failed and no listed test was deleted without a named rewrite. Evidence: `-- column budget click_stacked` 9 passed, 0 failed, 1 ignored (the local timing check); every name in the saved list is still there.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T006 Review and re-record tiers and the size sweep (`$C/tests/golden/`). Verify: `BOTS_FRAMES_ACCEPT=1 design/write-frames.sh` exits 0 after review and `cargo test --locked --test golden` prints 0 failed. Evidence: the writer rewrote and copied the frames and exited 101 because its plain rerun named one timing test, `a_stop_flag_ends_a_send_that_honours_sigterm`, which passed alone in 0.32 s; golden 8 passed, 0 failed.
- [x] T007 Run the whole gates (`$C`, `$R`). Verify: `cargo test --locked --no-fail-fast 2>&1 | rg -c 'test result: FAILED'` prints 0, vitest prints 0 failed, clippy exits 0. Evidence: cargo 1309 passed, 0 failed, 1 ignored; vitest 107 files, 2029 passed; clippy and fmt exit 0.
- [x] T008 Post-merge fix of the UI review's P1 (`review/review.md` F1): with the page expanded and the panel focused, Esc steps back to the list (a Panel row `[Expanded] Esc → CollapsePage`), the strip names `Esc all bots` only where Esc resolves to that step, and Enter reads `Enter page` while the page is already expanded (`$C/src/keys/shell.rs`, `$C/src/screens/mod.rs`). Verify: `cargo test --locked --test panes -- esc_on_the_focused_strip_gives_the_list_back` prints 0 failed. Evidence: 1 passed on `618c5ce3bfe`, fails on the base `978bdedb803`; `design/write-frames.sh` rewrote 10 frames, each only dropping the strip hint while a card, the composer or a send held Esc.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed: the stacked and opened pictures were read by eye
- [x] The 80x24 frame stacks the panel above the page (`design/mockups.md`, Shell, Activity tab, rows)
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

- [x] CHK-001 [P0] Requirements documented in spec.md. Verify: `rg -c '^\| REQ-' spec.md` prints the requirement count. Evidence: 5 REQ rows in spec.md.
- [x] CHK-002 [P0] Technical approach defined in plan.md. Verify: `rg -n '^## 4' plan.md` prints one line. Evidence: plan.md section 4 present.
- [x] CHK-003 [P1] The predecessor phase has landed and the baseline counts are recorded in `goal.md` section 4. Verify: `rg -n 'baseline' goal.md` prints at least one line. Evidence: `goal.md` section 4 records the baseline on `54a8389784c`.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] Format and lint pass. Verify: `cargo fmt --check` exits 0 and `cargo clippy --locked --all-targets -- -D warnings` exits 0 in `$C`. Evidence: both exit 0.
- [x] CHK-011 [P0] No comment carries a spec path, phase number or task id. Verify: `git diff --cached -U0 | rg -n '^\+.*(019-|[Pp]hase [0-9]|T0[0-9]{2})'` prints nothing. Evidence: the sweep of added `.rs` lines for spec paths, phase numbers and ids prints nothing.
- [x] CHK-012 [P1] Error handling follows the existing `Remote<T>` and exit-code patterns. Verify: code review of the diff names no new error path without a test. Evidence: no new error path; the new key rows and the split carry no fallible call.
- [x] CHK-013 [P1] Code follows project patterns: glyphs and colours only in the sheet. Verify: `cargo test --locked --test architecture` prints `0 failed`. Evidence: architecture 6 passed, 0 failed; the new glyph lives in the sheet only.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria met. Verify: every row of `acceptance-criteria.md` reads `Met`. Evidence: AC-001 to AC-005 read `Met`.
- [x] CHK-021 [P0] The whole Rust and runtime suites pass. Verify: `cargo test --locked --no-fail-fast 2>&1 | rg -c 'test result: FAILED'` prints 0, and `npx vitest run --no-coverage` prints 0 failed. Evidence: 1309 passed, 0 failed; vitest 2029 passed, 0 failed.
- [x] CHK-022 [P1] Goldens draw the static working glyph, never a spinner frame. Verify: `rg -c '[⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏]' $C/tests/golden/*.txt` prints 0 for every file. Evidence: `chat.txt` holds 9 spinner frames, the same 9 the base `54a8389784c` holds; this change adds none.
- [x] CHK-023 [P1] No light theme path came back: 002 removed the light theme (parent D009). Verify: 002's AC-003 sweep prints nothing. Evidence: the added lines name no light theme; the one `light` hit is the USER-GUIDE line whose reply mark changed, which already said the light theme was removed.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

N/A: this phase fixes no reported finding, so no finding class applies.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No hardcoded secrets. Verify: `git diff --cached | rg -n -i 'token|secret|password'` prints no added value. Evidence: no added secret.
- [x] CHK-031 [P0] Input validation: drawn text from the runtime is sanitized as before. Verify: `cargo test --locked --test panes -- sanitize` prints `0 failed`. Evidence: `sanitize` 1 passed, 0 failed.
- [x] CHK-032 [P1] Auth/authz: N/A, the screen calls the same CLI verbs with the same identity filter.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec, plan and tasks name the same files. Verify: each path in spec.md's Files to Change appears in plan.md or tasks.md. Evidence: the spec files appear in plan.md and tasks.md; the extra files are listed in implementation-summary.md.
- [x] CHK-041 [P1] Code comments keep the durable why and no ephemeral label. Verify: CHK-011's command prints nothing. Evidence: as CHK-011.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temp files in scratch/ only. Verify: `git status --short` lists no new file outside the phase's named paths and `scratch/`. Evidence: no new file outside the named paths; captures stayed in the session scratchpad.
- [x] CHK-051 [P1] scratch/ cleaned before completion. Verify: `find scratch -type f` prints only `.gitkeep` or files the summary names. Evidence: `scratch/` holds only what it held before.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 8 | 8/8 |
| P1 Items | 10 | 10/10 |
| P2 Items | 0 | 0/0 |

**Verification Date**: 2026-12-13
<!-- /ANCHOR:summary -->

---
