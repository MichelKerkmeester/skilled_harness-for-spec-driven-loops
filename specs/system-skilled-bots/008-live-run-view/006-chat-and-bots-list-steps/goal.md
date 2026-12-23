---
title: "Goal: Chat and bots list steps"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "packet goal"
  - "durable directive"
  - "completion criteria"
  - "goal binding"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/008-live-run-view/006-chat-and-bots-list-steps"
    last_updated_at: "2026-12-22T22:07:39Z"
    last_updated_by: "claude-code"
    recent_action: "Authored the durable directive"
    next_safe_action: "Execute against the completion criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "goal-authoring-2026-12-22"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
# Goal: Chat and bots list steps

<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Let the operator see the current step of every working bot in the list and the last steps of the shown bot in the chat.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | The list step travels in the poll that already runs, with no new read, verb or process. |
| D2 | Steps never leave the machine or appear in any text output of the CLI. |
| D3 | The app holds at most one follow read and keeps it only while the shown bot works. |
| D4 | Search, copy and file changes belong to phase 007. |

<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [ ] Tests show that a working row carries `progress.step` and that a bot run or an unreadable file gives none.
- [ ] Tests show that `detail`, `formatActivity`, `formatExplain` and `formatTimeline` print the same text with and without a step.
- [ ] Tests show that each of three working bots names its own step in the list with no key press.
- [ ] Tests show the chat step block with the last 4 steps, or 3 below 60 columns, and one summary line above the reply after the run ends.
- [ ] Tests show that `Alt+J` and `Alt+K` move the full view to another bot and that a scrolled chat does not move on a new step.
- [ ] `npm test` in `system-skilled-bots/runtime` and `cargo fmt --check`, `cargo clippy --locked --all-targets -- -D warnings` and `cargo test --locked` for `bots-tui` each exit 0.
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
| Phase work | Done | No row of `acceptance-criteria.md` is open and the last gate of 2026-12-23 is green |

### Deviations and findings

| Item | Note |
|------|------|
| None so far | No deviation is recorded at the time the goal was written |
<!-- /ANCHOR:log -->
