---
title: "Implementation Summary"
description: "Open with a hook: what changed and why it matters. One paragraph, impact first."
trigger_phrases:
  - "loop finish the review redesign implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/003-openbot-parity-build/020-terminal-ux-build/014-loop-finish-the-review-redesign"
    last_updated_at: "2026-12-19T21:41:12Z"
    last_updated_by: "template-author"
    recent_action: "Closed the loop: retake and closeout verified on head f245e30ed02"
    next_safe_action: "Merge the worktree branch through sk-git finish"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-014-loop-finish-the-review-redesign"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.4 -->
# Implementation Summary

<!-- SPECKIT_LEVEL: 1 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:metadata -->
## Metadata
<!-- FILL: Fill the folder name, the completion date and the level. Use the real date. GOOD: `004-rotate-logs-keep`. Completed 2026-10-24. Level 1. WEAK: Folder: TBD. -->

| Field | Value |
|-------|-------|
| **Spec Folder** | 014-loop-finish-the-review-redesign |
| **Completed** | 2026-12-20 |
| **Level** | 1 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

The bots terminal screen now sits close to the four approved review mockups, and the pty smoke tests no longer flake. One graph loop ran fifteen items in order, each with its own verify script, and every item closed verified.

### Phase 14: loop-finish-the-review-redesign

You get a screen whose bots column, dates, transcript, run detail sheet, panel preview, tab strip, indents and waiting order match the mockups, with each remaining difference listed and explained in the build phase's summary. The loop also closed the `tx_25` pty flake at its cause, so the smoke tests wait for drawn screen events instead of timing. A review round on two executors found eight issues and fixed seven. The published screenshots were then retaken from the final head.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `runtime/bots-tui/tests/pty_smoke.rs` | Modified | Waits for drawn screen events, which removes the flake |
| `runtime/bots-tui/src/layout/` (`chat.rs`, `pane.rs`, `frame.rs`, `palette.rs`) | Modified | Sizes the bots column from the terminal width and starts pane text at the pane's first column |
| `runtime/bots-tui/src/components/turn.rs`, `src/screens/bot_page.rs`, `src/screens/bot_panel.rs` | Modified | Drops the transcript chrome, draws the run detail sheet full screen and reads the last run's delivery for the preview |
| `runtime/bots-tui/src/text/age.rs` | Modified | Names the next run by weekday or `Tomorrow` |
| `runtime/bots-tui/src/state/attention.rs`, `src/update/` | Modified | Orders waiting bots longest-waiting first and marks only the open tab with its state |
| `runtime/bots-tui/tests/` and `tests/golden/` | Modified | Regression tests and golden frames for every change, plus the halfwidth katakana redraw test |
| `assets/screenshots/terminal-screen/` | Modified | 141 retaken pictures, the contact sheet and the index tables |
| capture `shots-desktop.tsv` and `shots-phone.tsv` | Modified | Shot steps that reach hello's card past digest's question |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

Each item ran `next`, then `start`, then its change and `record --run`, which reruns the item's frozen verify script. The fix items each committed on their own, from `1f1edac563f` to `b5a49111b66`. The crate gate then passed, and the review round's fixes landed in `f245e30ed02`. The release `pty_smoke` passed and the difference list was written. Last came the headless capture of 125 desktop and 16 phone shots, then this closeout. On the final head the crate gate passed again with 1,238 tests and 0 failed.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Take the recommended option at every decision | The operator granted overnight autonomy and was asleep, so each choice is recorded in `scratch/decisions.md` instead of asked |
| Review on cli-opencode DeepSeek with a Mistral Vibe second lens | cli-claude-code refuses to run inside a Claude Code session, and native Claude agents were ruled out overnight |
| Skip the baseline of two items with a `baseline: skip` line | Their baselines ran after the change, a baseline row cannot be rolled back, and the failing state was captured separately first |
| Change the shot steps, not the screen | The longest-waiting order puts digest's question first, so shots press `Alt+N` twice to picture hello's card |
| Leave the larger mockup differences for a follow-up | The row shift, the composer chip and the stale tab glyph reach past this loop's frozen scope |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Crate gate on head `f245e30ed02` | PASS, fmt and clippy exit 0, 1,238 passed and 0 failed |
| Release `pty_smoke` | PASS, exit 0; the flake fix passed 15 runs in a row |
| Review round 1 | PASS, `RESULT: P0=0 P1=0` |
| Difference list | PASS, all four mockup frames cite every differing row |
| Retake | PASS, 143 published files, none older than the last crate commit |
| Loop status | Every item verified; closeout verify runs `validate.sh --strict` on 013 and 014 |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Some mockup differences remain by design.** The right pane starts one row higher than the mockups, the composer has no `WRITE  <bot>` chip and a stale Activity read can fall through to a Done tab glyph. The build phase's summary lists each with its reason, and a follow-up packet should take them on. `DESIGN.md` also still describes the removed `since approval` row.
<!-- /ANCHOR:limitations -->

---


