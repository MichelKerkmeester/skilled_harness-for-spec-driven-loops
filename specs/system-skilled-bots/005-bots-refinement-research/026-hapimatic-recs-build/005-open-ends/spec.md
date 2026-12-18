---
title: "Feature Specification: Phase 5: open-ends"
description: "The hapimatic build left four type errors in a deep-loop test, two review P2s and a budget overrun on record. This phase closes the three code items with failing-first tests and records the fourth as accepted."
trigger_phrases:
  - "open ends"
  - "phase 5 open ends"
  - "hapimatic open ends"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 5: open-ends

<!-- SPECKIT_LEVEL: 1 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 1 |
| **Priority** | P2 |
| **Status** | Complete |
| **Created** | 2026-12-18 |
| **Branch** | `worktrees/777-r026-005-open-ends` |
| **Parent Spec** | ../spec.md |
| **Phase** | 5 of 5 |
| **Predecessor** | 004-cost-pricing-model |
| **Successor** | None |
| **Handoff Criteria** | Deep-loop `typecheck:tests` exits 0, both P2 tests pass, and the bots and deep-loop gates pass on main after the merge |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 5** of the hapimatic recommendations build. Phases 1 to 4 shipped to main in `3be451e91b4`. This phase works the open ends they left.

**Scope Boundary**: the three code items and the doc records named in section 3. The worktree and state sweeps are operator housekeeping and change no tracked file.

**Dependencies**:
- Phases 1 to 4 merged into main.

**Deliverables**:
- One type fix, two behavior fixes with failing-first tests, and the records in 001, 002 and the parent decision record.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
Deep-loop `npm run typecheck:tests` exits 2 on main because one quota-recovery test passes items with a `pool` field the test's `PoolItem` type does not declare. The 002 review found that a prose reset line naming a past time before a future one yields no reset time at all. The 003 review found that chat search misses a one-space phrase when the message holds two spaces there.

### Purpose
Every deep-loop typecheck exits 0, a stated future reset time is used even when a past one comes first, and one space in the search matches a run of spaces.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ npm run typecheck:tests   (deep-loop runtime, on main 5b43f761b7c)
tests/unit/fanout-pool.vitest.ts(1691,33): error TS2353: Object literal may only specify known properties, and 'pool' does not exist in type 'PoolItem'.
tests/unit/fanout-pool.vitest.ts(1702,36): error TS2352: Conversion of type 'PoolItem' to type '{ pool: string; }' may be a mistake ...
tests/unit/fanout-pool.vitest.ts(1703,65): error TS2352: ...
tests/unit/fanout-pool.vitest.ts(1706,12): error TS2352: ...

$ npx vitest run tests/unit/executor-audit-provider-reset.vitest.ts   (new case, before the fix)
× skips a prose reset time already past and takes a later future one
AssertionError: expected null to be 1797523200000

$ cargo test --locked --test chat tx_16_a_single   (new case, before the fix)
assertion `left == right` failed: "release date" at the narrow width
  left: []
 right: [0]
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Declare the optional `pool` field on the fanout-pool test's `PoolItem` and drop the three casts.
- Make `proseResetMs` return the earliest-mentioned prose time that is still ahead.
- Fold each run of whitespace into one space in chat search, in the message text and the query alike.
- Record 001 T012's 13-line removal as accepted, tick 002 T016, and supersede ADR-002 and ADR-003.

### Out of Scope
- The per-row search highlight - it still marks only a match inside one drawn row, as it did after 003.
- Deleting keychain items, pending answer queues or the 679, 763 and 726 worktrees - each needs the operator's yes and touches no tracked file.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/system-deep-loop/runtime/tests/unit/fanout-pool.vitest.ts` | Modify | `PoolItem` gains `pool?: string` |
| `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts` | Modify | Earliest future prose reset time wins |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/executor-audit-provider-reset.vitest.ts` | Modify | Failing-first case |
| `.skilled/skills/system-deep-loop/runtime/feature-catalog/executor/executor-audit.md` | Modify | One sentence on several prose times |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat.rs` | Modify | Whitespace runs fold to one space |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/chat.rs` | Modify | Failing-first case |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

REQ ids run in one sequence across the P0 and P1 tables.

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-001 | Deep-loop test typecheck is clean | `npm run -s typecheck:tests` in the deep-loop runtime exits 0 |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-002 | A past prose reset time does not hide a later future one | `npx vitest run tests/unit/executor-audit-provider-reset.vitest.ts` prints 7 passed |
| REQ-003 | One space in a search matches a run of spaces, wrapped or not | `cargo test --locked --test chat` prints 222 passed, 0 failed |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: Deep-loop `typecheck` and `typecheck:tests` both exit 0.
- **SC-002**: The bots vitest, deep-loop vitest, cargo test, clippy and fmt gates pass on main after the merge.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | Phases 1 to 4 on main | Low | They merged in `3be451e91b4` |
| Risk | Folding spaces finds more hits than before | Low | A run of spaces still separates two words, pinned by the `releasedate` assert |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

- None.
<!-- /ANCHOR:questions -->

---
