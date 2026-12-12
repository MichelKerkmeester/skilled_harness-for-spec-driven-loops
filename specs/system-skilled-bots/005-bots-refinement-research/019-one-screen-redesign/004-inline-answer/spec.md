---
title: "Feature Specification: Phase 4: inline-answer"
description: "Answering a question still means a docked panel reached through the Inbox tab, and one Enter on an approval acts at once. This phase answers in place on the card: the first Enter arms the least-granting answer, the second sends, and a receipt names the next waiting item."
trigger_phrases:
  - "inline answer"
  - "phase 4 inline answer"
  - "answer in place"
  - "enter twice arms answer"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 4: inline-answer

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P0 |
| **Status** | In Progress |
| **Created** | 2026-12-12 |
| **Branch** | `worktrees/679-bots-claude-code-dark-match` |
| **Parent Spec** | ../spec.md |
| **Phase** | 4 of 8 |
| **Predecessor** | 003-bot-page-timeline |
| **Successor** | 005-remove-tabs-keymap |
| **Handoff Criteria** | All 46 answer_flow tests pass on the card path, Enter twice is pinned, and the suites pass |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 4** of the one-screen redesign of the bots terminal screen, where a grouped bots panel and one timeline per bot replace the tabs.

**Scope Boundary**: The card's answer state, its keys, the receipt and Alt+N landing. The docked panel stays reachable from the Inbox tab until 005.

**Dependencies**:
- 003: the read-only card on the page

**Deliverables**:
- The `Overlay` state machine driving the inline card, with an `armed` flag per item id
- First Enter arms `Approve once` (never a grant); a second Enter sends; Esc disarms; digits pick
- A receipt line naming the next waiting item; selection follows the bot to its new group
- Alt+N lands on the next waiting bot's card
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
An open question is answered in a panel docked over the list, reached by jumping to the Inbox tab, so the operator leaves the bot's page to answer it. The one-screen mockup draws `Approve once` as a filled default, and wired literally a single Enter would approve, while the palette's own rule is that one stray Enter never acts on a bot. The answer-flow suite of 46 tests pins the lock, no-write and refusal rules that any move must keep.

### Purpose
An open question is answered where it is read, with two deliberate presses and a receipt, and never with a standing grant by default.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ cat .skilled/skills/system-skilled-bots/runtime/bots-tui/tests/answer_flow.rs .skilled/skills/system-skilled-bots/runtime/bots-tui/tests/answer_flow/*.rs | grep -c '#\[test\]'
46
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Move the `Overlay` state machine (Idle, Typing, Sending, Refused, Gone) onto the inline card and add `armed: Option<ItemId>` to `OverlayView`.
- Bind the card keys: first Enter arms the least-granting option, second Enter sends, Esc disarms, digits pick, `y` and `n` keep their meaning, a grant keeps its confirm step.
- Draw a receipt line after a send (`Approved once`, `Denied`, the chosen label, or `Expired`) naming the next waiting item, and let the selection follow the bot to its new group.
- Make Alt+N select the next bot that needs you and put the cursor on its card.

### Out of Scope
- Removing the docked panel and the Inbox tab - phase 005.
- Multi-bot answers and the answered history - phase 005's palette homes.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `$C/src/state/overlay.rs` | Modify | `armed` per item id; the default option rule |
| `$C/src/update/overlay.rs`, `$C/src/update/answers.rs` | Modify | Open, arm, send, disarm and receipt transitions |
| `$C/src/keys/overlay.rs` (becomes the card keys) | Modify | Enter arms then sends; digits pick; Esc disarms |
| `$C/src/components/question_card.rs`, `$C/src/layout/overlay.rs` | Modify | Armed and receipt states; list math reused inline |
| `$C/src/update/lists.rs` | Modify | Alt+N lands on the card; selection follows the bot |
| `$C/tests/answer_flow/*.rs`, `$C/tests/golden/panels.txt` | Modify | Open trigger on the card; arming cases; card frames |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | Every one of the 46 answer_flow tests passes with the card as the open path; only the open trigger changes, never a write assertion. |
| REQ-002 | The first Enter on a card arms the least-granting option (`Approve once` for an approval; nothing for a free question until a row is picked); only a second Enter on the same armed item id sends. |
| REQ-003 | No key in the composer or on the page sends an answer: an Enter that reaches the composer types or sends chat only. |
| REQ-004 | A standing grant is never the armed default and keeps its confirm step. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-005 | After a send a receipt line names the decision in words and the next waiting item, and the selection follows the answered bot to its new group. |
| REQ-006 | Alt+N selects the next bot that needs you, in `attention::rank` order, and puts the cursor on its card. |
| REQ-007 | An item that closes while armed (answered elsewhere or expired) disarms and shows `Expired` or `Answered elsewhere`, and Enter does nothing to it. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `cargo test --locked --test answer_flow` prints 46 passed or more and 0 failed.
- **SC-002**: A key test shows one Enter arms and writes nothing, and the second Enter writes one answer.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | 003's read-only card | Nothing to arm | 004 starts after 003's handoff row is met. |
| Risk | A refresh moves the selection so the second Enter answers another bot's item | High | Arming is keyed on item id; a send checks the armed id equals the card's id, pinned by a test that refreshes between the presses. |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS
<!-- /ANCHOR:nfr -->

### Performance
- **NFR-P01**: Arming draws in the same frame as the key press.

### Security
- **NFR-S01**: An answer is written only by the explicit second press on the armed item id; no write path skips the lock.

### Reliability
- **NFR-R01**: A send that fails keeps the typed or picked answer and shows the refusal, as `answer_flow/refusal.rs` pins.

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: A free question with no options: the first Enter opens typing, nothing is armed until text exists.
- Maximum input: Nine or more options: digits 1 to 9 pick, the list scrolls for the rest.
- Failure path: The item expires between the two presses: the second Enter does nothing and the card shows `Expired`.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 13/25 | About 900 LOC over about 12 files |
| Risk | 14/25 | The answer safety contract and its 46 tests |
| Research | 4/20 | The flows are drawn in the interaction review |
| **Total** | **31/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- None.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Parent Spec**: See `../spec.md`
- **Implementation Plan**: See `plan.md`
- **Task Breakdown**: See `tasks.md`
- **Verification Checklist**: See `tasks.md`
- **Acceptance Criteria**: See `acceptance-criteria.md`
- **Goal**: See `goal.md`
