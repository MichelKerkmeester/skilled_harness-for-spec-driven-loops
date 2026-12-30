---
title: "Feature Specification: Host and queue upkeep"
description: "Catch up after a long ClickUp outage, a server update that goes back by itself and the most important work first."
trigger_phrases:
  - "host and queue upkeep"
  - "phase 5 host and queue upkeep"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Host and queue upkeep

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
| **Phase** | 5 of 5 |
| **Predecessor** | 004-one-command-demo |
| **Successor** | None |
| **Handoff Criteria** | The requirements hold and the bots runtime suites pass on macOS and Linux |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 5** of the Rupert upgrades for Skilled Bots.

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
With 5,000 or more changed tasks the ClickUp poll queues nothing and stays stopped until somebody deletes a file. A bad server update waits for a person, and a bot with little money left spends it in order of arrival.

### Purpose
The server and the queue recover on their own and spend on what matters.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
N/A: this is a draft. What the code does today is cited per idea in `../001-research-rupert-upgrades-for-skilled/research/research.md`, and it is measured again when the phase is planned.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add a limit by age and count to the catch-up, with a reason for each skipped task and a preview
- Add a timer to the host update that restores the old version unless the new one proves healthy
- Add a priority to a queued request that counts when money is short

### Out of Scope
- Updates without a yes - only the way back becomes automatic
- Priorities for bots without a budget - arrival order serves them

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/system-skilled-bots/backend/lib/event-poll-clickup.ts` | Modify | Catch-up with limits |
| `.skilled/skills/system-skilled-bots/backend/lib/host-deploy.ts` | Modify | Timer that restores |
| `.skilled/skills/system-skilled-bots/backend/lib/request-queue.ts` | Modify | Priority of a request |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-001 | The poll goes on after a backlog past its limit and lists what it skipped | A test with 5,000 changed tasks queues the newest and names the rest |
| REQ-002 | An update that does not prove healthy is undone | A test with a failing health check ends on the old version |
| REQ-003 | The timer stays off during a backup or a planned stop | A test holds the host and sees no restore |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-004 | With money for one of two requests the more important one runs | A test with a nearly used window starts the second request |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: No file has to be deleted by hand after an outage.
- **SC-002**: A failed update leaves the server on the version it had.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | The host update path of packet 014 | A change there moves this work | Read it again before planning |
| Risk | The timer undoes a good update | High | It stops on proof of health and names its reason when it acts |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

- How old may a missed ClickUp change be to still count?
<!-- /ANCHOR:questions -->

---


