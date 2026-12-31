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
|---|---|
| D1 | The kind of the work decides the guard and the ending, not the name of the bot. |
| D2 | An old profile is refused with the new form. Nothing is converted silently. |
| D3 | `coding-rules` stands in one bot at most and allows no `stops`, as today. |
| D4 | Its memory is on. A fact never counts as proof for a finding. |
<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [ ] Given a coding-rules item whose tree edits a file of `sk-code`, when it is published, then it ends as `rule-file-edit`.
- [ ] Given a dead-code item in a repository with `ruleChanges`, when its tree edits a rule file, then it is refused as today.
- [ ] Given a day with one ended check, when the next cycle runs, then no second check starts and the other chores may still start.
- [ ] Given a claimed item of the kind `standards` with a result, when the next cycle reads the result, then its findings are filed as issues and it does not end as a plain chore.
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
