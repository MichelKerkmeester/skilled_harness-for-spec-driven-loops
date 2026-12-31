---
title: "Feature Specification: Phase 14: token-proof-and-docs"
description: "A low token cost only stays low when something measures it. This phase shortens the instructions, brings the docs in line and proves the cost with a fresh agent."
trigger_phrases:
  - "token proof and docs"
  - "phase 14 token proof and docs"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 14: token-proof-and-docs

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
| **Phase** | 14 of 15 |
| **Predecessor** | 013-one-command-board |
| **Successor** | 015-design-system-build-loop |
| **Handoff Criteria** | A fresh agent makes a right board within the limit and every validator passes |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 14** of the progress board specification.

**Scope Boundary**: the docs of the mode, the hub route to it and one measured run.

**Dependencies**:
- 013-one-command-board

**Deliverables**:
- Shorter docs, catalog and playbook in line with the new board
- A measured run with its token count
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The docs still describe the old views and the note rule, and nothing measures what a board costs. Without a limit the instructions grow back.

### Purpose
Making a board costs an agent at most 3,000 tokens, and a test guards that.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
the instruction bytes of phase 013 divided by 4, before any note
about 9,900 tokens
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Bring the hub route, `SKILL.md`, `ROUTER.md` and the references down to what an agent needs
- Update the feature catalog, the playbook, the READMEs and the pictures
- Add one test on the size of the command file and of the output of `show`
- Measure one run by an agent that never saw the board

### Out of Scope
- A token meter in the product - the size test covers the part we control
- Other kinds of pages - a second kind has to come up first

### Files to Change

| File Path | Change Type | Description |
|---|---|---|
| `.skilled/skills/sk-design/sk-design-loop-artifact/SKILL.md` | Modify | Shorter, starts with the one command |
| `.skilled/skills/sk-design/ROUTER.md` | Modify | A shorter way to this mode |
| `.skilled/skills/sk-design/sk-design-loop-artifact/feature-catalog/` | Modify | The new views and commands |
| `.skilled/skills/sk-design/sk-design-loop-artifact/manual-testing-playbook/` | Modify | The new scenarios |
| `.skilled/skills/sk-design/sk-design-loop-artifact/changelog/` | Create | The release entry |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|---|---|---|
| REQ-001 | A fresh agent makes a board of a packet of 159 phases within 3,000 tokens | The transcript counts what it read, wrote and got back for the board |
| REQ-002 | The board of that run is right | Its state counts equal those of phase 011 |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|---|---|---|
| REQ-003 | The way through the hub is shorter too | The files read for a plain question about a board stay under 16,000 bytes, down from 39,649 |
| REQ-004 | The docs follow the standards of `sk-doc` | Every validator of the mode and the hub exits 0 |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: The cost of a board falls from about 10,000 tokens plus one note per phase to at most 3,000 tokens in total
- **SC-002**: The size test fails when the command file or the output of `show` grows past its limit
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|---|---|---|---|
| Risk | Shorter docs drop a rule that guards private data | High | The privacy rules live in the script, and their tests stay |
| Dependency | One run by an outside model | Low | Any runtime that can start a fresh agent will do |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

- None
<!-- /ANCHOR:questions -->

---


