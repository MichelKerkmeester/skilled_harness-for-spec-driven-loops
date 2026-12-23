---
title: "Feature Specification: Repair the time-bound bots tests and the focus walk on slow machines"
description: "Repairs two bots tests that depend on the speed of the runner, and a focus check that misread pages with smooth scrolling."
trigger_phrases:
  - "bots timing tests"
  - "repair the time bound bots tests"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Repair the time-bound bots tests and the focus walk on slow machines

<!-- SPECKIT_LEVEL: 1 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 1 |
| **Priority** | P1 |
| **Status** | In Progress |
| **Created** | 2026-12-23 |
| **Branch** | `worktrees/819-bots-timing-tests` |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The workflow Bots Runtime Tests failed on three pushes to `main` in a row on 2026-12-23, each time on one test that passes on a quiet computer. Two of those tests are about the step recorder and depend on how busy the runner is. The third found a real fault: on a page that scrolls smoothly the factory takes the picture with focus while the page still moves, so it reports a focus nobody can see as visible.

### Purpose
The bots workflow turns red only for a real fault, and the focus walk tells the truth on a page that scrolls smoothly.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior

What CI printed:
```text
c405e74500d  factory-capture     smooth.html: expected unseen ["Below"], received []
123a3815786  run-steps-runner    AssertionError: expected 9122 to be less than 7623
17ae4efda31  run-steps-runner    first try: the first say step with "add": "The notes" is missing
17ae4efda31  run-steps-runner    second try: expected 6848 to be less than 5610
```
One stop with 14 processes that compete for the slow cores of the computer:
```text
the runner waits for its recorder      608 to 857 ms, with a limit of 500 ms
the whole run, asked to stop to ended  3061 to 8023 ms
```
Ten pages that scroll smoothly, old and new code at the same time under the same load. True is the right answer:
```text
old: refused [false] [false] [false] [false] [false] [false] [true] [false] [false]
new: refused [true] [true] [true] [true] [true] [true] [true] [true] [true]
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Switch smooth scrolling off before the focus walk takes its pictures.
- Measure only the wait for the recorder in the test of a stopped run.
- Keep the comparison of whole runs in the stress run, where the wall-clock limits of this suite belong.
- Let the child in the test of the partial answer wait until a piece is recorded instead of 1.5 seconds.

### Out of Scope
- The step recorder - it keeps its limit under load, so nothing in it changes.
- The number of test workers on CI - fewer workers would hide the faults and slow every run.
- The other limits of 1,500 and 3,000 ms on the recorder alone - they measure the right thing and did not fail in the runs above.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/system-skilled-bots/runtime/factory/capture.ts` | Modify | Switches smooth scrolling off before the walk |
| `.skilled/skills/system-skilled-bots/runtime/tests/run-steps-runner.vitest.ts` | Modify | Two repaired tests and one stress case |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:watch-set -->
### Watch Set

```text
.skilled/skills/system-skilled-bots/runtime/factory/capture.ts
.skilled/skills/system-skilled-bots/runtime/tests/run-steps-runner.vitest.ts
```
<!-- /ANCHOR:watch-set -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-001 | The focus walk reads a page that scrolls smoothly like any other page | Under load the new code reads every page it takes as unseen, where the old code misreads most |
| REQ-002 | The test of a stopped run still fails when the recorder waits too long | With the limit set to 4,000 ms the test fails |
| REQ-003 | The two recorder tests do not depend on the speed of the computer | Three rounds under load pass |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-004 | The comparison of whole runs stays available | `SKILLED_BOTS_STRESS=1` runs it and it passes |
| REQ-005 | Nothing else in the suite changes | The whole bots suite and its type check exit 0 |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: The whole bots suite and its type check pass.
- **SC-002**: Bots Runtime Tests is green on the commit that lands on `main`.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | Chrome on the machine that captures | The capture tests cannot run | None needed, the capture already requires it |
| Risk | A page scrolls smoothly by a script or inside a shadow root | Low, the walk can still misread it | Recorded as a known limitation |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

- None. The operator chose this packet and a worktree on 2026-12-23 with "Yes, in a git worktree (Recommended)".
<!-- /ANCHOR:questions -->

---
