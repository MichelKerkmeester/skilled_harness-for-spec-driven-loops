---
title: "Implementation Plan: Phase 4: detection-attempt-flag"
description: "Run candidate-packet detection once per open gate, independent of the delivery marker, in evaluateMutation in spec-gate-core.mjs, proven by a classify-deferral test that auto-binds."
trigger_phrases:
  - "detection attempt flag plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 4: detection-attempt-flag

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
Add a `detectionAttemptedForAskedAtMs` field and let the detection branch run when the notice is undelivered or the field does not match the current `askedAtMs`. Write the field on every attempt. A `classify-deferral` test proves auto-bind, and a no-candidate test proves detection runs once.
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
- [ ] `node --test .skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs` prints `fail 0`
- [ ] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Single guard on an existing branch.

### Key Components
- **Detection attempt field in the gate state**: records which open gate detection already ran for. Without it, the delivery marker is the only bound on detection, and the deferral runtimes set it before the first write.

### Data Flow
The classify turn opens the gate with `askedAtMs`, and a no-dialog adapter records the deferral marker. The first non-bash mutation sees the attempt field unset for that `askedAtMs`, runs detection, writes the field, and binds when one packet qualifies. Later mutations skip detection.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `evaluateMutation` detection branch | Auto-binds the one changed packet | update | New tests in `spec-gate-core.test.mjs` |
| `recordGate3NoticeDelivered` | Sets the delivery marker | unchanged | Deferral test asserts the count |
| OpenCode, Vibe and Pi classify adapters | Record `classify-deferral` | unchanged | `rg -n classify-deferral` |

Required inventories:
- Same-class producers: `detectCandidatePacket` has one caller, the detection branch.
- Consumers of changed symbols: the new helper is module-private.
- Matrix axes: delivery marker set or not, candidate present or not, attempt field matching the current `askedAtMs` or not.
- Algorithm invariant: detection runs at most once per open gate, and at least once on the first eligible non-bash mutation.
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
| Unit | Detection branch with and without the deferral marker | `node --test` |
| Integration | Linked worktree fixture with one changed packet | `node --test` |
| Manual | The deferral test against the pre-change core | `node --test` |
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

- **Trigger**: a write in a worktree binds a packet the session did not work in, or detection runs on every write.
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
| Setup | Children 002 and 003 committed | Implementation |
| Implementation | Setup | Verification |
| Verification | Implementation | Child 005 |
<!-- /ANCHOR:phase-deps -->
