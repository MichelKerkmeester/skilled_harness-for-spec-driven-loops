---
title: "Goal: Proof"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "progress board proof goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-speckit/spec-folder-tooling/008-progress-board/007-proof"
    last_updated_at: "2026-12-30T20:20:00Z"
    last_updated_by: "claude-opus-5-6"
    recent_action: "Wrote the goal of this phase"
    next_safe_action: "Start with the first open task"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "board-goal-007"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Proof

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** A real loop, real conversations and the existing suites show that the feature works and breaks nothing.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | Nothing counts without the output that shows it. |
<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] Given a new loop, a phase parent goal, a spec command on such a parent and a request in normal words, When setup runs, Then the question appears once inside the setup prompt.
- [x] Given `:auto`, When `--board=local` is given, Then nothing is asked, and without the flag only this question is asked.
- [x] Given packets without a board, When the existing suites run, Then their counts equal the baseline.
- [x] Given a live board, When it is published twice, Then the address stays the same.
- [x] Given a runtime without an artifact tool and the answer live, When the board builds, Then the reply says in one sentence that local files are used.
- [x] Given 301 items, When the page opens in light, dark and at 390 pixels, Then every control works by keyboard and no text is cut.
- [x] Given a fresh AI session and a packet with a yes, When it makes a board and updates one item, Then its transcript opens no design file and no page part, writes no HTML and each command prints at most three lines.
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

