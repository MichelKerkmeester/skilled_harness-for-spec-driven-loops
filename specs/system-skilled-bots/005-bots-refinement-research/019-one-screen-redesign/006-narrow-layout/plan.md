---
title: "Implementation Plan: Phase 6: narrow-layout"
description: "Adds the stacked arrangement under 100 columns with explicit height rules, and rewrites the geometry tests at the new breakpoint."
trigger_phrases:
  - "narrow layout plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 6: narrow-layout

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Rust 2021, ratatui |
| **Framework** | `layout/frame.rs` split functions |
| **Storage** | None |
| **Testing** | cargo test: panes, golden size sweep, pty_smoke |

### Overview
`split_body` returns either a side-by-side or a stacked pair of rects from width and height, the draw and the click map both read it, and a page-expanded flag set by Enter and cleared by Esc moves rows between the two.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] 005 handoff row met

### Definition of Done
- [ ] Every acceptance row is Met
- [ ] `cargo test --locked --no-fail-fast` reports 0 failed and clippy exits 0
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
One split function shared by draw and hit-test.

### Key Components
- **`layout/frame.rs` `split_body`**: Side by side from 100 columns, stacked below, with the row rules.
- **`state/mod.rs` page-expanded flag**: Set by Enter on a stacked bot, cleared by Esc.

### Data Flow
Terminal size and the flag go into `split_body`; its rects feed `screens/mod.rs` and `update/mod.rs` click routing.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

This packet fixes no reported finding, so the addendum lists the surfaces that read what this phase changes.

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `tests/golden/lists.txt` size sweep | Draws every size | re-record | `cargo test --locked --test golden` |
| Light compact column | Light layout | held by `golden_light` | `cargo test --locked --test golden -- golden_light` |
<!-- /ANCHOR:affected-surfaces -->


---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup records the column and budget test names. Implementation adds the stacked split, the row rules and the shared hit-test. Verification rewrites the geometry tests, re-records after review and runs the whole suite.

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | `split_body` at 99, 100, 24x8, 80x24, 60x30 | cargo test --lib |
| Integration | Stacked frames, clicks, resize | tests/panes, tests/golden, tests/pty_smoke |
| Manual | 80x24 and 60x30 in a real terminal | The built screen |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| 005-remove-tabs-keymap | Internal | Yellow until 005 lands | No focus to move |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A size draws wrongly or a suite fails.
- **Procedure**: Revert the phase commit; the screen goes back to hiding the panel under 100 columns.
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
| Setup | 005 landed | Implementation |
| Implementation | Setup | Verification |
| Verification | Implementation | 007-cli-commands |
<!-- /ANCHOR:phase-deps -->

---
