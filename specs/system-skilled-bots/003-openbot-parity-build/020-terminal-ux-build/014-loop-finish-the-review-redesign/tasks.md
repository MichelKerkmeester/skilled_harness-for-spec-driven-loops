---
title: "Tasks: Phase 14: loop-finish-the-review-redesign"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "loop finish the review redesign tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 14: loop-finish-the-review-redesign

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:notation -->
## Task Notation

| Prefix | Meaning |
|--------|---------|
| `[ ]` | Pending |
| `[x]` | Completed |
| `[P]` | Parallelizable |
| `[B]` | Blocked |

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`. A `[x]` task appends `[VERIFIED_AT:<sha>]` naming the commit its Verify ran at, plus `:<digest12>` copied from the `expected_digest` detail EVIDENCE_STATE_FINGERPRINT prints with `--digests` when `spec.md` declares a Watch Set.

Every task below is one item of the `loop.md` table, in the same order, with the same verify command. Every command runs from the worktree root. A task is marked `[x]` only when `loop-state.jsonl` holds a row with that item and `"status":"verified"`.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Close the pty harness flake so the whole pty_smoke binary passes 15 runs in a row (`.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/pty_smoke.rs`). Verify: `bash specs/system-skilled-bots/003-openbot-parity-build/020-terminal-ux-build/014-loop-finish-the-review-redesign/scratch/verify/pty-stress.sh` exits 0 and prints `all 15 runs passed`.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T002 Size the bots column from the terminal width so it reads 30 wide at 100 columns with nightly-report drawn in full (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/frame.rs`). Verify: `node specs/system-skilled-bots/003-openbot-parity-build/020-terminal-ux-build/014-loop-finish-the-review-redesign/scratch/verify/fidelity.cjs bots-column` exits 0.
- [x] T003 Start the panel and page text at the pane's own first column so the schedule keys and the draft notice draw whole at 100 columns (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/pane.rs`). Verify: `node specs/system-skilled-bots/003-openbot-parity-build/020-terminal-ux-build/014-loop-finish-the-review-redesign/scratch/verify/fidelity.cjs indents` exits 0.
- [x] T004 Name the next run by weekday or tomorrow so the schedule lines read Next Mon 09:00 and Tomorrow 02:00 UTC (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/schedule_line.rs`). Verify: `node specs/system-skilled-bots/003-openbot-parity-build/020-terminal-ux-build/014-loop-finish-the-review-redesign/scratch/verify/fidelity.cjs date-forms` exits 0.
- [x] T005 Drop the per-turn meta lines, the scroll marker row and the turn bullet so the page opens with the Today divider (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/turn.rs`). Verify: `node specs/system-skilled-bots/003-openbot-parity-build/020-terminal-ux-build/014-loop-finish-the-review-redesign/scratch/verify/fidelity.cjs transcript-chrome` exits 0.
- [x] T006 Draw the run detail sheet full screen with no header or bots panel and all three run record facts (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/health_page.rs`). Verify: `node specs/system-skilled-bots/003-openbot-parity-build/020-terminal-ux-build/014-loop-finish-the-review-redesign/scratch/verify/fidelity.cjs run-detail-fullscreen` exits 0.
- [x] T007 Read the last run's delivery for the panel preview so the Delivery row draws without the health sheet open (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/health.rs`). Verify: `node specs/system-skilled-bots/003-openbot-parity-build/020-terminal-ux-build/014-loop-finish-the-review-redesign/scratch/verify/fidelity.cjs preview-delivery` exits 0.
- [x] T008 Mark only the open tab with its bot's state glyph while the header still reads Updated 4s ago (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/tab_strip.rs`). Verify: `node specs/system-skilled-bots/003-openbot-parity-build/020-terminal-ux-build/014-loop-finish-the-review-redesign/scratch/verify/fidelity.cjs done-tab-glyph` exits 0.
- [x] T009 Order waiting bots longest-waiting first so NEEDS YOU lists the longest-waiting question first and the card reads DECISION 1 of 2 (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/sidebar.rs`). Verify: `node specs/system-skilled-bots/003-openbot-parity-build/020-terminal-ux-build/014-loop-finish-the-review-redesign/scratch/verify/fidelity.cjs panel-order` exits 0.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T010 Run the crate gate so fmt, clippy and every test target pass with at least 1,199 tests (`.skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml`). Verify: `bash specs/system-skilled-bots/003-openbot-parity-build/020-terminal-ux-build/014-loop-finish-the-review-redesign/scratch/verify/crate-gate.sh` exits 0.
- [x] T011 Run the code review so the newest round reports no P0 and no open P1 (`specs/system-skilled-bots/003-openbot-parity-build/020-terminal-ux-build/013-review-redesign-build/scratch/review-round-1.md`). Verify: `bash specs/system-skilled-bots/003-openbot-parity-build/020-terminal-ux-build/014-loop-finish-the-review-redesign/scratch/verify/review.sh` exits 0.
- [x] T012 Pass the release build's pty_smoke (`.skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml`). Verify: `cargo test --release --locked --manifest-path .skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml --test pty_smoke` exits 0.
- [x] T013 List every remaining difference in the 013 implementation summary under one heading per mockup (`specs/system-skilled-bots/003-openbot-parity-build/020-terminal-ux-build/013-review-redesign-build/implementation-summary.md`). Verify: `bash specs/system-skilled-bots/003-openbot-parity-build/020-terminal-ux-build/014-loop-finish-the-review-redesign/scratch/verify/diff-list.sh` exits 0.
- [x] T014 Retake every published PNG, the contact sheet and the index so they are newer than the last crate commit (`.skilled/skills/system-skilled-bots/assets/screenshots/terminal-screen/`). Verify: `bash specs/system-skilled-bots/003-openbot-parity-build/020-terminal-ux-build/014-loop-finish-the-review-redesign/scratch/verify/retake.sh` exits 0.
- [x] T015 Close out so 013 and 014 validate strict with RESULT: PASSED and 013 has no open task (`specs/system-skilled-bots/003-openbot-parity-build/020-terminal-ux-build/013-review-redesign-build/tasks.md`). Verify: `bash specs/system-skilled-bots/003-openbot-parity-build/020-terminal-ux-build/014-loop-finish-the-review-redesign/scratch/verify/closeout.sh` exits 0.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed
- [x] `bash specs/system-skilled-bots/003-openbot-parity-build/020-terminal-ux-build/014-loop-finish-the-review-redesign/scratch/verify/closeout.sh` exits 0, so 013 and 014 validate strict with RESULT: PASSED
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Loop contract**: See `loop.md`
- **Run decisions**: See `scratch/decisions.md`
<!-- /ANCHOR:cross-refs -->

---
