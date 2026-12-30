---
title: "Feature Specification: One-command demo"
description: "One command that starts bots on invented data and sends nothing out."
trigger_phrases:
  - "one command demo"
  - "phase 4 one command demo"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: One-command demo

<!-- SPECKIT_LEVEL: 1 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 1 |
| **Priority** | P2 |
| **Status** | Draft |
| **Created** | 2026-12-30 |
| **Branch** | `main` |
| **Parent Spec** | ../spec.md |
| **Phase** | 4 of 5 |
| **Predecessor** | 003-ready-made-bots |
| **Successor** | 005-host-and-queue-upkeep |
| **Handoff Criteria** | The requirements hold and the bots runtime suites pass on macOS and Linux |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 4** of the Rupert upgrades for Skilled Bots.

**Scope Boundary**: What section 3 lists. Nothing is built before the operator picks this phase.

**Dependencies**:
- The ranking in `../001-research-rupert-upgrades-for-skilled/research/research.md`

**Deliverables**:
- The files of section 3 with tests, docs and a changelog entry
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
A new user finishes the setup and still has seen no bot work. A first try needs a login, costs money and touches their own files.

### Purpose
Somebody sees two bots work within minutes, with nothing to lose.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
N/A: this is a draft. What the code does today is cited per idea in `../001-research-rupert-upgrades-for-skilled/research/research.md`, and it is measured again when the phase is planned.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add one script with its own temporary state root and invented files
- Write what a bot sends to an outbox file instead of a channel
- Name each missing program at once with where to get it
- Add two recipes made for the demo

### Out of Scope
- Real channels and real logins - the demo sends nothing
- A hosted demo - no open port

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/system-skilled-bots/scripts/` | Modify | The demo script |
| `.skilled/skills/system-skilled-bots/assets/recipes/` | Modify | Two demo recipes with their files |
| `.skilled/skills/system-skilled-bots/INSTALL-GUIDE.md` | Modify | The demo as the first step |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-001 | The demo never touches the state root of the operator | A test compares that folder before and after |
| REQ-002 | Nothing leaves the machine through a channel | A test finds each notice in the outbox file and no send |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-003 | A missing program is named with its source | A test runs with an empty path and reads the list |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: One command shows two bots with a finished run in `bots ui`.
- **SC-002**: Ending the demo removes its folder.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | An AI tool with a login, unless the pretend model gets a yes | A new user without a login sees no answer | The choice below |
| Risk | A scripted answer is taken for a real one | Med | Each scripted answer is marked as such |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

- May the demo use a pretend model, so it is free and needs no login? The lead advises yes, for the demo only.
<!-- /ANCHOR:questions -->

---


