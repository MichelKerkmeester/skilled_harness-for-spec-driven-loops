---
title: "Implementation Plan: Phase 3: question-destination-intent"
description: "Require a question that asks where the work goes before a question-tool answer binds or skips, in bindQuestionToolAnswer in spec-gate-core.mjs, proven by non-placement and real-wording tests."
trigger_phrases:
  - "question destination intent plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 3: question-destination-intent

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | JavaScript ES modules on Node.js |
| **Framework** | None |
| **Storage** | Gate state JSON files under the session state directory |
| **Testing** | `node --test` |

### Overview
Add one helper that says whether a question asks where the work goes, and call it in `bindQuestionToolAnswer` after the existing shape checks and before the bind or skip write. Non-placement questions prove the state stays unchanged, and a table of real recorded Gate 3 wordings proves real menus still bind.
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
- [x] `node --test .skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs` prints `fail 0`
- [x] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Single guard on an existing branch.

### Key Components
- **Destination-intent helper in `spec-gate-core.mjs`**: Answers whether the header plus question asks where the work, change or documentation goes. Without it, any mention of a folder counts as the Gate 3 question.

### Data Flow
A runtime reader builds `header: question` and the answer through `pair()`, then calls `bindQuestionToolAnswer`. The binder runs its spec-topic, state, path and menu-shape checks, then the destination check, and writes the bind or skip only when every check passes.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `bindQuestionToolAnswer` | Binds or skips from a question-tool answer | update | New tests in `spec-gate-core.test.mjs` |
| `question-tool-answers.mjs` readers | Build `header: question` through `pair()` | unchanged, not a consumer | `rg -n "pair\(" question-tool-answers.mjs` |
| Runtime post-tool adapters | Call the readers and the binder | unchanged | Existing reader tests |

Required inventories:
- Same-class producers: `bindQuestionToolAnswer` is the only bind from a question-tool answer.
- Consumers of changed symbols: the new helper is module-private.
- Matrix axes: question form (where, which/what bare, which/what with verb, Gate 3 marker, header only), answer form (lettered path, skip), placement or not.
- Algorithm invariant: no bind or skip is written for a question that does not ask where the work goes.
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`. Setup records the baseline, Implementation adds the helper and the check, Verification runs the suite and the reproduction.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | `bindQuestionToolAnswer` with placement and non-placement questions | `node --test` |
| Integration | Reader `pair()` output into the binder | `node --test` |
| Manual | The reproduction script | `node` |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| Node.js test runner | Internal | Green | No proof of the change |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: a real Gate 3 menu answer stops binding on a runtime.
- **Procedure**: revert this child's commit on the worktree branch.
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | Child 002 committed | Implementation |
| Implementation | Setup | Verification |
| Verification | Implementation | Child 004 |
<!-- /ANCHOR:phase-deps -->
