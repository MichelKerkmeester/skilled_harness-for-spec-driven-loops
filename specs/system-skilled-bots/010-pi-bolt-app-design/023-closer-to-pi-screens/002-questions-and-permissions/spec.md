---
title: "Feature Specification: Phase 2: questions-and-permissions"
description: "The ask and permission screens match the approved proposals at 120 and 80 columns, with tabs for several questions and every safety check of an answer kept."
trigger_phrases:
  - "questions and permissions"
  - "phase 2 questions and permissions"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 2: questions-and-permissions

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-29 |
| **Branch** | `main` |
| **Parent Spec** | ../spec.md |
| **Phase** | 2 of 4 |
| **Predecessor** | 001-conversation-and-start |
| **Successor** | 003-lists-and-settings |
| **Handoff Criteria** | The six screens draw as the proposals at 120 by 40 and 80 by 24, every permission check keeps its test with unchanged assertions and an answer still takes two steps |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 2** of the Closer to Pi screens specification.

**Scope Boundary**: The six question and permission screens, their tabs, their descriptions at 80 columns, the tool row `● Ask ...` and the waiting line in the transcript. The shared transcript look belongs to phase 001. Lists and settings belong to phase 003. Pictures and docs belong to phase 004.

**Dependencies**:
- Phase 001, which owns the shared transcript look and the footer rows this phase draws under the question screen

**Deliverables**:
- The six screens ask, ask-send, ask-many, ask-many-send, approve and approve-send
- Tabs that say Question 1 to Question 8 and Send, with Send closed until every required question has an answer
- The tool row `● Ask ...` and the waiting line `✻ Waiting for your answer (asked HH:MM)` in the transcript
- Every permission check and every two-step rule kept with its tests unchanged
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement

The app draws a question and a permission as one long list with no descriptions at 80 columns. The transcript shows a run row with a clock and says only that a question was asked. Several questions fill one long screen with no way to see which one is answered and no separate Send screen.

### Purpose

The operator answers one question or several, and approves or refuses a permission, in screens that read like the approved proposals while every safety check of an answer stays.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior

The lines below are today's frames from `scratch/references/app-120-ask.txt`, `app-120-ask-send.txt`, `app-120-approve.txt` and `app-120-approve-send.txt`. These are the rows this phase changes.

```text
app-120-ask.txt
22:42  ? asked you a question                                                                               Ctrl+T Steps

   1. Best code wins
   2. Add them up
   3. Refuse the second
   4. Something else
 Nothing is chosen yet · 1-4 or ↑/↓ to choose · Esc for later

app-120-ask-send.txt
 ❯ Best code wins  Enter to send   Esc to change

app-120-approve.txt
22:42  ? asked for a permission                                                                             Ctrl+T Steps

   1. Yes
   2. Yes, and don't ask again for this exact command until tomorrow 22:42
   3. No, and tell shop-helper what to do instead

app-120-approve-send.txt
 ❯ Yes, and don't ask again for this exact command until ‹ tomorrow 22:42 ›
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add the ask, ask-send, ask-many, ask-many-send, approve and approve-send screens as the proposals draw them
- Add tabs that say Question 1 to Question 8 and Send, with answered marks and an answered count
- Add option descriptions under each option at 120 columns and beside each option at 80 columns
- Add the tool row `● Ask ...` and the waiting line `✻ Waiting for your answer (asked HH:MM)` to the transcript
- Keep every permission check, every two-step rule and the minimum wait before Enter sends
- Add the new marks to the glyph sheet with ASCII stand-ins for mono and ASCII

### Out of Scope
- The shared transcript look and the footer rows of phase 001
- The bots, health and settings screens of phase 003
- Pictures, the README, the design system and the release entry of phase 004
- Short question labels, which would need a new runtime field, so the tabs say Question 1 to Question 8
- Checkboxes, notes and previews in a question
- Any change to the checks of a permission or to the two steps of an answer
- Facts the app does not have, such as context use or a percentage done

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/system-skilled-bots/app/src/state/card.rs` | Modify | Tab labels, Send gating, review rows and one Enter on Send |
| `.skilled/skills/system-skilled-bots/app/src/event.rs`, `.skilled/skills/system-skilled-bots/app/src/keys/mod.rs`, `.skilled/skills/system-skilled-bots/app/src/keys/overlay.rs` and `.skilled/skills/system-skilled-bots/app/src/update/overlay.rs` | Modify | Shift+Tab, left and right between tabs |
| `.skilled/skills/system-skilled-bots/app/src/layout/overlay/question_screen.rs` | Modify | The six screens, descriptions, tab row, review and send lines |
| `.skilled/skills/system-skilled-bots/app/src/layout/overlay/card.rs` | Modify | The tab row window and the boxed review rows |
| `.skilled/skills/system-skilled-bots/app/src/components/question_card.rs` | Modify | Draw the new marks through the look for mono and ASCII |
| `.skilled/skills/system-skilled-bots/app/src/style/sheet.rs` | Modify | Add glyphs with ASCII stand-ins for tabs, arrows and end marks |
| `.skilled/skills/system-skilled-bots/app/src/state/timeline.rs` | Modify | Expose the ask count, kind and waiting state for the tool row |
| `.skilled/skills/system-skilled-bots/app/src/layout/chat/talk.rs` | Modify | Build the tool row and the waiting line for a waiting, answered or expired question |
| `.skilled/skills/system-skilled-bots/app/src/layout/chat.rs` | Modify | Place the two ask rows where the old run row stood |
| `.skilled/skills/system-skilled-bots/app/src/components/timeline_event.rs` | Modify | Draw the tool row and waiting line in the needs and quiet inks |
| `.skilled/skills/system-skilled-bots/app/tests/question_screen_frames.rs` | Modify | Frame tests for the six screens, tabs, 80 columns and ask rows |
| `.skilled/skills/system-skilled-bots/app/tests/answer_flow/batch.rs` | Modify | Tests for Send gating, one Enter on Send and Esc keeping picks |
| `.skilled/skills/system-skilled-bots/app/tests/answer_flow/typing.rs` | Modify | Test typed words under `Something else` |
| `.skilled/skills/system-skilled-bots/app/tests/answer_sizes.rs` | Modify | Test a long permission at 80 by 24 |
| `.skilled/skills/system-skilled-bots/app/tests/card_frames.rs` | Modify | Update tab label and review frame expectations |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:watch-set -->
### Watch Set
```text
.skilled/skills/system-skilled-bots/app/src/state/card.rs
.skilled/skills/system-skilled-bots/app/src/event.rs
.skilled/skills/system-skilled-bots/app/src/keys/mod.rs
.skilled/skills/system-skilled-bots/app/src/keys/overlay.rs
.skilled/skills/system-skilled-bots/app/src/update/overlay.rs
.skilled/skills/system-skilled-bots/app/src/layout/overlay/question_screen.rs
.skilled/skills/system-skilled-bots/app/src/layout/overlay/card.rs
.skilled/skills/system-skilled-bots/app/src/components/question_card.rs
.skilled/skills/system-skilled-bots/app/src/style/sheet.rs
.skilled/skills/system-skilled-bots/app/src/state/timeline.rs
.skilled/skills/system-skilled-bots/app/src/layout/chat/talk.rs
.skilled/skills/system-skilled-bots/app/src/layout/chat.rs
.skilled/skills/system-skilled-bots/app/src/components/timeline_event.rs
.skilled/skills/system-skilled-bots/app/tests/question_screen_frames.rs
.skilled/skills/system-skilled-bots/app/tests/answer_flow/batch.rs
.skilled/skills/system-skilled-bots/app/tests/answer_flow/typing.rs
.skilled/skills/system-skilled-bots/app/tests/answer_sizes.rs
.skilled/skills/system-skilled-bots/app/tests/card_frames.rs
```
<!-- /ANCHOR:watch-set -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | The ask screen draws as `scratch/proposals/ask-120.mk` and `scratch/proposals/ask-80.mk` at 120 by 40 and 80 by 24. The screen stands in place of the input, with the header and expiry on one row, the question, and each option with its number, label and description. At 80 columns the description stands beside the option. Nothing is chosen on open. |
| REQ-002 | The ask-send screen draws as `scratch/proposals/ask-send-120.mk` and `scratch/proposals/ask-send-80.mk`. The chosen answer keeps its number and description on the send line. `Enter to send` and `Esc to change` stand under it. Enter sends once and a second Enter sends nothing. Nothing is sent before Enter. |
| REQ-003 | The ask-many screen draws as `scratch/proposals/ask-many-120.mk` and `scratch/proposals/ask-many-80.mk`. A tab row under the top rule names Question 1 to Question N and Send in order, with a filled mark for an answered question and an empty mark for an unanswered one. The header says how many questions there are and the footer says how many are answered. One question stands at a time. |
| REQ-004 | The ask-many-send screen draws as `scratch/proposals/ask-many-send-120.mk` and `scratch/proposals/ask-many-send-80.mk`. It opens only when every required question has an answer. Opening it sends nothing, and Enter counts only after the minimum wait on a drawn Send screen, and Enter on a question never opens it: Tab, right, Alt+] or a click does, so one held key can never open it and send. Every question stands in full with its chosen answer number, label and description. The Send tab carries the done mark and `Enter to send` and `Esc to change` stand under the answers. Enter sends the whole set once as one answer call. |
| REQ-005 | The approve screen draws as `scratch/proposals/approve-120.mk` and `scratch/proposals/approve-80.mk`. The transcript shows the tool row `● Ask permission to delete` and the waiting line. The screen shows the whole command, the place it runs in and the expiry at 120 by 40 and 80 by 24 and when the command is long. Nothing is chosen on open. |
| REQ-006 | The approve-send screen draws as `scratch/proposals/approve-send-120.mk` and `scratch/proposals/approve-send-80.mk`. The send line keeps the chosen number and the full label with the end marks `‹ ... ›` on a standing permission. `Enter to send`, `←/→ to change the end` and `Esc to change` stand under it. The whole command and the place stay on screen until Enter. |
| REQ-007 | Nothing is chosen when a question or a permission opens. Every answer takes two steps: choose, then send. A highlight or a click chooses only and never sends. A second send after the first sends nothing. A key counts only after a frame showed what it acts on. An Enter sends only 700 ms after the last Enter that did something, so a held key cannot choose and send. A card that opened by itself takes no number for its first two seconds. |
| REQ-008 | The checks that refuse a yes for a cut command, a masked command, an expired question or a changed command keep their tests with unchanged assertions. The files are `tests/card_frames.rs`, `tests/answer_flow/lock.rs`, `tests/answer_flow/refusal.rs` and `tests/card_opens.rs`. A permission shows its whole command, its place and its expiry before a yes can be chosen, also at 80 by 24 and with a long command. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-009 | On a card with several questions Tab and right move to the next tab and Shift+Tab and left move to the one before. Tab wraps from the last open tab to Question 1, left and right stop at the ends. While words or a note are typed, left and right move the cursor in them and not the tabs. Alt+] and Alt+[ keep working. A permission keeps left and right for its end time. Outside such a card Shift+Tab still reads as Tab. A click on a tab name opens that tab. |
| REQ-010 | A click on a tab opens it and sends nothing. A held or repeated click opens nothing. A click on the Send tab opens the Send screen only when every required question has an answer. A click on an answer chooses and sends nothing. A click on the send line sends only after the chosen answer stood on a frame. |
| REQ-011 | With 5 to 8 questions at 80 columns the tab row keeps the shown tab in view. It shows a window of tabs around the shown tab. A cut left end shows `←` and a cut right end shows `→`. The Send tab stays reachable. A click lands on the drawn tab name. Tabs say Question 1 to Question 8 and no new runtime field is added. |
| REQ-012 | A required question must hold an answer before the Send tab opens. An optional question may stay empty and the Send tab still opens. An optional answer counts in the answered count and its tab mark when given. An empty optional question sends an empty answer entry. Required and optional tabs look the same apart from this rule. |
| REQ-013 | On a single send line Esc goes back one step to the options and lets go of the chosen answer. Typed words are kept. On a batch question tab Esc lets go of that tab's choice only and the other tabs keep their answers. On the Send screen Esc goes back to the last question tab and keeps every answer and note on every tab. With the evidence open Esc folds it first. With nothing chosen Esc leaves the card and the question waits. |
| REQ-014 | Choosing `Something else` opens the line for typed words under that number. Typing a letter opens the same line and selects `Something else`. The first Enter on non-empty words shows them in quotes on the send line and sends nothing. The second Enter sends them. Empty words are not sent. Esc on the confirmed words goes back to the words with them kept. Words over the limit are kept and not sent. On a batch the words stay on their own tab and leave only from the Send screen. |
| REQ-015 | While a question waits, the transcript shows the tool row `● Ask 1 question`, `● Ask 3 questions` or `● Ask permission to <deed>` and below it the still yellow waiting line `✻ Waiting for your answer (asked HH:MM)` with the local time of the ask. The waiting line has no timer and no tokens. After the answer lands the waiting line goes and the tool row stays with the same words in plain ink while the answered rows show who answered and when. After the expiry the waiting line goes and the tool row stays in plain ink beside the expired row. This phase adds only these two rows. |
| REQ-016 | At 120 by 40 and at 80 by 24 every screen keeps the facts the proposal draws: header, expiry, question, whole command, place and options on a permission, descriptions beside options at 80, tab row and footer keys. The long command scrolls in its evidence with `Enter Read on` and stays readable to the last row before a yes can be chosen. Times and counts stand one cell before the right edge. |
| REQ-017 | Every new mark draws one cell and has an ASCII stand-in in the glyph sheet: the filled and empty squares, the left and right arrows, the end marks and the waiting star. Mono and ASCII screens keep every meaning in words and marks. No meaning rests on colour alone. |
| REQ-018 | Only the Orca inks are used and yellow needs ink marks only what waits on the operator. No fact the app does not have is drawn. Required and optional come from the payload field `PayloadQuestion.required` in `src/model.rs` and no new runtime field is added. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: The frame tests in `tests/question_screen_frames.rs` draw all six screens at 120 by 40 and 80 by 24 and pass.
- **SC-002**: The protected safety tests in `tests/card_frames.rs`, `tests/answer_flow/lock.rs`, `tests/answer_flow/refusal.rs` and `tests/card_opens.rs` pass with unchanged assertions.
- **SC-003**: `cargo test --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml` exits 0 with no failed test.
- **SC-004**: `rg -c '\| Unmet \|' specs/system-skilled-bots/010-pi-bolt-app-design/023-closer-to-pi-screens/002-questions-and-permissions/acceptance-criteria.md` prints nothing when the phase closes.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | Phase 001 shared transcript look and footer rows | Med | This phase starts after phase 001 lands and adds only the two ask rows |
| Risk | One Enter on the Send screen could weaken the two-step rule | High | Opening Send never sends. Tests require nothing on tab move or click and one send only after a shown frame |
| Risk | New marks or descriptions could break mono and ASCII layouts | Med | Every mark has an ASCII stand-in in the glyph sheet and tests draw both looks |
| Risk | At 80 columns the command, place, expiry or tab row could vanish | High | Descriptions stand beside options, the tab row scrolls around the shown tab and frame tests check 80 by 24 |
| Risk | Replacing the run row could change other transcript screens | Med | Only a waiting question and its outcome use the two ask rows and the talk tests cover the rest |
<!-- /ANCHOR:risks -->

---


---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS

### Performance
- **NFR-P01**: The waiting line is still and adds no timer or refresh to an open question.

### Security
- **NFR-S01**: A permission shows its whole command, place and expiry before a yes can be chosen. No yes opens for a cut, masked, expired or changed command.

### Reliability
- **NFR-R01**: The app suite gives the same result on macOS and Linux and the same frames at 120 by 40 and 80 by 24.
<!-- /ANCHOR:nfr -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: an optional question left empty lets Send open and sends an empty entry. Empty `Something else` words cannot be sent.
- Maximum input: 8 questions at 80 columns scroll the tab row around the shown tab. A long command pages with `Enter Read on` and must be read to its end before a yes.
- Failure path: an expired or withdrawn question takes no answer, shows `Expired` or `Withdrawn`, drops the waiting line and sends nothing.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 12/25 | The six screens, card state, the tab row, two transcript rows and their tests |
| Risk | 12/25 | Every permission check and every answer rule must keep working |
| Research | 4/20 | The proposals and the current card model are already written |
| **Total** | **28/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- None.
<!-- /ANCHOR:questions -->

---
