---
title: "Feature Specification: Phase 2: small-window-fixes"
description: "In a small terminal window the bots app cannot send an answer to a long question, hides who waits and cuts values short. This phase builds the five approved small-window changes and stops an early answer number from reaching a bot as a chat message."
trigger_phrases:
  - "small window fixes"
  - "phase 2 small window fixes"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 2: small-window-fixes

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P0 |
| **Status** | Complete |
| **Created** | 2026-12-22 |
| **Branch** | `worktrees/795-live-run-view` |
| **Parent Spec** | ../spec.md |
| **Phase** | 2 of 7 |
| **Predecessor** | 001-multi-line-secret-scan (by folder number only, this phase does not depend on it) |
| **Successor** | 003-step-recorder-and-follow (by folder number only, the next phase in the app line is 005-live-view-screen) |
| **Handoff Criteria** | The one-thing-at-a-time layout below 60 columns stands and the crate gate passes, so 005 can add the live view as a third screen |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 2** of the Live view of what each bot does and a terminal app that works in small windows specification.

**Scope Boundary**: Only the Rust terminal app `bots-tui`, its design documents and the documents that describe the app. No runtime code, no JSON shape and no contract number changes.

**Dependencies**:
- None. This phase can start beside 001.
- Decision Q002 in `../decision-record.md`: all five proposals are approved. It replaces the older decision D001, which put the list above the page.
- `../shared-contract.md` section 4: the second line of a working bot is not filled with its last output. Phase 006 puts the current step there.

**Deliverables**:
- The fix for the early answer number, then five units, one per proposal of `../scratch/small-window/report.md`
- Tests and golden frames for each unit
- Updated design documents, user documents and playbook scenarios
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
In a small terminal window an operator cannot answer a long question. The app ignores Enter and does not say why. It also hides who waits, drops the key the operator needs and cuts names and values short. Right after start, an answer number can even reach a bot as a chat message.

### Purpose
The operator can read and answer every question, see who waits and read every value in full at any window size from 24 columns by 8 rows.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior

Measured on 2026-12-22 with a throwaway test in a copy of the crate. The test is not kept. It drives the reducer with a question of 260 characters and three answers. "Picked" is the key `1` and then six times Enter. "Typed" is `t`, `ok` and then five times Enter. A 1 means the answer was sent.

```text
$ cargo test --locked --offline --test zz_probe -- --nocapture
24x24 picked_sent=0 typed_sent=0
32x24 picked_sent=0 typed_sent=0
40x24 picked_sent=1 typed_sent=0
50x24 picked_sent=1 typed_sent=1
59x24 picked_sent=1 typed_sent=1
60x24 picked_sent=1 typed_sent=0
40x12 picked_sent=0 typed_sent=0
80x12 picked_sent=0 typed_sent=0
70x24 picked_sent=1 typed_sent=1
80x24 picked_sent=1 typed_sent=1
```

The same test pressed Alt+N, `1` and Enter before the questions were read. The first block is before the first status read. The second is after it.

```text
before=true toast=Some("nothing waits on you") overlay=false mode=Main
draft="1"
enter -> [ChatSend { bot: BotId("hello"), text: "1" }]
before=false toast=Some("nothing waits on you") overlay=false mode=Typing
draft="1"
enter -> [ChatSend { bot: BotId("hello"), text: "1" }]
```

**Cause of the early answer.** Alt+N runs `NextNeedsYou` (`src/update/mod.rs:1010`). The questions are not read yet, so it finds none and says "nothing waits on you". That is false. No question opens, so the number lands in the message field and Enter sends it to the bot.

The test also showed two more facts at 40x24. After a pick the card shows its lines 1 to 12, and a page read moves it back to lines 0 to 10. With the question open, Ctrl+O opens nothing.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

Paths starting with `src/`, `tests/` or `design/` stand under `.skilled/skills/system-skilled-bots/runtime/bots-tui/`. "Finding" means a numbered finding of `../scratch/small-window/report.md`.

### In Scope
- **Early answer**: hold the keys after Alt+N until the questions are read, so no answer reaches the message field.
- **Unit 1, answer every question** (findings 1, 2, 3, 6, 7, 9, 15 for paths and 17): the answers and the send line stay in place and only the question scrolls.
- **Unit 2, keep the key you need and show failures** (findings 5, 9 for the deadline of the open question and 11): key hints get shorter before they go, and a failed read is named in the top line.
- **Unit 3, the list or the page below 60 columns** (findings 10 and 13): Tab switches and the app opens on the list.
- **Unit 4, rows that tell bots apart** (finding 8): the name gets the whole first line and a long name is cut in the middle.
- **Unit 5, read every value in full** (findings 4, 14, 15 for paths and 16): long values wrap and the command menu gets clearer words.

### Out of Scope
- What a working bot does now, in its list row - phase 006 owns it (finding 12)
- Wide tables that turn into raw text - the code does this on purpose at `src/text/markdown.rs:419` and no proposal covers it (finding 15)
- The approved question card from 80 columns up - its look stays, only its answers stop scrolling away
- The 60 column threshold - it stays
- An edit of the old decision record that holds D001 - Q002 already names the replacement
- The live view screen - phase 005

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `src/text/mod.rs` | Modify | A word too wide for the line breaks after `/`, then after `-` |
| `src/state/mod.rs` | Modify | Field for the held keys, field for the drawn part of the question, no more expanded page |
| `src/app.rs` | Modify | After a drawn frame, record which part of the question it showed |
| `src/update/mod.rs` | Modify | Hold keys after an early Alt+N, keep the question in place on resize, Tab and clicks by view |
| `src/update/lists.rs` | Modify | Open the owed question once the questions are read |
| `src/update/overlay.rs` | Modify | Send only after the whole question was drawn |
| `src/update/reads.rs` | Modify | A page read keeps the question in place |
| `src/update/chat.rs` | Modify | Open on the list below 60 columns |
| `src/layout/chat.rs`, `src/layout/overlay.rs` | Modify | Rows of the open question, two column text margin |
| `src/layout/frame.rs`, `src/style/metrics.rs` | Modify | One view fills the body below 60 columns |
| `src/layout/palette.rs` | Modify | Values wrap in run detail and health |
| `src/keys/overlay.rs`, `src/keys/shell.rs`, `src/keys/mod.rs`, `src/state/context.rs` | Modify | Key names and the removed expand and collapse keys |
| `src/state/attention.rs` | Modify | Bots that may wait while the questions are not read |
| `src/state/health.rs`, `src/state/palette.rs` | Modify | The whole answer, order of the run facts, menu words |
| `src/components/question_card.rs`, `scroll_marker.rs`, `timeline_event.rs`, `turn.rs` | Modify | Question view, markers, deadline, margin |
| `src/components/footer_keys.rs`, `header.rs`, `status_line.rs` | Modify | Short hints, failed read, counts |
| `src/components/sidebar.rs` | Modify | Two lines of a bot row |
| `src/components/health_page.rs`, `help_panel.rs`, `first_run.rs`, `pane_frame.rs`, `palette_panel.rs` | Modify | Whole values, "more" markers, menu words, no stray `❯` |
| `src/screens/mod.rs`, `src/screens/bot_page.rs`, `src/screens/bot_panel.rs` | Modify | Draw one view, question view, no stacked panel |
| `tests/answer_flow/card.rs`, `tests/answer_flow/typing.rs`, `tests/chat/flow.rs`, `tests/panes/panel.rs`, `tests/render_keys.rs` | Modify | New tests and changed expectations |
| `tests/golden.rs`, `tests/golden/*.txt` | Modify | Frames at small sizes |
| `design/DESIGN.md`, `design/mockups.md`, `design/chat-mockups.md` | Modify | New layout rules and the frames that change |
| `specs/system-skilled-bots/003-openbot-parity-build/003-terminal-screen/001-ux-and-component-map/design/mockups.md` and `specs/system-skilled-bots/003-openbot-parity-build/010-conversations/001-chat-ux-and-pane-map/design/mockups.md` | Modify | Copies that `design/write-frames.sh` writes and CI compares |
| User documents and playbook scenarios | Modify | Listed one by one in `plan.md` section 5 |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:watch-set -->
### Watch Set
```text
.skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/overlay.rs
.skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/mod.rs
.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/overlay.rs
.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/frame.rs
.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/footer_keys.rs
.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/header.rs
.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/sidebar.rs
.skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/health.rs
.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/golden.rs
```
<!-- /ANCHOR:watch-set -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | Alt+N before the questions are read, then `1` and Enter, produces no `ChatSend` and leaves the draft as it was. When the read lands, the oldest question opens. When the read fails, the app says the questions were not read. |
| REQ-002 | A question of 260 characters with three answers can be answered at 24x24, 32x24, 40x24, 50x24, 59x24, 60x24, 40x12 and 80x12, with a picked answer and with a typed answer. |
| REQ-003 | An answer is sent only after every line of the question was drawn, while the whole chosen answer is on the screen and after two presses (choose, then send). A burst of Enter keys that arrives before the next frame is drawn sends nothing. Changed: see ADR-001 in `decision-record.md`. |
| REQ-004 | Below 60 columns the app shows the list or the page, never both. Tab switches. With at least one bot the app opens on the list. |
| REQ-005 | At every width from 24 columns the top line shows how many bots need the operator. When the questions were not read it says `Questions not read` instead of showing no count. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-006 | An open question keeps the chosen answer in view after a resize and after a page read. |
| REQ-007 | The open question shows its deadline at every width, and nothing in it names a key that does nothing. |
| REQ-008 | From 80 columns up the approved question card keeps its box, title and deadline. Its answers and its send line stay in place when the question scrolls. Changed: see ADR-001 in `decision-record.md`. |
| REQ-009 | A key hint uses its short form before it is dropped, and hints are dropped from the last one. The first hint is always shown from 24 columns. An error in the bottom line is not dropped to make room for a hint after the first. Changed: see ADR-001 in `decision-record.md`. |
| REQ-010 | While the first read of the questions has failed, each bot with an open question in the status read stands under `MAY NEED YOU` with the line `Open question, text not read`. |
| REQ-022 | A waiting question of the shown bot is open by itself, drawn as the approved question card with one answer per line, so no key press is needed to reach it. With an empty message box it holds the keys: a number or an arrow picks and `Enter` sends. With words in the message box the draft keeps the keys, and a click on an answer opens the question and picks that answer. A first click picks and a second click on the picked answer sends. `Esc` closes the question to write a message, and it stays closed until the operator opens it again or another question arrives. No key and no click on a visible answer ever becomes a chat message. Words sent from the message box while a question of that bot waits never go out as a message either, because the bot refuses every message until its question is answered. The app opens the question with those words as the answer, picked when they name an answer or its number, and one more `Enter` sends it. Added on 2026-12-22 after the operator typed `1` at an unopened question and it went to the bot as a message: "the choice should be claude code style, where you can click the buttons not just type". The operator then typed `approve` twice with the same result: "keeps failing, the app is bugged" |
| REQ-011 | Below 60 columns message text starts two columns in, a click never reaches the hidden view and a resize across 60 columns keeps the view that held the keys. |
| REQ-012 | A bot row gives its whole first line to the mark and the name. A name that is too long is cut in the middle, so its ending stays. |
| REQ-013 | The second line of a bot row opens with the age. A waiting bot shows the asking sentence of its question. A working bot does not show its last output. A live bypass stays marked. |
| REQ-014 | Run detail shows the whole answer of a run, not only its first line. |
| REQ-015 | In run detail and health no value is cut. From 60 columns a long value wraps under its value column. Below 60 columns the label stands above its value. A page that goes on shows how many lines are left. |
| REQ-016 | A pane without a text row draws no `❯`. Help says when more keys are below. First-run commands wrap and are never cut. |
| REQ-017 | The command menu says what each command does and shows the real command of the chosen entry at the bottom. The command names stay. |
| REQ-018 | A path that is too wide for its line breaks after a `/`, else after a `-`. Copying it gives the same text back without an added space or line break. |
| REQ-019 | Each unit records golden frames at small sizes, and the frames at 80x24 and 120x40 change only where a requirement here asks for it. |
| REQ-020 | Every document and playbook scenario listed in `plan.md` section 5 describes the new behavior. |
| REQ-021 | The crate gate passes: format, clippy, all tests, release build and the comparison of the design copies. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: The table in Measured Behavior, run again as a kept test, shows an answer sent for every size, picked and typed.
- **SC-002**: The early Alt+N test shows no `ChatSend`.
- **SC-003**: The golden frame of the list at 40x24 and of the page at 40x24 each fill the whole body.
- **SC-004**: `cargo test --locked` on the crate manifest ends without a failed test.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | Status rows of kind `needs-you` in the existing status read | Without them `MAY NEED YOU` has no source | They are in the payload today, see `tests/fixtures/payloads/status.json` |
| Risk | Enter now reads on and later sends. `src/app.rs:944` handles all waiting keys before it draws, so a burst could send a question nobody saw | High | A part of the question counts as seen only after a frame that showed it was drawn. A test sends a burst without a draw |
| Risk | Removing the stacked layout leaves dead keys or click areas | Med | Delete the names in one task and prove it with `rg`. Clippy fails on unused code |
| Risk | Units record golden frames at the same time and overwrite each other | Med | Only one unit records at a time, see `plan.md` section 3 |
| Risk | Changing `wrap` changes chat text that a search or a copy reads | Med | Keep the join marks of `wrap_joined` and test the copied text |
| Risk | New menu words change what a typed filter finds first | Low | Command names still match first. One test types `pau` and expects `pause` |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS
<!-- /ANCHOR:nfr -->

### Performance
- **NFR-P01**: No new read and no new timer. The app issues the same reads per refresh as before.

### Security
- **NFR-S01**: No answer leaves without the two presses and the drawn question of REQ-003. The approve, deny and grant steps keep their confirm line.
- **NFR-S02**: Every new line of text goes through the existing `printable` function, so a bot cannot send control codes to the terminal.

### Reliability
- **NFR-R01**: No new crate and no change to `Cargo.lock`.

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: with no bots the page is shown at every width, as today, and Tab does nothing. Alt+N with a finished read and no question still says "nothing waits on you".
- Maximum input: a chosen answer taller than the answer area is shown from its first line, the arrows scroll it and it must be drawn to its end before it can be sent.
- Failure path: the questions read fails while Alt+N is held. The hold ends, the message field gets no held key and the app says the questions were not read.
- Changed question: when the open question gets another text or another item, the drawn part starts again from zero. A resize that changes the line breaks does the same. The resize changed: see ADR-001 in `decision-record.md`.
- Smallest window: at 24x8 the question view keeps at least one question line, the chosen answer and the send line.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 22/25 | About 35 source files in one crate, tests, golden frames and documents |
| Risk | 17/25 | The answer path is a safety rule. No data shape and no wire contract changes |
| Research | 6/20 | Causes were found in the code and most were measured |
| **Total** | **45/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

None blocks the build. The plan settles these points where the report and its mockups leave room:

- The mockup of the list at 40 columns still shows the read age, while the text says it goes below 60 columns. Decision: it goes, and the top line names the other view at its right end in both views.
- Should the last output fill the second line of a working bot, as the mockup shows? Decision: no, `../shared-contract.md` section 4 rules it out.
- Where does the bypass mark go when the name takes the whole first line? Decision: it takes the place of the age at the start of the second line.
<!-- /ANCHOR:questions -->

---
