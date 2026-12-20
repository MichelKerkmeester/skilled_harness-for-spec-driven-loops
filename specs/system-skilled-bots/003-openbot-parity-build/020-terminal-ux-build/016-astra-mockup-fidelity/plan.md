---
title: "Implementation Plan: Make the bots screen look like the four approved Astra mockups"
description: "Close the measured drawing gaps (card width and surface, run detail band, top-anchored timeline, count and key inks, run event wording, step lines), give the capture world mockup-like data, and prove it with a truecolor picture page beside the approved mockups, 100-column captures and the crate gate."
trigger_phrases:
  - "astra mockup fidelity plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Make the bots screen look like the four approved Astra mockups

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Rust 2021, the `bots-ui` crate at `.skilled/skills/system-skilled-bots/runtime/bots-tui` |
| **Framework** | ratatui with crossterm |
| **Storage** | None |
| **Testing** | `014/scratch/verify/crate-gate.sh`, the `mockup_pictures` picture page, headless Chrome screenshots, the capture harness |

### Overview
Each drawing gap measured in `spec.md` is one change, built by Astra 6.3 through cli-codex at medium effort, one brief per change, and checked against the crate gate and the picture page before the next brief goes out. The capture world's payloads then get mockup-like data, and the pictures are retaken. The operator sees real side-by-side pairs at the mockup size.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] Problem statement clear and scope documented: `spec.md` holds REQ-001 to REQ-009 and the measured differences
- [x] Success criteria measurable: SC-001 and SC-002 each name a check
- [x] Dependencies identified: the generator, the capture harness and Astra's availability (probe answered READY)

### Definition of Done
- [ ] All acceptance criteria met
- [ ] The crate gate prints `failed 0` with at least the baseline pass count and exits 0
- [ ] Side-by-side pairs shown to the operator
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Elm-style update and view, unchanged. Only components' geometry and inks change.

### Key Components
- **Question card** (`src/components/question_card.rs`): width cap and `CardSurface` fill.
- **Run detail sheet** (`src/state/health.rs`): band extent, inks, step lines, Reason field.
- **Bot page** (`src/screens/bot_page.rs`): the timeline fills from the top.
- **Group heading, footer keys, schedule line, timeline event** (`src/components/`): inks and wording.

### Data Flow
No new read.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `tests/golden/*.txt`, gallery output | Pin every drawn cell | update through `BOTS_GOLDEN_WRITE=1` | Each diff read |
| Fill sweep `dl_sweep_every_recorded_state_keeps_its_cells` | Checks inks on surfaces | keep green | Crate gate |
| Capture payloads and pictures | Published screen pictures | update | Retake and visual read |
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`: baseline, one change per brief, capture data, pictures, verification.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Snapshot | Every frame, including the four mockup frames | `tests/golden.rs`, `tests/panes.rs`, `tests/chat.rs`, `tests/gallery.rs` |
| Visual | Truecolor mockup frames beside the approved mockups | `mockup_pictures` plus headless Chrome |
| Integration | The release binary in a pty | `tests/pty_smoke.rs` |
| Manual | Retaken desktop pictures | The capture harness |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| Astra 6.3 via cli-codex | External | Green | Build falls back to this session |
| Capture harness in `005/019/008-docs-and-pictures/scratch/capture/` | Internal | Green | Pictures cannot be retaken |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: the crate gate stays red after three fixes for the same symptom.
- **Procedure**: each change lands as its own commit on `worktrees/786-bots-tui-fidelity-and-bypass`; `git revert <sha>` undoes one change.
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup (T001-T002) | Worktree 786 at `24100b0a96a` | Every change |
| Implementation (T003-T011) | Setup | Pictures |
| Verification (T012-T014) | Every implementation task | Merge |
<!-- /ANCHOR:phase-deps -->
