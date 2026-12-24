---
title: "Feature Specification: Phase 8: full-page-chat"
description: "The chat takes the whole terminal in the Orca colours, with a new footer and input and the bots list on demand."
trigger_phrases:
  - "full page chat"
  - "phase 8 full page chat"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 8: full-page-chat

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
| **Phase** | 8 of 13 |
| **Predecessor** | 007-safe-answers-and-small-fixes |
| **Successor** | 009-one-transcript |
| **Handoff Criteria** | The approved frames of the full page match at both sizes, and every criterion is Met |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 8** of the Pi-Bolt design for the bots terminal app specification.

**Scope Boundary**: The frame around the conversation, its colours and the bots list. How a turn is drawn stays as it is until phase 9.

**Dependencies**:
- Phase 7
- D9 and D10 of `../006-research-pi-chat-ux-parity/goal.md`: list on demand and the Orca colours
- Section 4.1, 6 and 8 of `../006-research-pi-chat-ux-parity/research/research.md` and points 3, 7, 9 and 10 of `../006-research-pi-chat-ux-parity/research/review/round-4.md`

**Deliverables**:
- A conversation page without panel, header, tabs, schedule or key legend
- A bots list that opens over the page and closes again
- One table of colour roles with the Orca values
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE
### Problem Statement

A panel, a header, tabs, a schedule, rules and a key legend stand around every conversation. They leave the chat 83 of 120 columns and 54 of 80, and at 80 columns a diff is gone.

### Purpose

The conversation is the page, and other bots are one key away without taking the focus.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -n 'pub const RULED_SIDEBAR|pub const LIVE_PANEL_FROM' .skilled/skills/system-skilled-bots/runtime/bots-tui/src/style/metrics.rs
34:pub const RULED_SIDEBAR_FROM: u16 = 60;
39:pub const LIVE_PANEL_FROM: u16 = 100;
47:pub const RULED_SIDEBAR_MIN: u16 = 25;
51:pub const RULED_SIDEBAR_MAX: u16 = 40;
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE
### In Scope

- Draw the conversation over the full width at every size the app supports
- Open the bots list on demand and keep the draft
- Show a waiting question of another bot in the footer
- Move the colours to named roles with the Orca values
- Keep every management view reachable

### Out of Scope

- The order and look of steps - phases 9 and 10
- The working line, the growing input and the slash list - phase 11
- A side panel - the operator chose the list on demand

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/frame.rs` | Modify | The page without its frame |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat.rs` | Modify | Full width |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/overlay.rs` | Modify | The bots list as a layer over the page |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/screens/` | Modify | The conversation as the page, the list and the clicks on both |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/sidebar.rs` | Modify | The list on demand, with the whole status of each bot |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/footer_keys.rs` | Modify | Two quiet lines and the cue for another bot |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/composer.rs` | Modify | The input between two rules |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/header.rs` | Modify | No header over a conversation |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/tab_strip.rs` | Delete | The strip of tabs goes |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/keys/` | Modify | A key for the list and for every view |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/` | Modify | Opening and closing the list, and no send before a frame was drawn |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/` | Modify | What the list, the help and the footer read |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/style/metrics.rs` | Modify | Widths of the panel that goes |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/style/sheet.rs` | Modify | Roles with the Orca values |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/style/look.rs` | Modify | The same roles at 256 and 16 colours |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/design/DESIGN.md` | Modify | The same roles, which a test compares |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/design/mockups.md` and `.skilled/skills/system-skilled-bots/runtime/bots-tui/design/chat-mockups.md` | Modify | The approved screens of the new page |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/full_page.rs` | Create | The acceptance tests of this phase |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/` | Modify | Moved tests and approved frames of the new page |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/README.md` | Modify | The keys and the page in words |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | At 120 by 40 and at 80 by 24 a conversation uses the full width, without panel, header, tabs, schedule or key legend |
| REQ-002 | Every view the tabs and the panel open today still opens by a key and by a slash command |
| REQ-003 | A question of another bot shows in the footer and never moves the focus or changes the draft |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-004 | The bots list opens with Option+S and with `/bots`, closes with Esc and gives the draft back unchanged |
| REQ-005 | The footer cue for another bot names `/bots` beside its Option key |
| REQ-006 | A row of the bots list shows the whole status of the bot, and the footer cue is not shown while the list is open |
| REQ-007 | Every colour comes from a named role with the Orca value, and `DESIGN.md` holds the same values |
| REQ-008 | A terminal with 256 or 16 colours still tells done, failed and waiting apart |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: The approved frames of a conversation at 120 by 40 and at 80 by 24 hold no panel, no header, no tab and no key legend.
- **SC-002**: A test opens every view of today by its key and by its slash command.
- **SC-003**: A test opens and closes the bots list over a half-written draft, and the draft is unchanged.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Risk | Focus and navigation rest on the permanent panel | High | A test per view before the panel goes |
| Risk | Option plus a letter types a character in some terminals | Med | `/bots` always works and the cue names it |
| Dependency | The operator tries the keys in their own terminals | Low | The slash command does not wait for it |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: a new conversation shows an empty page with the input at the bottom
- Maximum input: a list longer than the page scrolls and keeps the chosen row in view
- Failure path: a terminal below the smallest size shows the message of today
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- None that blocks this phase.
<!-- /ANCHOR:questions -->
