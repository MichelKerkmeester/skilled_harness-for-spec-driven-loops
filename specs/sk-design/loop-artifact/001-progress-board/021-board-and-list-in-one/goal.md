---
title: "Goal: Board and list in one"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "board and list in one goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "sk-design/loop-artifact/001-progress-board/021-board-and-list-in-one"
    last_updated_at: "2027-01-01T17:10:00Z"
    last_updated_by: "claude-opus-5-6"
    recent_action: "One view for board and list, file trees and a graph with links"
    next_safe_action: "None, the phase is closed"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "board-goal-021"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Board and list in one

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** A reader sees on one board what a phase is about, which files it holds and how it connects to the others.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | The folder name is the caption and the description the larger text, in the same colours in every state. |
| D2 | Board and List are one view with a switch. |
| D3 | Document texts stand in the local page only. A live page shows file names. |
| D4 | A link that a spec names draws a wire and never decides a state. |
<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `node --test .skilled/skills/sk-design/sk-design-loop-artifact/scripts/tests/board.test.cjs` exits 0.
- [x] `node --test .skilled/skills/sk-design/sk-design-loop-artifact/scripts/tests/records.test.cjs` exits 0.
- [x] The operator said yes to the pictures.
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:log -->
## 4. LOG

Everything below is VOLATILE. It is not part of the directive, it is not copied
into the objective, and it is expected to grow. Progress, evidence, deviations
and findings belong here.

### Progress

| Item | State | Evidence |
|------|-------|----------|
| Phase | Done | `implementation-summary.md` |

### Deviations and findings

| Item | Note |
|------|------|
| Operator, 2027-01-01 | "all text colors should be same for each column", the spec folder "should be used as caption and the description should be the larger text. For list similar" |
| Operator, 2027-01-01 | "can we combine board and list into 1 view?" and "a grid, multiple column layout if more than 1 card fits on 1 row" |
| Operator, 2027-01-01 | The graph is of little use "unless you can see how the specs connect" |
| Operator, 2027-01-01 | Chose "Local pages only" for the document texts |
| Operator, 2027-01-01 | Said yes to the push and to both live boards, then "Wait" and asked for a fresh design review |
| Operator, 2027-01-01 | Chose to repair all twelve points of that review, with new pictures before a push |
| Operator, 2027-01-01 | Saw the new pictures and said yes to the push and the rebuild of both live boards |
| Operator, 2027-01-01 | After the push: "remove the colored border from kanban columns" and "just use sun and moon icon and remove auto" |
| Operator, 2027-01-01 | On the white icon in the header: "remove this white icon thing from template, ds, skill" |
<!-- /ANCHOR:log -->
