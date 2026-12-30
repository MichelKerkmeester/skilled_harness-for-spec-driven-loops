---
title: "Feature Specification: Phase 1: lookup-reach"
description: "Make the printed history lookup work from any folder and for 24 hours after the claim."
trigger_phrases:
  - "lookup reach"
  - "phase 1 lookup reach"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 1: lookup-reach

<!-- SPECKIT_LEVEL: 1 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 1 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-30 |
| **Branch** | `main` |
| **Parent Spec** | ../spec.md |
| **Phase** | 1 of 3 |
| **Predecessor** | None |
| **Successor** | 002-operator-messages |
| **Handoff Criteria** | Its acceptance criteria are met in its own commit |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 1** of the session handover changes. It ships on its own and needs no other phase.

**Scope Boundary**: only the files listed below.

**Dependencies**: none

**Deliverables**: the change, its tests and its documents
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The history lookup lets the next session read what the handoff note left out. It fails when the shell stands in another checkout, and it stops working 30 minutes after the claim.

### Purpose
A receiver can look up the earlier session for a full day from any folder.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
N/A: the counts come from local session logs, read 2026-12-30 by the research packet `z_other/016-in-session-handover-upgrades`.

46 of 188 Claude sessions got a `state_missing` refusal and 28 got `locator_stale`. All six `state_missing` cases read had run the command from the wrong checkout.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Print the session's absolute folder in the lookup command
- Raise the lookup lifetime from 30 minutes to 24 hours

### Out of Scope
- A refresh command - the longer lifetime solves the same failure without a write
- Offering the lookup after a compaction - earlier use was 3 of 25

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/hooks/session-handover/history/lib/lookup-offer.ts` | Modify | Absolute folder in the command, length limit |
| `.skilled/hooks/session-handover/history/lib/cli.ts` | Modify | Lifetime constant |
| `.skilled/hooks/session-handover/handoff-protocol.md`, `.skilled/hooks/session-handover/history/README.md`, `.skilled/skills/system-spec-kit/feature-catalog/` lookup pages | Modify | State the new behavior |
<!-- /ANCHOR:scope -->

---


<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-001 | The printed lookup command answers when run from another checkout or from outside any repository | Given a claimed note, When its printed lookup command runs from another checkout, Then it prints the earlier session's turns |
| REQ-002 | A lookup answers up to 24 hours after the claim and is refused with `locator_stale` after that | Given a claim, When a lookup runs 2 hours later and again past 24 hours, Then the first answers and the second prints `locator_stale` |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: A receiver can look up the earlier session for a full day from any folder.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Risk | Hook state is cleaned after 24 hours | Low | The lifetime matches that cleanup |
<!-- /ANCHOR:risks -->

---


---


---



<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- None. The operator chose a 24 hour lifetime on 2026-12-30, because the saved state is cleaned up at that age.
<!-- /ANCHOR:questions -->

---


