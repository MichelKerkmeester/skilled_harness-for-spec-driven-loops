---
title: "Feature Specification: Phase 1: hook-core-flag"
description: "The spec-gate core ignores SYSTEM_SPEC_GATE_COMMAND_ONLY today, so an ordinary write turn still opens Gate 3 with the switch set. This phase makes the core read the switch and return closed or allow at every Gate 3 entrypoint."
trigger_phrases:
  - "hook core flag"
  - "phase 1 hook core flag"
  - "spec gate core command only"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 1: hook-core-flag

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P0 |
| **Status** | Complete |
| **Created** | 2026-12-16 |
| **Branch** | `main` |
| **Parent Spec** | ../spec.md |
| **Phase** | 1 of 6 |
| **Predecessor** | None |
| **Successor** | 002-flag-registry-and-docs |
| **Handoff Criteria** | `node --test .skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs` exits 0 with the new command-only cases in it |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 1** of the Command-only spec gate flag specification.

**Scope Boundary**: Only `spec-gate-core.mjs` and its core unit test change. Docs, root wording, command wording and per-runtime tests belong to later phases.

**Dependencies**:
- The shared resolver `isFlagOn()` in `.skilled/hooks/shared/hook-flags.cjs`, which already reads any named switch with environment over file.

**Deliverables**:
- An exported `COMMAND_ONLY_ENV` constant and one helper that resolves it.
- Early returns at every Gate 3 entrypoint the existing kill switch guards.
- Core unit tests for flag on, flag off, file-only activation and an already-open state.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The core has two ways to silence Gate 3, `SYSTEM_SPEC_GATE_DISABLED` and `AI_SESSION_CHILD`, and both also remove the folder ask that commands rely on. Setting `SYSTEM_SPEC_GATE_COMMAND_ONLY` has no effect today: the probe below shows an ordinary write turn opening the gate with the switch on and off alike.

### Purpose
With the switch on, every Gate 3 entrypoint in the core returns closed or allow before it reads or writes gate state, and with it off the core behaves exactly as now.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ node probe.mjs <scratch git repo>   # classifyIntent({ prompt: 'Add a line to notes.txt saying hello.', env })
SYSTEM_SPEC_GATE_COMMAND_ONLY=unset -> status=open
SYSTEM_SPEC_GATE_COMMAND_ONLY=1 -> status=open
$ rg -n 'SYSTEM_SPEC_GATE_COMMAND_ONLY' --hidden -g '!specs/**' -g '!node_modules' . | wc -l
       0
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Export `COMMAND_ONLY_ENV = 'SYSTEM_SPEC_GATE_COMMAND_ONLY'` beside `DISABLED_ENV` (`spec-gate-core.mjs:86`).
- Add one helper that reads the adapter-passed environment first and falls back to `isFlagOn()` with no `env`, so a value saved in `hook-flags.env` still counts.
- Return closed in `classifyIntent()` and allow in `evaluateMutation()` beside the existing `DISABLED_ENV` checks (`spec-gate-core.mjs:2293` and `:2502`).
- Check the switch in the three delivery helpers `shouldDeliverGate3Deferral`, `recordGate3NoticeDelivered` and `rearmGate3NoticeDelivery` (`spec-gate-core.mjs:431`, `:456`, `:479`), beside their `gate3EmissionBlocked()` call. The switch stays out of `gate3EmissionBlocked()` itself (`:414`), because that helper also guards `bindGate3Answer()` and `bindQuestionToolAnswer()` (`:504`, `:598`), and those must keep accepting the folder answer a command's own setup produces.
- Extend `spec-gate-core.test.mjs` with the command-only cases.

### Out of Scope
- `gate-3-classifier.ts` - classification is a pure prompt-text function with no environment access, so the switch does not belong there.
- Command detection - the research ships pure suppression first, and detection stays a later option.
- `SYSTEM_SPEC_GATE_ENFORCE` - it stays process-environment-only, and command-only mode never changes how it is read, though with the switch on the hook allows every write.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs` | Modify | Constant, resolver helper and early returns |
| `.skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs` | Modify | Command-only cases |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | With `SYSTEM_SPEC_GATE_COMMAND_ONLY=1` in the passed env, `classifyIntent()` on a write prompt returns `{ status: 'closed', question: null }` and writes no state file. |
| REQ-002 | With the switch on and a gate state already open for the session, `evaluateMutation()` on a Write returns `decision: 'allow'` with `detail: null`, even with `SYSTEM_SPEC_GATE_ENFORCE=1`. |
| REQ-003 | With the switch unset, every existing case in `spec-gate-core.test.mjs` passes unchanged. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-004 | The switch set only in a `hook-flags.env` file, with no env key, turns command-only mode on. |
| REQ-005 | An explicit off value in the env (`0`) wins over `1` in the file. |
| REQ-006 | The three delivery helpers return their no-op value when the switch is on. |
| REQ-007 | With the switch on, `bindGate3Answer()` and `bindQuestionToolAnswer()` still accept a valid answer, so a command-chosen folder binds. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: Rerunning the Measured Behavior probe prints `status=closed` for the `=1` line and `status=open` for the unset line.
- **SC-002**: `node --test .skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs` exits 0 with zero failures.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | `isFlagOn()` in `.skilled/hooks/shared/hook-flags.cjs` | Without it the file route fails and only an exported variable works | Call it with no `env` argument, the path that reads the file, and test file-only activation |
| Risk | Only one entrypoint checks the switch, so an open state still advises or denies | High | Check all five sites and seed an open state before turning the switch on in the test |
| Risk | The switch lands in `gate3EmissionBlocked()` and the binders reject a command's folder answer | Med | Keep the check out of that helper and test both binders with the switch on |
| Risk | Passing `env` to `isFlagOn()` skips the file | Med | Read the passed env key first, then call `isFlagOn(name)` with no env |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS
<!-- /ANCHOR:nfr -->

### Performance
- **NFR-P01**: The helper adds one object lookup per call, and the file is parsed once per process by the resolver's existing cache.

### Security
- **NFR-S01**: With the switch on, the hook allows every write, even with `SYSTEM_SPEC_GATE_ENFORCE=1`. The switch never changes how `SYSTEM_SPEC_GATE_ENFORCE` is read, and that variable still comes only from the process environment.

### Reliability
- **NFR-R01**: A resolver load failure reads as off, matching the fail-open shape of `specGateConcernDisabled()`.

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: an empty or missing `hook-flags.env` reads as off.
- Maximum input: the switch on plus `AI_SESSION_CHILD=1` still returns closed, with no double handling.
- Failure path: a throw inside the helper falls into the entrypoint's existing catch and fails open.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 6/25 | Two files, about 60 LOC with tests |
| Risk | 10/25 | Shared gate core read by five runtimes |
| Research | 4/20 | Seams already located by the research |
| **Total** | **20/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- Should a suppressed turn write a `command-only` row to `spec-gate-warnings.log`? Decision: no row in this phase, because no tool displays that log.
<!-- /ANCHOR:questions -->

---
