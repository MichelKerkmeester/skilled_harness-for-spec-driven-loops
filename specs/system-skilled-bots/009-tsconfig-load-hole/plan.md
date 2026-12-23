---
title: "Implementation Plan: Load bots code without the settings of the target repository, and keep the reason of a refused start in the run record"
description: "Name the own tsconfig before every tsx load, keep the cleaned reason of a refused start and add one kill rule to the shared dispatch preflight."
trigger_phrases:
  - "tsconfig load hole plan"
importance_tier: "normal"
contextType: "general"
---
# Implementation Plan: Load bots code without the settings of the target repository, and keep the reason of a refused start in the run record

<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript, Node.js and shell |
| **Framework** | None |
| **Storage** | The bot run record |
| **Testing** | Vitest and `node --test` |

### Overview
Every tsx load names the tsconfig of its own runtime. The runner keeps one cleaned line of the builder error. A new rule in the shared dispatch preflight refuses a kill by pattern.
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
- [ ] The whole test gate of the worktree passes
- [x] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Shared guard helpers

### Key Components
- **`runtime-bootstrap.cjs` and `tsx-loader.mjs`**: pass the tsconfig to tsx and leave a value the user set in place afterwards.
- **`commandInvalidDetail` in `runner.ts`**: cleans and cuts the builder text.
- **`process-kill-pattern.mjs`**: parses a command and names why a kill reaches too far.

### Data Flow
The preflight of each runtime calls the shared rule core. The core returns a blocking verdict and the adapter denies the call.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| tsx entry points | Load TypeScript in the current folder | update | Source checks in the tsx tests |
| Hooks of the five runtimes | Load no tsx themselves | not a consumer | Read in the source by the study |
| Git `pre-commit` hook | Starts `repair-derived.cjs` | covered by the script repair | Spec-kit tsx test |
| Run record `exit.detail` | Holds the reason of some failures | update | `runner.vitest.ts` |
| Dispatch preflights | Deny on a `block` verdict | update Pi, others unchanged | `process-kill-pattern.test.mjs` |
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup studies the entry points and writes the patch. Implementation makes the three repairs. Verification runs the test files of the changed parts and leaves the whole gate to the lead. `tasks.md` owns the ordered work.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | Kill rule, builder text | `node --test`, Vitest |
| Integration | tsx entry points in a planted repository | Vitest, `node --test` |
| Manual | Not planned | - |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| None new | - | Green | - |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A tool no longer loads or the kill rule refuses a safe command that work depends on.
- **Procedure**: Revert the commit of the affected repair. The preflight can also be switched off with `SYSTEM_DISPATCH_GUARD_DISABLED`.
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
| Verification | Implementation | Close |
<!-- /ANCHOR:phase-deps -->

---

<!-- ANCHOR:effort -->
## L2: EFFORT ESTIMATION

| Phase | Complexity | Estimated Effort |
|-------|------------|------------------|
| Setup | Med | Done |
| Implementation | Med | Done |
| Verification | Low | The whole gate, commit and merge are left for the lead |
<!-- /ANCHOR:effort -->

---

<!-- ANCHOR:enhanced-rollback -->
## L2: ENHANCED ROLLBACK

### Pre-deployment Checklist
- [ ] Whole test gate passed

### Rollback Procedure
1. Revert the commit of the affected repair.
2. Run the test file of that repair.

### Data Reversal
- **Has data migrations?** No
- **Reversal procedure**: N/A
<!-- /ANCHOR:enhanced-rollback -->
