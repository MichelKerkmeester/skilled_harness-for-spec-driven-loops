---
title: "Goal: Phase 3: creation-mode"
description: "The creation mode of the bots skill gets the feature pages and the free test scenarios it lacks today."
trigger_phrases:
  - "creation mode goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/018-mode-catalogs-and-playbooks/003-creation-mode"
    last_updated_at: "2026-12-30T19:27:23Z"
    last_updated_by: "scaffold"
    recent_action: "Authored the durable directive"
    next_safe_action: "Execute against the completion criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-003-creation-mode"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 3: creation-mode

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** The creation mode shows what it does and how to test it, without a paid run.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | New ids come from BOT-260 to BOT-289 and are never used again. |
| D2 | Every new scenario is free. It uses the definition checker, which starts no model. |
| D3 | A page says only what the code does today. A planned page that the code speaks against is dropped with its reason in the log. |
<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `find .skilled/skills/system-skilled-bots/skilled-bot-creation/feature-catalog -mindepth 2 -name '*.md' | wc -l` prints at least 6, and `find .skilled/skills/system-skilled-bots/skilled-bot-creation/manual-testing-playbook -mindepth 2 -name '*.md' | wc -l` prints at least 10. A worker that drops a planned page because the code or an existing page speaks against it records the reason in `goal.md` section 4.
- [x] Each new command block ran on the server with the definition checker, which starts no model and printed what its page expects.
- [x] Each claim of a new page agrees with the code, checked by a second fresh run and by the lead.
- [x] `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/validate-playbook-package.cjs --strict`, `python3 .skilled/skills/sk-doc/sk-create-feature-catalog/scripts/validate_catalog_package.py` and `node .skilled/skills/system-spec-kit/runtime/cli/check-markdown-links.cjs` exit 0.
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
| Plan | Done | `spec.md`, `plan.md` and `tasks.md` are written |
| Work | Done | Two feature pages, one new section and the scenarios BOT-260 to BOT-262 |
| Review | Done | `scratch/review.md` ends with 0 open P0 and P1. Its three P2 points are repaired |

### Deviations and findings

| Item | Note |
|------|------|
| Private recipe folder | A section of `recipe-gallery.md`, because that page owns recipes. BOT-206 of the hub already proves it, so no new scenario |
| Recipe folder that is a link | No scenario. Only the agent route of `/bots:create` refuses it. `loadRecipe` in `scripts/recipe-instantiate.cjs` follows the link and writes the bot, seen in the run lane and confirmed by the reviewer. The gate of the same script skips a linked folder. An open fault, handled on its own |
| `AGENTS.md` over its limit | No scenario. BOT-167 of the execution mode proves it |
| Double alias | No scenario. BOT-164 of the execution mode proves it |
<!-- /ANCHOR:log -->
