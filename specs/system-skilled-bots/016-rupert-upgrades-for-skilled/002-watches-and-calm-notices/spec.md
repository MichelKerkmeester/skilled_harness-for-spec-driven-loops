---
title: "Feature Specification: Watches and calm notices"
description: "Bots that watch a number and speak up only when it lasts, with quiet hours, no repeats and a notice for old secrets."
trigger_phrases:
  - "watches and calm notices"
  - "phase 2 watches and calm notices"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Watches and calm notices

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
| **Phase** | 2 of 5 |
| **Predecessor** | 001-research-rupert-upgrades-for-skilled |
| **Successor** | 003-ready-made-bots |
| **Handoff Criteria** | The requirements hold and the bots runtime suites pass on macOS and Linux |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 2** of the Rupert upgrades for Skilled Bots.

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
A bot that watches a number has to carry its own logic for how long is too long, when to stay quiet and what a missing reading means. Two runs with the same news send it twice, and nobody hears that a stored secret is years old.

### Purpose
A bot tells the operator once that something stays wrong, at an hour when it may.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
N/A: this is a draft. What the code does today is cited per idea in `../001-research-rupert-upgrades-for-skilled/research/research.md`, and it is measured again when the phase is planned.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add a read verb `bots watch check <rule file>` for use as a `precheck` that prints `[SILENT]` unless the rule fires
- Add one quiet window and one repeat window to delivery, where questions, approvals and failed runs always pass
- Add a readiness row for secrets older than a limit the operator sets
- Add one recipe that starts by recording only

### Out of Scope
- A change to the scheduler - `precheck` already runs before a model is called
- Alarms within seconds - a schedule has a floor of 15 minutes

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/system-skilled-bots/backend/lib/watch-rule.ts` | Create | State of one rule: armed, lasting, fired and cooling. Without it every operator writes this alone |
| `.skilled/skills/system-skilled-bots/backend/lib/delivery.ts` | Modify | Quiet window and repeat window |
| `.skilled/skills/system-skilled-bots/backend/lib/readiness.ts` | Modify | Row for old secrets |
| `.skilled/skills/system-skilled-bots/assets/recipes/` | Modify | The watch recipe |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-001 | A watch fires once when a value stays past its limit for the set time | A test feeds the readings: silent before, one notice, silent while it cools |
| REQ-002 | A missing reading keeps the state and never clears it | A test with a gap in the readings still fires |
| REQ-003 | No question, approval or failed run is held back | A test inside the quiet window sends all three |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-004 | A held notice goes out when the quiet window ends | A test moves the clock past the window and finds one send |
| REQ-005 | The secret row names the secret and its age and never a value | A test looks for the stored value in the output and finds none |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: A quiet check makes no model call.
- **SC-002**: The same news from two runs inside the repeat window is sent once.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | `precheck` of a bot, with its 60 seconds | A slow reading skips the run | The recipe reads a file that something else writes |
| Risk | A limit is a guess and the bot nags | Med | The recipe records for a while before it speaks |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

- Which number should the first watch look at?
- Is a year the right limit for an old secret?
<!-- /ANCHOR:questions -->

---


