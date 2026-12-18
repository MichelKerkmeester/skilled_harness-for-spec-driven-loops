---
title: "Feature Specification: Phase 28: test-suite-slimming"
description: "Plan a first slimming pass over the bots test suite from the Astra test-architecture review: cut repeated process starts, stress loops and timing budgets from the default run while keeping the safety coverage."
trigger_phrases:
  - "test suite slimming"
  - "phase 28 test suite slimming"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 28: test-suite-slimming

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
| **Branch** | `worktrees/783-bots-test-suite-slimming` |
| **Parent Spec** | ../spec.md |
| **Phase** | 28 of 28 |
| **Predecessor** | 027-safety-layer-fixes |
| **Successor** | None |
| **Handoff Criteria** | Each finding taken is re-measured before and after, and the bots suite still passes in full |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 28** of the bots refinement research. It plans the slimming findings of the Astra review that phase 27 left out of its scope.

**Scope Boundary**: test files and test-only helpers under `.skilled/skills/system-skilled-bots/runtime/tests/` and the Vitest project config. No library code changes.

**Dependencies**:
- The review at `../027-safety-layer-fixes/review/astra-test-architecture.md`, which numbers the findings this packet cites.

**Deliverables**:
- A measured first pass over review findings 1, 2, 3, 7, 9 and 10, one commit per finding.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The default bots test run takes close to eight minutes, measured below. The Astra review traced much of that to a 50-round drain race, about nine seconds of deliberate lease busy-looping, performance budgets inside functional projects and repeated Git setup. Its savings figures are estimates: Astra did not run the suite.

### Purpose
Cut the default run's wall time by taking the review's highest-value findings one at a time, each kept only when a before-and-after measurement shows a saving and the safety coverage the review lists as essential still runs.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ cd .skilled/skills/system-skilled-bots/runtime && npm test   (main, 2026-12-18)
 Test Files  148 passed (148)
      Tests  3531 passed | 1 skipped (3532)
   Duration  465.05s (transform 8.29s, setup 0ms, import 35.10s, tests 2698.91s, environment 7ms)
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Reduce the drain race repetitions while keeping one synchronized competition (review finding 1).
- Replace the lease busy-loop durations with bounded contention (finding 2) and cut the default shared-lease load repetitions (finding 7).
- Move throughput budgets into an opt-in performance run (finding 3).
- Replace the gateway response delay with explicit synchronization (finding 9) and fold the sandbox start-report assertions into the existing cases (finding 10).

### Out of Scope
- Findings 6, 8 and 11 to 23 - lower value per the review's ranking; a later pass can take them once this one is measured.
- Library code under `runtime/lib/` - this packet changes how the suite tests, not what the runtime does.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/system-skilled-bots/runtime/tests/stress-support.ts` | Create | The `SKILLED_BOTS_STRESS=1` switch, `stressIt`, `stressDescribe` and `repetitions()` (findings 1, 3 and 7) |
| `.skilled/skills/system-skilled-bots/runtime/tests/race.vitest.ts` | Modify | Lower the default round count (finding 1) |
| `.skilled/skills/system-skilled-bots/runtime/package.json` | Modify | Add the `test:stress` script (finding 3) |
| `.skilled/skills/system-skilled-bots/runtime/vitest.config.ts` | Modify | Name the stress run in the header comment (finding 3) |
| `.skilled/skills/system-skilled-bots/runtime/tests/runner.vitest.ts` | Modify | Move the pre-dispatch budget to the stress run (finding 3) |
| `.skilled/skills/system-skilled-bots/runtime/tests/spend-window-timing.vitest.ts` | Modify | Run the CPU budget only in the stress run (finding 3) |
| `.skilled/skills/system-skilled-bots/runtime/tests/shared-lease.vitest.ts` | Modify | Move the p99 budget to the stress run (finding 3) and cut the load repetitions (finding 7) |
| `.skilled/skills/system-skilled-bots/runtime/tests/lease-refresh-window.vitest.ts` | Modify | Bounded contention in place of the 4 s busy loops (finding 2) |
| `.skilled/skills/system-skilled-bots/runtime/tests/gateway.vitest.ts` | Modify | Hold and release the fake upstream in place of a delay, and move its budget to the stress run (findings 9 and 3) |
| `.skilled/skills/system-skilled-bots/runtime/tests/sandbox.vitest.ts` | Modify | Merge the start-report assertions (finding 10) and move its budget to the stress run (finding 3) |

<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-001 | The full bots suite still passes after each finding lands | `npm test` in `runtime/` prints `0 failed` after every commit |
| REQ-002 | The essential coverage the review lists keeps running by default | A real concurrent drain race, both lease contention states and the shared-service fencing tests still run in `npm test` |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-003 | Each finding is measured before and after | The finding's file duration from a Vitest run is recorded before and after in `implementation-summary.md` |
| REQ-004 | Timing budgets still run on request | The opt-in performance command runs the moved budgets and passes |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `npm test` in `runtime/` reports a lower Duration than the 465.05s baseline, from the same machine.
- **SC-002**: `npm test` still reports 0 failed, with the essential coverage from REQ-002 present.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | The Astra review's finding numbers | Findings are cited by number | The review is committed with phase 27, so the numbers stay fixed |
| Risk | Fewer race rounds miss a rare interleaving | Med | Keep a higher round count behind the opt-in run and keep one synchronized competition by default |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

- How many drain race rounds still catch the races the 50-round default found? Measure against the phase history before choosing.
<!-- /ANCHOR:questions -->

---


