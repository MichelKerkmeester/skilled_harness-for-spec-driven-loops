---
title: "Implementation Plan: Read a Claude session whose tool results arrive in the middle of a message, and mark a call that has no result"
description: "Join the lines of one Claude message in the reader, and let the projection keep a call without a result."
trigger_phrases:
  - "split message and missing results plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Read a Claude session whose tool results arrive in the middle of a message, and mark a call that has no result

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | JavaScript modules and TypeScript |
| **Framework** | None |
| **Storage** | Claude Code session files, read only |
| **Testing** | `node --test` and Vitest |

### Overview
The Claude reader joins all lines of one message id. The shared projection and the history core accept a call without a result. A survey over every stored session proves the effect.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] The cause is reproduced on a stored session
- [x] The two suites pass before the change

### Definition of Done
- [x] All acceptance criteria met
- [x] The reader suite prints `pass 81` and the history suite prints `141 passed`
- [x] Docs updated (spec/plan/tasks and both READMEs)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Reader, projection, core

### Key Components
- **`claude.mjs`**: turns session lines into neutral records.
- **`project.mjs`**: pairs results with calls.
- **`history.ts`**: builds the public history items.

### Data Flow
Session file to neutral records, to paired entries, to history items.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup reproduces the refusal on a stored session. Implementation changes the reader, the projection and the history core. Verification runs both suites and the survey. Follow the ordered tasks in `tasks.md`.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | Reader and projection | `node --test`, prints `pass 81` |
| Unit | History core | `npm test` in the history folder, prints `141 passed` |
| Survey | All stored Claude sessions | `all.mjs`, prints `ok: 889` after |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| None | - | Green | - |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: a session that read before is refused, or turns are joined wrongly.
- **Procedure**: revert the code commit of this phase. No stored data changes.
<!-- /ANCHOR:rollback -->

---

