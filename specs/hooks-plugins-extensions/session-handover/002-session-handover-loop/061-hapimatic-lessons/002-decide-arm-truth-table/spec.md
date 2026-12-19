---
title: "Feature Specification: Phase 2: decide-arm-truth-table"
description: "The arm-time gates that decide whether prepare may arm a hand-over are scattered through the CLI entry, while the pure shouldRelaunch helper already holds the claim-time decision. This phase moves the four prepare gates into one pure decideArm(facts) function with a row-per-reason truth-table test and leaves every exit code and stderr reason unchanged."
trigger_phrases:
  - "decide arm truth table"
  - "phase 2 decide arm truth table"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 2: decide-arm-truth-table

<!-- SPECKIT_LEVEL: 2 -->

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-17 |
| **Branch** | `scaffold/002-decide-arm-truth-table` |
| **Parent Spec** | ../spec.md |
| **Phase** | 2 of 4 |
| **Predecessor** | 001-carry-operator-instruction |
| **Successor** | 003-rate-limit-signal-research |
| **Handoff Criteria** | `prepare` exit codes and reasons unchanged; truth-table test plus existing suites pass |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 2** of the Plan, research and build the Hapimatic-derived hand-over and orchestration improvements a second review kept specification.

**Scope Boundary**: Only the arm-time gates of `prepare` and their move into one pure `decideArm(facts)` decision. The hop-0 instruction carry and the two research questions belong to sibling phases.

**Dependencies**:
- `001-carry-operator-instruction` completes first, because both phases edit `.skilled/hooks/session-handover/bin/session-handover.cjs` and `.skilled/hooks/session-handover/lib/relaunch-core.cjs`.
- The existing pure `core.shouldRelaunch` helper and its `node:test` suite in `.skilled/hooks/session-handover/tests/relaunch-core.test.cjs`.

**Deliverables**:
- Add one pure `decideArm(facts)` in `.skilled/hooks/session-handover/lib/relaunch-core.cjs` that returns `armed` or a named refusal reason.
- Make `prepare` gather the gate facts and call `decideArm`, keeping the same exit codes and stderr reasons.
- Add a row-per-reason truth-table test in `.skilled/hooks/session-handover/tests/relaunch-core.test.cjs`.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The gates that decide whether `prepare` may arm a hand-over are scattered through `.skilled/hooks/session-handover/bin/session-handover.cjs`: the runtime-conflict check, the live shell child check, the running-workers note requirement and a duplicate hop-cap check each run in their own place. The existing `core.shouldRelaunch` helper in `.skilled/hooks/session-handover/lib/relaunch-core.cjs` is already pure and tested, so the arm-time path is the one decision without a single owner and a truth-table test.

### Purpose
One pure `decideArm(facts)` holds the four arm-time gates, and `prepare` keeps exactly the same exit codes and stderr reasons.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior

Every refusal was captured from `prepare` before the gates moved and again after, with the
same sandbox, exit code, stdout and stderr. The two captures are byte-identical, so the after
run is the one shown.

```text
CASE armed                        status 0  "[session-handover] handoff prepared; stop now and end this turn. ..."
CASE runtime-conflict             status 2  "[session-handover] --runtime codex conflicts with SKILLED_LOOP_RUNTIME claude"
CASE shell-child                  status 2  "[session-handover] Claude still has a live shell child (bash, pid 900002)"
CASE running-workers-missing      status 2  "[session-handover] handoff In-flight state needs a Running workers: line: ..."
CASE running-workers-malformed    status 2  "[session-handover] handoff Running workers: line must say none or name a pid <digits> entry"
CASE hop-count-invalid            status 2  "[session-handover] SKILLED_LOOP_HOPS must be a non-negative integer"
CASE hop-cap                      status 3  "[session-handover] hop limit reached; continue in this session (auto-compaction remains the fallback)" then the claim command
CASE manual-claim                 status 3  the claim command only
CASE manual-claim-bad-worker-line status 2  "[session-handover] handoff In-flight state needs a Running workers: line: ..."
```

The four gates are now decided in one place: `decideArm` in
`.skilled/hooks/session-handover/lib/relaunch-core.cjs`, which `prepare` consults with the facts
it gathers. `node --test .skilled/hooks/session-handover/tests/relaunch-core.test.cjs`
passes 189 of 189 tests, with one row per refusal reason plus the armed rows.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Move the four arm-time gates of `prepare` - runtime conflict with `SKILLED_LOOP_RUNTIME`, live shell child, running workers declaration and hop cap - into one pure `decideArm(facts)` in `.skilled/hooks/session-handover/lib/relaunch-core.cjs`.
- Have `prepare` gather the gate facts and call `decideArm`.
- Add a row-per-reason truth-table test for `decideArm` in `.skilled/hooks/session-handover/tests/relaunch-core.test.cjs`.

### Out of Scope
- Copying Hapimatic code - Hapimatic is AGPL-3.0, so this phase borrows only the `checkArm` design and never copies code.
- Changing the gates, their precedence, their messages or their exit codes - behaviour must not change.
- Absorbing the claim-time `shouldRelaunch` decision into `decideArm` - `shouldRelaunch` is already pure and tested and stays as it is.
- The hop-0 instruction carry and the two research questions - sibling phases 001, 003 and 004 own them.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/hooks/session-handover/lib/relaunch-core.cjs` | Modify | Add pure `decideArm(facts)` returning `armed` or a named refusal reason. |
| `.skilled/hooks/session-handover/bin/session-handover.cjs` | Modify | Gather the arm-time gate facts in `prepare` and call `decideArm`. |
| `.skilled/hooks/session-handover/tests/relaunch-core.test.cjs` | Modify | Add the row-per-reason truth-table test. |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | One pure `core.decideArm(facts)` owns the runtime-conflict, live-shell-child, running-workers and hop-cap arm-time gates and returns `armed` or one of five named refusal reasons: `runtime-conflict`, `shell-child`, `running-workers`, `hop-cap`, and `hop-count-invalid` when the hop count is not a whole number. |
| REQ-002 | `prepare` gathers the gate facts and calls `decideArm`; every refusal keeps the same exit code and stderr reason as before the change. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-003 | A row-per-reason truth-table test covers each refusal reason plus the armed outcome, and the existing session-handover suites still pass. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: The truth-table test calls `decideArm` for each refusal reason and the armed row, and every row passes.
- **SC-002**: `prepare` exits with the same code and writes the same stderr reason for each gated refusal as before the change.
- **SC-003**: `node --test .skilled/hooks/session-handover/tests/relaunch-core.test.cjs` and the existing session-handover suites pass with the truth table included.
- **SC-004**: The handover test suite passes with the truth-table test included and this packet passes strict validation.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | The existing `prepare` path, the relaunch helpers in `.skilled/hooks/session-handover/lib/relaunch-core.cjs` and the `node:test` suite in `.skilled/hooks/session-handover/tests/relaunch-core.test.cjs` | Without them there is no gate code to move and no runner for the truth table | Keep `decideArm` beside `shouldRelaunch` in the same module and run the existing suite as the baseline. |
| Dependency | `001-carry-operator-instruction` completing first | Both phases edit `prepare` and `relaunch-core.cjs`, so parallel edits can conflict | Start this phase after 001 passes its handoff criteria. |
| Risk | Moving the gates changes one exit code or stderr reason | High | Capture the current codes and messages as the truth-table baseline, one row per reason, and run the existing CLI suite before and after. |
| Risk | Copying Hapimatic code creates AGPL exposure | Med | Borrow only the design of `checkArm` at `server/src/contextReset/policy.ts` lines 72-95 and write the code independently. |
| Risk | The truth table tests only the armed row and misses a refusal | Med | Require one row per named refusal reason plus the armed row. |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS

### Performance
- **NFR-P01**: `decideArm` is a synchronous pure function over facts `prepare` already gathers; it adds no process spawn, file read or environment read.
- **NFR-P02**: The truth table calls `decideArm` in-process and adds no new test dependency beyond `node:test`.

### Security
- **NFR-S01**: `decideArm` accepts facts only and reads no environment, filesystem or process state, so no credential or host value enters the decision.
- **NFR-S02**: N/A: the change stores and transmits no data.

### Reliability
- **NFR-R01**: Every refusal reason in the truth table maps to the same exit code and stderr reason `prepare` produces today.
- **NFR-R02**: The armed outcome produces no refusal message and keeps the existing prepared output.
<!-- /ANCHOR:nfr -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: a facts object with no gate tripped returns `armed`.
- Maximum input: a hop count at the cap returns the hop-cap reason, matching the current `prepare` check in `.skilled/hooks/session-handover/bin/session-handover.cjs`.
- Failure path: `prepare` keeps its current exit codes and stderr reasons - exit 2 for a runtime conflict, shell child or running workers refusal, and the hop-limit message with exit 3 for the hop cap.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 8/25 | Three files in the session-handover hook: one pure function, one CLI call site and one test. |
| Risk | 8/25 | Behaviour-preserving refactor across the CLI entry and core library; no auth or API surface. |
| Research | 4/20 | The design is fixed in the facts; the implementer reads the cited prepare gates and the Hapimatic `checkArm` model. |
| **Total** | **20/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- None. The four gates and the unchanged-behaviour contract are fixed in the 061 facts, and the refusal reason names follow the gate names.
<!-- /ANCHOR:questions -->

---
