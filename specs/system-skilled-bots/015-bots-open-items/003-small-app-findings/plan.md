---
title: "Implementation Plan: Small app findings"
description: "Each finding first becomes a test. What is red gets repaired where it is drawn. What is green stays as a guard."
trigger_phrases:
  - "small app findings plan"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Small app findings

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Rust with ratatui |
| **Framework** | The terminal app of the bots. No new crate |
| **Storage** | None |
| **Testing** | cargo test |

### Overview
Each finding first becomes a test. What is red gets repaired where it is drawn. What is green stays as a guard.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] Problem statement clear and scope documented
- [x] Success criteria measurable
- [x] Dependencies identified
- [x] The operator approved the build of this phase

### Definition of Done
- [x] All acceptance criteria met Evidence: every row of the criteria and every goal box stands proven.
- [x] `.skilled/bin/heavy-run run -- cargo test` in the app prints no failed test Evidence: the job "Bots terminal screen crate" of GitHub run 52014112671 passed.
- [x] Docs updated (spec/plan/tasks) Evidence: spec, plan, tasks and summary carry the closing state of 2026-12-27.
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Tests first, then small repairs in place.

### Key Components
- **`small_findings.rs`**: new, because no suite names these six

### Data Flow
A stored conversation, one frame at a named size, then a check of the rows.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup writes six tests. Implementation repairs the red ones. Verification runs the suite of the app.

Follow the ordered tasks in `tasks.md`. It owns the checkboxes and the task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Frame | Six findings at the size where they were seen | cargo test |
| Golden | All other frames | cargo test |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| Rust on this Mac | Internal | Green | The Linux container builds it |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A page looks worse than before
- **Procedure**: Revert the one commit
<!-- /ANCHOR:rollback -->
