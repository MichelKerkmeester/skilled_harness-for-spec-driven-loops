---
title: "Implementation Plan: Enforce the Loop row round cap for list and graph loops in the deep-loop runner"
description: "Add a per-unit attempt count to getStatus in loop.cjs so a list or graph loop stops capped at the round cap, report the highest attempt count as the round, and prove both with loop.test.cjs cases."
trigger_phrases:
  - "loop round cap plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Enforce the Loop row round cap for list and graph loops in the deep-loop runner

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Node.js CommonJS (`loop.cjs`) |
| **Framework** | None |
| **Storage** | Append-only `loop-state.jsonl` per packet |
| **Testing** | `node --test` (`tests/loop.test.cjs`) |

### Overview
`getStatus` in `loop.cjs` already scans each unit's work rows for the failure cap. This plan adds an attempt count from the same scan, stops a list or graph loop `capped` when an unverified unit reaches the round cap, and reports the highest attempt count as the round. New `loop.test.cjs` cases prove the stop, the precedence, cap 0 and the round, and each one fails when the check is reverted.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] Problem statement clear and scope documented (`spec.md` Measured Behavior shows three accepted attempts at cap 1)
- [x] Success criteria measurable (SC-001 and SC-002 name a command each)
- [x] Dependencies identified (`findLoopCap` already returns a cap for every shape)

### Definition of Done
- [ ] All acceptance criteria met
- [ ] `node --test tests/*.test.cjs` from the deep-loop scripts folder prints no failure beyond the baseline one at `tests/loop.test.cjs:2041`
- [ ] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Single function branch.

### Key Components
- **`getStatus` in `loop.cjs`**: counts work rows per unit for non-rotation shapes, adds the `capped` branch after the failure cap and before the blocked branch, and sets `round`.
- **`tests/loop.test.cjs`**: holds the new cases. No new file, module or option is added.

### Data Flow
`status`, `next` and `record` all call `getStatus` on the parsed state rows. A `capped` stop is already terminal for `assertRecordAllowed` and `collectReadyItems`, so the new branch needs no change in those readers.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `getStatus` (`loop.cjs`) | Decides stop, reason and round | update | New `loop.test.cjs` cases |
| `assertRecordAllowed` (`loop.cjs`) | Refuses record at `done`, `capped` and `no_progress` | unchanged | Record refusal case after capped |
| `collectReadyItems` (`loop.cjs`) | Offers nothing when stop is not `continue` | unchanged | Cap 0 case checks `next` offers no item |
| Row `round` readers (`completedRounds`, `latestUnitRow`, `roundFindings`) | Read `row.round` for rotation units only | not a consumer | `rg -n '\.round\b' loop.cjs` shows rotation-only use |
| `loop-contract.md`, `stop-values.md`, `loop-shapes.md` | Say the cap binds rotations only | update | `rg -n 'attempts without verifying'` over the three docs |

Required inventories:
- Same-class producers: `rg -n "stop = 'capped'" loop.cjs` shows the rotation branch is the only other producer.
- Consumers of changed symbols: `rg -n "'capped'" .skilled/skills/system-deep-loop` covers the record refusal and the run index.
- Matrix axes: shape (list, graph), cap (0, 1, 3), outcome (verify within cap, unverified at cap, failure cap also reached).
<!-- /ANCHOR:affected-surfaces -->


---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`. Setup captures the baseline suite run. Implementation changes `getStatus`, adds the test cases and updates the three docs. Verification reruns the suite, the Measured Behavior packet and the doc grep.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | `getStatus` stop, reason and round through the CLI | `node --test tests/loop.test.cjs` |
| Integration | Whole deep-loop scripts suite | `node --test tests/*.test.cjs` |
| Manual | The Measured Behavior packet from `spec.md` | `cap-demo.sh` in the session scratchpad |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| `findLoopCap` in `loop-patterns.cjs` | Internal | Green | No cap to read, so the change could not bind |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A list or graph loop stops `capped` while a unit still has attempts left, or a rotation loop's stop changes.
- **Procedure**: Revert the code commit with `git revert <sha>`. No state file changes shape, so existing packets read the same after the revert.
<!-- /ANCHOR:rollback -->

---


---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | None | Implementation |
| Implementation | Setup baseline | Verification |
| Verification | Implementation | Packet close |
<!-- /ANCHOR:phase-deps -->

---
