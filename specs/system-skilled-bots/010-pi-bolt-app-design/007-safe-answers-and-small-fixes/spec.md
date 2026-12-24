---
title: "Feature Specification: Phase 7: safe-answers-and-small-fixes"
description: "A minimum wait before Enter sends an answer, a warning for stored secrets under 8 characters and one scroll fix in the steps view."
trigger_phrases:
  - "safe answers and small fixes"
  - "phase 7 safe answers and small fixes"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 7: safe-answers-and-small-fixes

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
| **Phase** | 7 of 13 |
| **Predecessor** | 006-research-pi-chat-ux-parity |
| **Successor** | 008-full-page-chat |
| **Handoff Criteria** | The wait, the warning and the scroll fix are tested, and every criterion is Met |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 7** of the Pi-Bolt design for the bots terminal app specification.

**Scope Boundary**: Three faults of the app as it stands today. No new look and no new layout.

**Dependencies**:
- The operator answer of 2026-12-24 that named these three points
- `../006-research-pi-chat-ux-parity/research/follow-up/short-secrets.md` and point 8 of `../006-research-pi-chat-ux-parity/research/follow-up/older-gaps.md`

**Deliverables**:
- A wait before an Enter that sends
- A warning when a short secret is stored and a note when a run uses one
- A steps view that never stops on an empty coloured row
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE
### Problem Statement

An Enter pressed right after the send line was drawn sends the answer, so a doubled or held Enter can approve a command nobody meant to approve. A stored secret under 8 characters is hidden nowhere, and nothing tells the operator so. In the steps view a coloured row without words can stay at the top after scrolling.

### Purpose

The operator gives a yes only on purpose and knows which stored secrets the app cannot hide.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -n 'card.press_enter\(\)|stirred\(now\)' .skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/overlay.rs
316:            match card.press_enter() {
317:                Enter::Nothing => card.stirred(now),
352:                Arrows::Nothing => card.stirred(now),
365:                card.stirred(now);
387:            card.stirred(now);

$ rg -n 'SECRET_MIN_LENGTH' .skilled/skills/system-skilled-bots/runtime/lib/run-steps.ts
68:const SECRET_MIN_LENGTH = 8;
174:    .filter((secret) => secret.length >= SECRET_MIN_LENGTH)
176:    .filter((form) => form.length >= SECRET_MIN_LENGTH)
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE
### In Scope

- Drop an Enter that would send until the send line has stood 350 ms without another Enter
- Warn at `bots secret set` when the value has fewer than 8 characters
- Write one note in a run that uses such a secret, with its name and never its value
- Make plain scrolling skip rows without words, as revealing a step already does

### Out of Scope

- Hiding short secrets - they match ordinary text too often, which is why the limit exists
- Refusing short secrets - the operator asked for a warning
- The new question screen - phase 12

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/card.rs` | Modify | The time the send line was drawn and the wait |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/overlay.rs` | Modify | Hands the clock to the card |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/live.rs` | Modify | Scrolling over rows without words |
| `.skilled/skills/system-skilled-bots/runtime/lib/secrets.ts` | Modify | The warning when a short value is stored |
| `.skilled/skills/system-skilled-bots/runtime/lib/run-steps.ts` | Modify | The note in a run |
| `.skilled/skills/system-skilled-bots/runtime/tests/` | Modify | Tests for the warning and the note |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | An Enter that would send an answer does nothing until the send line has stood 350 ms without another Enter |
| REQ-002 | A held or doubled Enter never sends an answer, on a permission and on a question |
| REQ-003 | A single Enter after the wait and a click on `Send` send as today |
| REQ-004 | `bots secret set` stores a value under 8 characters, exits 0 and warns that it will not be hidden, without printing the value |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-005 | A run that uses a stored secret under 8 characters shows one note with the name of the secret and never its value |
| REQ-006 | After plain scrolling the top row of the steps view always holds words |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: A test presses Enter every 30 ms for 2 seconds on a drawn send line and no answer is sent.
- **SC-002**: A test shows one Enter after 350 ms sends the answer exactly once.
- **SC-003**: `bots secret set` with an invented value of 7 characters exits 0, warns on stderr and prints the value nowhere.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Risk | The wait swallows an Enter that was meant | Med | 350 ms is the value the reviewed mock used, and the send line stays so a second press works |
| Risk | The note tells a reader of the run that a secret is short | Low | It names the secret only, and the steps file is already private to the operator |
| Dependency | The clock the app hands to a card | Low | It already reaches the card for the expiry |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: an empty secret is refused as today, before any warning
- Maximum input: many short secrets give one note each, once per run
- Failure path: a clock that jumps back restarts the wait and never shortens it
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- None that blocks this phase.
<!-- /ANCHOR:questions -->
