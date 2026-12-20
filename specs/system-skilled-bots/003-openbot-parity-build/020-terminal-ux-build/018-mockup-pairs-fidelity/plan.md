---
title: "Implementation Plan: Published shots that match the approved mockups"
description: "Fix the five screen gaps in the bots-ui crate with a test each, give shots 130 to 133 their own capture world, draw the PNGs in a heavier text face, then retake, publish and republish the pairs page."
trigger_phrases:
  - "mockup pairs fidelity plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Published shots that match the approved mockups

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | The Rust `bots-ui` crate under `.skilled/skills/system-skilled-bots/runtime/bots-tui`, the bash and Python capture kit under `008-docs-and-pictures/scratch/capture/` |
| **Framework** | ratatui with crossterm, tmux for headless capture, Pillow for the PNG renderer |
| **Storage** | None. The capture world is JSON payload files the kit's fixture CLI serves |
| **Testing** | The crate gate `014-loop-finish-the-review-redesign/scratch/verify/crate-gate.sh`, `capture.sh` with `retake.sh` |

### Overview
The screen gaps are view state and layout, so each one lands in the crate with a test that fails without it and re-recorded goldens. The data gaps belong to the capture world, not the crate: a `world=mockup` scenario key serves payloads built from the crate's own golden mockup builders, re-timed against the fixture evening. The faded look comes from thin strokes, so the renderer draws plain text in JetBrains Mono Medium and box lines three pixels thick.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] Problem statement clear and scope documented: `spec.md` holds REQ-001 to REQ-009
- [x] Success criteria measurable: SC-001 and SC-002 each name a check
- [x] Dependencies identified: the four approved mockups and the capture kit

### Definition of Done
- [x] All acceptance criteria met
- [x] The crate gate passes with at least 1,251 tests plus the new ones
- [x] Both capture sets retaken and published, and the pairs page republished
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
The crate's existing view-state and layout split, plus the capture kit's scenario keys.

### Key Components
- **Chat layout** (`src/layout/chat.rs`, `src/components/composer.rs`): the card stands directly above the notice row, and `chat_composer_ruled` drops the rule while the card holds the keys.
- **Header** (`src/components/header.rs`): the `Updated` age falls back to the status read.
- **Tabs** (`src/update/tabs.rs`, `src/update/mod.rs`): a panel walk previews without a tab, and `open_shown_tab` gives the tab when the page takes the keys.
- **Bots panel** (`src/screens/bot_panel.rs`, `src/state/mod.rs`): quiet groups open while the panel fits, with `panel_open` and `panel_folded` holding the operator's choice.
- **Capture kit**: `capture.sh` serves `world=<prefix>` payloads and fills `@day+N@HH:MM` tokens, `build-mockup-world.py` writes `payloads/mockup-*.json`, and `render_wide.py` draws the Medium face.

### Data Flow
`build-mockup-world.py` writes payloads, `capture.sh` serves them to the release binary inside tmux, the renderer turns each frame into a PNG, and `publish-sheet.py` writes the index tables and contact sheet.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| Crate goldens (`tests/golden/*.txt`) | Pin every drawn cell | re-record through `BOTS_GOLDEN_WRITE=1` | Crate gate |
| `design/mockups.md`, `design/chat-mockups.md` | Show the drawn frames | re-render from the goldens | Crate gate |
| The crate's `tests/fixtures/payloads` | Shared test data | keep unchanged | Crate gate |
| Published shots and `index.md` | The screen's proof | retake and publish | `retake.sh` |
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`: baseline, screen fixes, capture world, renderer, retake and publish, pairs page, verification.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | Header age fallback, panel fold default | `cargo test` |
| Integration | Pinned card above the notice, panel walk without tabs | `cargo test` |
| Snapshot | Every re-recorded frame | crate goldens |
| Visual | Shots 130 to 133 against the four mockups | `capture.sh`, the pairs page |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| The four approved mockups in `013-review-redesign-build/scratch/mockup-frames.md` | Internal | Green | No reference to match |
| tmux, Pillow and the JetBrains Mono fonts | External | Green | No capture or render |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: a crate gate failure that three fixes do not clear, or a retaken set that drifts further from the mockups.
- **Procedure**: the crate change is one commit and the kit, shots and docs another, so `git revert <sha>` undoes either. The old renderer is kept in the session scratchpad.
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Screen ──► Capture world ──► Renderer ──► Retake ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup (T001) | Worktree 787 | Every change |
| Implementation (T002-T008) | Setup | Verification |
| Verification (T009-T010) | Every implementation task | Merge |
<!-- /ANCHOR:phase-deps -->
