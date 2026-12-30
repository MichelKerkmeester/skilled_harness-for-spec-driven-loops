---
title: "Implementation Plan: Phase 2: operator-messages"
description: "Carry the messages the operator typed after the first one to every later session."
trigger_phrases:
  - "operator messages plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 2: operator-messages

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Node.js CommonJS for the handover, TypeScript for the history engine and spec-kit hooks |
| **Framework** | None |
| **Storage** | Handoff note frontmatter and the existing hook state files |
| **Testing** | `node:test` for the handover, Vitest for the history engine and spec-kit hooks |

### Overview
Carry the messages the operator typed after the first one to every later session. About 180 source lines, in one commit.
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
- [ ] The handover suite report 0 failures against a baseline taken before the first edit
- [ ] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Extend existing paths. No new module, command, switch or dependency.

### Key Components
- **Collection** (`.skilled/hooks/session-handover/lib/relaunch-core.cjs:1664`): the reader that finds the first user turn also returns the later ones. Turns that start with the seed tag, an interrupt mark, a `/goal` start or any `<tag` wrapper are left out. In the first session, the first message stays in `operator_instruction` only.
- **Storage**: a new frontmatter field `operator_messages`, one JSON line holding `dropped` and a list of `at` and `text`. `prepare` owns it, as it owns `operator_instruction`.
- **Print** (`.skilled/hooks/session-handover/bin/session-handover.cjs:399`): a second fenced block after the first instruction, with a fresh token.

### Data Flow
The next session receives what the operator said, with old tasks marked as handled.
<!-- /ANCHOR:architecture -->

---



---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`: baseline, change, then verification.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit and integration | handover suite | `node --test` or Vitest, on the server |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

None outside the repository.
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: a requirement fails in live use.
- **Procedure**: revert this phase's one commit.
<!-- /ANCHOR:rollback -->

---


---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | None | Implementation |
| Implementation | Setup | Verification |
| Verification | Implementation | Close |
<!-- /ANCHOR:phase-deps -->

---

