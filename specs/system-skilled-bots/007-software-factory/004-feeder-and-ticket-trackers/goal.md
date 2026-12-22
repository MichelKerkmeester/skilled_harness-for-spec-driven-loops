---
title: "Goal: Feeder and ticket trackers"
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
    packet_pointer: "system-skilled-bots/007-software-factory/004-feeder-and-ticket-trackers"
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
# Goal: Feeder and ticket trackers

<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Turn an allowed ticket into exactly one run at a time without a model, hold the clone while a person decides and write an ending to the ticket whatever happens.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | The feeder polls the tracker and uses no webhook. |
| D2 | A failed run is never repeated automatically and a failed query never counts as zero. |
| D3 | No file under `runtime/lib/` changes in this phase. |
| D4 | A reset saves unpublished work under `refs/factory/kept/` first. |

<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [ ] `npx vitest run tests/factory-` in `system-skilled-bots/runtime` exits 0 with no skipped case and no model call.
- [ ] One adapter conformance suite passes for both `clickup` and `github`.
- [ ] Every kill point in the cycle table of `plan.md` has a restart test that ends with one run and one publish job.
- [ ] Tests show that an author who is not allowed, a held clone, a reached cap, a repository without CI and an unsafe host each start no run and report their reason word.
- [ ] Tests show that every ending writes an item state and a tracker state and that a failed tracker write is repeated until it lands.
- [ ] `git diff --stat` from the start commit of this phase over `runtime/lib/` is empty.
- [ ] `approve`, `cycle`, `run` and `answer` exit 4 inside a bot run and `ui` starts the terminal app on the factory paths without starting a bot.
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
| Code, tests and documents | Pending | Status in `spec.md` reads Draft |
| Server in the clone Codex config | Waiting | Decided by the `lock-config` row of the paid run in phase 003 |

### Deviations and findings

| Item | Note |
|------|------|
| None so far | No deviation is recorded at the time the goal was written |
<!-- /ANCHOR:log -->
