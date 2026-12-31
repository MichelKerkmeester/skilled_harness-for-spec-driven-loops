---
title: "Goal: Phase 15: upkeep-bot"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "upkeep bot goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/007-software-factory/015-upkeep-bot"
    last_updated_at: "2026-12-31T16:20:35Z"
    last_updated_by: "claude-opus-5-6"
    recent_action: "Authored the durable directive"
    next_safe_action: "Wait for the yes of the operator to build"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "af4f7403-53dc-4032-87e0-62f08802c4e7"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 15: upkeep-bot

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** One bot does all planned upkeep, and the check of the coding rules keeps every guard it has today.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | The kind of the work decides the guard, not the name of the bot. |
| D2 | An old profile is refused with the new form. Nothing is converted silently. |
| D3 | `memory: false`, as in both old bots. |
<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [ ] Given a coding-rules item whose tree edits a file of `sk-code`, when it is published, then it ends as `rule-file-edit`.
- [ ] Given a dead-code item in a repository with `ruleChanges`, when its tree edits a rule file, then it is refused as today.
- [ ] Given a day with one ended check, when the next cycle runs, then no second check starts and the other chores may still start.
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
| None so far | Nothing is built yet |
<!-- /ANCHOR:log -->
