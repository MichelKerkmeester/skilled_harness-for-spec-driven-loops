---
title: "Goal: Phase 14: fix-bot"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "fix bot goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/007-software-factory/014-fix-bot"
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
# Goal: Phase 14: fix-bot

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** One bot repairs a pull request through the factory or a folder by hand, under the same rules.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|---|---|
| D1 | The plain start keeps its question before any change. |
| D2 | The runner checks the quality gate after the bot, with the built-in checks only, never the bot alone. |
| D3 | Its memory is on in both starts. |
<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [ ] Given the text of `factory-fix` after phase 010 and `fix/factory.txt`, when the two are compared, then only the name and the origin line differ.
- [ ] Given a smoke run that finds a problem, when the run ends, then one question waits and its work folder is unchanged.
- [ ] Given an approved repair that leaves a conflict marker in a file, when the postcheck runs, then the run ends as `postcheck-failed`.
- [ ] Given a repair that adds a command of its own to the quality config, when the postcheck runs, then that command is not started, and a change under `.skilled/skills/sk-code` ends as `postcheck-failed`.
- [ ] `npm run typecheck` and `npm test` in `system-skilled-bots/backend` exit 0, and `recipe-instantiate.cjs --check` prints no `FAIL`.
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
