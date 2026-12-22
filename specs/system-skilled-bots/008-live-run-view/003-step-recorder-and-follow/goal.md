---
title: "Goal: Step recorder and follow"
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
    packet_pointer: "system-skilled-bots/008-live-run-view/003-step-recorder-and-follow"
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
# Goal: Step recorder and follow

<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Let an operator run `bots show <bot> --follow` and see each thinking summary, tool call, result and file change as it happens with known secrets removed.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | The recorder never changes the outcome of a run. |
| D2 | `live_steps: false` gives the command line used before this phase and writes no `events.jsonl`. |
| D3 | Steps never reach a channel message, notice or prompt and are refused inside a bot run. |
| D4 | Codex, Claude Code and OpenCode get one paid run each, done once. |

<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [ ] Tests show that Codex, Claude Code and OpenCode runs write `events.jsonl` with mode 0600 in the shape of the shared contract and end with an `end` record.
- [ ] Tests show that no record and no run file holds a stored secret, run token or key shape, also in escaped or several-line form.
- [ ] Tests show that a failed recorder, a stop request and an unreadable Codex answer end as required and never as a false `completed`.
- [ ] `bots show <bot> --follow` prints the first tool call before the run ends, exits 0 after the `end` line and exits 2 inside a bot run.
- [ ] `npm run typecheck` in `system-skilled-bots/runtime` exits 0 and `npm test` passes the baseline count plus the tests of this phase.
- [ ] Each of the three paid runs leaves a file that ends in `end`, holds a `tool` record and states whether thinking text arrived.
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
| Code and tests | Not closed | `acceptance-criteria.md` on 2026-12-22 reports every row met. Task T058 and the final gate are open. |
| Three paid runs | Done | `acceptance-criteria.md` row AC-013 |

### Deviations and findings

| Item | Note |
|------|------|
| None so far | No deviation is recorded at the time the goal was written |
<!-- /ANCHOR:log -->
