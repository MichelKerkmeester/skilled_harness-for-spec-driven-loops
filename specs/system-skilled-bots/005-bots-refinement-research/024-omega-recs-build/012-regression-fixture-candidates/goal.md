---
title: "Goal: Phase 12: regression-fixture-candidates"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "regression fixture candidates goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/012-regression-fixture-candidates"
    last_updated_at: "2026-12-13T08:27:49Z"
    last_updated_by: "scaffold"
    recent_action: "Authored the durable directive"
    next_safe_action: "Execute against the completion criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "[SESSION-ID]"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 12: regression-fixture-candidates

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Let the operator keep reviewed regression fixtures per bot and show, with paired repeats, that no fixture which passed at the last baseline fails now.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | Only the operator proposes a candidate, from one finished run, and only a `confirm` answer on its review item promotes it. |
| D2 | Fixtures live in the state root, never in the repository, and a confirm writes nothing to the checkout. |
| D3 | The check is stub-only: it runs fixtures through 004's on-request acceptance run with the stub, and this phase adds no live model run. |
| D4 | "No lost pass" is ADR-003's paired rule with a regression cap of 0: a pair that passed at the baseline and fails now makes the verdict `lost-pass`, and a lost pass never moves the baseline. |
| D5 | The Wilson interval comes from deep-loop's `trial-stats.cjs`, and the bots runtime keeps no copy. |
| D6 | No secret value and no fixture prompt text is ever written to a result, a report or an error line. |
| D7 | The build starts only after this gate exits 0: `test -f .skilled/skills/system-deep-loop/deep-loop/scripts/trial-stats.cjs && test -f .skilled/skills/system-deep-loop/shared/behavior-benchmark/compare-variants.cjs && rg -q -i 'acceptance' .skilled/skills/system-skilled-bots/runtime/tests/recipe-gate.vitest.ts && rg -q -i 'acceptance' .skilled/bin/bots.cjs .skilled/skills/system-skilled-bots/runtime/lib` |

<!-- /ANCHOR:directive -->

---


<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [ ] `(cd .skilled/skills/system-skilled-bots/runtime && npx vitest run tests/fixture-candidate.vitest.ts)` prints 0 failed, and each of its cases failed before the change.
- [ ] On fakes, a flipped sample makes `bots fixture check` print `lost-pass` and exit 1, and the baseline file is unchanged.
- [ ] `rg -n 'function wilson' .skilled/skills/system-skilled-bots/runtime/lib` prints nothing.
- [ ] The targeted suites and `npm --prefix .skilled/skills/system-skilled-bots/runtime run typecheck` pass, and the full suite is left to the coordinator's merge gate.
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
| Phase planned | Done | Spec docs written 2026-12-13 at HEAD `3dde91c9091` |
| Gate check | Pending | Exited 1 at planning time: `trial-stats.cjs` and `compare-variants.cjs` absent, no acceptance run in the bots runtime |
| Baseline | Pending | Recorded by the first setup task before any edit |
| Build | Pending | Built in this phase's own numbered worktree |

### Deviations and findings

| Item | Note |
|------|------|
| 004 runner entry | 004 was a scaffold at planning time, so the check takes an injected runner and the CLI wiring follows whatever 004 merged |
<!-- /ANCHOR:log -->
