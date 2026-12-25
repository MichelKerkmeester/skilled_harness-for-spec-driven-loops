---
title: "Feature Specification: Phase 14: bots-list-over-lower-part"
description: "The bots list opens over the lower part of the page, so the conversation stays in view while you pick another bot."
trigger_phrases:
  - "bots list over lower part"
  - "phase 14 bots list over lower part"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 14: bots-list-over-lower-part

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
| **Phase** | 14 of 15 |
| **Predecessor** | 013-whole-screen-check |
| **Successor** | 015-six-picture-findings |
| **Handoff Criteria** | The list stands over the lower part of the page and both suites pass |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 14** of the Pi-Bolt design for the bots terminal app specification.

**Scope Boundary**: The place of the bots list and what follows from it. No new row, key or word in the list.

**Dependencies**:
- Phase 13, whose review names the place of the list as a follow-up
- The mock of phase 6, picture `mock-120-50-bots-a.png`

**Deliverables**:
- The list over the lower part of the page
- A test that fails on a page that moves or a click that lands beside the list
- Documents that name the place
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE
### Problem Statement

The bots list covered the whole terminal, so the conversation went away the moment you wanted to pick another bot. The approved mock draws the list over the lower part, and the last picture review named the difference.

### Purpose

The operator keeps the conversation in view while picking another bot.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ head -4 specs/system-skilled-bots/010-pi-bolt-app-design/013-whole-screen-check/pictures/80-g5-switch.txt
 Bots · 3                                                         ? 1 needs you
NEEDS YOU  1
❯ ? shop-helper  Needs you                                                   now
    Delete the old build folders?
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE
### In Scope

- Draw the list between two rules directly above the footer, as tall as its content
- Give the list the whole terminal where the page would keep fewer than three rows
- Keep clicks and the wheel off the page while the list is open
- Name the Option key the same way in every test frame, since 24 frames failed on Linux

### Out of Scope

- The look of the list itself - phase 15 takes it
- A list on a screen that is no conversation - it keeps the whole terminal, since no page stands under it

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/screens/` | Modify | Place, draw and click of the list |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/keys/mod.rs` | Modify | The name of the Alt key |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/` | Modify | Place, fallback, clicks and frames |
| `.skilled/skills/system-skilled-bots/` | Modify | Guide, references, design, catalog, playbook and changelog |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | On a conversation the list stands between two rules directly above the two footer lines, and the rows of the page above it do not move |
| REQ-002 | A click or a wheel step outside the rows of the list does nothing |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-003 | Where the page would keep fewer than three rows the list takes the whole terminal without rules |
| REQ-004 | A test frame names the Option key the same way on macOS and Linux |
| REQ-005 | The documents name the place of the list and its fallback |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `cargo test --test full_page` passes with a test for the place, the clicks and the way back at 120 by 40 and 80 by 24.
- **SC-002**: `cargo test --test full_page` passes with a test for the first size at which the list takes the whole terminal.
- **SC-003**: `specs/system-skilled-bots/010-pi-bolt-app-design/014-bots-list-over-lower-part/pictures` holds 12 PNG files of the running app at 120 by 40, 80 by 24 and 80 by 16.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Risk | A click lands on the page under the list and answers a question | High | The list holds the pointer as it holds the keys, and a test clicks every row outside it |
| Risk | A long list loses rows to the page | Med | It takes the whole terminal once the page would keep fewer than three rows |
| Dependency | The capture harness of phase 13 | Low | It is kept in that phase |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: a list with one bot stands in the same place and is shorter
- Maximum input: a list taller than the terminal takes all of it and scrolls as before
- Failure path: a terminal under the smallest size shows the one line that says so
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- None that blocks this phase.
<!-- /ANCHOR:questions -->
