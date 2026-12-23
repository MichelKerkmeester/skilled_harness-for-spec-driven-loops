---
title: "Feature Specification: Phase 3: pi-look"
description: "Whole thoughts in grey italics, tool calls as coloured boxes, the last five output lines, a clock and marked words in an edit."
trigger_phrases:
  - "pi look"
  - "phase 3 pi look"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 3: pi-look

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
| **Phase** | 3 of 5 |
| **Predecessor** | 002-buttons-and-mouse |
| **Successor** | 004-live-thoughts-and-text |
| **Handoff Criteria** | Every criterion is Met and an Opus high reviewer compared the pictures with those of Pi |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 3** of the Pi-Bolt design for the bots terminal app specification.

**Scope Boundary**: How finished and running steps are drawn in the chat and in the steps view. Which facts the recorder writes does not change.

**Dependencies**:
- Phase 2 for the rule that a click acts on release
- Sections 2, 5 and 8 of the research: the rules of Pi and what to port

**Deliverables**:
- The drawing of thoughts, tool boxes, commands and edits after Pi
- A notice for the translated code
- Pictures beside those of Pi and an independent review
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The chat shows only the last sentence of a thought and one thin line per step. A finished command shows its last line, an edit does not say which words changed, and success or failure is easy to miss.

### Purpose
A run reads in the bots app the way it reads in Pi: whole thoughts, one coloured box per tool call and the end of its output.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -n 'fn last_sentence|pub fn thought_words|fn last_line|FOLDED_WORDS' .skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout
.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/overlay/card.rs:1863:    fn last_line(&self, line: LastLine) -> Vec<Line> {
.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/live.rs:76:const FOLDED_WORDS: [usize; 3] = [10, 6, 2];
.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/live.rs:199:    let [roomy, small, tight] = FOLDED_WORDS;
.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/live.rs:463:    let [roomy, small, _] = FOLDED_WORDS;
.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/live.rs:682:    folded(rows, None, FOLDED_WORDS[1])
.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/live.rs:745:fn last_line(record: &StepRecord) -> Vec<StepLine> {
.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat/talk.rs:722:pub fn thought_words(text: &str) -> String {
.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat/talk.rs:778:fn last_sentence(text: &str) -> &str {
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Show a thought whole in the chat, as Markdown in grey italics, and fold it by a click
- Draw each tool call as a full-width box whose ground says running, done or failed
- Show the last five lines of a command, the number of earlier lines and `Took 1.1s`, and a running clock
- Show the lines around an edit and mark the changed words
- Keep the clock time, the verb and the fact at the right edge, which Pi lacks

### Out of Scope
- Text that grows while it arrives - phase 4
- Output that grows while a command runs - phase 5
- The 16 extra themes and the speed work of Pi-Bolt - no change on our screen
- The list of running agents - its licence was not read

### Files to Change

| File Path | Change Type | Description |
|---|---|---|
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat.rs`, `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat/talk.rs` | Modify | Whole thoughts and boxes in the running part of the chat |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/live.rs` | Modify | Five lines, earlier lines, clock, context of an edit |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/step_row.rs` | Modify | The ground of a box and the italics of a thought |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/text/changed_words.rs` | Create | Which words differ between two lines. No code compares words today |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/style/` | Modify | Inks of the thought, the box and the marked word |
| `.skilled/skills/system-skilled-bots/THIRD-PARTY-NOTICES.md` | Modify | The MIT texts of Pi and Pi-Bolt |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/README.md`, `.skilled/skills/system-skilled-bots/runtime/bots-tui/design/DESIGN.md` | Modify | What a step looks like |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|---|---|
| REQ-001 | The chat shows a thought whole, in grey italics, as Markdown |
| REQ-002 | A tool call is a full-width box and its ground says running, done or failed |
| REQ-003 | Mono and ASCII mode tell the three states apart without colour |
| REQ-004 | A folded command shows its last five lines, how many stand above and how long it took |
| REQ-005 | Tool output stays plain text and never becomes a link, Markdown or an escape code |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|---|---|
| REQ-006 | A folded edit shows the lines around the change and marks the changed words |
| REQ-007 | A window under 24 rows keeps the short form of today |
| REQ-008 | A click folds and opens a thought |
| REQ-009 | The notices name Pi and Pi-Bolt with the full licence text |
| REQ-010 | An Opus high reviewer compared pictures of our app with those of Pi and found no open P0 or P1 |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: A whole thought and a coloured box per tool call stand in pictures of the running app
- **SC-002**: An independent reviewer names no difference to Pi of high weight that this phase owns
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|---|---|---|---|
| Risk | More rows per step, so a small window shows fewer steps | Med | The short form of today stays under 24 rows |
| Risk | Hundreds of golden frames change at once | Med | Read the frame diff by kind of change before accepting it |
| Dependency | The pictures of Pi from phase 1 | Low | They stand in the research folder |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: a thought without text shows `Thinking` and its time, as a withheld one does today
- Maximum input: a thought longer than the room keeps its end and says how many lines stand above
- Failure path: a step cut by the recorder says what went, as today
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- None.
<!-- /ANCHOR:questions -->
