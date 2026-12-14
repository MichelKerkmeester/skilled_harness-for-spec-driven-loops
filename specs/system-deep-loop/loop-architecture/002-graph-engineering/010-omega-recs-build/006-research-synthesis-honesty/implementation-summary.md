---
title: "Implementation Summary"
description: "Research runs now report who confirmed each answer, refuse a synthesis that hides its non-claims, list the sources and claims already covered, and cap the state section of the iteration prompt."
trigger_phrases:
  - "research synthesis honesty implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/006-research-synthesis-honesty"
    last_updated_at: "2026-12-14T00:00:00Z"
    last_updated_by: "closeout"
    recent_action: "Recorded the built behavior, the verification evidence and the known gaps"
    next_safe_action: "Fix the failing phase 007 performance test, then rerun T024 and set the status"
    blockers: []
    key_files:
      - "spec.md"
      - "plan.md"
      - "tasks.md"
      - "acceptance-criteria.md"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-006-research-synthesis-honesty"
      parent_session_id: null
    completion_pct: 97
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.4 -->
# Implementation Summary

<!-- SPECKIT_LEVEL: 2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 006-research-synthesis-honesty |
| **Status** | In Progress |
| **Completed** | 2026-12-13 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

A research run now says who confirmed each answer and what the evidence does not prove, and it no longer pays to re-read sources or re-prove claims an earlier iteration already covered. The stop decision carries a verifier-identity block, the synthesis must state supported claims and non-claims before the closeout accepts it, the strategy lists both streams, and the iteration prompt has a byte budget that reports every line it cuts.

### Phase 6: research-synthesis-honesty

The stop decision is a frozen ten-field contract. Its tenth field, `telemetry.verifierIndependence`, names how many distinct executor identities stand behind each answered research question and each reviewed dimension, plus the share of keys with more than one identity and the single-identity keys. Nothing reads the block inside the guards, so the decision, the stop reason and `blockedBy` are the same as they were without it. A run that used one executor, or only native iterations, reports one identity per key; a graph that failed to load reports `notEvaluated`.

The research synthesis template now requires `## Supported Claims`, which keeps phase 005's trust-tier order and names each claim's SOURCE tags and iterations, and `## Non-Claims`, which states what the evidence and the stop reason do not show, including the contamination warning for every iteration the registry lists. The closeout checks both headings whenever the research output exists, pushes `missing_claim_sections` when either is absent and stages `synthesis_incomplete` with exit 2. A research output that exists but cannot be read takes the same path instead of aborting.

The deep-research reducer builds two new streams in the pass it already runs. `sourceReadIndex` merges each iteration's `Sources Consulted` list with its `sourcesQueried` records, normalizes a wrapper, backticks, a trailing line or line range and a comma-separated locator list, leaves URLs with a port untouched and sorts by source. `confirmedClaims` keeps a sidecar finding only when it has at least one citation, every citation is `bound`, no ref appears in the registry drift list and its iteration is not contaminated; each entry carries its sorted refs and its trust tier, ordered strong, medium, weak, unrated. Both streams reach `findings-registry.json` and the strategy as `10B. SOURCES ALREADY READ` and `10C. CONFIRMED CLAIMS`, and one new CONSTRAINTS line in the iteration template points the leaf at them before it re-reads a source or re-proves a claim.

`renderPromptPack` takes an optional budget. The research render step sets one on `## STATE`: 65536 bytes for the section and 131072 for the whole prompt, seven must-keep markers and three cuttable history variables. Over the section budget the renderer drops whole lines from the end of each cut-order variable in turn, never a must-keep line and never a variable outside the order, then writes one `[prompt budget]` line naming the before and after bytes, the line count and the cut variables, with a whole-prompt note when the render is still over. Under the budget, or with no budget, the output is byte-identical to the render before this phase.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| .skilled/skills/system-deep-loop/runtime/scripts/convergence.cjs | Modified | Identity facts, the `verifierIndependence` builder and the tenth `stop_decision` field |
| .skilled/skills/system-deep-loop/runtime/tests/unit/stop-decision.vitest.ts | Modified | Covers two identities, one identity, native only, a failed graph and the unchanged decision, and extends the contract-order key test to ten keys |
| .skilled/skills/system-deep-loop/runtime/tests/integration/convergence-script.vitest.ts | Modified | Asserts the block in the printed stop decision and moves `stopDecisionKeys` to ten fields |
| .skilled/skills/system-deep-loop/runtime/scripts/synthesis-closeout.cjs | Modified | Adds the `missing_claim_sections` invariant to the research branch |
| .skilled/skills/system-deep-loop/runtime/tests/unit/synthesis-closeout-run-identity.vitest.ts | Modified | Research fixture carries both headings and three refused cases cover a missing heading |
| .skilled/skills/system-deep-loop/runtime/tests/unit/synthesis-closeout-latest-record.vitest.ts | Modified | Research fixture carries both headings |
| .skilled/skills/system-deep-loop/runtime/tests/unit/fanout-merge-structured-missing.vitest.ts | Modified | Research fixture carries both headings |
| .skilled/skills/system-deep-loop/runtime/tests/unit/deep-research-reduce-state.vitest.ts | Modified | Covers source normalization, the merged index, both strategy sections, every confirmed-claim refusal and idempotency |
| .skilled/commands/deep/assets/deep-research.yaml | Modified | Requires both claim sections, lists `telemetry` and passes the prompt budget |
| .skilled/skills/system-deep-loop/runtime/lib/deep-loop/prompt-pack.ts | Modified | Optional budget with must-keep markers, a cut order and the report line |
| .skilled/skills/system-deep-loop/runtime/tests/unit/prompt-pack.vitest.ts | Modified | Covers under budget, over budget, still over, must-keep, the whole-prompt note and the no-budget path |
| .skilled/commands/deep/assets/deep-review.yaml | Modified | Adds `telemetry` to the `stop_decision` field list |
| .skilled/commands/deep/assets/compiled/deep-research.contract.markdown | Modified | Regenerated by the contract compiler |
| .skilled/commands/deep/assets/compiled/deep-review.contract.markdown | Modified | Regenerated by the contract compiler |
| .skilled/skills/system-deep-loop/deep-research/references/protocol/loop-protocol.md | Modified | Synthesis step 3 names both sections and the render step names the budget |
| .skilled/skills/system-deep-loop/deep-research/scripts/reduce-state.cjs | Modified | `buildSourceReadIndex`, `buildConfirmedClaims`, the two registry fields and the two strategy sections |
| .skilled/skills/system-deep-loop/deep-research/assets/prompt-pack-iteration.md.tmpl | Modified | One CONSTRAINTS line naming both strategy sections |
| .skilled/skills/system-deep-loop/runtime/tests/fixtures/golden-research-default/prompt-pack.md | Modified | Hand-edited for the new CONSTRAINTS line |
| .skilled/skills/system-deep-loop/runtime/tests/fixtures/golden-research-default/registry.json | Modified | Hand-edited for `sourceReadIndex` and `confirmedClaims` |
| .skilled/skills/system-deep-loop/deep-research/references/convergence/convergence-signals.md | Modified | Reports the telemetry block in §9 |
| .skilled/skills/system-deep-loop/deep-review/references/convergence/convergence.md | Modified | Reports the dimension telemetry in §8 |
| .skilled/skills/system-deep-loop/deep-research/references/state/state-reducer-registry.md | Modified | Documents both registry fields in §3 |
| .skilled/skills/system-deep-loop/deep-research/references/state/state-outputs.md | Modified | Lists both strategy sections |
| .skilled/skills/system-deep-loop/deep-research/feature-catalog/loop-lifecycle/synthesis.md | Modified | Describes the claim sections and the closeout invariant |
| .skilled/skills/system-deep-loop/runtime/feature-catalog/prompt-rendering/prompt-pack.md | Modified | Review fix: documents the budget and its report line |
| .skilled/skills/system-deep-loop/runtime/feature-catalog/prompt-rendering/research-prompt-pack-contract.md | Modified | Review fix: records the research budget as part of the render contract |
| .skilled/skills/system-deep-loop/runtime/feature-catalog/script-entry-points/convergence-script.md | Modified | Review fix: documents the verifier telemetry on the stop decision |
| .skilled/skills/system-deep-loop/runtime/lib/deep-loop/README.md | Modified | Review fix: names the budget on the renderer |
| .skilled/skills/system-deep-loop/runtime/manual-testing-playbook/prompt-rendering/prompt-pack.md | Modified | Review fix: adds the budget scenario to the playbook |
| .skilled/skills/system-deep-loop/runtime/tests/unit/run-now-yaml-control.vitest.ts | Modified | Review fix: research fixtures that expect a complete close now carry both headings |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

T002 recorded the baseline before the first code edit: `Tests 10 failed | 4258 passed | 18 skipped (4286)` in the full runtime suite, with the failures confined to `tests/stress/cli-adapter/**` timing tests this phase does not touch, and per-file baselines of 142 `stop-decision`, 42 `convergence-script`, 82 `deep-research-reduce-state` and 29 `prompt-pack` tests. Each work package then landed against its own file: WP1 ran `stop-decision.vitest.ts` and `convergence-script.vitest.ts`, WP2 ran the closeout and reducer files, WP3 ran `deep-research-reduce-state.vitest.ts` and the golden test, WP4 ran `prompt-pack.vitest.ts`, and WP5 ran the documentation greps. T023A regenerated both compiled contracts with `node scripts/compile-command-contracts.cjs --command deep/research --write` and `--command deep/review --write`, and the drift, compile and stop-decision YAML contract tests passed together.

A review of the build found two closeout regressions and several smaller defects, fixed in the phase's follow-up commit: the invariant now accepts a legitimate zero-finding run and a fan-out run without a root dashboard, an unreadable research output stages `synthesis_incomplete` instead of exiting, the budget counts its own report line against the whole-prompt limit and measures the section up to its real end, and source keys strip every trailing locator. The closeout re-ran validate.sh in strict mode and fixed every item it reported in this folder until it printed `RESULT: PASSED` with 0 errors and 0 warnings, then check-completion.sh until it printed `RESULT: READY FOR COMPLETION` with 31 of 31 checklist items and all 6 criteria closed.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Report verifier identities as telemetry and enforce no quorum | A quorum needs the second verifier phase 004 adds, and a single-executor run would have one identity on every answer, so any blocking rule would block every run. |
| Count a verifier as the executor kind and model, and count `native` as one identity | The state log already writes the executor block on the iteration row, so no new field or writer is needed, and a native iteration still names who ran it even though it names no model. |
| Enforce the claim sections in the closeout as an invariant code | `invariantFailures` is already a code array in the ledger schema, so a missing section fails loudly without a schema change. |
| Put the two R50 streams in the registry and one strategy anchor each | The reducer already rebuilds the strategy on every pass, so the streams need no new state file, ledger row or projection manifest entry. |
| Point the leaf at both streams from one CONSTRAINTS line | The iteration template is the one file every executor renders, so one line reaches every leaf without growing the prompt with a second section. |
| Set the prompt budget at about twice the measured maximum and report every cut | The re-run measurement put the largest `## STATE` section at 33639 bytes and the largest whole prompt at 60161, so 65536 and 131072 seldom fire while still bounding a pathological run; the report line keeps every cut visible. |
| Keep the review prompt unbudgeted | The review prompt is smaller and its shape differs, so a budget there would need its own measurement before any threshold means anything. |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| `npx vitest run --no-coverage tests/unit/stop-decision.vitest.ts tests/integration/convergence-script.vitest.ts` | PASS: `Test Files 2 passed (2)`, `Tests 190 passed (190)`, above the 142 and 42 baselines. |
| `npx vitest run --no-coverage tests/unit/synthesis-closeout-run-identity.vitest.ts tests/unit/deep-research-reduce-state.vitest.ts` | PASS: `Test Files 2 passed (2)`, `Tests 106 passed (106)`, above the 82 baseline; the three refused cases name `missing_claim_sections`. |
| `npx vitest run --no-coverage tests/unit/deep-research-reduce-state.vitest.ts tests/unit/research-depth-mode-golden.vitest.ts` | PASS: `Test Files 2 passed (2)`, `Tests 107 passed (107)`; the golden fixture diff holds only `sourceReadIndex`, `confirmedClaims` and the one CONSTRAINTS line. |
| `npx vitest run --no-coverage tests/unit/deep-research-reduce-state.vitest.ts -t 'confirmed claims'` | PASS: `Tests 11 passed, 84 skipped (95)`, including the all-bound entry and every refusal. |
| `npx vitest run --no-coverage tests/unit/prompt-pack.vitest.ts` | PASS: `Tests 31 passed (31)`, above the 22 baseline. |
| `npx vitest run --no-coverage tests/unit/check-contract-drift.vitest.ts tests/unit/compile-command-contracts.vitest.ts tests/unit/stop-decision-yaml-contract.vitest.ts` | PASS: `Test Files 3 passed (3)`, `Tests 104 passed (104)`. |
| `node --check` over `convergence.cjs`, `synthesis-closeout.cjs` and `reduce-state.cjs` | PASS: exit 0 for all three. |
| `npm test` from `.skilled/skills/system-deep-loop/runtime` | FAIL, one test outside this phase: `Test Files 1 failed, 250 passed, 1 skipped (252)`, `Tests 1 failed, 4628 passed, 19 skipped (4648)`. The failure is `tests/unit/run-cost-budget.vitest.ts > finishes every admit and settle of a 50-iteration run under two seconds`, `expected 2020.0284159999974 to be less than 2000`; a second isolated run printed `expected 2228.3001670000012 to be less than 2000`. That file arrived with phase 007 and did not exist at this phase's T002 base, so it is recorded as an open item rather than fixed here. |
| The suites `plan.md` §5 names for this phase | PASS: the runs above plus `convergence-blocked-stop` and `convergence-review-blocked-stop` (`Test Files 3 passed (3)`, `Tests 20 passed (20)`) and the closeout, ledger-stem, marker-scan and fan-out prompt files (`Test Files 7 passed (7)`, `Tests 32 passed (32)`) all report no failed test and a count at or above their T002 baselines. |
| `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh <packet> --strict` | PASS: `Summary: Errors: 0  Warnings: 0`, `RESULT: PASSED`. |
| `bash .skilled/skills/system-spec-kit/runtime/cli/spec/check-completion.sh <packet>` | PASS: `Summary: 31/31 items (100%)`, `RESULT: READY FOR COMPLETION`. |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Verifier independence is telemetry only** No guard reads it, so a run confirmed by one executor still closes exactly as it did before. The quorum waits on phase 004's second verifier and on telemetry from real runs.
2. **`native` counts as one identity** A run with one native iteration and one dispatched executor reports two identities for that key, because the native row cannot name a model. The docs state this; a future rule would need to decide whether native counts as an independent confirmation.
3. **The budget covers the research `## STATE` section only** The review prompt and every other prompt stay unbudgeted, so a pathological review prompt is still unbounded.
4. **The confirmed-claim stream is per lineage** Cross-lineage corroboration stays with phase 008, and a finding confirmed in one lineage does not raise another.
5. **The closeout checks the headings, not their content** A synthesis that writes both headings with empty bodies passes the invariant; the workflow and protocol instruct the content, but no script verifies it.
6. **No hand-off document names the closing commit** This packet has no hand-over file, so the evidence is pinned to the phase-closing commit `3262b9f90ec` and its follow-up state is the current branch.
7. **The whole runtime suite is not green for one file outside this phase** `tests/unit/run-cost-budget.vitest.ts` fails a two-second performance assertion (measured 2020 ms and 2228 ms on two runs). The file arrived with phase 007, did not exist at this phase's T002 base, and is not edited here, so `tasks.md` T024 stays open and this summary does not claim it.
<!-- /ANCHOR:limitations -->

---
