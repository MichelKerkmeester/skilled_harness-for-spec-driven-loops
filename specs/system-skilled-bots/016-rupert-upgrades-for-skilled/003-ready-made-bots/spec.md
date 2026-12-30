---
title: "Feature Specification: Ready-made bots"
description: "Ready-made bots for forgotten promises, findings that can be proven wrong and tickets proposed from meeting notes."
trigger_phrases:
  - "ready made bots"
  - "phase 3 ready made bots"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Ready-made bots

<!-- SPECKIT_LEVEL: 1 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 1 |
| **Priority** | P1 |
| **Status** | Draft |
| **Created** | 2026-12-30 |
| **Branch** | `main` |
| **Parent Spec** | ../spec.md |
| **Phase** | 3 of 5 |
| **Predecessor** | 002-watches-and-calm-notices |
| **Successor** | 004-one-command-demo |
| **Handoff Criteria** | The requirements hold and the bots runtime suites pass on macOS and Linux |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 3** of the Rupert upgrades for Skilled Bots.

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
Promises made in mail and chat get lost because nothing reads them back. A research bot can claim something and is never held to it, and work agreed in a meeting reaches ClickUp only when somebody types it.

### Purpose
Three bots that somebody can copy and use on the same day.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
N/A: this is a draft. What the code does today is cited per idea in `../001-research-rupert-upgrades-for-skilled/research/research.md`, and it is measured again when the phase is planned.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add a recipe that reads exported threads from one folder and names each open promise with its sentence
- Add one claims file per bot with claim, evidence, refutation, due date and outcome, and a recipe that comes back on that date
- Add a proposal record for tickets from meeting notes, where each ticket needs a yes

### Out of Scope
- A login to a mailbox - exports first, the operator names the tool
- A ticket without a yes - approvals stay
- A replay over old data - a second step after the claims file works

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/system-skilled-bots/assets/recipes/` | Modify | Three recipes |
| `.skilled/skills/system-skilled-bots/backend/lib/claims.ts` | Create | The claims file. No record holds a due date and an outcome today |
| `.skilled/skills/system-skilled-bots/backend/lib/ticket-proposal.ts` | Create | A proposed ticket and its yes, in the shape of `skill-proposal.ts` |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-001 | The promise bot quotes the exact sentence for each hit | A fixture with three threads gives the one open promise with its sentence |
| REQ-002 | No ticket is made without a yes | A test shows no call to ClickUp before the answer |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-003 | A claim with numbers and no run behind them is refused | A test writes such a claim and reads the refusal |
| REQ-004 | The same title gives one ticket | A test proposes it twice and finds one |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: Each recipe passes the bot definition check.
- **SC-002**: A due claim starts a run on its date and no run before.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | Exports of mail or chat | Without them the promise bot has nothing to read | The recipe ships with invented threads |
| Risk | Client text goes to the model of the operator | High | The recipe says so in its first lines and reads one folder only |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

- Which mail or chat tool should the promise bot read first?
- Into which ClickUp list do proposed tickets go?
<!-- /ANCHOR:questions -->

---


