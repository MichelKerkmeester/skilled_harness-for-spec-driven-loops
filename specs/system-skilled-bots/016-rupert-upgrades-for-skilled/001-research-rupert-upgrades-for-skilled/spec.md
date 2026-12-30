---
title: "Feature Specification: Research of Rupert"
description: "Fifteen research rounds over the open source agent swarm Rupert, ending in ten ranked ideas for Skilled Bots."
trigger_phrases:
  - "research rupert upgrades for skilled"
  - "phase 1 research rupert upgrades for skilled"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Research of Rupert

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
| **Phase** | 1 of 13 |
| **Predecessor** | None |
| **Successor** | 002-watches |
| **Handoff Criteria** | The operator picked the features, one phase each |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 1** of the Rupert upgrades for Skilled Bots.

**Scope Boundary**: Reading and comparing only. No source file changes.

**Dependencies**:
- The Rupert checkout at commit fc78a8f123f

**Deliverables**:
- `research/research.md` with ten ranked ideas
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
Skilled Bots runs well on a Mac and a server, and nobody had compared it with an always-on agent swarm. Rupert is such a swarm, and its good ideas were unread.

### Purpose
The operator gets a ranked list of ideas worth taking, each with evidence on both sides and the smallest build.

<!-- BEGIN GENERATED: deep-research/spec-findings -->
### Research Findings (abridged from `research/research.md`)

Ten ideas of Rupert fit Skilled Bots. None needs a database, an open port or a new skill mode.

- **Ranks 1 to 3:** watches that speak up only when it lasts, forgotten promises in mail or chat exports and findings with a refutation and a date.
- **Ranks 4 to 7:** quiet hours without repeats, a one-command demo, tickets proposed from meeting notes and catching up after a long ClickUp outage.
- **Ranks 8 to 10:** a server update that goes back by itself, a notice for old secrets and the most important work first.

Three choices belong to the operator: bots that ask each other, a pretend model for the demo and chats that are not kept.
<!-- END GENERATED: deep-research/spec-findings -->
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ ls research/lineages/muse/iterations | wc -l
8
$ ls research/lineages/flash/iterations | wc -l
7
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Read Rupert at commit fc78a8f123f in fifteen rounds by two workers
- Compare each idea with our code and with earlier plans of this track
- Rank the survivors and name the choices that belong to the operator

### Out of Scope
- Building any idea - each follow-up phase waits for a yes
- Running Rupert - it is read as data only

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `research/research.md` | Create | The synthesis with ten ranked ideas |
| `research/lineages/` | Create | The rounds of the two workers |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-001 | All fifteen rounds ran and are kept | `ls research/lineages/muse/iterations research/lineages/flash/iterations` shows 8 and 7 files |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-002 | Each ranked idea names a line on both sides | Sections 4 to 8 of `research/research.md` carry SOURCE marks for Rupert and for our skill |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `research/research.md` ranks ten ideas and lists what was turned down.
- **SC-002**: The Convergence Report names the stop reason and fifteen rounds.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | The Rupert checkout under `context/`, ignored by git | The citations cannot be opened again without it | Clone it at the named commit |
| Risk | A quote of a worker is wrong. 54 citations did not match word for word | Med | The lead opened both sides of ranks 1 to 10, and Non-Claims names the rest |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

- None for the research. The operator answered section 10 of `research/research.md` on 2026-12-30: bots may ask each other, chats that are not kept become a switch and the demo gets no pretend model.
<!-- /ANCHOR:questions -->

---


