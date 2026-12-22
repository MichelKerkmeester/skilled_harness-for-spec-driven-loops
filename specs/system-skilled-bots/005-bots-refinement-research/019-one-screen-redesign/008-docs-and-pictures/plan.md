---
title: "Implementation Plan: Phase 8: docs-and-pictures"
description: "Rewrites the docs for the one screen, retakes every picture headless and regenerates the mockup frames through the guard."
trigger_phrases:
  - "docs and pictures plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 8: docs-and-pictures

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Markdown, HTML, PNG |
| **Framework** | The capture harness and `write-frames.sh` |
| **Storage** | None |
| **Testing** | `design_md`, `validate_document.py`, the contact sheet count |

### Overview
Docs are rewritten first so `design_md` passes; then the pictures are retaken headless from the fixture world, the contact sheet and index are rebuilt, the frames are regenerated through the guard, and the before and after page is written.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] 002 to 007 landed. Evidence: phases 002 to 007 read Complete.
- [x] The capture harness copied into `scratch/capture/`. Evidence: `scratch/capture/` exists.

### Definition of Done
- [x] Every acceptance row is Met. Evidence: every row in `acceptance-criteria.md` reads Met.
- [x] `design_md` passes and the doc validator reports 0 failures. Evidence: goal log row `Built`: `design_md` 3 passed, and it passed again in the 2026-12-21 crate suite.
- [x] Every picture retaken with `--no-window`. Evidence: goal log row `Built`: 125 desktop and 16 phone captures with `--no-window`, exit 0.
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Docs held to code by tests.

### Key Components
- **DESIGN.md and `design_md`**: The test fails when the doc and the sheet disagree.
- **Capture harness**: Headless only, `--no-window`, fixture world.
- **`write-frames.sh`**: Regenerates the frames behind the 10-frame guard.

### Data Flow
The built screen draws the fixture world into the harness's headless terminal, the harness writes PNGs, and the contact sheet and index list them.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

This packet fixes no reported finding, so the addendum lists the surfaces that read what this phase changes.

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `tests/design_md.rs` | Reads DESIGN.md | update | `cargo test --locked --test design_md` |
| Packet mockup copies | Byte copies of the design frames | regenerate | CI diff of the pair |
<!-- /ANCHOR:affected-surfaces -->


---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup copies the capture harness and records the picture counts. Implementation rewrites the docs, retakes the pictures headless, regenerates the frames and writes the before and after page. Verification runs `design_md`, the doc validator and the count checks.

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | `design_md` drift test | cargo test |
| Integration | Doc validator on each changed file | validate_document.py |
| Manual | Eye review of every picture | The contact sheet |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| The capture harness | Internal | Green | No pictures |
| 007-cli-commands | Internal | Yellow until 007 lands | Docs would name verbs that move |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A doc names a key or verb the screen does not have.
- **Procedure**: Revert the phase commit; the pictures and docs go back to the tabbed screen's.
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
| Setup | 007 landed | Implementation |
| Implementation | Setup | Verification |
| Verification | Implementation | Parent close |
<!-- /ANCHOR:phase-deps -->

---
