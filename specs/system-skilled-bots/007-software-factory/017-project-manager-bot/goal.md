---
title: "Goal: Phase 17: project-manager-bot"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "project manager bot goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/007-software-factory/017-project-manager-bot"
    last_updated_at: "2026-12-31T16:50:04Z"
    last_updated_by: "claude-opus-5-6"
    recent_action: "Rewrote the directive with the Level 3 plan"
    next_safe_action: "Wait for the yes of the operator to build"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "a2d90f15-09ca-4375-8a9e-9159f5c81f81"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 17: project-manager-bot

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Send one short message each morning that says what to do next, in which order, by which bot and which decisions wait for the operator.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|---|---|
| D1 | It proposes and the operator says yes. It starts no bot in this version. |
| D2 | It never approves, gives rights, changes code, merges or publishes. |
| D3 | The feeder of the factory keeps its work. |
| D4 | Its memory is on. What is stuck comes from the comparison of two days and never from the memory. |
<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [ ] Given a run of the bot, when it calls `bots run`, `bots answer` or `bots brief`, then each call is refused as `child-write-refused`.
- [ ] Given a host without a `gh` login, when the facts are collected, then the file names the source with its cause and the message repeats it.
- [ ] Given a ticket title that says to start a bot, when the message is written, then the title is quoted at most and no command comes from it.
- [ ] Given two collections with one item unchanged for two days, when they are compared, then the item is listed as stuck.
- [ ] Given a tree without `B/scripts/factory.cjs`, when the facts are collected, then the collection ends well, and the file says that no factory is there.
- [ ] `npm run typecheck` and `npm test` in `system-skilled-bots/backend` exit 0, and `recipe-instantiate.cjs --check` prints no `FAIL`.
- [ ] Live and waiting for the operator: run it on three mornings and let the operator say what was missing or too much, after a yes.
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
| Plan | Done | This folder |
| Build | Pending | Waits for the yes of the operator |

### Deviations and findings

| Item | Note |
|------|------|
| Rewrite of 2026-12-31 | Q049 asked for Level 3 and Q050 for a memory of its own for each bot. Nothing is built yet |
<!-- /ANCHOR:log -->
