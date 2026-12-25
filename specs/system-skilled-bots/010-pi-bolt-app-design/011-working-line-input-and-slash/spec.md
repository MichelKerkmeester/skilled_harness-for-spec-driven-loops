---
title: "Feature Specification: Phase 11: working-line-input-and-slash"
description: "A line above the input names the current work, the input grows and slash commands stand under it."
trigger_phrases:
  - "working line input and slash"
  - "phase 11 working line input and slash"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 11: working-line-input-and-slash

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
| **Phase** | 11 of 13 |
| **Predecessor** | 010-quiet-tools |
| **Successor** | 012-questions-and-approvals |
| **Handoff Criteria** | The working line names the right step, and every criterion is Met |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 11** of the Pi-Bolt design for the bots terminal app specification.

**Scope Boundary**: The rows at the bottom of the page: activity, input, slash list and key hints.

**Dependencies**:
- Phase 10
- Sections 4.5 and 4.6 of `../006-research-pi-chat-ux-parity/research/research.md`, point 2 of `../006-research-pi-chat-ux-parity/research/follow-up/older-gaps.md` and point 2 of `../006-research-pi-chat-ux-parity/research/review/round-3.md`

**Deliverables**:
- A working line that names the work
- An input that grows with the window
- A slash list of five rows
- An answer to whether the bots list can name an old step
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE
### Problem Statement

The working line says how long a bot works and how many steps it took, far above the input, and never what it does. The input stops at 6 rows, and the slash list takes twenty rows and lifts the input to the top.

### Purpose

The operator sees what the bot does right where they type, and typing never moves the page more than needed.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -n 'COMPOSER_MAX_ROWS' .skilled/skills/system-skilled-bots/runtime/bots-tui/src/style/metrics.rs
76:pub const COMPOSER_MAX_ROWS: usize = 6;

$ rg -n 'words: format!' .skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/working_line.rs
49:                words: format!("working {took}"),
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE
### In Scope

- Move the working line above the input and name the step
- Let the input grow to 30 percent of the rows, at least 5
- Show five slash commands under the input
- Test whether a tool that ended can still be named as running
- Name only keys that work in a plain terminal

**Amended 2026-12-24, from the approved mock.** The elapsed time in the working line is the clock that REQ-007 lets move.

### Out of Scope

- Sending a message into a running turn - every program needs its own way and the unknowns are open
- Costs or tokens that a program does not report

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/working_line.rs` | Modify | The name of the work and the star |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/composer.rs` | Modify | The growing input |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/style/metrics.rs` | Modify | The limit of the input |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/palette_panel.rs` | Modify | Five rows under the input |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/palette.rs` | Modify | The place of the list |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/keys/chat.rs` | Modify | Key assignments and hints |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/keys/mod.rs` | Modify | The key that takes a queued line back |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/event.rs` | Modify | Reads that key from the terminal |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/slash_list.rs` | Create | The five rows under the input |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/screens/bot_page.rs` | Modify | The place of the working line |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat.rs` | Modify | The rows of input, list and working line |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/mod.rs` | Modify | Take back a queued line and clicks on the list |
| `.skilled/skills/system-skilled-bots/runtime/lib/run-control.ts` | Modify | Only when the test shows an old step |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | The working line stands directly above the input and names the step that runs, or the command when one runs |
| REQ-002 | A line sent during a run is called queued until a run takes it, and it can be taken back |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-003 | The input grows to 12 rows at 40 rows and to 7 rows at 24 rows |
| REQ-004 | `/` shows at most five commands under the input, and the footer stays in place |
| REQ-005 | A test settles whether the bots list can name a tool that already ended, and a fault it shows is fixed |
| REQ-006 | Every key hint names a key that a plain terminal sends, so a new line is Ctrl+J |
| REQ-007 | Only the star, the dot of a running step and the clock move |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: The approved frames show the running command in the row above the input at 120 by 40 and at 80 by 24.
- **SC-002**: A test types 20 lines and finds an input of 12 rows at 40 rows and of 7 rows at 24 rows.
- **SC-003**: The approved frame after `/` shows at most five commands under the input.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Risk | A new key clashes with a key of the steps view | Med | One table of keys per view, checked by a test |
| Risk | The working line names an old step | Med | The test for it comes before the line is moved |
| Dependency | The operator tries Ctrl+T, Ctrl+N and Ctrl+X in their terminals | Low | Slash commands do the same |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: `/` with no match says that no command fits
- Maximum input: a text above the limit scrolls inside the input
- Failure path: a run that ends while a line is queued starts it as the next run, as today
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- None that blocks this phase.
<!-- /ANCHOR:questions -->
