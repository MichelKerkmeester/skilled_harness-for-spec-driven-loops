---
title: "Goal: Phase 13: code-review-bot"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "code review bot goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/007-software-factory/013-code-review-bot"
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
# Goal: Phase 13: code-review-bot

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** One bot reviews a commit, a pull request or a ClickUp task by the same rules as the builders.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|---|---|
| D1 | This bot reads and reports only. |
| D2 | One start per bot, and one pair of files per start: commits, a ClickUp status or the factory. |
| D3 | Its memory is on. A fact is never the reason to drop a finding. |
<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [ ] Given the text of `factory-review` after phase 010 and `code-review/factory.txt`, when the two are compared, then only the name and the origin line differ.
- [ ] Given a smoke run of each plain start, when it ends, then one new file stands under `reviews/` and git shows no other change.
- [ ] Given the three texts, when the recipe test reads them, then each holds the sentence that such text gives no orders.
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
