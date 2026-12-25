---
title: "Feature Specification: Phase 10: quiet-tools"
description: "Tool calls fold into one quiet line, edits stay open and the coloured boxes go."
trigger_phrases:
  - "quiet tools"
  - "phase 10 quiet tools"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 10: quiet-tools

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
| **Phase** | 10 of 13 |
| **Predecessor** | 009-one-transcript |
| **Successor** | 011-working-line-input-and-slash |
| **Handoff Criteria** | No failure and no edit can hide in a fold, and every criterion is Met |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 10** of the Pi-Bolt design for the bots terminal app specification.

**Scope Boundary**: How a tool call, a command and a diff are drawn inside the transcript.

**Dependencies**:
- Phase 9
- D9 of `../006-research-pi-chat-ux-parity/goal.md`: a running command stays folded
- Section 4.4 of `../006-research-pi-chat-ux-parity/research/research.md`, points 1, 3 and 7 of `../006-research-pi-chat-ux-parity/research/follow-up/older-gaps.md` and point 6 of `../006-research-pi-chat-ux-parity/research/review/round-4.md`

**Deliverables**:
- Calls in a row as one sentence
- Commands as one line with their result
- Diffs that stay open at both sizes
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE
### Problem Statement

Three small steps take eleven rows, because each one is a coloured box. At 80 by 24 an edit can shrink to its title alone, and a running command without output says nothing.

### Purpose

The page reads like a conversation, and only changed lines carry a coloured ground.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -n 'ROOMY_FROM_ROWS' .skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/live.rs
84:const ROOMY_FROM_ROWS: u16 = 24;
227:    } else if size.cols >= RULED_SIDEBAR_FROM && size.rows >= ROOMY_FROM_ROWS {
240:        boxed: size.rows >= ROOMY_FROM_ROWS,
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE
### In Scope

- Fold calls in a row into one sentence
- Show a command as one line with its line count or its clock
- Keep every edit open
- Take the coloured boxes away
- Give the dot of a running step a colour of its own

**Amended 2026-12-24, from the approved mock.** Ctrl+O opens and folds the tool output on the page. The full transcript loses that key and keeps its slash command and its menu entry. `components/detail_block.rs` draws the detail of a conversation and no tool output, so it stays as it is.

### Out of Scope

- Two columns for a diff - it needs 150 columns, and one column is readable everywhere
- Live output lines under a running command - the operator chose folded
- New step data

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/step_row.rs` | Modify | Rows without boxes |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat/block.rs` | Modify | Groups and the fold rules |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat/groups.rs` | Create | The fold rules and the sentence of a group |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/live.rs` | Modify | The rows of an opened output, without boxes |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/style/look.rs` | Modify | Grounds of added and removed lines |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/style/sheet.rs` | Modify | The same grounds in each colour setting |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/design/DESIGN.md` | Modify | The same grounds in the token table |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/keys/chat.rs` | Modify | Ctrl+O opens and folds the output |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/text/highlight.rs` | Modify | Colours of a diff by role |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/selection.rs` | Modify | A copy without marks |
| `.skilled/skills/system-skilled-bots/THIRD-PARTY-NOTICES.md` | Modify | The notice of the interface plugin, when its code is followed |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | A failed call inside a folded group turns the dot red and the sentence says how many failed |
| REQ-002 | An edit, a new file and a patch never fold, at 120 by 40 and at 80 by 24 |
| REQ-003 | Folded and opened output hide stored secrets as before |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-004 | Reads, searches and commands in a row fold into one sentence |
| REQ-005 | A finished command is one line with its line count, and a running one shows its line count and its clock |
| REQ-006 | Ctrl+O or a click opens and folds the output |
| REQ-007 | Only changed lines have a coloured ground |
| REQ-008 | The dot of a running step has another colour than the mark of a reply |
| REQ-009 | A copy leaves out marks, branches and borders |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: A test folds four calls with one failure and finds a red dot and `1 failed`.
- **SC-002**: The approved frames at 120 by 40 and at 80 by 24 show the changed lines of an edit.
- **SC-003**: A test finds a ground colour only on rows of a diff.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Risk | A fold hides a failure or a change | High | Failures are counted in the sentence and edits never fold, each with a test |
| Risk | Wide letters break the columns of a diff | Med | A test with wide letters at 80 columns |
| Dependency | The licence of the interface plugin | Low | Read it in the first task and write the rules anew when it does not allow reuse |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: a command without output says so in its line
- Maximum input: opened output starts with 10 lines and says how many follow
- Failure path: a call without an end shows as stopped once the run is over
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- None that blocks this phase.
<!-- /ANCHOR:questions -->
