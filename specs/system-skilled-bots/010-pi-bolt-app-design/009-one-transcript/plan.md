---
title: "Implementation Plan: Phase 9: one-transcript"
description: "How phase 9 is built and proven."
trigger_phrases:
  - "one transcript plan"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 9: one-transcript

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY
### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Rust for the app, TypeScript for the runtime |
| **Framework** | ratatui 0.30 with crossterm 0.29, Node |
| **Storage** | The files of today. No new stored field |
| **Testing** | cargo test with approved frames, vitest |

### Overview

One read command gives the steps of a finished run. The conversation keeps a list of rows with a stable identity, and a running and a finished run use the same rows. The place of a run comes from the message that carries its run id.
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
- [ ] `cargo test` and `cargo clippy --all-targets -- -D warnings` in `.skilled/skills/system-skilled-bots/runtime/bots-tui` exit 0, and `npx vitest run` in `.skilled/skills/system-skilled-bots/runtime` prints no failed test
- [ ] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE
### Pattern

State, layout and components apart, as the app is built today

### Key Components

- **Read command**: a finished run as the records the live view already reads
- **Transcript**: one ordered list for messages, thoughts, steps and answers
- **Wordings**: one sentence for cut text, one for rows above, one for work that was not kept

### Data Flow

Message with run id, run record, steps file, read command, transcript rows, page.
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
| Unit | Read command and transcript | cargo test, vitest |
| Integration | The page at 120 by 40 and at 80 by 24 | Approved frames in `.skilled/skills/system-skilled-bots/runtime/bots-tui/tests` |
| Manual | The running app with the stand-in and invented bots | tmux and the harness of phase 6 |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| Phase 8 | Internal | Yellow | This phase builds on its result and waits |
| Run folders are pruned past 200 per bot | Internal | Green | The line about work that was not kept |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A test of today fails and the cause is this phase, or the operator rejects the result
- **Procedure**: Revert the commits of this phase on the branch. Main does not change before the operator chooses to land it.
<!-- /ANCHOR:rollback -->
