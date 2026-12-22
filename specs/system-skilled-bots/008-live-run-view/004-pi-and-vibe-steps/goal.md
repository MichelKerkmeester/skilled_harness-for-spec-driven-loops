---
title: "Goal: Pi and Vibe steps"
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
    packet_pointer: "system-skilled-bots/008-live-run-view/004-pi-and-vibe-steps"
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
# Goal: Pi and Vibe steps

<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Let the operator follow the steps of a Pi bot and a Vibe bot like those of the other three runtimes with no run getting a wrong result because of it.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | The change stays in the bot layer and the files shared with the deep-loop runtime do not change. |
| D2 | The Pi command line and the source of its final answer stay as they are. |
| D3 | A limit is lifted only when its live check showed growth during the run and `stuck_repeats` stays refused for both. |

<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [ ] `npx vitest run tests/run-steps.vitest.ts` in `system-skilled-bots/runtime` exits 0 with readers of all five runtimes.
- [ ] Tests show that a streaming Vibe run takes its answer and question from the stream and that an unreadable answer fails as `answer-unreadable`.
- [ ] Tests show that a missing Pi session file or unknown entry never changes a run outcome and that neither `events.jsonl` nor `stdout.log` holds a stored secret.
- [ ] `bots show <bot> --follow` prints at least one tool step of a real Pi run and a real Vibe run before each ends.
- [ ] One paid Pi run and one paid Vibe run each record whether thinking text arrived, the final answer came through and steps arrived early.
- [ ] `npm run typecheck` and `npm test` in `system-skilled-bots/runtime` exit 0 with 0 failed tests and the documents state the limits as they are.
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
| Phase work | Not closed | `acceptance-criteria.md` on 2026-12-22 reports every row Met |
| Whole suite | Pending | The closure statement of `acceptance-criteria.md` reports it as not run |

### Deviations and findings

| Item | Note |
|------|------|
| None so far | No deviation is recorded at the time the goal was written |
<!-- /ANCHOR:log -->
