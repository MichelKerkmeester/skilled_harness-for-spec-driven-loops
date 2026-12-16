---
title: "Tasks: Phase 4: review-second-opinion"
description: "Ordered tasks for the seven work packages of the deep-review second opinion. Every task names one file and a command whose output proves the change."
trigger_phrases:
  - "review second opinion tasks"
  - "cross-executor self-check tasks"
  - "refutation pass tasks"
importance_tier: "important"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 4: review-second-opinion

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:notation -->
## Task Notation

| Prefix | Meaning |
|--------|---------|
| `[ ]` | Pending |
| `[x]` | Completed |
| `[P]` | Parallelizable |
| `[B]` | Blocked |

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`

Three shell variables shorten the commands below. `RT` is `.skilled/skills/system-deep-loop/runtime`. `RY` is `.skilled/commands/deep/assets/deep-review.yaml`. `DR` is `.skilled/skills/system-deep-loop/deep-review`. Every `npx vitest` command runs from `RT`. Write each variable out in full when running a task.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Confirm the runtime dependencies the sk-git worktree provisioning installed (RT/node_modules). Verify: ls RT/node_modules/.bin/vitest prints the path. Run cd RT && npm ci only as a fallback when it does not. Evidence: from the repository root `ls .skilled/skills/system-deep-loop/runtime/node_modules/.bin/vitest` printed `.skilled/skills/system-deep-loop/runtime/node_modules/.bin/vitest` and exited 0, so the fallback `npm ci` was not needed.
- [x] T002 Record the suite baseline (`RT`). Verify: `cd RT && npm test` prints its file, test, pass and fail totals, which go into `implementation-summary.md`, so a failure that predates this phase is never counted against it. Evidence: the baseline run on 2026-12-14 printed `Test Files 1 failed | 250 passed | 1 skipped (252)` and `Tests 1 failed | 4628 passed | 19 skipped (4648)`, and those totals are the baseline the close-out compares against. The one failure is `tests/unit/run-cost-budget.vitest.ts > finishes every admit and settle of a 50-iteration run under two seconds`, a wall-clock assertion in a file that arrived with the run-budgets phase, is not edited here, and still fails at close-out on the same bound.
- [x] T003 [P] Confirm the service is green and has no script caller (`RT/lib/blinded-adjudication`). Verify: `npx vitest run tests/unit/blinded-adjudication.vitest.ts --no-coverage` passes and `rg -l blinded-adjudication RT/scripts .skilled/commands/deep` exits 1. Evidence: from `.skilled/skills/system-deep-loop/runtime` the vitest run printed `Test Files 1 passed (1)` and `Tests 38 passed (38)`. The no-caller half held only before this phase wired the service and is false now: `rg -l blinded-adjudication .skilled/skills/system-deep-loop/runtime/scripts .skilled/commands/deep` exited 0 with `scripts/adjudicate-claims.cjs` and `scripts/README.md`, the caller T009 was asked to create. The check's intent was to prove the service was dark before it got a caller, which is why the setup ran before WP2; the caller is the deliverable, not a regression.
- [x] T004 [P] Re-read the cited lines at HEAD (`RY`, `RT/scripts/review-verdict.cjs`, `RT/scripts/reduce-state.cjs`). Verify: `rg -n 'step_adversarial_selfcheck:|step_derive_verdict:' RY` prints two lines and `rg -n '^function deriveReviewVerdict' RT/scripts/review-verdict.cjs` prints one. Evidence: `rg -n 'step_adversarial_selfcheck:|step_derive_verdict:' .skilled/commands/deep/assets/deep-review.yaml` printed lines 2326 and 2553, and `rg -n '^function deriveReviewVerdict' .skilled/skills/system-deep-loop/runtime/scripts/review-verdict.cjs` printed line 114.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

WP1 schema and reducer fields (REQ-004, REQ-002 fields)
- [x] T005 Add optional `checkStatus`, `producer`, `verifier`, `verifierRelation` and `adjudicationEvidenceId` to the claim adjudication rules, plus `reproductionStatus: enumRule('reproduced','not-reproduced','not-run')`, `reproductionObservedExit` as a nullable uint32 and `reproductionTail` as nullable prose. Add the `deep_review.refutation_pass` stem, route it in `DEEP_REVIEW_EVENT_ROUTING` and add it to the three stem switches in `foldReviewLoopEvent` and the two status and projection folds (`RT/lib/deep-review-ledger-schema/deep-review-ledger-schema.ts`, `deep-review-ledger-types.ts`, `RT/lib/deep-review-reducers/deep-review-reducer.ts`). Verify: `npx vitest run tests/unit/deep-review-ledger-schema.vitest.ts --no-coverage` passes with the new accept and reject cases, `npx vitest run tests/unit/deep-review-reducers.vitest.ts --no-coverage` passes a case that folds a `deep_review.refutation_pass` event without a throw and `npm run typecheck` exits 0. Evidence: `cd .skilled/skills/system-deep-loop/runtime && npx vitest run tests/unit/deep-review-ledger-schema.vitest.ts tests/unit/deep-review-reducers.vitest.ts --no-coverage && npm run typecheck` printed `Test Files 2 passed (2)` and `Tests 118 passed (118)` with exit 0, including the schema accept and reject cases and the reducer fold that takes a `deep_review.refutation_pass` event without a throw.
- [x] T006 Carry `checkStatus` and the identities through `buildClaimAdjudicationByFinding` and `buildFindingRegistry` and count abstained P0 and P1 (`RT/scripts/reduce-state.cjs`). Verify: `npx vitest run tests/unit/self-check-adjudication.vitest.ts --no-coverage` passes with an abstained row that keeps its severity. Evidence: `cd .skilled/skills/system-deep-loop/runtime && npx vitest run tests/unit/self-check-adjudication.vitest.ts --no-coverage` printed `Test Files 1 passed (1)` and `Tests 3 passed (3)` with exit 0, including an abstained P0 that stays a P0 with `checkStatus: abstained`, a refuted `finalSeverity: none` row that retires the finding, a row with no new fields that gains no status, and the `abstainedP0`/`abstainedP1` counts at 1 each.
- [x] T007 Print `abstained_p0` and `abstained_p1` in registry mode and leave `deriveReviewVerdict` untouched (`RT/scripts/review-verdict.cjs`). Verify: `npx vitest run tests/unit/review-verdict.vitest.ts --no-coverage` passes and `git diff -U0 -- .skilled/skills/system-deep-loop/runtime/scripts/review-verdict.cjs | rg '^@@'` prints no hunk that overlaps the `deriveReviewVerdict` body. Evidence: from `.skilled/skills/system-deep-loop/runtime` the vitest run printed `Test Files 1 passed (1)` and `Tests 18 passed (18)`; from the repository root `git diff -U0 -- .skilled/skills/system-deep-loop/runtime/scripts/review-verdict.cjs | rg '^@@'` printed nothing and exited 1 because the working tree matches its commit, and the build diff `git diff ce3e53b1af1^ 180c0a03f4c -- .../review-verdict.cjs` carries hunks at lines 71, 191 and 218 only, none inside the `deriveReviewVerdict` body at 114-121; `rg -n 'abstained_p0'` printed line 234.

WP2 cross-executor self-check (REQ-002)
- [x] T008 Parse an optional `selfCheck.verifierExecutor` block with `parseExecutorConfig` (`RT/lib/deep-loop/executor-config.ts`) and add a valid-block case and an absent-block case (`RT/tests/unit/executor-config.vitest.ts`). Verify: `npx vitest run tests/unit/executor-config.vitest.ts --no-coverage` passes and `npm run typecheck` exits 0. Evidence: `cd .skilled/skills/system-deep-loop/runtime && npx vitest run tests/unit/executor-config.vitest.ts --no-coverage && npm run typecheck` printed `Tests 114 passed (114)` with both commands exiting 0, including the valid verifier block and the absent block.
- [x] T009 Create the adjudication script with the full service protocol, slot-batched dispatch and the status mapping of ADR-002 (`RT/scripts/adjudicate-claims.cjs`). Verify: `npx vitest run tests/unit/adjudicate-claims.vitest.ts --no-coverage` passes its confirm, refute, abstain, self-scoring refusal and payload cases. Evidence: `cd .skilled/skills/system-deep-loop/runtime && node --check scripts/adjudicate-claims.cjs && npx vitest run tests/unit/adjudicate-claims.vitest.ts --no-coverage` printed `Test Files 1 passed (1)` and `Tests 6 passed (6)` with exit 0, including cross-executor confirm, stable refute, order-sensitive abstain, same-model refusal, adjudication-unavailable and the prompt payload case.
- [x] T010 Add the verifier branch and the new heredoc fields to `step_adversarial_selfcheck`, with the same-model fallback (`RY`). Verify: `rg -n 'adjudicate-claims.cjs|verifierRelation' RY` prints the call and the heredoc field. Evidence: ran the verify from the repo root; `rg -n 'adjudicate-claims.cjs|verifierRelation' .skilled/commands/deep/assets/deep-review.yaml` printed the `adjudicate-claims.cjs` call at line 2295, `verifierRelation` in the row contract at line 2313 and the heredoc field at line 2359, and `cd .skilled/skills/system-deep-loop/runtime && npx vitest run tests/unit/stop-decision-yaml-contract.vitest.ts tests/unit/self-check-adjudication.vitest.ts --no-coverage` printed `Test Files 2 passed (2)` and `Tests 81 passed (81)` with exit 0.
- [x] T011 Add `--verifier-executor`, `--verifier-model` and `--no-refutation` to the Workflow Flag Surface table, the argument-hint and the setup binding (`.skilled/commands/deep/review.md`). Verify: `rg -c 'verifier-executor|no-refutation' .skilled/commands/deep/review.md` prints 4 or more. Evidence: ran the verify command from the repo root; `rg -c` printed `7` and `rg -n 'ceil\(claims / 20\)'` printed line 122.

WP3 refutation pass (REQ-003)
- [x] T012 Add `step_refutation_pass` between the self-check and the verdict with the provisional verdict and the FAIL, zero-iteration and `--no-refutation` skips that append a `skipped` event. A fan-out root skips the step and states it in the report only, because the root has no state log before closeout. A dry run never reaches the step. In `step_compile_review_report`, count only iteration rows whose kind is not refutation for the zero-iteration check (`RY`). Verify: `npx vitest run tests/unit/refutation-pass-yaml-contract.vitest.ts --no-coverage` passes, including a zero-iteration case that dispatches nothing. Evidence: `cd .skilled/skills/system-deep-loop/runtime && npx vitest run tests/unit/refutation-pass-yaml-contract.vitest.ts tests/unit/stop-decision-yaml-contract.vitest.ts --no-coverage` printed `Test Files 2 passed (2)` and `Tests 91 passed (91)` with exit 0, including the step order, the PASS and CONDITIONAL dispatch, the FAIL, zero-iteration and `--no-refutation` skips, the report-only fan-out skip and the report's refutation-excluded zero-iteration check.
- [x] T013 Add the refutation section and the `kind: refutation` marker to the prompt pack (`DR/assets/prompt-pack-iteration.md.tmpl`). Verify: `rg -n 'refutation' DR/assets/prompt-pack-iteration.md.tmpl` prints the section. Evidence: `rg -n 'refutation' .skilled/skills/system-deep-loop/deep-review/assets/prompt-pack-iteration.md.tmpl && rg -n 'reproduction' .skilled/skills/system-deep-loop/deep-review/assets/prompt-pack-iteration.md.tmpl` printed the `REFUTATION PASS` section at line 59 and the optional `reproduction` packet field at lines 93, 96 and 99 with exit 0, and `npx vitest run tests/unit/prompt-pack.vitest.ts --no-coverage` printed `Tests 22 passed (22)`.
- [x] T014 Fold the refutation event (`RT/scripts/reduce-state.cjs`). Verify: `npx vitest run tests/unit/deep-review-state-reducer.vitest.ts --no-coverage` passes a `finding-raised` case that turns PASS into CONDITIONAL and a `none-found` case that leaves PASS. Evidence: `cd .skilled/skills/system-deep-loop/runtime && npx vitest run tests/unit/deep-review-state-reducer.vitest.ts --no-coverage` printed `Test Files 1 passed (1)` and `Tests 54 passed (54)`, including the `finding-raised` case that records `refutationPass`, marks the P1 `refutationRaised: true` and moves the verdict from PASS to CONDITIONAL, and the `none-found` case that keeps PASS.
- [x] T014a Skip `kind: refutation` iteration rows in `orderedIterationRecords` and in the stuck and consecutive-failure counts (`RT/scripts/convergence.cjs`). Verify: `npx vitest run tests/unit/stop-decision.vitest.ts --no-coverage` passes a case where a refutation row leaves the stuck count and the failure count unchanged. Evidence: `cd .skilled/skills/system-deep-loop/runtime && npx vitest run tests/unit/stop-decision.vitest.ts --no-coverage` printed `Test Files 1 passed (1)` and `Tests 136 passed (136)`, including the `refutation rows` case that keeps `stuckCount` at 1 and `consecutiveFailureCount` at 0.

WP4 dimension yield and refutation focus (REQ-007)
- [x] T015 Add `buildDimensionYield` and put `dimensionYield` on the registry and the dashboard (`RT/scripts/reduce-state.cjs`). Verify: `npx vitest run tests/unit/deep-review-state-reducer.vitest.ts --no-coverage` passes the two-dimension fixture and the empty run. Evidence: `cd .skilled/skills/system-deep-loop/runtime && npx vitest run tests/unit/deep-review-state-reducer.vitest.ts --no-coverage` printed `Test Files 1 passed (1)` and `Tests 56 passed (56)`, including the two-dimension fixture (correctness counts its confirmed and refuted P1s plus the false positive, security counts the refutation-raised abstained P0 with `missRate` 1, focus `security`) and the empty run (zeros, `missRate` 0, canonical focus `correctness`).
- [x] T016 Pick the refutation dimension from `dimensionYield` with the canonical order as tie break (`RY`). Verify: `rg -n 'dimensionYield' RY` prints the binding in `step_refutation_pass`. Evidence: ran the verify from the repo root; `rg -n 'dimensionYield' .skilled/commands/deep/assets/deep-review.yaml` printed line 2410, the `refutation_dimension` extract binding `registry.dimensionYield.refutationFocus` with the canonical-order fallback, and `cd .skilled/skills/system-deep-loop/runtime && npx vitest run tests/unit/refutation-pass-yaml-contract.vitest.ts --no-coverage` printed `Test Files 1 passed (1)` and `Tests 14 passed (14)` with exit 0, including the new assertion that the extract reads `dimensionYield.refutationFocus` and falls back to the canonical order.

WP5 reproduction (REQ-005)
- [x] T017 Create the scratch-copy runner with a timeout and a working-directory guard (`RT/scripts/run-reproduction.cjs`). Verify: `npx vitest run tests/unit/run-reproduction.vitest.ts --no-coverage` passes all five cases. Evidence: `cd .skilled/skills/system-deep-loop/runtime && node --check scripts/run-reproduction.cjs && npx vitest run tests/unit/run-reproduction.vitest.ts --no-coverage` printed `Test Files 1 passed (1)` and `Tests 5 passed (5)` with exit 0, covering reproduced, not-reproduced, a timeout that reports not-run, a working directory outside the scratch root refused before any copy, and a live-tree sentinel hash unchanged after a run.
- [x] T018 Validate the optional `reproduction` object and call the runner for correctness and security P0 packets (`RY` `step_post_iteration_claim_adjudication`). Verify: `rg -n 'run-reproduction.cjs|reproduction' RY` prints the validation and the call. Evidence: ran the verify from the repo root; `rg -n 'run-reproduction.cjs|reproduction' .skilled/commands/deep/assets/deep-review.yaml` printed the `reproduction_object` and `reproduction_result` validators and the `run-reproduction.cjs` call in `step_post_iteration_claim_adjudication` at lines 2030-2041, and `cd .skilled/skills/system-deep-loop/runtime && npx vitest run tests/unit/stop-decision-yaml-contract.vitest.ts tests/unit/refutation-pass-yaml-contract.vitest.ts --no-coverage` printed `Test Files 2 passed (2)` and `Tests 92 passed (92)` with exit 0.
- [x] T019 Carry `reproduction` into the Planning Packet `activeFindings` and accept a reproduction rerun as replay evidence (`RY` `step_compile_review_report`). Verify: `rg -n 'reproduction' RY` prints the Planning Packet line. Evidence: `rg -n 'reproduction' .skilled/commands/deep/assets/deep-review.yaml` printed the Planning Packet `activeFindings` bullet at line 2609 and the replay-row bullet at line 2614 inside `step_compile_review_report`, and the same verify printed `Test Files 2 passed (2)` and `Tests 92 passed (92)` with exit 0.
- [x] T019a Add Executive Summary lines for each abstained P0, each retired finding with producer and verifier, and the `dimensionYield` table with sample sizes (`RY` `step_compile_review_report`). Verify: `rg -n 'abstained|dimensionYield|verifierRelation' RY` prints lines inside `step_compile_review_report`. Evidence: ran the verify from the repo root; `rg -n 'abstained|dimensionYield|verifierRelation' .skilled/commands/deep/assets/deep-review.yaml` printed the abstained-P0, retired-finding and dimension-yield bullets at lines 2600, 2601 and 2602 inside `step_compile_review_report`, and `cd .skilled/skills/system-deep-loop/runtime && npx vitest run tests/unit/stop-decision-yaml-contract.vitest.ts tests/unit/refutation-pass-yaml-contract.vitest.ts --no-coverage` printed `Test Files 2 passed (2)` and `Tests 92 passed (92)` with exit 0.

WP6 banner and drift map (REQ-006)
- [x] T020 [P] Rewrite the banner and table rows for the security-sensitive overrides (`DR/references/convergence/convergence.md`). Verify: `rg -c 'SPEC ONLY' DR/references/convergence/convergence.md; echo exit $?` prints `exit 1`. Evidence: `! rg -q 'SPEC ONLY' .skilled/skills/system-deep-loop/deep-review/references/convergence/convergence.md` exited 0 (rg exit 1, no match); the banner now states the live `fixCompletenessReplayGate` veto on security-sensitive fix reruns and later re-review generations, the derived scope flag and the unapplied `minStabilizationPasses=2`.
- [x] T021 [P] Correct the override line (`DR/SKILL.md`). Verify: `rg -n 'minStabilizationPasses=2' DR/SKILL.md` prints a line that says it is not applied. Evidence: `rg -n 'minStabilizationPasses=2' .skilled/skills/system-deep-loop/deep-review/SKILL.md` printed line 307, whose text ends "the `minStabilizationPasses=2` override is not applied".
- [x] T022 [P] Create the gate-status map and read it in `runFacts` (`RT/scripts/doc-gate-status.json`, `RT/scripts/check-documentation-drift.cjs`). Verify: `npx vitest run tests/unit/check-documentation-drift.vitest.ts --no-coverage` passes and `node RT/scripts/check-documentation-drift.cjs --facts` exits 0. Read doc-gate-status.json with fs.readFileSync and JSON.parse, and find gate ids in convergence.cjs by reading its text, so the checker still requires only node: modules. Verify also: rg -n "require\(" RT/scripts/check-documentation-drift.cjs prints only node: modules. Evidence: from the repository root, `cd .skilled/skills/system-deep-loop/runtime && npx vitest run tests/unit/check-documentation-drift.vitest.ts --no-coverage && node scripts/check-documentation-drift.cjs --facts && rg -n 'require\(' scripts/check-documentation-drift.cjs` printed `Test Files 1 passed (1)`, `Tests 15 passed (15)`, `{ "errors": [] }` and only the `node:fs` and `node:path` require lines.

WP7 docs and mirrors (REQ-008)
- [x] T023 Update the state and protocol references (`DR/references/state/state-format.md`, `DR/references/protocol/loop-protocol.md`). Verify: `rg -c 'checkStatus|refutation_pass|reproduction' DR/references/state/state-format.md` prints 3 or more. Evidence: from the repo root, the verify command printed `15` and the paired `rg -n 'refutation|checkStatus' DR/references/protocol/loop-protocol.md` printed the self-check and refutation lines.
- [x] T024 Update the two feature catalog entries (`DR/feature-catalog/severity-system/adversarial-self-check.md`, `claim-adjudication.md`). Verify: `rg -n 'verifierRelation|checkStatus' DR/feature-catalog/severity-system` prints lines in both files. Evidence: from the repository root, `rg -n 'verifierRelation|checkStatus' .skilled/skills/system-deep-loop/deep-review/feature-catalog/severity-system/adversarial-self-check.md .skilled/skills/system-deep-loop/deep-review/feature-catalog/severity-system/claim-adjudication.md` printed the `verifierRelation` paragraph at `adversarial-self-check.md:29` and the `checkStatus` paragraph at `claim-adjudication.md:29` with exit 0, and `validate_catalog_package.py --package system-deep-loop/deep-review` printed `PASS: 0 violations`.
- [x] T025 Update the service README and the runtime lib index (`RT/lib/blinded-adjudication/README.md`, `RT/lib/README.md`). Verify: `rg -n 'adjudicate-claims.cjs' RT/lib/blinded-adjudication/README.md` prints the consumer line. Evidence: from the repository root, `rg -n 'adjudicate-claims.cjs' .skilled/skills/system-deep-loop/runtime/lib/blinded-adjudication/README.md .skilled/skills/system-deep-loop/runtime/lib/README.md` printed the consumer line in both files (`blinded-adjudication/README.md:39` and `lib/README.md:75`) with exit 0.
- [x] T026 Add the `selfCheck` block to the config asset (`DR/assets/deep-review-config.json`). Verify: `node -e "JSON.parse(require('fs').readFileSync('DR/assets/deep-review-config.json','utf8'))"` exits 0. Evidence: from the repository root, `node -e "JSON.parse(require('fs').readFileSync('.skilled/skills/system-deep-loop/deep-review/assets/deep-review-config.json','utf8'))" && rg -n 'selfCheck' .skilled/skills/system-deep-loop/deep-review/assets/deep-review-config.json` exited 0 and printed `41:  "selfCheck": {`, with `verifierExecutor: null` as the same-model default.
- [x] T027 Confirm the runtime mirrors still link to the command source and write no mirror file (.claude/commands/deep/review.md and the other mirrors). Verify: node .skilled/skills/system-spec-kit/runtime/cli/runtime-mirrors/sync-runtime-mirrors.cjs --check prints PASS. Evidence: from the repository root the verify command printed `[runtime-mirror-sync] visibility claude 50/50, cursor 50/50` and `[runtime-mirror-sync] PASS: 279 mirrors across 10 trees are in sync.` with exit 0; `.claude/commands/deep/review.md` and `.cursor/commands/deep-review.md` are symlinks to `.skilled/commands/deep/review.md` and `git status --porcelain` on the mirror trees printed nothing.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T027a Regenerate the review contract after WP1 to WP7 land, because deep-review.yaml, review.md, deep-review/SKILL.md, the protocol, state and convergence references, the config asset and the prompt pack are its sources (.skilled/commands/deep/assets/compiled/deep-review.contract.markdown). Verify: node RT/scripts/compile-command-contracts.cjs --command deep/review --write prints the contract path and node RT/scripts/check-contract-drift.cjs prints OK. Evidence: from the repository root `node .skilled/skills/system-deep-loop/runtime/scripts/compile-command-contracts.cjs --command deep/review --write` printed `.skilled/commands/deep/assets/compiled/deep-review.contract.markdown` with exit 0 and `node .skilled/skills/system-deep-loop/runtime/scripts/check-contract-drift.cjs` printed `[CONTRACT DRIFT] OK commands=2` with exit 0; the only contract diff is the regenerated `deep-review.yaml` source digest.
- [x] T027b Update the review golden fixtures by hand for this phase's registry, dashboard and template changes and review the diff (RT/tests/fixtures/golden-review-default/). Verify: npx vitest run --no-coverage tests/unit/review-depth-mode-golden.vitest.ts passes and the fixture diff holds only this phase's lines. Evidence: `cd .skilled/skills/system-deep-loop/runtime && npx vitest run tests/unit/review-depth-mode-golden.vitest.ts --no-coverage` printed `Test Files 1 passed (1)` and `Tests 14 passed (14)`; the fixture diff holds only the `dimensionYield` block, the dashboard `DIMENSION YIELD` section and the prompt-pack refutation and reproduction sections.
- [x] T028 Run the whole runtime suite (`RT`). Verify: `cd RT && npm test` prints no failure beyond the T002 baseline and a passed count at or above it. Evidence: two close-out runs on 2026-12-14 printed `Test Files 1 failed | 250 passed | 1 skipped (252)` and `Tests 1 failed | 4632 passed | 15 skipped (4648)`, above the 4,628 passed baseline, and both failed only the case the baseline already held, `tests/unit/run-cost-budget.vitest.ts > finishes every admit and settle of a 50-iteration run under two seconds`, at 2585 ms on the admit and 2112 ms on the settle against its 2000 ms bound. No failure traces to this packet: its seven-file group printed `Test Files 7 passed (7)` and `Tests 165 passed (165)`. The timing case belongs to the run-budgets phase, which owns the fix; this packet neither edits nor weakens it.
- [x] T029 Run the typecheck and the deep-review script tests (`RT`, `DR/scripts/tests`). Verify: `npm run typecheck` exits 0 and `node --test .skilled/skills/system-deep-loop/deep-review/scripts/tests/` prints `fail 0`. Evidence: from `.skilled/skills/system-deep-loop/runtime` `npm run typecheck` exited 0 with no diagnostic, and from the repository root `node --test .skilled/skills/system-deep-loop/deep-review/scripts/tests/` printed `ℹ tests 5`, `ℹ pass 5` and `ℹ fail 0`.
- [x] T030 Run the contract and doc drift checks (`RT/scripts`). Verify: `node RT/scripts/check-contract-drift.cjs` and `node RT/scripts/check-documentation-drift.cjs --facts` both exit 0. Evidence: `node .skilled/skills/system-deep-loop/runtime/scripts/check-contract-drift.cjs` printed `[CONTRACT DRIFT] OK commands=2` and exited 0, and `node .skilled/skills/system-deep-loop/runtime/scripts/check-documentation-drift.cjs --facts` printed `{ "errors": [] }` and exited 0.
- [x] T031 Confirm the verdict contract is intact (`RY`). Verify: `rg -c 'Review verdict: PASS' RY` prints the same count as at HEAD and `review-verdict.vitest.ts` passes with its pre-existing assertions unchanged. Evidence: `rg -c 'Review verdict: PASS' .skilled/commands/deep/assets/deep-review.yaml` printed 2 and `git show HEAD:...` printed 2 as well; `npx vitest run tests/unit/review-verdict.vitest.ts --no-coverage` printed `Test Files 1 passed (1)` and `Tests 18 passed (18)`, and `git diff ce3e53b1af1^ 180c0a03f4c -- .../review-verdict.vitest.ts` printed no removed line, so every assertion that existed before this phase still stands.
- [x] T032 Close the packet with a strict validation run (`004-review-second-opinion`). Verify: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/004-review-second-opinion --strict` prints `RESULT: PASSED`. Evidence: the command printed `Summary: Errors: 0  Warnings: 0` and `RESULT: PASSED` on 2026-12-14, after `repair-derived.cjs --apply` refreshed the generated graph metadata for the close-out doc edits.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]` | Met. Every task and every checklist item is ticked. The one runtime-suite failure in `tests/unit/run-cost-budget.vitest.ts` is recorded on T002 and T028 as a failure that predates this phase and belongs to the run-budgets phase, not as a pass.
- [x] No `[B]` blocked tasks remaining | Met. No task carries `[B]`; the one failure outside this packet is recorded on T002 and T028 with its command, its measurement and the phase that owns it, rather than hidden behind a blocker marker.
- [x] Each of REQ-002 to REQ-007 holds a happy path and a failure case in the vitest suite | Evidence: 165 tests over the seven files the criteria name, plus the adjudication script's `adjudication-unavailable` fallback, the refutation's FAIL and zero-iteration skips, the abstained P0 that keeps its severity, an incomplete `reproduction`, two drift refusal fixtures and the empty-yield run on 2026-12-14.
- [x] `npm test` prints no failure beyond the T002 baseline and strict validation prints `RESULT: PASSED` | Met. Strict validation prints `RESULT: PASSED` with 0 errors and 0 warnings, and `npm test` printed `Test Files 1 failed | 250 passed | 1 skipped (252)` with `Tests 1 failed | 4632 passed | 15 skipped (4648)`: the same single pre-existing failure the baseline holds, in a file this packet does not own, and no new one.
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Acceptance criteria**: See `acceptance-criteria.md`
- **Decision record**: See `decision-record.md`
- **Research**: See `../../009-omega-study/research/research.md` rows R6, R7, R15, R20, R26 and R49
<!-- /ANCHOR:cross-refs -->

---

## Verification Checklist

<!-- ANCHOR:protocol -->
## Verification Protocol

| Priority | Handling | Completion Impact |
|----------|----------|-------------------|
| **[P0]** | HARD BLOCKER | Cannot claim done until complete |
| **[P1]** | Required | Must complete OR get user approval |
| **[P2]** | Optional | Can defer with documented reason |

A blocked task keeps its `[B]` marker and the command that refused it. The packet does not close while one remains.
<!-- /ANCHOR:protocol -->

---

<!-- ANCHOR:pre-impl -->
## Pre-Implementation

- [x] CHK-001 [P0] The six recommendations resolve: `rg -c '^\| R(6|7|15|20|26|49) ' ../../009-omega-study/research/research.md` prints 6. | Evidence: run from the packet folder, the command printed `6` on 2026-12-14.
- [x] CHK-002 [P0] The technical approach is decided: `rg -c 'ADR-00[1-6]' spec.md` prints 6 or more. | Evidence: run from the packet folder, the command printed `7` on 2026-12-14; `decision-record.md` carries all six.
- [x] CHK-003 [P1] The runtime suite state is recorded before the first edit, so a failure that predates the phase is never counted against it: `cd RT && npm test` prints its file, test, pass and fail totals. | Evidence: `npm test` on 2026-12-14 printed `Test Files 1 failed | 250 passed | 1 skipped (252)` and `Tests 1 failed | 4628 passed | 19 skipped (4648)` before the first edit, the one failure being `tests/unit/run-cost-budget.vitest.ts > finishes every admit and settle of a 50-iteration run under two seconds`. That file belongs to the run-budgets phase, so the totals are recorded as the baseline on T002 and the suite is not claimed green.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] The new scripts parse: `node --check RT/scripts/adjudicate-claims.cjs` and `node --check RT/scripts/run-reproduction.cjs` exit 0. | Evidence: both `node --check` runs exited 0 with no output on 2026-12-14.
- [x] CHK-011 [P0] The TypeScript compiles: `cd RT && npm run typecheck` exits 0. | Evidence: `npm run typecheck` from `.skilled/skills/system-deep-loop/runtime` exited 0 with no diagnostic on 2026-12-14.
- [x] CHK-012 [P1] A verifier error yields abstained: `rg -n 'adjudication-unavailable' RT/scripts/adjudicate-claims.cjs` prints the fallback. | Evidence: the command printed lines 861, 886 and 915, the reason string and the two paths that record it.
- [x] CHK-013 [P1] Comments carry no task, finding or ADR ids: `rg -n 'T0[0-9]{2}|REQ-0|ADR-0|R(6|7|15|20|26|49)\b' RT/scripts/adjudicate-claims.cjs RT/scripts/run-reproduction.cjs` exits 1. | Evidence: the command printed nothing and exited 1 on 2026-12-14.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] AC-001 holds: `npx vitest run tests/unit/review-verdict.vitest.ts --no-coverage` passes and `npm test` prints no failure beyond the T002 baseline. | Evidence: the verdict file printed `Test Files 1 passed (1)` and `Tests 18 passed (18)`, and the close-out `npm test` printed `Tests 1 failed | 4632 passed | 15 skipped (4648)`, its only failure being the `tests/unit/run-cost-budget.vitest.ts` timing case the baseline already held. AC-001 records the same split and names the owning phase.
- [x] CHK-021 [P1] AC-002 and AC-003 hold: `npx vitest run tests/unit/adjudicate-claims.vitest.ts tests/unit/refutation-pass-yaml-contract.vitest.ts --no-coverage` passes. | Evidence: `Tests 8 passed (8)` and `Tests 14 passed (14)` on 2026-12-14.
- [x] CHK-022 [P2] AC-004 to AC-007 hold: `npx vitest run tests/unit/self-check-adjudication.vitest.ts tests/unit/run-reproduction.vitest.ts tests/unit/check-documentation-drift.vitest.ts tests/unit/deep-review-state-reducer.vitest.ts --no-coverage` passes. | Evidence: 3, 6, 50 and 66 tests passed with no failure on 2026-12-14.
- [x] CHK-023 [P1] The self-scoring refusal is exercised: `rg -n 'same-model' RT/tests/unit/adjudicate-claims.vitest.ts` prints the fallback case. | Evidence: the command printed line 220, `refuses a producer-equivalent verifier and records the same-model relation`, with the `verifierRelation: 'same-model'` expectation at line 241.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

- [x] CHK-FIX-001 [P0] Each requirement names its R id: `rg -n '^\| REQ-00[2-7] \| R[0-9]+\.' spec.md` prints six rows. | Evidence: the command printed REQ-002 to REQ-007, one row each, on 2026-12-14.
- [x] CHK-FIX-002 [P0] Every producer of a self-check row writes the new fields: `rg -n '"findingId":"\$FINDING_ID"' RY` prints only lines that also contain `verifierRelation`. | Evidence: the command printed one line, 2415, and that heredoc row carries `checkStatus`, `producer`, `verifier`, `verifierRelation` and `adjudicationEvidenceId` beside the reproduction suffix.
- [x] CHK-FIX-003 [P0] Every consumer of the row is updated or proven unaffected: `rg -n 'finalSeverity' RT/scripts` prints the reducer and nothing else that needs the new fields. | Evidence: the command printed `reduce-state.cjs` (the reducer that reads the row), a `convergence.cjs` hint string naming packet fields, `verify-iteration.cjs:191` reading a finding's severity, and `adjudicate-claims.cjs:208` reading the packet's own severity. None of those three reads a self-check row, so none needs the new fields.
- [x] CHK-FIX-004 [P0] The reproduction guard has adversarial cases: `rg -c 'outside|sentinel|timeout' RT/tests/unit/run-reproduction.vitest.ts` prints 3 or more. | Evidence: the command printed `19`.
- [x] CHK-FIX-005 [P1] The matrix axes are listed: `rg -n 'Matrix axes' plan.md` prints one line. | Evidence: the command printed line 95 with the verifier, service-result, provisional-verdict, run-shape, dimension and reproduction axes.
- [x] CHK-FIX-006 [P1] The verifier stub reads no process-wide state: `rg -n 'process.env' RT/tests/unit/adjudicate-claims.vitest.ts` exits 1 or each hit is restored in `afterEach`. | Evidence: the command printed nothing and exited 1.
- [x] CHK-FIX-007 [P1] Evidence is pinned to the closing commit: `git log -1 --format=%H` prints the commit named in `implementation-summary.md`. | Evidence: `git log -1 --format=%H` printed `2945cd75d71` while the close-out evidence was collected; the summary names the three build commits `ce3e53b1af1`, `180c0a03f4c` and `02a47bb5171` and this close-out HEAD, and the close-out edits touch spec docs only.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] A judge prompt holds no producer identity and no iteration narrative: the payload case in `adjudicate-claims.vitest.ts` passes. | Evidence: `keeps the producer identity and the iteration narrative out of the judge prompt` passed in the 8-test run on 2026-12-14.
- [x] CHK-031 [P0] A reproduction never runs in the live tree: the sentinel case in `run-reproduction.vitest.ts` passes. | Evidence: `leaves a sentinel in the live tree unchanged and writes only inside the scratch copy` passed in the 6-test run on 2026-12-14.
- [x] CHK-032 [P1] A verifier equal to the producer cannot confirm a claim: the producer-equivalent case in `adjudicate-claims.vitest.ts` records `same-model`. | Evidence: `refuses a producer-equivalent verifier and records the same-model relation` passed on 2026-12-14.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec, plan and tasks name the same scripts: `rg -c 'adjudicate-claims.cjs' spec.md plan.md tasks.md` prints a count in each file. | Evidence: the command printed `plan.md:3`, `spec.md:4` and `tasks.md:7`.
- [x] CHK-041 [P1] The banner is truthful: `node RT/scripts/check-documentation-drift.cjs --facts` exits 0 after T020. | Evidence: the command printed `{ "errors": [] }` and exited 0 on 2026-12-14.
- [x] CHK-042 [P2] The command doc states the verifier cost of `6 x ceil(claims / 20)` dispatches per adjudication round and at most two rounds per run: `rg -n 'ceil\(claims / 20\)' .skilled/commands/deep/review.md` prints the line. | Evidence: the command printed line 122, the `--verifier-executor` row that names the formula and the two-round cap.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Test scratch copies live under a temporary directory the test removes: `rg -n 'mkdtemp' RT/tests/unit/run-reproduction.vitest.ts` prints the setup. | Evidence: the command printed the `mkdtempSync` import at line 13 and the `mkdtempSync(join(tmpdir(), 'dlr-run-reproduction-'))` setup at line 41, whose directory the suite then removes.
- [x] CHK-051 [P1] This packet's `scratch/` is empty before completion: `ls scratch` prints nothing. | Evidence: `ls scratch` printed nothing and exited 0 on 2026-12-14.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 11 | 11/11 |
| P1 Items | 13 | 13/13 |
| P2 Items | 2 | 2/2 |

**Verification Date**: 2026-12-14

One cause outside this packet is disclosed rather than claimed fixed: `tests/unit/run-cost-budget.vitest.ts` fails its own two-second wall-clock bound in the fifty-iteration case when the whole suite runs. The file arrived with the run-budgets phase and is not edited here. T002 records its totals before the first edit, T028 compares the close-out run against them, and CHK-020 and AC-001 carry the same split. The fix belongs to the phase that owns the file, which can raise the bound or add the case to the serial file list the runtime config keeps for tests that measure elapsed time.
<!-- /ANCHOR:summary -->
