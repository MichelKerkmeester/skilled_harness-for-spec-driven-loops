---
title: "sk-prompt: Manual Testing Playbook"
description: "Operator-facing reference combining the manual testing directory, integrated review and orchestration guidance, execution expectations, and per-feature validation files for the sk-prompt skill."
version: 3.0.3.0
---

# sk-prompt: Manual Testing Playbook

> **EXECUTION POLICY**: Every scenario MUST be executed against the live `sk-prompt` skill and `@prompt-improver` agent — no mocks, no stubs, no "unautomatable" classification. Operators run the exact prompt and capture the actual mode detection, effort level, checklist result, CLEAR score, and structured output block. Acceptable verdicts: PASS, PARTIAL, FAIL, or SKIP (with documented blocker).

This playbook is the operator directory for the `sk-prompt` skill, and each scenario file carries its own execution truth. The scenarios cover mode detection, smart routing, the checklist pass, CLEAR scoring, framework selection, escalation tiers, and format modes. The per-feature files provide the deeper execution contract for each scenario, including the user request, orchestrator prompt, execution process, source anchors, and validation criteria.

<!-- playbook-index:start, written by playbook.cjs sync -->
| Category | ID | Name | What it checks | Style |
| --- | --- | --- | --- | --- |
| mode-detection | SP-001 | [Default mode runs the standard checklist](mode-detection/default-mode-routing.md) | A request with no mode token runs standard effort: all ten checklist rows, the CLEAR screen, and the prompt delivered first. | single |
| mode-detection | SP-002 | [$raw passes through with no checklist](mode-detection/raw-mode-passthrough.md) | The prefix skips the checklist and the CLEAR screen, and returns the input with only the cleanup the operator asked for. | single |
| mode-detection | SP-003 | [$short runs the quick checklist](mode-detection/short-mode-quick-effort.md) | The quick effort level checks only rows 1, 3, 4 and 6, runs no quick test, and still applies the CLEAR screen. | single |
| mode-detection | SP-004 | [Mode token wins over keyword scoring](mode-detection/mode-prefix-keyword-collision.md) | A whole `$short` token fixes the mode at quick effort even when the request also says improve and refine. | single |
| smart-routing | SP-005 | [INTENT_MODEL keyword scoring routes between TEXT_ENHANCE and FRAMEWORK](smart-routing/intent-model-keyword-scoring.md) | Weighted keyword scoring picks TEXT_ENHANCE for improve-heavy input and FRAMEWORK for framework-named input. | single |
| smart-routing | SP-006 | [ON_DEMAND keyword loads full RESOURCE_MAP](smart-routing/on-demand-keyword-loading.md) | Keywords like "deep dive", "all frameworks", "format guide" trigger loading every RESOURCE_MAP entry. | single |
| smart-routing | SP-007 | [AMBIGUITY_DELTA top-2 tiebreaker](smart-routing/ambiguity-delta-tiebreaker.md) | Both intents load when scores differ by 1 or less. | single |
| smart-routing | SP-008 | [UNKNOWN_FALLBACK with disambiguation checklist](smart-routing/unknown-fallback-checklist.md) | The router defaults to TEXT_ENHANCE and surfaces UNKNOWN_FALLBACK_CHECKLIST. | single |
| checklist-pass | SP-009 | [One-pass checklist marks every row](checklist-pass/one-pass-checklist-rows.md) | Proving all ten rows are marked with a reason and that only absent rows reach the prompt. | single |
| checklist-pass | SP-010 | [Early exit returns a good prompt unchanged](checklist-pass/early-exit-good-prompt.md) | Returning a prompt that already covers its needed checklist rows unchanged or minimally edited, with a statement that no broader improvement was needed. | single |
| checklist-pass | SP-011 | [CLEAR repair stops after 3 cycles](checklist-pass/repair-cycle-cap.md) | Stopping after at most 3 repair cycles and delivering the best version with a note naming the weakest dimension. | single |
| checklist-pass | SP-012 | [Deliver first with numbered open items](checklist-pass/deliver-first-open-items.md) | A request with soft gaps receives the improved prompt first, with every default listed afterwards as a numbered open item. | single |
| checklist-pass | SP-013 | [Contradiction check resolves clashing rules](checklist-pass/clashing-rules-resolved.md) | Naming two rules that fight and resolving them with a stated priority order. | single |
| checklist-pass | SP-014 | [Change report and length warning](checklist-pass/change-report-length-warning.md) | The Added, Changed, Removed and Skipped headings and the warning that fires when a prompt grows past about 3 times its original length. | single |
| clear-scoring | SP-015 | [CLEAR scores all five dimensions](clear-scoring/clear-five-dimensions.md) | Correctness, Logic, Expression, Arrangement, and Reusability being scored separately. | single |
| clear-scoring | SP-016 | [CLEAR dimension floors trigger re-score](clear-scoring/dimension-floors-block.md) | re-iteration when any dimension falls below its floor. | single |
| clear-scoring | SP-017 | [Total below 40/50 triggers targeted repair](clear-scoring/forty-of-fifty-threshold.md) | A total below 40 of 50 sending the prompt to its weakest dimension, capped at 3 repair cycles, with an honest best-version note when the target is not reached. | single |
| clear-scoring | SP-018 | [CLEAR dimension rationale included](clear-scoring/dimension-drilldown-rationale.md) | Explaining why each score was assigned. | single |
| framework-selection | SP-019 | [Default skeleton unless a preset clearly fits](framework-selection/default-skeleton-unless-preset-fits.md) | An ordinary prompt request is improved from the default component skeleton with no preset applied, and that a preset is named only when its fit is clear. | single |
| framework-selection | SP-020 | [User-named framework override wins](framework-selection/user-named-framework-override.md) | Honoring a user-named framework over automatic routing. | single |
| framework-selection | SP-021 | [An applied preset is named with its reason](framework-selection/preset-named-in-change-report.md) | Reporting a preset application, and the reason it fits, in the change report. | single |
| framework-selection | SP-022 | [Repair keeps the chosen preset](framework-selection/preset-kept-through-repair.md) | A user-named preset surviving CLEAR repair cycles, and on the change report naming any switch away from it. | single |
| escalation-tiers | SP-023 | [Inline fast path: low-complexity prompts are not escalated](escalation-tiers/cli-card-five-question-fast-path.md) | Passing routine prompts inline through the CLEAR check without escalating to `@prompt-improver`. | single |
| escalation-tiers | SP-024 | [Escalation trigger thresholds](escalation-tiers/escalation-trigger-thresholds.md) | Complexity, sensitivity, multi-stakeholder, and ambiguity routing to the deep path. | single |
| escalation-tiers | SP-025 | [@prompt-improver input payload](escalation-tiers/prompt-improver-input-payload.md) | Required `raw_task` plus four optional fields. | single |
| escalation-tiers | SP-026 | [@prompt-improver output block](escalation-tiers/prompt-improver-output-block.md) | FRAMEWORK, CLEAR_SCORE, TEST, CHANGES, RATIONALE, ENHANCED_PROMPT, and ESCALATION_NOTES. | single |
| format-modes | SP-027 | [Format mode delivery](format-modes/format-mode-delivery.md) | `$json`, `$yaml`, and markdown mode producing format-correct structures. | single |
| format-modes | SP-028 | [Format guide on-demand loading](format-modes/format-guide-on-demand.md) | Loading `assets/format-guide-yaml.md` on the `$yaml` prefix and holding the other format guides until an ON_DEMAND keyword appears. | single |

Scenarios: 28 across 7 categories. Next free ID: SP-029.
<!-- playbook-index:end -->

## How to run

### Realistic Test Model

1. A realistic user request (a draft prompt or an ask to improve one) is given to an orchestrator that routes through `sk-prompt`.
2. The orchestrator decides whether to keep the request inline (fast path) or escalate to `@prompt-improver` for the full checklist pass with CLEAR repair.
3. The operator captures both the routing decision and the user-visible enhanced prompt with its transparency report.
4. The scenario passes only when the workflow is sound and the returned prompt would dispatch cleanly to a downstream CLI without another framework-selection pass.

### Command notation

- Skill invocations shown as `sk-prompt: <mode-prefix> <user-input>`.
- Agent dispatches shown as `agent: @prompt-improver <input-payload>`.
- CLI dispatches shown as `cli-<runtime>: <prompt>`.
- Bash commands shown as `bash: <command>`.
- `->` separates sequential steps.

### Run order

| Wave | Categories | Scenarios | Rationale |
|---|---|---|---|
| 1 | Mode Detection + Smart Routing | SP-001..SP-008 | Cheap, fast, exposes routing infrastructure first |
| 2 | Checklist Pass | SP-009..SP-014 | Run after routing is trusted |
| 3 | CLEAR Scoring + Framework Selection | SP-015..SP-022 | Framework battery; isolate to keep decisions auditable |
| 4 | Escalation Tiers + Format Modes | SP-023..SP-028 | Cross-surface (agent + format guides) |

Probe runtime capacity at start. Reserve one coordinator to maintain the verdict table. Saturate remaining worker slots; cap concurrency per upstream throttle. Pre-assign explicit scenario IDs and matching per-feature files to each wave before execution. Run framework-selection scenarios (SP-019..SP-022) as a dedicated wave to keep the framework-decision audit consistent. After each wave, save context and evidence, then begin the next wave.

### Result persistence

<!-- MANUAL_PLAYBOOK_RESULT_PERSISTENCE_CONTRACT -->
A scenario run is complete only after its `PASS`, `FAIL` or `SKIP` outcome and reason are saved into `<skill>/manual-testing-playbook/z_benchmark/reports/<YYYY-MM-DD>--<subject>--<variant>/` by `record-playbook-run.cjs`, the one writer for run folders. Save a run from the repository root with `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/record-playbook-run.cjs --playbook .skilled/skills/sk-prompt/manual-testing-playbook --results <verdicts.csv> --label manual-testing-playbook--<variant> --executor "<runtime and model>"`.

`<verdicts.csv>` has the header `scenario_id,verdict,reason,evidence`. A conversation run is saved with `--runner-out <evidence-dir>` instead, the command the runner prints when it ends. The recorder refuses a scenario id this playbook does not define, a `FAIL` or `SKIP` without a reason and a run folder that already exists.

## Rules

### Preconditions

1. Working directory is project root.
2. `.skilled/skills/sk-prompt/ROUTER.md` is at HEAD-of-main and contains the `## 3. MACHINE ROUTER` section's routing tables (INTENT_MODEL, RESOURCE_MAP, ON_DEMAND_KEYWORDS, AMBIGUITY_DELTA, UNKNOWN_FALLBACK_CHECKLIST), and `.skilled/skills/sk-prompt/SKILL.md` holds the §3 operating modes table and §7 agent invocation contract.
3. `.skilled/skills/sk-prompt/references/improvement-checklist.md`, `.skilled/skills/sk-prompt/references/patterns-evaluation.md`, `.skilled/skills/sk-prompt/assets/format-guide-markdown.md`, `.skilled/skills/sk-prompt/assets/format-guide-json.md`, and `.skilled/skills/sk-prompt/assets/format-guide-yaml.md` resolve on disk.
4. `@prompt-improver` agent is canonical at `.skilled/agents/prompt-improver.md` (verify with `ls .skilled/agents/prompt-improver.md`).
5. Destructive scenario: none in this playbook. All scenarios are read+score+return, no file mutation outside the operator's own evidence capture under `/tmp/`.

### Evidence

- Command transcript (exact prompt sent + raw response)
- User request used (operator phrasing, separate from the framework prompt)
- Orchestrator or agent-facing prompt used
- Routing decision: which mode prefix detected (or which keyword-scored intent), fast-path vs deep-path
- Resource-loading trace: which `references/` and `assets/` files the router reports as loaded
- Effort level and checklist result
- CLEAR score breakdown (C, L, E, A, R) and total
- Framework picked plus rationale line
- Final delivered prompt + transparency report
- Scenario verdict with rationale

### Review

Inputs: this root page, referenced per-feature files under `manual-testing-playbook/<category-name>/`, scenario execution evidence, and triage notes for all non-pass outcomes.

For each executed scenario, check:

1. Preconditions were satisfied.
2. Prompt and command sequence were executed as written.
3. Expected signals (mode detected, effort level and checklist result, CLEAR score range, framework family) are present.
4. Evidence is complete and readable.
5. Outcome rationale is explicit.

Scenario verdict:

- `PASS`: all acceptance checks true
- `PARTIAL`: core behavior works but non-critical evidence or metadata is incomplete (for example transparency report missing one dimension breakdown)
- `FAIL`: expected behavior missing, contradictory output, or critical check failed (for example wrong effort level for the detected mode)

Feature verdict rules:

- `PASS`: all mapped scenarios for feature are `PASS`
- `PARTIAL`: at least one mapped scenario is `PARTIAL`, none are `FAIL`
- `FAIL`: any mapped scenario is `FAIL`

Any critical-path scenario `FAIL` (SP-001, SP-002, SP-009, SP-015, SP-019, SP-024) forces the feature verdict to `FAIL`.

Keep global verdict logic in this root playbook. Put feature-specific acceptance caveats (for example "transparency report may omit assumption-flag list when zero assumptions surfaced") in the matching per-feature files.

## Release

Release is `READY` only when:

1. No feature verdict is `FAIL`.
2. All critical scenarios are `PASS`.
3. Coverage is 100% of playbook scenarios defined by the root index and backed by per-feature files (`COVERED_FEATURES == TOTAL_FEATURES`).
4. No unresolved blocking triage item remains.

## Automated test cross-reference

`sk-prompt` does not ship automated test modules. All validation runs through this manual playbook plus the `validate_document.py` structural check on the root playbook. When automated tests are added (for example a smart-router unit-test suite), update this table with module path and overlapping scenario IDs.

`sk-prompt` does not ship a `feature-catalog/`, so per-feature files anchor directly to `SKILL.md`, `../ROUTER.md`, `references/`, and `assets/` on disk. No scenario drives the CLI fast-path card (`assets/cli-prompt-quality-card.md`) or the `CLI_FAST_PATH` intent, so a regression in either one stays uncovered here.
