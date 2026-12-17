---
title: "Feature Specification: Phase 4: vitest-suites-green-on-main"
description: "The Skilled vitest suites failed on main in a fresh full clone: 71 advisor tests, 6 spec-kit tests and 2 deep-loop tests. Most failures came from clone setup gaps, five came from stale slice rows and the rest from timing assumptions that a loaded host broke."
trigger_phrases:
  - "vitest suites green on main"
  - "phase 4 vitest suites green on main"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 4: vitest-suites-green-on-main

<!-- SPECKIT_LEVEL: 1 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 1 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-17 |
| **Branch** | `main` |
| **Parent Spec** | ../spec.md |
| **Phase** | 4 of 4 |
| **Predecessor** | 003-playbook-inventory-reconciliation |
| **Successor** | None |
| **Handoff Criteria** | All four vitest suites and the bin tests pass on main, and the change is pushed |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 4** of the advisor test drift specification.

**Scope Boundary**: Test files, test data, test helpers and the test tsconfig in the advisor, spec-kit and deep-loop runtimes. No scorer or runtime source changes.

**Dependencies**:
- A built advisor and spec-kit `dist/`, a scanned skill graph and an installed `.skilled/node_modules` in the clone that runs the suites.

**Deliverables**:
- Five doctor slice rows that match the routing shipped on 2026-12-17, two load-proof timing checks and one self-describing failure message.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The vitest suites failed on main in the full Skilled clone, so nobody could tell a real regression from noise. The advisor showed 71 failures, spec-kit 6 and deep-loop 2, while each failing file passed when run alone or after setup.

### Purpose
Every suite passes on main, and each remaining failure is either fixed at its source or explained by a missing setup step.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ grep -E "^ +Tests  " new--<suite>.test.log   (main at cd2d652ff47, before this work)
advisor:   Tests  71 failed | 3387 passed | 14 skipped (3472)
spec-kit:  Tests  6 failed | 2762 passed | 20 skipped (2788)
deep-loop: Tests  2 failed | 4468 passed | 9 skipped (4479)
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Update five doctor routing slice rows to the order the eighth alignment pass shipped: the doctor skill first and the doctor command second.
- Replace the 5 second stopwatch in the adapter timeout case with the mechanism it stood for.
- Give the upgrade-legacy sandbox reset an explicit hook bound and let its teardown retry a busy folder.
- Make the drift test name an empty-stdout run instead of failing on a bare JSON parse error.
- Clear the 111 errors `typecheck:tests` reported in the deep-loop runtime, so its tests type-check against the current source types.

### Out of Scope
- Scorer or runtime source changes - every routing failure traced to stale test data or missing setup, not to code.
- Committing `dist/`, `node_modules` or the skill graph database - they are generated and gitignored.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/system-skilled-advisor/runtime/scripts/routing-accuracy/doctor-prompts.jsonl` | Modify | Five rows expect the doctor skill first |
| `.skilled/skills/system-deep-loop/runtime/tests/stress/cli-adapter/fixtures/adapter-suite.ts` | Modify | Drop the stopwatch bound |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/check-documentation-drift.vitest.ts` | Modify | Name an empty-stdout run |
| `.skilled/skills/system-spec-kit/runtime/cli/tests/helpers/upgrade-legacy-harness.ts` | Modify | Retry the sandbox removal |
| `.skilled/skills/system-spec-kit/runtime/cli/tests/upgrade-legacy-{containment,core-a,core-b}.vitest.ts` | Modify | Bound the reset hook at 60 s |
| `.skilled/skills/system-deep-loop/runtime/tsconfig.tests.json` | Modify | Load the local better-sqlite3 declaration and read types from the CommonJS scripts |
| `.skilled/skills/system-deep-loop/runtime/tests/**` (42 files) | Modify | Bring fixtures and typed facades up to the current source types |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-001 | The advisor, spec-kit, deep-loop and design backend suites pass on main | `npm test` in each package prints 0 failed |
| REQ-002 | The bin tests keep their baseline | `node --test .skilled/bin/tests/*.test.cjs` prints 218 pass and 0 fail |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-003 | No timing check depends on host speed | The upgrade-legacy files pass 67 of 67 while the deep-loop suite runs beside them |
| REQ-004 | The deep-loop tests type-check | `npm run typecheck:tests` and `npm run typecheck` in the deep-loop runtime both exit 0 with no `error TS` line |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: Each of the four suites reports 0 failed tests on main after the clone setup steps.
- **SC-002**: The change is pushed to Skilled main with a body and a Spec trailer.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | Clone setup: built `dist/`, scanned skill graph, installed `.skilled/node_modules` | Without them about 60 advisor tests fail for reasons unrelated to code | The implementation summary lists the setup steps |
| Risk | Changing slice rows can hide a real routing regression | Med | Only rows the routing commit described were changed, and its body names both behaviors |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

- None. The drift test flake did not reproduce in 200 runs under load, so its message now carries stderr for the next occurrence.
<!-- /ANCHOR:questions -->

---
