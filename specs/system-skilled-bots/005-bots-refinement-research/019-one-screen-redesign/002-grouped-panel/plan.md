---
title: "Implementation Plan: Phase 2: grouped-panel"
description: "Draws the grouped bots panel and the header line, and adds the two safeguards that protect the light theme and the approved mockups before any frame changes."
trigger_phrases:
  - "grouped panel plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 2: grouped-panel

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Rust 2021, ratatui |
| **Framework** | The crate's state, update and screens split; the sheet owns every ink and glyph |
| **Storage** | None |
| **Testing** | cargo test: unit, panes, golden, gallery, architecture |

### Overview
The light snapshot and the frame-writer guard land first. Then `attention::rank` grows to six groups, `bot_panel` draws them from `BoardPayload` with folds, the header line replaces the strip, and the sheet gains the reverse-video selected name for the tiers that cannot paint a band.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] 001's handoff row is met
- [ ] The light snapshot is recorded from main before the first code change

### Definition of Done
- [ ] Every acceptance row is Met
- [ ] `cargo test --locked --no-fail-fast` reports 0 failed and clippy exits 0
- [ ] Changed frames reviewed by eye against the approved one-screen mockup before `BOTS_FRAMES_ACCEPT=1`
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Pure state reducer plus stateless components, ranked by one attention function.

### Key Components
- **`state/attention.rs`**: One rank function for every place that orders bots: panel, header counts and Alt+N.
- **`screens/bot_panel.rs`**: Groups, folds and the scroll window; named to avoid the existing `components/panel.rs`.
- **`components/header.rs`**: The slim header line with the read age and the listener flag.
- **`style/sheet.rs`**: The `row_picked` tiers: band and bold at truecolor and 256, reverse video at 16 and mono.

### Data Flow
`update/reads.rs` fetches `bots list --json`, the reducer stores `BoardPayload`, `attention::rank` orders it, and `bot_panel` draws the groups with the selection keyed on bot id.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

This packet fixes no reported finding, so the addendum lists the surfaces that read what this phase changes.

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `tests/golden/lists.txt` size sweep | Draws the shell at every size | re-record | `cargo test --locked --test golden` |
| Light boxed look, `compact_column` | Light sheet's own column | held by the snapshot | `golden_light` |
| `design/mockups.md` and the packet copy | Byte copy of the approved design | guarded | `write-frames.sh` refusal output |
| Alt+N order | Reads `attention::rank` | update | `cargo test --locked --test render_keys -- alt_n` |
<!-- /ANCHOR:affected-surfaces -->


---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup records the light snapshot from main and adds the frame-writer guard. Implementation grows the rank to six groups, draws the panel and the header line, and sets the selection tiers. Verification re-records goldens after an eye review and runs the whole suite.

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | `attention::rank` six groups and precedence; selection follows id | cargo test --lib |
| Integration | Panel frames per tier and size; header counts; click map | tests/panes, tests/golden |
| Manual | Eye review of every changed frame against the approved mockup | Frame diff in the terminal |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| 001-runtime-reads | Internal | Yellow until 001 lands | No board payload to draw |
| cargo toolchain | External | Green | No check can run |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A light frame changes inks or box structure, or the suite fails.
- **Procedure**: Revert the phase commit; the light snapshot and the guard can stay, as they only add checks.
<!-- /ANCHOR:rollback -->

---


---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | 001 landed | Implementation |
| Implementation | Light snapshot recorded | Verification |
| Verification | Implementation | 003-bot-page-timeline |
<!-- /ANCHOR:phase-deps -->

---
