---
title: "Feature Specification: Phase 9: review-progress-board-build"
description: "The finished progress board had reviews of single parts, never one review of the whole. This phase reviews the code, the docs and the connections together and records what must be repaired."
trigger_phrases:
  - "review progress board build"
  - "phase 9 review progress board build"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 9: review-progress-board-build

<!-- SPECKIT_LEVEL: 1 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 1 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-31 |
| **Branch** | `worktrees/830-progress-board` |
| **Parent Spec** | ../spec.md |
| **Phase** | 9 of 9 |
| **Predecessor** | 008-loop-board-build |
| **Successor** | None |
| **Handoff Criteria** | `review/review-report.md` holds a verdict and every open P0 and P1 names its file and line |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 9** of the progress board build specification.

**Scope Boundary**: read and report. The four small repairs followed in one commit after the operator said yes.

**Dependencies**:
- The build of phases 001 to 008, on main at `222cee88245`

**Deliverables**:
- `review/review-report.md` with the verdict, the findings and the repairs it asks for
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
Each part of the progress board was reviewed on its own while it was built. Nobody has yet reviewed the generator, the loop connection, the commands and the docs as one whole, so a gap between two parts could still reach users.

### Purpose
Know which defects in the finished progress board a normal user can meet, each with a file and line.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ git rev-parse --short=11 HEAD
222cee88245
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Run up to five review iterations with DeepSeek Flash 1214 at max through opencode-go. The operator replaced the fifth with two Mistral 5 Flash reviews.
- Cover correctness, security, traceability and maintainability.
- Check each P0 and P1 against the code before it counts.

### Out of Scope
- Repairs before the operator has seen the findings - they need a yes, which came on 2026-12-31
- Work of other sessions that came in with main - it has its own packets

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `review/` | Create | State, iterations and report of the review |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:watch-set -->
### Watch Set
```text
.skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs
.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs
```
<!-- /ANCHOR:watch-set -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-001 | Four iterations and two independent reviews finish and are recorded | `ls review/iterations/iteration-00?.md review/mistral/run-?.md` lists six files |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-002 | The report holds one verdict and the state of every P0 and P1 | `review/review-report.md` names a verdict and a file and line for each |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: All four dimensions are covered by at least one iteration.
- **SC-002**: Every reported P0 and P1 was checked against the code by a second reader.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | The opencode-go allowance | The run stops halfway | The state log lets the run resume at the next iteration |
| Risk | The reviewer reports a defect that is not there | Med | The main session checks each P0 and P1 in the code first |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

- None
<!-- /ANCHOR:questions -->

---
