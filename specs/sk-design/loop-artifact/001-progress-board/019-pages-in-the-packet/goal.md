---
title: "Goal: Pages in the packet"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "pages in the packet goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "sk-design/loop-artifact/001-progress-board/019-pages-in-the-packet"
    last_updated_at: "2027-01-01T13:00:00Z"
    last_updated_by: "claude-opus-5-6"
    recent_action: "Moved the pages into the folder that owns the board"
    next_safe_action: "Get the yes of the operator for the push to main"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "board-goal-019"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Pages in the packet

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** The page of a board stands as an HTML file in the folder of its packet, so every runtime can open it.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | The pages stand in the folder that owns the board: the packet itself, or its parent when that owns the board. |
| D2 | The names are `board.html` for the local page and `board-live.html` for the page to put online. |
| D3 | A build removes old pages only when they carry the mark of its board. |
<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `node --test .skilled/skills/sk-design/sk-design-loop-artifact/scripts/tests/board.test.cjs` exits 0.
- [x] `node --test --test-name-pattern=board .skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` exits 0.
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
| Phase | Complete | The pages stand in the packet, 139 board tests and the twelve board tests of the loop runner pass |

### Deviations and findings

| Item | Note |
|------|------|
| Operator, 2027-01-01 | "Yeah make sure its always placed in a single spec folder or parent spec folder root as html so also non claude cli runtime scan check it" |
| Names of the files | The operator named none. D2 is the choice of the lead |
| Gates of closed phases | `check.cjs` of phase 015 looks for the new names. `lib.cjs` of phase 008 is pinned by its closed loop and keeps the old ones, so its board checks describe the state of that phase |
<!-- /ANCHOR:log -->
