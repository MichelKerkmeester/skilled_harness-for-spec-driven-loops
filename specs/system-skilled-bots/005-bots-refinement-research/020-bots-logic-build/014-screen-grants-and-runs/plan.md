---
title: "Implementation Plan: Phase 14: screen-grants-and-runs"
description: "Adds a grant revoke and a run-detail view to the one-screen palette and folds expired questions into one group."
trigger_phrases:
  - "screen grants and runs plan"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 14: screen-grants-and-runs

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Rust 2021, ratatui |
| **Framework** | The bots-tui state, update and screens split |
| **Storage** | None |
| **Testing** | cargo test: panes, golden, render_keys |

### Overview
Two palette commands call existing CLI verbs through the crate's Remote path, and a run-detail view draws the run JSON. Expired questions fold into one group. Goldens are re-recorded only after an eye review.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] 019's screen phases are Complete in this worktree's base
- [ ] The crate baseline is recorded in goal.md

### Definition of Done
- [ ] Every acceptance row is Met
- [ ] `cargo test --locked` prints no FAILED line and clippy exits 0
- [ ] Changed frames reviewed by eye before they are accepted
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Palette command plus overlay view

### Key Components
- **The palette**: Lists the two new commands
- **The run-detail view**: Draws one run's JSON

### Data Flow
The palette command calls bots grants list or runs show with --json, the reducer stores the payload, and the view draws it; revoke calls bots grants revoke and refreshes.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup records the crate baseline on the redesign's base. Implementation adds the revoke command, the run-detail view and the folded group, each test-first. Verification re-records frames after review and runs the crate suite and clippy.

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | Payload parse; fold state | cargo test --lib |
| Integration | Key flows and frames | cargo test panes, golden, render_keys |
| Manual | Eye review of changed frames | Frame diff |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| 019 screen phases Complete | Internal | Red until they land | The build waits on the gate item |
| 010 merged | Internal | Yellow until merged | No run JSON contract |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A frame changes outside the three features, or revoke acts without a confirm.
- **Procedure**: Revert the phase merge commit.
<!-- /ANCHOR:rollback -->
