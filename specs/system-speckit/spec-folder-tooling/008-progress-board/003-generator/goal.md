---
title: "Goal: Generator"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "progress board generator goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-speckit/spec-folder-tooling/008-progress-board/003-generator"
    last_updated_at: "2026-12-30T20:20:00Z"
    last_updated_by: "claude-opus-5-6"
    recent_action: "Wrote the goal of this phase"
    next_safe_action: "Start with the first open task"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "board-goal-003"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Generator

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** One script `board.cjs` that turns the records of any packet into a right and safe board.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | A record decides Done, never a claim. A refused build keeps the last good page. |
<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] Given a stored answer, When `board.cjs ask` runs from a child phase and on a resume, Then it prints `ask: false`.
- [x] Given the answer none or no answer, When a loop runs to its end, Then no board page exists.
- [x] Given a loop, a parent goal with three children and both together, When `build` runs, Then each item stands in the column its record names.
- [x] Given a broken `loop-state.jsonl`, When `build` runs, Then the loop items show as unknown and none as Done.
- [x] Given a running item without a note, When `build` runs, Then it exits 1 and names the item.
- [x] Given a planted home path, mail address, private address and secret, When `build` runs, Then each is refused with its place and the old page is unchanged.
- [x] Given a title with a script tag, When the page opens, Then the tag shows as text and nothing runs.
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
| Phase | Pending | Nothing is built yet |

### Deviations and findings

| Item | Note |
|------|------|
| None yet | Nothing differs from the directive |
<!-- /ANCHOR:log -->

