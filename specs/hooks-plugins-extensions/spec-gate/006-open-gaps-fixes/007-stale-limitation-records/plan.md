---
title: "Implementation Plan: Phase 7: stale-limitation-records"
description: "Correct five Known Limitations entries in spec-gate packets 002 and 004 so each one matches the code and test runs at the merge commit, naming the child that resolved it and what still holds."
trigger_phrases:
  - "stale limitation records plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 7: stale-limitation-records

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Markdown spec documents |
| **Framework** | system-spec-kit |
| **Storage** | None |
| **Testing** | `vitest` for the two registration tests, `validate.sh --strict` for the edited packets |

### Overview
Rerun the two registration tests and rewrite packet 002 limitation 12 with their current counts. Mark packet 002 limitations 5, 8 and 13 and packet 004 limitation 1 resolved, each naming the child of this packet that resolved it and what still holds. Each original sentence keeps its meaning, so the record of what was true at the time survives.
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
- [ ] Both registration tests pass on the final branch
- [ ] `validate.sh --strict` passes on packets 002, 004 and this child
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Append a resolution to each stale entry instead of deleting it.

### Key Components
- **Packet 002 Known Limitations**: entries 5 (gap 2), 8 (gap 7), 12 (gap 8) and 13 (gap 4).
- **Packet 004 Known Limitations**: entry 1 (gap 6).

### Data Flow
Each entry gets a sentence that names the resolving child and its commit, then the residual that still holds, such as Cursor, Devin and DSH being out of scope or native Windows realpath behavior being untested.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `002-spec-gate-ask-reduction/implementation-summary.md` | Records limitations 5, 8, 12 and 13 | update | `validate.sh --strict` on packet 002 |
| `004-agent-report-prompt-filter/implementation-summary.md` | Records limitation 1 | update | `validate.sh --strict` on packet 004 |

Required inventories:
- Same-class producers: N/A, documentation only.
- Consumers of changed symbols: none.
- Matrix axes: N/A.
- Algorithm invariant: no limitation in packets 002 or 004 contradicts a run on the final branch.
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`. Setup reruns the two tests, Implementation edits the entries, Verification validates the packets.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | `hook-registration-sync.vitest.ts` | `vitest` |
| Unit | `settings-driven-invocation-parity.vitest.ts` | `vitest` |
| Manual | Edited packets | `validate.sh --strict` |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| Children 002 to 006 committed | Internal | Green | A correction would point at work that did not land |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: a corrected entry names a child whose commit was reverted.
- **Procedure**: revert this child's commit, which restores the entries as they were.
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | Children 002 to 006 committed | Implementation |
| Implementation | Setup | Verification |
| Verification | Implementation | Packet merge |
<!-- /ANCHOR:phase-deps -->
