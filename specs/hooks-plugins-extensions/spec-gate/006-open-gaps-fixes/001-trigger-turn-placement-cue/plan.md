---
title: "Implementation Plan: Phase 1: trigger-turn-placement-cue"
description: "Require a placement cue tied to the quoted path before the trigger turn self-binds, in classifyIntent in spec-gate-core.mjs. Prove it with a pasted-report test that stays open and cue tests that bind."
trigger_phrases:
  - "trigger turn placement cue plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 1: trigger-turn-placement-cue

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
Add one helper that says whether the quoted path carries a placement cue, and require it in the trigger-turn self-bind branch of `classifyIntent`. The count and validation checks stay. A pasted-report test proves the gate stays open, and the existing self-bind tests prove the cue forms still bind.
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
- **Placement-cue helper in `spec-gate-core.mjs`**: Answers whether the first quoted path has a destination phrase directly before it or closes the prompt after a comma. Without it, cardinality is the only intent signal.

### Data Flow
The adapter passes the prompt to `classifyIntent`. When the classifier opens Gate 3, the self-bind branch extracts the first path, checks the cue, then the folder count, then validation, and binds only when all three pass. Otherwise it falls through to the worktree binding and the question.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `classifyIntent` self-bind branch | Binds on the trigger turn | update | New tests in `spec-gate-core.test.mjs` |
| `extractSpecFolderCandidate`, `countFolderReferences` | Extract and count paths | unchanged | Existing tests stay green |
| Runtime classify adapters | Pass the prompt to `classifyIntent` | not a consumer of the helper | `rg -n "classifyIntent" .skilled/skills/system-spec-kit/runtime/hooks` |

Required inventories:
- Same-class producers: the self-bind branch is the only trigger-turn bind from prompt text. `extractTypedRebindPath` serves rebinds after the gate opened and stays as it is.
- Consumers of changed symbols: the new helper is module-private.
- Matrix axes: cue present or absent, one folder or two, folder exists or not, path form (spec path or bare `NNN-name`).
- Algorithm invariant: binding needs a cue, one folder and a valid existing folder. Removing any one leaves the gate open.
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`. Setup reads the branch and records the baseline, Implementation adds the helper and the guard, Verification runs the suite and the reproduction.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | `classifyIntent` with report, cue and control prompts | `node --test` |
| Integration | Trigger turn then `evaluateMutation` Write allow | `node --test` |
| Manual | The reproduction script prints `open` | `node` |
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

- **Trigger**: an operator prompt with a clear placement choice stops binding on its own turn.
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
| Setup | None | Implementation |
| Implementation | Setup | Verification |
| Verification | Implementation | Child 002 |
<!-- /ANCHOR:phase-deps -->
