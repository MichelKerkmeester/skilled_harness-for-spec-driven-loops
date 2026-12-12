---
title: "Implementation Plan: Phase 9: approval-narrowing"
description: "Binds approvals for action kinds with no later gate to their exact arguments and to one use."
trigger_phrases:
  - "approval narrowing plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 9: approval-narrowing

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript runtime |
| **Framework** | The needs-you item store, the answer seam and the approval ladder |
| **Storage** | Two new fields on needs-you items of ungated kinds, in the existing files |
| **Testing** | vitest with the existing answer and channel approval fixtures |

### Overview
When an ungated action asks, its item stores a digest of its arguments and a nonce. When the approved action runs, the ladder recomputes the digest, checks the nonce is unspent and spends it in the same write.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] 005 and 007 are merged
- [ ] The baseline vitest count is recorded in `goal.md`

### Definition of Done
- [ ] Every row of `acceptance-criteria.md` is Met
- [ ] `(cd $R && npx vitest run --no-coverage)` reports 0 failed and typecheck exits 0
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
A capability bound to approved arguments and spent once.

### Key Components
- **Ungated list**: One constant in `action-kind.ts`
- **Item fields**: `argsDigest` and `nonce`
- **Use-time check**: In the approval ladder, atomic with the use

### Data Flow
Action asks to item with digest and nonce to answer to use-time check to spend and run, or refuse.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

This packet fixes no reported finding, so the addendum lists the surfaces that read what this phase changes.

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| Channel approvals | Answer items from chat | unchanged for gated kinds | The channel approval suite prints 0 failed |
| Grants store | Holds standing grants | unchanged schema | The grants cases print 0 failed |
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup records the baseline and lists the ungated kinds. Implementation adds the list, the item fields, the use-time check and the surface refusal. Verification runs the new tests, the old answer tests and the whole suite.

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | Reuse, mismatch, surface, canonical JSON order | vitest |
| Regression | Existing answer and channel approval suites | vitest |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| 005 and 007 merged | Internal | Planned | The ungated list cannot be settled |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A gated kind's approval changes, or a valid approval is refused.
- **Procedure**: Revert with `git revert <sha>`; items without the new fields behave as today.
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | 005 and 007 merged | Implementation |
| Implementation | Setup baselines | Verification |
| Verification | Implementation | 010-credential-gateway |
<!-- /ANCHOR:phase-deps -->

---
