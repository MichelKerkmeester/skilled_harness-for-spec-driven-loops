---
title: "Goal: Phase 4: cost-pricing-model"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "cost pricing model goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/026-hapimatic-recs-build/004-cost-pricing-model"
    last_updated_at: "2026-12-17T09:00:00Z"
    last_updated_by: "planning-author"
    recent_action: "Authored the durable directive, build pending"
    next_safe_action: "Execute the tasks against the completion criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-026-004"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 4: cost-pricing-model

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Make every token-priced bots run cost record the model id whose table rate priced it, so an audited run record explains its figure.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | `pricingModel` is optional on `RunCost` and `BudgetRecord.measured`. It is present only on a successfully token-priced cost whose `costSource` is `tokens@<date>@<basis>`, and absent on every executor-reported, gateway or null cost. |
| D2 | The recorded value is `modelName(given)` with `given = usage.model ?? model`, the trimmed id `costFor` actually priced. The posture model stays null on an unpinned run, the price table is untouched, and the id keeps any effort suffix or provider prefix rather than collapsing to a table key. |
| D3 | The saved record is the only new surface. Cost arithmetic, `costSource` strings, `costSourceBasis`, the spend window, gateway output and `run-history.ts` JSON output stay unchanged. `USER-GUIDE.md` documents the record field and makes no claim that `bots runs --json` prints it. |
| D4 | The change touches only `run-cost.ts`, `runner.ts`, `run-record.ts`, the two existing test files `run-cost.vitest.ts` and `runner.vitest.ts`, and one line in `USER-GUIDE.md`. No new test file, no new dependency, no new record schema version and no Rust file changes. |
| D5 | The idea comes from the hapimatic-core research recommendation R5 only. No AGPL-3.0 hapimatic-core code or text is copied. |

<!-- /ANCHOR:directive -->

---

<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [ ] `(cd .skilled/skills/system-skilled-bots/runtime && npx vitest run tests/run-cost.vitest.ts tests/runner.vitest.ts)` prints 0 failed, and the updated assertions failed against the unchanged code as recorded in section 4.
- [ ] The unpinned codex record has `posture.model` null and `budget.measured.pricingModel` equal to `gpt-6-luna`, and the executor-reported Claude record has no `pricingModel` property.
- [ ] `(cd .skilled/skills/system-skilled-bots/runtime && npx vitest run --no-coverage)` prints 0 failed and `npm --prefix .skilled/skills/system-skilled-bots/runtime run typecheck` exits 0. No Rust file changes here, so the bots-tui cargo test and clippy stay with the parent integration.
- [ ] `rg -n 'pricingModel' .skilled/skills/system-skilled-bots/USER-GUIDE.md` prints one line.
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
| Phase planned | Done | Spec, plan, tasks, acceptance criteria and goal authored 2026-12-17 against integration branch `worktrees/679-bots-claude-code-dark-match`. Lines confirmed: `run-cost.ts:413` returns `tokens@${PRICE_TABLE.pricedAt}@${basis}`, `runner.ts:600-601` copies only `costUsd` and `costSource`, and `rg 'pricingModel'` in runtime lib and tests returns nothing |
| Baseline | Done | `npx vitest run --no-coverage tests/run-cost.vitest.ts tests/runner.vitest.ts` before any edit: 2 files, 133 passed, 0 failed |
| Failing first | Done | With the assertions updated and the runtime unchanged: 4 failed, 130 passed, each on the missing `pricingModel` key. The Claude absence assertion passed before and after and is not counted |
| Build | Done | Built inline on worktree `776-r026-004` off the integration branch, six files changed |
| Verification | Done | Two files 134 passed 0 failed, gateway plus run-record 50 passed, typecheck exit 0, no bots-tui change. Observed 2026-12-18 on the integration branch with all four phases merged (`d6bbd981635`): 148 files, 3521 passed, 1 skipped, 0 failed, exit 0. |

### Deviations and findings

| Item | Note |
|------|------|
| Record persistence seam | The research cites `runner.ts:552-553` on `main`. On the integration branch the write is `runner.ts:600-601` inside `buildRecord` and the type is `run-record.ts:215-220`, so those two files join `run-cost.ts` in scope. The parent spec's Files table names only `run-cost.ts` for this phase. |
| Parser-named case model | AC-001 names a Vibe record with `gpt-6-luna`. The case uses a record naming `gpt-6-sol` with `gpt-6-luna` passed, so the test also proves the usage model beats the passed one |
| CLI output left unchanged | `run-history.ts` prints only `costUsd` and `costSource`. This phase keeps that output untouched and documents `pricingModel` as a saved record field only. |
<!-- /ANCHOR:log -->
