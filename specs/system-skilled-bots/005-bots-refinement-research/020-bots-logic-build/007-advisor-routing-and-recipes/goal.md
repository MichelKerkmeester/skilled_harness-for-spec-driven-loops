---
title: "Goal: Phase 7: advisor-routing-and-recipes"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "advisor routing and recipes goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/020-bots-logic-build/007-advisor-routing-and-recipes"
    last_updated_at: "2026-12-12T20:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Authored the durable directive"
    next_safe_action: "Execute against the completion criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-020-007"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 7: advisor-routing-and-recipes

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Route everyday bots requests to bots, keep untrusted or code-editing recipes out of the live checkout, and bridge deep-loop reviews to a schedule.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | Bots bridges come from command-metadata.json; no hand row for /bots:* remains. |
| D2 | Recipes that act on untrusted input or edit code use worktree isolation. |

<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [ ] `npx vitest run tests/routing-golden-prompts.vitest.ts` in the advisor runtime prints 0 failed with the three bots probe cases.
- [ ] `rg -c "name: '/bots:" .skilled/skills/system-skilled-advisor/runtime/lib/scorer/projection.ts` prints nothing.
- [ ] `rg -c 'isolation: shared'` over the clickup-code-review and review-then-fix bot.txt files prints nothing.
- [ ] `npx vitest run --no-coverage tests/recipe-gate.vitest.ts` in the bots runtime prints 0 failed with the scheduled-deep-review recipe.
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
| Phase planned | Done | Spec docs written 2026-12-12 on `5bd376a5991`; nothing built yet |

### Deviations and findings

| Item | Note |
|------|------|
| None yet | The phase has not started |
<!-- /ANCHOR:log -->
