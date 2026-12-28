---
title: "Implementation Plan: Phase 22: one-call-refresh"
description: "How phase 22 is built and proven."
trigger_phrases:
  - "one call refresh plan"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 22: one-call-refresh

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY
### Technical Context

| Aspect | Value |
|---|---|
| **Language/Stack** | Rust and Node |
| **Framework** | ratatui draws the screen |
| **Storage** | None |
| **Testing** | cargo test and vitest |

### Overview

`bots inbox --json --with` learns three more parts. The app then sends one call for each refresh and gives every part to the read it belongs to. The poll waits longer on a screen that nobody touches.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES
### Definition of Ready

- [x] Problem statement clear and scope documented
- [x] Success criteria measurable
- [x] Dependencies identified

### Definition of Done

- [ ] All acceptance criteria met
- [ ] `cargo test` in `app` and `npx vitest run` in `backend` print no failed test on macOS and Linux
- [ ] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE
### Pattern

One document with a part for each read

### Key Components

- **`refreshVerb`**: runs each named read in one process and stores its code and output
- **`read_refresh`**: sends the call and gives each part to its read
- **`merge_refresh`**: folds the due reads of a poll into one job

### Data Flow

The poll names the due reads. One process answers them. Each part lands with the generation it was asked at, so an old answer is dropped.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup measures the four processes. Implementation adds the parts, the merged read, the slower poll and the two repairs. Verification runs the four suites once from the final state and measures an open screen again.

Follow the ordered tasks in `tasks.md`. It owns the task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|---|---|---|
| Unit | Merge, poll times, words and indent | cargo test |
| Integration | The real command and the app on a stand-in command | vitest and the pty tests |
| Manual | Processor time of an open screen before and after | A pseudo terminal without a window |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|---|---|---|---|
| Phase 21 | Internal | Green | The pictures could not be compared |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A screen shows a wrong or missing read
- **Procedure**: Revert the commit of this phase and build the app again. The number of the contract stays the same, so either app works with either command.
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

| Phase | Depends On | Blocks |
|---|---|---|
| Setup | None | Implementation |
| Implementation | Setup | Verification |
| Verification | Implementation | None |
<!-- /ANCHOR:phase-deps -->
