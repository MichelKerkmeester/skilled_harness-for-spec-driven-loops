---
title: "Feature Specification: Phase 13: whole-screen-check"
description: "Every state of the finished app at two sizes beside the Pi pictures, judged by a fresh reviewer."
trigger_phrases:
  - "whole screen check"
  - "phase 13 whole screen check"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 13: whole-screen-check

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-24 |
| **Branch** | `worktrees/824-pi-chat-build` |
| **Parent Spec** | ../spec.md |
| **Phase** | 13 of 15 |
| **Predecessor** | 012-questions-and-approvals |
| **Successor** | 014-bots-list-over-lower-part |
| **Handoff Criteria** | Every criterion is Met and the operator chose how the branch lands |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 13** of the Pi-Bolt design for the bots terminal app specification.

**Scope Boundary**: Pictures, a review, the faults it finds and the documents. No new feature.

**Dependencies**:
- Phases 7 to 12
- The harness in `../006-research-pi-chat-ux-parity/scratch/harness` and its Pi pictures
- Section E8 of `../006-research-pi-chat-ux-parity/research/astra-analysis.md`

**Deliverables**:
- Pictures of the real app beside Pi
- A review without an open P0 or P1
- Documents that describe the app as it is
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE
### Problem Statement

The earlier phases were judged part by part and no whole screen was held beside Pi, so the app met its criteria and still read as a dashboard.

### Purpose

The operator sees whole screens of the real app beside Pi before the work lands.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ ls specs/system-skilled-bots/010-pi-bolt-app-design/006-research-pi-chat-ux-parity/pictures
compare
index.md
mock
pi
today
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE
### In Scope

- Take pictures of the real app in five groups of states at two sizes
- Lay each one beside its Pi picture
- Let a fresh reviewer judge whole screens
- Test the hard cases of keys, mouse and window size
- Bring the documents in line

### Out of Scope

- The full questionnaire and messages into a running bot - they are later work and get no picture
- Runs with a real model - the pictures use the stand-in with invented bots

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `pictures/` | Create | Pictures of the app and the sheets beside Pi |
| `review.md` | Create | The rounds of the review |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/` | Modify | The hard cases |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/README.md` | Modify | Keys and look |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/design/DESIGN.md` | Modify | The page as it is |
| `.skilled/skills/system-skilled-bots/` | Modify | Terminal reference, playbook and changelog |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | Pictures of the real app show every state of the five groups at 120 by 40 and at 80 by 24, each beside its Pi picture where Pi has that state |
| REQ-002 | A fresh review of whole screens ends without an open P0 or P1, in at most 3 rounds, and a round whose P0 and P1 count does not fall stops with its findings kept |
| REQ-003 | Tests cover a held Enter, a double press, a click that slips, a resize on the send line and a switch of bots with an open question |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-004 | No picture holds a real bot, name, path or secret |
| REQ-005 | Reference, playbook, README and changelog name the keys and views of the app as built |
| REQ-006 | What is not built is listed by name |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `specs/system-skilled-bots/010-pi-bolt-app-design/013-whole-screen-check/pictures` holds one PNG per state at 120 by 40 and at 80 by 24.
- **SC-002**: A fresh Opus review of the final pictures reports 0 open P0 and 0 open P1, in at most 3 rounds. A round whose P0 and P1 count does not fall stops with its findings kept as follow-ups.
- **SC-003**: `cargo test` passes with a test each for a held Enter, a double press, a click that slips, a resize on the send line and a switch of bots with an open question.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Risk | The review never ends | Med | At most 3 rounds and a stop when nothing improves |
| Risk | Approved frames hide a fault everyone got used to | Med | The reviewer did not build the page and sees whole screens beside Pi |
| Dependency | The capture harness | Low | It made the pictures of phase 6 and is kept in that phase |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: a conversation without messages is one of the states
- Maximum input: the longest diff, thought and question of the stand-in are among the states
- Failure path: a picture that cannot be taken is listed with the reason and blocks its state
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- None that blocks this phase.
<!-- /ANCHOR:questions -->
