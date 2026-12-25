---
title: "Implementation Plan: Phase 16: linux-servers"
description: "How phase 16 is built and proven."
trigger_phrases:
  - "linux servers plan"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 16: linux-servers

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY
### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Rust for the app |
| **Framework** | ratatui 0.30 with crossterm 0.29 |
| **Storage** | The files of today. No new stored field |
| **Testing** | cargo test with approved frames, vitest |

### Overview

A Linux container runs the branch as a plain user. Each failure is traced, then repaired in the program or in the test helper that assumed a Mac.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES
### Definition of Ready

- [x] Problem statement clear and scope documented
- [x] Success criteria measurable
- [x] Dependencies identified

### Definition of Done

- [x] All acceptance criteria met
- [x] `cargo test` and `cargo clippy --all-targets -- -D warnings` in `.skilled/skills/system-skilled-bots/runtime/bots-tui` exit 0, and `npx vitest run` in `.skilled/skills/system-skilled-bots/runtime` prints no failed test
- [x] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE
### Pattern

State, layout and components apart, as the app is built today

### Key Components

- **`enqueueChannel`**: gives entries of one millisecond a place
- **`host-support.ts`**: the job folder, the disabled labels and the property list tool of each system
- **`launchctl-intercept.cjs`**: answers for `systemctl` and `loginctl` too
- **`build-linux`**: the static build in the release workflow

### Data Flow

Branch, container, suite, cause, repair, suite.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup records the numbers of both suites and reads the code named in `spec.md`. Implementation follows the order of the tasks, each with its test. Verification runs both suites, looks at the screens and fills the criteria.

Follow the ordered tasks in `tasks.md`. It owns the task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | Order of the queue, targets of the download | vitest |
| Integration | Both suites on Linux and macOS | Docker and `scratch/linux.sh` |
| Manual | The download at a terminal on Linux | Scenario BOT-182 |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| Phase 15 | Internal | Green | Its commits are the base |
| Docker | External | Green | Without it only CI shows Linux |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A test of today fails and the cause is this phase, or the operator rejects the result
- **Procedure**: Revert the commits of this phase on the branch. Main does not change before the operator chooses to land it.
<!-- /ANCHOR:rollback -->
