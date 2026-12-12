---
title: "Tasks: Phase 2: grouped-panel"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "grouped panel tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 2: grouped-panel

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

- [ ] T001 Record the light-sheet frames from main at 80x24, 104x30 and 140x40 for every screen (`$C/tests/golden/light.txt`, `$C/tests/golden.rs`). Verify: `cargo test --locked --test golden -- golden_light` prints 1 passed on the unchanged tree.
- [ ] T002 Add the frame-writer guard (`$C/design/write-frames.sh`). Verify: with 11 changed frames and no `BOTS_FRAMES_ACCEPT`, the script exits non-zero and prints `refusing to copy` and the frame names.
- [ ] T003 Record the baselines in `goal.md` (`$C`). Verify: `rg -n 'baseline' goal.md` prints the cargo pass count.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [ ] T004 Split the rank's rest bucket into Scheduled, Done and Idle (`$C/src/state/attention.rs`). Verify: `cargo test --locked --lib attention` prints 0 failed with one case per group.
- [ ] T005 Read `bots list --json` on each refresh (`$C/src/update/reads.rs`). Verify: `cargo test --locked --lib reads` prints 0 failed with the board fixture.
- [ ] T006 Draw the grouped panel with folds and selection by bot id (`$C/src/screens/bot_panel.rs`, `$C/src/components/sidebar.rs`, `$C/src/components/group_heading.rs`). Verify: `cargo test --locked --test panes -- panel` prints 0 failed, a bot in two states drawn once.
- [ ] T007 Replace the tab strip with the header line (`$C/src/components/header.rs`). Verify: `cargo test --locked --lib header` prints 0 failed with a zero-count case that draws no segment.
- [ ] T008 Set the selection tiers: band and bold in the focused zone, reverse video at 16 and mono, no `❯` (`$C/src/style/sheet.rs`). Verify: `cargo test --locked --test golden -- golden_tiers` prints 0 failed after review.
- [ ] T009 Route panel clicks through the draw's split function (`$C/src/update/mod.rs`). Verify: `cargo test --locked --test panes -- click` prints 0 failed.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T010 Review every changed frame by eye against the one-screen mockup, then re-record (`$C/tests/golden/`). Verify: `BOTS_FRAMES_ACCEPT=1 design/write-frames.sh` exits 0 and the changed frame names are in `implementation-summary.md`.
- [ ] T011 Check the light snapshot (`$C/tests/golden/light.txt`). Verify: `cargo test --locked --test golden -- golden_light` prints 0 failed, or each changed light frame is listed with its reason and the masked-ink diff is empty.
- [ ] T012 Run the whole gates (`$C`, `$R`). Verify: `cargo test --locked --no-fail-fast 2>&1 | rg -c 'test result: FAILED'` prints 0, vitest prints 0 failed, clippy exits 0.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] Manual verification passed
- [ ] `tests/golden/light.txt` exists and `golden_light` passes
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

- [ ] CHK-001 [P0] Requirements documented in spec.md. Verify: `rg -c '^\| REQ-' spec.md` prints the requirement count.
- [ ] CHK-002 [P0] Technical approach defined in plan.md. Verify: `rg -n '^## 4' plan.md` prints one line.
- [ ] CHK-003 [P1] The predecessor phase has landed and the baseline counts are recorded in `goal.md` section 4. Verify: `rg -n 'baseline' goal.md` prints at least one line.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [ ] CHK-010 [P0] Format and lint pass. Verify: `cargo fmt --check` exits 0 and `cargo clippy --locked --all-targets -- -D warnings` exits 0 in `$C`.
- [ ] CHK-011 [P0] No comment carries a spec path, phase number or task id. Verify: `git diff --cached -U0 | rg -n '^\+.*(019-|[Pp]hase [0-9]|T0[0-9]{2})'` prints nothing.
- [ ] CHK-012 [P1] Error handling follows the existing `Remote<T>` and exit-code patterns. Verify: code review of the diff names no new error path without a test.
- [ ] CHK-013 [P1] Code follows project patterns: glyphs and colours only in the sheet. Verify: `cargo test --locked --test architecture` prints `0 failed`.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [ ] CHK-020 [P0] All acceptance criteria met. Verify: every row of `acceptance-criteria.md` reads `Met`.
- [ ] CHK-021 [P0] The whole Rust and runtime suites pass. Verify: `cargo test --locked --no-fail-fast 2>&1 | rg -c 'test result: FAILED'` prints 0, and `npx vitest run --no-coverage` prints 0 failed.
- [ ] CHK-022 [P1] Goldens draw the static working glyph, never a spinner frame. Verify: `rg -c '[⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏]' $C/tests/golden/*.txt` prints 0 for every file.
- [ ] CHK-023 [P1] The light frames are unchanged or every change is listed with its reason. Verify: `cargo test --locked --test golden -- golden_light` prints `0 failed`.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

N/A: this phase fixes no reported finding, so no finding class applies.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [ ] CHK-030 [P0] No hardcoded secrets. Verify: `git diff --cached | rg -n -i 'token|secret|password'` prints no added value.
- [ ] CHK-031 [P0] Input validation: drawn text from the runtime is sanitized as before. Verify: `cargo test --locked --test panes -- sanitize` prints `0 failed`.
- [ ] CHK-032 [P1] Auth/authz: N/A, the screen calls the same CLI verbs with the same identity filter.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [ ] CHK-040 [P1] Spec, plan and tasks name the same files. Verify: each path in spec.md's Files to Change appears in plan.md or tasks.md.
- [ ] CHK-041 [P1] Code comments keep the durable why and no ephemeral label. Verify: CHK-011's command prints nothing.
- [ ] CHK-042 [P2] `design/README.md` names the guard and `BOTS_FRAMES_ACCEPT`. Verify: `rg -n 'BOTS_FRAMES_ACCEPT' $C/design/README.md` prints one line.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [ ] CHK-050 [P1] Temp files in scratch/ only. Verify: `git status --short` lists no new file outside the phase's named paths and `scratch/`.
- [ ] CHK-051 [P1] scratch/ cleaned before completion. Verify: `find scratch -type f` prints only `.gitkeep` or files the summary names.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 8 | 0/8 |
| P1 Items | 10 | 0/10 |
| P2 Items | 1 | 0/1 |

**Verification Date**: not yet verified, planned 2026-12-12
<!-- /ANCHOR:summary -->

---
