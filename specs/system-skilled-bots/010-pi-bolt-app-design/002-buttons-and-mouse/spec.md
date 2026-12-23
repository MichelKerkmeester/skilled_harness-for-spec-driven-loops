---
title: "Feature Specification: Phase 2: buttons-and-mouse"
description: "Answers, Send and Take back become real buttons that light up, act on release and send with a second click."
trigger_phrases:
  - "buttons and mouse"
  - "phase 2 buttons and mouse"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 2: buttons-and-mouse

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|---|---|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-23 |
| **Branch** | `worktrees/809-pi-bolt-app-design` |
| **Parent Spec** | ../spec.md |
| **Phase** | 2 of 5 |
| **Predecessor** | 001-research-pi-bolt-terminal-design |
| **Successor** | 003-pi-look |
| **Handoff Criteria** | Every criterion is Met, the suite passes and the new pictures were looked at |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 2** of the Pi-Bolt design for the bots terminal app specification.

**Scope Boundary**: How a press, a release and a pointer move act in the app, and how the answers of a card, Send and Take back are drawn. Nothing in the bots runtime changes.

**Dependencies**:
- The operator answer of 2026-12-23: two clicks for everything
- Section 7 of the research: the dangers of a click and the guard for each

**Deliverables**:
- Buttons for the answers, Send, the way back and Take back
- The press and release rule for every click of the app
- Tests for each danger and pictures at 120, 80 and 46 columns
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The answers on a card are lines of text that nobody can tell from buttons, and the button that sends hides in the footer. The app acts when the mouse button goes down, so a slip of the hand or a click that only brings the window to the front already acts.

### Purpose
The operator answers a bot with two clicks on buttons that look and behave like buttons, and no single click ever sends.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -n 'MouseEventKind::' .skilled/skills/system-skilled-bots/runtime/bots-tui/src/event.rs
345:            MouseEventKind::ScrollUp => Some(Msg::Wheel { up: true }),
346:            MouseEventKind::ScrollDown => Some(Msg::Wheel { up: false }),
349:            MouseEventKind::Down(MouseButton::Left)
359:            MouseEventKind::Down(MouseButton::Left) => Some(Msg::Click {
363:            MouseEventKind::Drag(MouseButton::Left) => Some(Msg::Drag {
367:            MouseEventKind::Up(MouseButton::Left) => Some(Msg::Release),
621:            map_event(at(MouseEventKind::ScrollDown)),
625:            map_event(at(MouseEventKind::ScrollUp)),
629:            map_event(at(MouseEventKind::Down(MouseButton::Left))),
632:        assert_eq!(map_event(at(MouseEventKind::Moved)), None);
634:            map_event(at(MouseEventKind::Down(MouseButton::Right))),

$ rg -n 'never sends' .skilled/skills/system-skilled-bots/runtime/bots-tui/README.md .skilled/skills/system-skilled-bots/runtime/bots-tui/src .skilled/skills/system-skilled-bots/USER-GUIDE.md | cut -c1-210
.skilled/skills/system-skilled-bots/runtime/bots-tui/README.md:206:| Question card | `1` to `9`, `Up` and `Down` | Choose an answer. Choosing never sends. Without a choice the arrows scroll a text that is longe
.skilled/skills/system-skilled-bots/runtime/bots-tui/README.md:209:| Question card | A click on an answer | Choose it, while the screen holds the mouse. A click never sends |
.skilled/skills/system-skilled-bots/runtime/bots-tui/README.md:263:On the page and in the message box every letter is text. The commands that have a letter in the bots panel stand in the command menu under thei
.skilled/skills/system-skilled-bots/USER-GUIDE.md:1422:**The question card**: nothing is chosen when it opens. `1` `2` `3` or `Up` and `Down` choose an answer and `Enter` sends it. A click chooses and never sen
.skilled/skills/system-skilled-bots/runtime/bots-tui/src/lib.rs:416:    // is worth posting, and a terminal that never sends one keeps the screen's behaviour unchanged.
.skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/chat.rs:1644:/// with the whole paste. A paste never sends.
.skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/chat.rs:2258:    /// A paste adds text to the draft while typing, each line break as one line feed, and never sends.
.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/README.md:125:`palette_confirm_shown(state)` reports whether the frame shows the confirm line whole, and the key handler asks it before a send, so
.skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/README.md:111:`open_question` opens the card of one listed question and reads the change its run left behind. The card itself is the model in `sta
.skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/overlay.rs:537:/// none is open. It chooses and never sends.
.skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/overlay.rs:556:/// Puts a pasted text into the words. It never chooses an answer and never sends. A card that
.skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/shell.rs:179:            // A filtered list that armed no row runs nothing on Enter, so a near match never sends a command.
.skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/chat.rs:134:    /// key draws only where this names the conversation on screen, so `Enter` never sends a line
.skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/mod.rs:247:            // reaches the draft and Enter never sends.
.skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/mod.rs:253:            // The file list takes the keys it names while it is open, so Enter never sends.
.skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/mod.rs:815:    // A click on an answer chooses it and never sends, and one on a question at rest opens it with
.skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/card.rs:1401:    /// A click on an answer chooses it and never sends. The second click of a double click, which
.skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/card.rs:1504:    /// Takes a pasted text. It never chooses an answer by its number and never sends.
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Act on release, and only when press and release hit the same button or the same cell
- Draw each answer as a filled button with a look for rest, pointer over it, pressed, chosen and locked
- Draw `Send` and `Change` as buttons on the card, below the answers
- Make `Take back` and the footer hints light up and act by the same rule
- Add the two missing guards: the first click after the window gets focus and a card that opened or moved under the pointer

### Out of Scope
- One click that sends - the operator chose two clicks for everything
- Steps, thoughts and tool boxes - phase 3
- A new terminal mode - pointer moves already arrive

### Files to Change

| File Path | Change Type | Description |
|---|---|---|
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/event.rs` | Modify | Press, release with its cell and pointer moves as messages |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/app.rs` | Modify | Time of the press, of the focus and of the last frame |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/mod.rs` | Modify | Arm on press, act on release, keep the pointer place |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/overlay.rs` | Modify | What a click on a card button does |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/mod.rs` | Modify | The button names and the pointer state |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/overlay/card.rs` | Modify | Answers as buttons and the row with Send |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/screens/bot_page.rs` | Modify | Which button stands under a cell |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/footer_keys.rs` | Modify | Hints light up under the pointer |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/style/` | Modify | Inks for the five looks of a button |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/README.md`, `.skilled/skills/system-skilled-bots/USER-GUIDE.md`, `.skilled/skills/system-skilled-bots/ARCHITECTURE.md` | Modify | The lines about a click |
| `../../008-live-run-view/008-design-perfection/design/drawings.md` | Modify | Lines 261 and 412 |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/terminal-screen/mouse-click-targets.md` | Modify | The hand test |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|---|---|
| REQ-001 | A button acts when the mouse button comes up, and only when it went down on the same button |
| REQ-002 | One click chooses an answer and a second click on `Send` sends it. No single click sends |
| REQ-003 | A locked Yes cannot be chosen by a click and the card says why |
| REQ-004 | A second press within 500 ms never does something new |
| REQ-005 | A press within 300 ms after the window got focus acts on no button |
| REQ-006 | A button acts only when it stood in its place for 300 ms before the press |
| REQ-007 | Every key does what it does today |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|---|---|
| REQ-008 | A button shows rest, pointer over it, pressed, chosen and locked in colour, in mono and in ASCII |
| REQ-009 | A card without room for the row of `Send` keeps the send hint in the footer |
| REQ-010 | Text can still be selected by dragging and copies on release |
| REQ-011 | The documents say that a click on `Send` sends |
| REQ-012 | The lead looked at pictures of the running app at 120, 80 and 46 columns |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: Two clicks on buttons answer a question in the running app and one click never does
- **SC-002**: Each danger of section 7 of the research has a test that fails without its guard
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|---|---|---|---|
| Risk | An answer is sent by mistake | High | Six guards with one test each, and Take back for 10 seconds as today |
| Risk | Selecting text breaks, since it uses the same press and release | Med | A press on a button starts no selection, every other press does as today |
| Dependency | tmux reports focus only with `focus-events` on | Low | Without the report the guard is silent and two clicks still protect |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: a card with nothing chosen draws `Send` locked and a click on it does nothing
- Maximum input: nine long replies wrap inside their buttons and stay whole
- Failure path: a release without a press, as after a lost event, does nothing
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- None. The number of clicks was answered by the operator.
<!-- /ANCHOR:questions -->
