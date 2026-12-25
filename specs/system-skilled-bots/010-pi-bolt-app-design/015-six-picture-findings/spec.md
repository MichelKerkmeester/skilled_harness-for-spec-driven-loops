---
title: "Feature Specification: Phase 15: six-picture-findings"
description: "The six small findings the last picture review left open are repaired, each with a test."
trigger_phrases:
  - "six picture findings"
  - "phase 15 six picture findings"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 15: six-picture-findings

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P2 |
| **Status** | Complete |
| **Created** | 2026-12-25 |
| **Branch** | `worktrees/824-pi-chat-build` |
| **Parent Spec** | ../spec.md |
| **Phase** | 15 of 15 |
| **Predecessor** | 014-bots-list-over-lower-part |
| **Successor** | None |
| **Handoff Criteria** | Every criterion is Met and the operator chose how the branch lands |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 15** of the Pi-Bolt design for the bots terminal app specification.

**Scope Boundary**: The six findings by number, 2 to 7 of picture round 3. No other change of the page.

**Dependencies**:
- `../013-whole-screen-check/review.md`, picture round 3, findings 2 to 7
- The mock of phase 6

**Deliverables**:
- Six repairs in the app
- A test for each
- Pictures of the changed states and documents in line
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE
### Problem Statement

The last picture review left six small findings open. None hides a fact, but each makes the reader look twice: two buttons look the same, the row that counts hidden lines moves, and a key that opens output is not in sight.

### Purpose

The operator reads each state of the page at the first look.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ sed -n 1,3p specs/system-skilled-bots/010-pi-bolt-app-design/013-whole-screen-check/pictures/80-g1-slash.txt

  ↑ 32 lines above · PgUp · The cart total is wrong when a code is entered twic…

```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE
### In Scope

- Make the button Enter presses the only one that stands out
- Keep the marker of a cut page on the first row
- Part the calls of an opened group with a blank row
- Name Ctrl+O on every command that has output
- Start both lists in the column of the page and write the headings in normal case
- Mark the changed words also where one line became more

### Out of Scope

- A header and a footer around a diff - the review did not keep them as a follow-up
- A run with a real model - the operator said "do not start factory runs yet"

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/` | Modify | Buttons, call line, headings and list rows |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/` | Modify | Marker, groups, slash list and changed words |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/` | Modify | The tests and the approved frames |
| `.skilled/skills/system-skilled-bots/` | Modify | Guide, references, design and playbook |
| `pictures/` | Create | The changed states at two sizes |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | While words are typed, the button Enter presses is bold on its own ground and `Change` is quiet on the page |
| REQ-002 | The marker of a cut page stands on the first row, and never over two blank rows |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-003 | An opened group has one blank row above each call |
| REQ-004 | The line of a call with output names Ctrl+O where the row has room, also while it is open |
| REQ-005 | From 40 columns on, both lists start in the column of the page. The headings of the bots list are in normal case |
| REQ-006 | A removed line and the added line that reads like it mark only their changed words, also in a block of several lines |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `cargo test` passes with a test for each of the six findings.
- **SC-002**: `specs/system-skilled-bots/010-pi-bolt-app-design/015-six-picture-findings/pictures` holds 14 PNG files of the running app, seven states at 120 by 40 and at 80 by 24.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Risk | A changed heading breaks a scenario that looks for the old word | Med | Every scenario was searched for the old words |
| Risk | A margin cuts a bot name on a phone | Med | Below 40 columns the lists keep the first column |
| Risk | Two lines are compared that have nothing in common | Low | A pair needs two thirds of the old line and a third of the new one |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: a command that printed nothing names no key
- Maximum input: a block with more than 64 pairs of lines gets no marks
- Failure path: a row too narrow for the key drops it whole and keeps the exit code
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- None that blocks this phase.
<!-- /ANCHOR:questions -->
