---
title: "Goal: One question in the same words"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "one question in the same words goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "sk-design/loop-artifact/001-progress-board/020-one-question-in-the-same-words"
    last_updated_at: "2027-01-01T13:00:00Z"
    last_updated_by: "claude-opus-5-6"
    recent_action: "Plain words ask once, in the words the tool prints"
    next_safe_action: "Get the yes of the operator for the push to main"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "board-goal-020"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: One question in the same words

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** A person who asks for a board in plain words gets one question, in the agreed words, before a page is built.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | A request in plain words asks once. Only a typed `/design:board` is the yes. |
| D2 | `board.cjs ask` prints the question and its choices. No command file holds a copy for this. |
| D3 | The plain scenarios run in a project that holds `AGENTS.md`. |
<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `node --test .skilled/skills/sk-design/sk-design-loop-artifact/scripts/tests/board.test.cjs` exits 0.
- [x] `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` exits 0.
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
| Phase | Complete | The table in `implementation-summary.md` |

### Deviations and findings

| Item | Note |
|------|------|
| Operator, 2027-01-01 | Chose "Ask once" for a request in plain words, over the same rule as the typed command and over local files only |
| Correction | The lead first read D18 of the parent as covering plain words and changed six scenarios to it. That was taken back |
| Twelve copies | A worker put the question into twelve command files. The output of `ask` replaced them |
| Save tool | A worker reports that a second full-auto save of a packet directly under `specs` fails with `MEMORY_003`. Not repaired here |
<!-- /ANCHOR:log -->
