---
title: "Feature Specification: Old open boxes"
description: "Finished packets still hold 252 open boxes in their task lists, so nobody can see what is really left. This phase checks each one against code, tests and history."
trigger_phrases:
  - "old open boxes"
  - "old open boxes spec"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Old open boxes

<!-- SPECKIT_LEVEL: 1 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 1 |
| **Priority** | P2 |
| **Status** | In Progress |
| **Created** | 2026-12-26 |
| **Branch** | `main` |
| **Parent Spec** | ../spec.md |
| **Phase** | 4 of 7 |
| **Predecessor** | 003-small-app-findings |
| **Successor** | 005-plan-many-questions |
| **Handoff Criteria** | Every box that was open has a verdict, and every box still open is named in the report to the operator |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 4** of the Bots open items specification.

**Scope Boundary**: The task lists of packets 001 to 008 without 007. No product code changes here.

**Dependencies**:
- None

**Deliverables**:
- `boxes.md`, one row per open box with a verdict and its proof
- Task lists in which finished work is ticked
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
Packets that say Complete still have open boxes. Some were done and never ticked, others were dropped without a word. A reader cannot tell the two apart, and a real gap hides between them.

### Purpose
An open box in these packets means open work again.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -c '^- \[ \]' specs/system-skilled-bots/00[1-8]*/ -g tasks.md   (without 007)
27 files, 252 boxes
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Give each open box one verdict: DONE, NOT DONE or UNKNOWN.
- Prove each DONE with a file and line or a commit.
- Tick what is proven, with the proof beside it.

### Out of Scope
- Doing the work that is found open - the operator decides which of it is still wanted
- Packet 007 - it waits for live runs
- Packets 010 and later - they are closed with their own proof or still running

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `specs/system-skilled-bots/015-bots-open-items/004-old-open-boxes/boxes.md` | Create | The table |
| `specs/system-skilled-bots/001 to 008/**/tasks.md` | Modify | Proven boxes only |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one.

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-001 | Every open box has a row with a verdict | The checker counts as many rows as open boxes |
| REQ-002 | A DONE names a file or commit that exists | The checker opens each one |
| REQ-003 | Only DONE boxes are ticked | The number of boxes still open equals the rows that say NOT DONE or UNKNOWN |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-004 | The operator sees what is really open | `implementation-summary.md` lists the NOT DONE rows in groups |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: The number of rows in `boxes.md` is the number of boxes that were open.
- **SC-002**: Ten DONE rows picked at random hold when the lead opens their proof.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Risk | A box is ticked on weak proof | Med | A second worker checks the table and the lead opens ten rows |
| Dependency | Git history of the old packets | A proof cannot be found | The verdict is UNKNOWN |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

- None.
<!-- /ANCHOR:questions -->
