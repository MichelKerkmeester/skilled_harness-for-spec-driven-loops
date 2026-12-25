---
title: "Feature Specification: Phase 12: questions-and-approvals"
description: "A question or a permission takes the place of the input, keeps every safety check and still needs two steps to send."
trigger_phrases:
  - "questions and approvals"
  - "phase 12 questions and approvals"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 12: questions-and-approvals

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P0 |
| **Status** | Complete |
| **Created** | 2026-12-24 |
| **Branch** | `worktrees/824-pi-chat-build` |
| **Parent Spec** | ../spec.md |
| **Phase** | 12 of 13 |
| **Predecessor** | 011-working-line-input-and-slash |
| **Successor** | 013-whole-screen-check |
| **Handoff Criteria** | Every check of a permission holds in the new look, and every criterion is Met |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 12** of the Pi-Bolt design for the bots terminal app specification.

**Scope Boundary**: Single questions and permissions with the data that exists today.

**Dependencies**:
- Phase 11 and the wait of phase 7
- D3 of the parent goal and D9 of `../006-research-pi-chat-ux-parity/goal.md`: two steps and a short send line
- Section 5 of `../006-research-pi-chat-ux-parity/research/research.md`, section D11 of `../006-research-pi-chat-ux-parity/research/astra-analysis.md` and points 2, 3, 4, 5 and 8 of `../006-research-pi-chat-ux-parity/research/review/round-4.md`

**Deliverables**:
- A question screen in place of the input
- A permission in the same look with all its checks
- The short send line
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE
### Problem Statement

A question is a boxed form of at most 64 cells with a `Send` button, unlike the rest of the page. The reviewed mock also left faults that must not reach the app: a digit on the send line does not choose, and the deny editor at 80 by 24 drops who asks and when it expires.

### Purpose

The operator answers where they type, sees what a yes would do and never sends an answer they did not choose.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -n 'press_enter|fn unread|fn deadline' .skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/card.rs --max-count 6
14://! operator could not see yet, so [`Card::press_enter`] drops them.
1056:    pub fn unread(&self) -> Option<Part> {
1117:    pub fn deadline(&self, now: EpochMs) -> Option<Deadline> {
1579:    pub fn press_enter(&mut self) -> Enter {
3730:        assert_eq!(card.press_enter(), Enter::ReadOn);
3754:        assert_eq!(card.press_enter(), Enter::Nothing);
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE
### In Scope

- Draw a question and a permission in place of the input
- End one question with a short send line that can be clicked
- Keep every safety check of a permission
- Fix the four faults the last review found on these screens
- Fold the screen away and bring it back

**Amended 2026-12-24.** The place above the input and the fold key reach files the first table left out. They are added below, and no safety check of a permission moves.

### Out of Scope

- Several questions, checkboxes, notes and previews - they need new runtime fields and are later work
- Other channels - they read the same item and do not change

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/card.rs` | Modify | Digits on the send line, nothing chosen at the start |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/overlay/card.rs` | Modify | The screen in place of the input |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/question_card.rs` | Modify | The rows of a question |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/keys/overlay.rs` | Modify | Keys and hints |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/overlay.rs` | Modify | Fold and bring back |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/keys/mod.rs` | Modify | The action of the fold key |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/mod.rs` | Modify | Runs the fold action |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat.rs` | Modify | The room of the question at the bottom |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/screens/mod.rs` | Modify | The page first, then the question over the input |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/overlay/question_screen.rs` | Create | The rows of the new screen |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/answer_flow/fold.rs` | Create | Fold and bring back |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/question_screen_frames.rs` | Create | The approved frames |
| `.skilled/skills/system-skilled-bots/THIRD-PARTY-NOTICES.md` | Modify | The notice of the question plugin |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | Every answer takes two steps, one that chooses and one that sends, and the wait of phase 7 holds for both looks |
| REQ-002 | A permission opens with nothing chosen |
| REQ-003 | A yes needs the whole command on the screen, a masked command gets no yes, and an expired or changed permission cannot be sent |
| REQ-004 | A standing permission is offered only when the runtime allows it and names its end |
| REQ-005 | At 80 by 24 the deny editor still shows who asks, the question, the command and the expiry |
| REQ-006 | A digit on the send line goes back with that option chosen, so the next send carries it |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-007 | A question or permission takes the place of the input and the conversation stays above it |
| REQ-008 | One question ends with a short send line, by Enter or by click |
| REQ-009 | A folded permission says that typing does not answer it, and Ctrl+] brings it back, also when the terminal reports Ctrl+5 |
| REQ-010 | The hint on the deny row says that Enter denies and asks for instructions |
| REQ-011 | A long option wraps under its number at 60 columns |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: The card tests that refuse a yes for a cut, masked, expired or changed command pass with their assertions unchanged.
- **SC-002**: A test opens a permission, presses Enter twice with a second between and finds nothing allowed.
- **SC-003**: A test presses `2` on the send line of option 1 and the next send carries option 2.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Risk | The new look weakens a check of a permission | High | The checks stay in the card, their tests stay unchanged and run after every task |
| Risk | A small window hides what a yes would do | High | Rows for command, bot and expiry are the last to give way |
| Dependency | The licence of the question plugin | Low | It is MIT and its notice is added |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: a question without options opens as a text answer
- Maximum input: a command longer than the screen must be read to its end before a yes
- Failure path: a refused send keeps the chosen answer and shows the reason
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- None that blocks this phase.
<!-- /ANCHOR:questions -->
