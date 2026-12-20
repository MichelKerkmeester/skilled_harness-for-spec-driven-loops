---
title: "Implementation Plan: Close the four mockup gaps the review redesign left open: the right pane row, the composer chip, the stale open-tab mark and the design note drift"
description: "Carry the divider row across the right pane on titled frames, open the composer on a WRITE chip, keep a stale working row while its run is unrecorded, and bring DESIGN.md, the user guide, the goldens and the published pictures in line. Proved by the mockup golden, the crate gate and the retake check."
trigger_phrases:
  - "mockup gap followups plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Close the four mockup gaps the review redesign left open: the right pane row, the composer chip, the stale open-tab mark and the design note drift

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Rust 2021, the `bots-ui` crate at `.skilled/skills/system-skilled-bots/runtime/bots-tui` |
| **Framework** | ratatui with crossterm |
| **Storage** | None. The stale-row rule reads the run ids the status and Activity payloads already carry |
| **Testing** | `cargo test` targets through `014/scratch/verify/crate-gate.sh`, plus the release `pty_smoke` |

### Overview
The titled frame's divider row now runs across both panes with a `┼` junction, so every right-pane line drops one row to where the mockups put it. The composer's first row opens on a `WRITE  <bot>` chip, a working row from a stale Activity read stands while its run is newer than the last recorded run, and the run detail lines in the docs describe the diagnosis-first sheet. The mockup golden proves the layout rows, the crate gate proves nothing else moved, and the retake check proves the published pictures show the shipped screen.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] Problem statement clear and scope documented: `spec.md` holds REQ-001 to REQ-006 and the measured rows
- [x] Success criteria measurable: SC-001 to SC-003 each name a command
- [x] Dependencies identified: the capture harness in `005-bots-refinement-research/019-one-screen-redesign/008-docs-and-pictures/scratch/capture/`

### Definition of Done
- [x] All acceptance criteria met
- [x] `014/scratch/verify/crate-gate.sh` prints `passed N failed 0` with N at least 1,238 and exits 0
- [x] Docs updated (spec/plan/tasks, `design/DESIGN.md`, `USER-GUIDE.md`, `terminal-screen.md`)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Elm-style update and view, unchanged. Only geometry, one draw row and one grouping rule change.

### Key Components
- **Frame and pane geometry** (`src/screens/mod.rs`, `src/layout/pane.rs`, `src/components/pane_frame.rs`, `src/components/rule.rs`): a titled frame of 24 rows or more draws its divider row across the right pane, and the pane body starts under it.
- **Page and chat layout** (`src/screens/bot_page.rs`, `src/layout/chat.rs`): the page reads its rows from the shortened body.
- **Composer** (`src/components/composer.rs`): the first draft row opens on the chip where the width holds it, and drops the chip rather than cut the prompt.
- **Grouping** (`src/state/attention.rs`): a stale working row stands while its run id is newer than the status payload's last run.

### Data Flow
No new read. The grouping compares two run ids the screen already holds.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| Pane body rect consumers (`src/screens/bot_page.rs`, `src/screens/bot_panel.rs`, `src/update/mod.rs`, `src/update/chat.rs`) | Size the page, the panel and click targets from the body | update | `tests/panes.rs` vr_02 and the click tests |
| Covering sheets (`src/components/palette_panel.rs`, `src/components/help_panel.rs`) | Draw over the page | update: clear the full pane width | golden diff `│ T  run` became `│    run` |
| First-run page (`src/components/first_run.rs`) | Draws with no title | update: draws no title rule | `tests/panes/dl_15.rs` |
| `tests/golden/*.txt`, `design/*mockups.md` | Pin every drawn cell | update through `BOTS_GOLDEN_WRITE=1` and `design/write-frames.sh` | Each diff read |
| `DESIGN.md`, `USER-GUIDE.md`, `terminal-screen.md` | Describe the screen | update | `rg` for the chip and the junction sentence |
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`. Setup records the baseline gate. Implementation lands the divider row, the chip, the stale-row rule and the docs, then fixes the divider row's fallout. Verification reruns the crate gate, the release `pty_smoke` and the retake.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | The stale-row rule and the composer chip | `cargo test --lib` in `src/state/attention.rs` and `src/components/composer.rs` |
| Snapshot | Every frame, including the four mockup frames | `tests/golden.rs`, `tests/panes.rs`, `tests/chat.rs`, `tests/gallery.rs` |
| Integration | The release binary in a pty | `tests/pty_smoke.rs` with `--release` |
| Manual | The retaken desktop and phone pictures | The capture harness, then `014/scratch/verify/retake.sh` |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| Capture harness in `005/019/008-docs-and-pictures/scratch/capture/` | Internal | Green | The pictures cannot be retaken |
| No new crate dependency | Internal | Green | None |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: a short frame's golden moves, or the crate gate stays red after three fixes for the same symptom.
- **Procedure**: the code lands as `87c28aa7fc5` and the pictures as `a740dd6161e`, so `git revert a740dd6161e 87c28aa7fc5` undoes both.
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup (T001) | 785 merged to main as `c24199b8847` | Every change |
| Implementation (T002-T008) | Setup | The goldens and the pictures |
| Verification (T009-T011) | Every implementation task | Merge |
<!-- /ANCHOR:phase-deps -->
