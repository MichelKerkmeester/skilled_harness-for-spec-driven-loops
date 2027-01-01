---
title: "Feature Specification: Phase 15: loop-automate-catalog-and-playbook"
description: "One pinned graph loop holds the order and the proof of each step of phases 10 to 14."
trigger_phrases:
  - "loop automate catalog and playbook"
  - "phase 15 loop automate catalog and playbook"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 15: loop-automate-catalog-and-playbook

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | In Progress |
| **Created** | 2027-01-01 |
| **Branch** | `main`, built in the worktree 835-benchmark-into-playbook |
| **Parent Spec** | ../spec.md |
| **Phase** | 15 of 15 |
| **Predecessor** | 014-commands-readmes-and-copies |
| **Successor** | None |
| **Handoff Criteria** | The loop reports done, with each of the 18 steps verified by its own check |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 15** of the Automate the catalog and playbook skills specification.

**Scope Boundary**: The loop contract, its goal and its checks. The phase documents of 010 to 014 own what each step asks for.

**Dependencies**:
- Phase 010 has landed in Skilled and in the Transcriber, Moneybird, Proton, Media Editor and HolyArrs
- Phases 011 to 014 each hold their own spec, plan and tasks

**Deliverables**:
- `goal.md` with the loop decision and the no-progress exit
- `loop.md` with the 18 steps, their order and their verify commands
- `check.py` with one independent check per step
- The phase documents `spec.md`, `plan.md`, `tasks.md` and `acceptance-criteria.md`
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
Phases 10 to 14 depend on each other and span several sessions, models and repositories. Without one pinned record a later session cannot tell which step is proven and which is only reported. Michel asked for this on 2027-01-01: "Add this to goal(s), loop, state, etc. All our work is connected with a deep:loop".

### Purpose
One pinned graph loop holds the order and the proof of each step of phases 10 to 14.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs check --packet specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/015-loop-automate-catalog-and-playbook
{"ok":false,"errors":["packet is missing or cannot read goal.md"]}
exit 2, because the loop contract does not exist yet
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Order the 18 steps of phases 10 to 14 in one graph, with the dependencies the plan names
- Check each step with a command that reads git and files, not worker reports
- Stop the rollout of the other playbooks until Michel approved the pilot, and let no other step wait for the rollout
- Pin the contract before any session handover

### Out of Scope
- What each step builds - the phase documents of 010 to 014 own that
- The wording of catalogs, playbooks and commands - phases 011 to 014 own that

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/015-loop-automate-catalog-and-playbook/goal.md` | Create | Loop decision, round cap and no-progress exit |
| `specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/015-loop-automate-catalog-and-playbook/loop.md` | Create | Steps, order and verify commands |
| `specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/015-loop-automate-catalog-and-playbook/check.py` | Create | One independent check per step |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:watch-set -->
### Watch Set
```text
specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/015-loop-automate-catalog-and-playbook/goal.md
specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/015-loop-automate-catalog-and-playbook/loop.md
specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/015-loop-automate-catalog-and-playbook/check.py
```
<!-- /ANCHOR:watch-set -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | `loop.md` holds the 18 steps of the plan in the plan's order, with the dependencies the plan names |
| REQ-002 | `goal.md` declares one graph loop with a round cap of at most 20 rounds and a no-progress exit, and `loop.md` declares a failure cap of 3 |
| REQ-003 | Each step verifies with one command, `python3 specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/015-loop-automate-catalog-and-playbook/check.py <id>`, that reads git and files and fails before the work |
| REQ-004 | The pilot approval is a step of its own with no baseline, and the rollout of the other playbooks waits for it and for the playbook gate, while no other step waits for the rollout |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-005 | Work rows name `cli-mistral-vibe mistral-5-flash#high, lead lands`, landing rows name `lead`, and the pilot approval names `lead, answer by Michel` |
| REQ-006 | No session handover happens before the loop is pinned |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs check --packet specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/015-loop-automate-catalog-and-playbook` prints `"ok":true`.
- **SC-002**: `node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs status --packet specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/015-loop-automate-catalog-and-playbook` prints `"stop":"done"`.
- **SC-003**: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/015-loop-automate-catalog-and-playbook --strict` prints `RESULT: PASSED`.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | `check.py` is written next to this phase | The verify cells name a file that does not exist yet | The contract is pinned once the file lands, and `loop.cjs check` refuses the protected path until then |
| Dependency | Phases 010 to 014 | The loop proves steps whose work lives in other packets | Each step waits for its after rows, and the phase documents own what a step asks for |
| Risk | A check passes without the work | High | A second model reviews every check before the pin |
| Risk | The Mistral allowance runs out | Worker steps wait | The operator names another model |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: a step with an empty after cell waits for nothing and is ready first
- Maximum input: a step that is still not verified after 20 attempts stops the loop capped
- Failure path: one step failed 3 times stops the loop with no progress, and the lead reports the open steps with their last output
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

None.
<!-- /ANCHOR:questions -->

---

