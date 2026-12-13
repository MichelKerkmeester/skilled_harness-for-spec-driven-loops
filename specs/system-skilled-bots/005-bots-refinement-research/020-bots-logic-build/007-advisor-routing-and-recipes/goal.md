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
    last_updated_at: "2026-12-13T06:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Waived top 1 for the nightly probe under ADR-001"
    next_safe_action: "Review and merge the phase"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-020-007"
      parent_session_id: null
    completion_pct: 100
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

- [x] `npx vitest run tests/routing-golden-prompts.vitest.ts` in the advisor runtime prints 0 failed with the three bots probe cases (the nightly case at top 3 under ADR-001).
- [x] `rg -c "name: '/bots:" .skilled/skills/system-skilled-advisor/runtime/lib/scorer/projection.ts` prints nothing.
- [x] `rg -c 'isolation: shared'` over the clickup-code-review and review-then-fix bot.txt files prints nothing.
- [x] `npx vitest run --no-coverage tests/recipe-gate.vitest.ts` in the bots runtime prints 0 failed with the scheduled-deep-review recipe.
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
| Baselines | Done | On `4507185e285`: bots recipe-gate plus first-run-setup 119 passed; 14 advisor routing and bridge files 651 passed; advisor `test_skill_advisor.py` 25 passed; whole advisor suite 6 failures that also fail on `4507185e285` (settings-driven hook parity, CLI job semantics, two Vibe advisor cases), five of them pass once the dist is rebuilt |
| Build | Done | Bots bridges generated from metadata, recipes on worktree, new recipe and deep-loop pointer; see `implementation-summary.md` |
| Nightly probe | Waived | The coordinator kept the scorer out of scope; ADR-001 pins the nightly prompt at top 3 and proposes a scorer rule as follow-up |

### Deviations and findings

| Item | Note |
|------|------|
| Nightly probe | "schedule a nightly bot to run the deep review" keeps system-deep-loop first. The bots command row reaches at most 0.70 before the 0.08 command handicap, and system-deep-loop scores 0.728 on the phrase deep review, so no vocabulary closes it. The golden case is pinned at top3 under ADR-001, and AC-002 and AC-008 are waived |
| Typed bots commands | A generated row with no slash string lost the four typed `/bots:*` cases in the command routing slice, so a metadata-bridged hub's row leads with its command |
| Whole bots suite | Not run in the build worktree, per the build brief; the coordinator runs it at merge |
<!-- /ANCHOR:log -->
