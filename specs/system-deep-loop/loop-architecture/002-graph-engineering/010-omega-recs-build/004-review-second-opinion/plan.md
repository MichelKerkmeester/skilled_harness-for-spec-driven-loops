---
title: "Implementation Plan: Phase 4: review-second-opinion"
description: "This phase wires the blinded-adjudication service into the deep-review self-check on a second executor, adds a refutation iteration on a clean verdict, a check status, an optional reproduction, a dimension yield block and a gate-status drift check. Each change lands with vitest coverage and the verdict contract stays unchanged."
trigger_phrases:
  - "review second opinion plan"
  - "blinded adjudication wiring plan"
  - "refutation pass plan"
importance_tier: "important"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 4: review-second-opinion

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Node.js CommonJS scripts, TypeScript libraries loaded through tsx, YAML and Markdown |
| **Framework** | Vitest 4 in `.skilled/skills/system-deep-loop/runtime` |
| **Storage** | `deep-review-state.jsonl` through the append gateway, the findings registry JSON and a service ledger under the run's artifact directory |
| **Testing** | `npx vitest run` per file and `npm test` for the runtime suite, then strict spec validation |

### Overview
The review self-check gains a second opinion. A new script runs each P0 and P1 claim through the existing reviewer-blind service with a different executor as the judge, and the self-check row records who produced and who checked the claim and what the check concluded. A clean provisional verdict gets one refutation iteration, the registry gains an advisory per-dimension yield, correctness and security P0 packets may carry a reproduction that runs in a scratch copy and a drift check keeps the security-override banner honest.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] `ls .skilled/skills/system-deep-loop/runtime/node_modules/.bin/vitest` prints the path (installed by the worktree provisioning, npm ci only as a fallback), and `npm test` prints its pass count with no failure. Record that count in `implementation-summary.md` as the baseline.
- [ ] `npx vitest run tests/unit/blinded-adjudication.vitest.ts --no-coverage` passes, so the service is green before it gets a caller.
- [ ] `node .skilled/skills/system-deep-loop/runtime/scripts/check-documentation-drift.cjs --facts` exits 0, the baseline `spec.md` records.

### Definition of Done
- [ ] Every row in `acceptance-criteria.md` is `Met`.
- [ ] `cd .skilled/skills/system-deep-loop/runtime && npm test` prints no failure and a test count at or above the baseline.
- [ ] `cd .skilled/skills/system-deep-loop/runtime && npm run typecheck` exits 0.
- [ ] `node .skilled/skills/system-deep-loop/runtime/scripts/check-contract-drift.cjs` and `check-documentation-drift.cjs --facts` both exit 0.
- [ ] `node .skilled/skills/system-spec-kit/runtime/cli/runtime-mirrors/sync-runtime-mirrors.cjs --check` prints `PASS`.
- [ ] Strict validation of this packet prints `RESULT: PASSED`.
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Shadow service, mode-owned transition.

### Key Components
- **`adjudicate-claims.cjs`** (new): loads `lib/blinded-adjudication/index.ts` through a dynamic import, as `append-mode-event.cjs` loads its libraries [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/append-mode-event.cjs:300-313]. Per claim it registers two candidates, "the claim holds as stated" and "the claim does not hold", built from the packet's `evidenceRefs`, `counterevidenceSought` and `alternativeExplanation`. Before admission it appends the claim packet snapshot to a script-owned ledger, derives its fingerprint, records it with `recordReplayFingerprintAttestation` and passes the verified result of `verifyReplayFingerprint` to `acceptRequest`, which refuses a fingerprint with no attestation [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/blinded-adjudication/service.ts:756-770]. It calls `acceptRequest`, `planMirroredAssignments`, `planCounterfactualAssignment` for the four required probes, `recordJudgment`, `recordCounterfactualResult` and `finalize` [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/blinded-adjudication/service.ts:187-395]. Judge prompts go to the verifier through `runAuditedExecutorCommand` [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts:1612], one dispatch per assignment slot holding that slot's assignment for every claim. It maps the verdict through `adaptDeepReviewVerdict` [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/blinded-adjudication/mode-adapters.ts:115] to `checkStatus` and prints one JSON line per finding.
- **`run-reproduction.cjs`** (new): copies the review target into `{artifact_dir}/repro/<findingId>`, runs the command there with a timeout and prints `reproductionStatus`, the observed exit and a short tail. Without it the scratch-copy and timeout rules would live in YAML prose that no test can reach.
- **`deep-review-ledger-schema.ts`**: the `deep_review.claim_adjudication` rule set [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-review-ledger-schema/deep-review-ledger-schema.ts:489-503] gains optional `checkStatus`, `producer`, `verifier`, `verifierRelation`, `adjudicationEvidenceId`, `reproductionStatus`, `reproductionObservedExit` and `reproductionTail` through `optionalFieldRule`, the pattern lines 501 and 502 already use. A new `deep_review.refutation_pass` stem joins the census in `deep-review-ledger-types.ts` as spoken by the workflow.
- **`deep-review-reducer.ts`**: the new stem gets an entry in `DEEP_REVIEW_EVENT_ROUTING`, whose `satisfies` clause makes tsc refuse a missing stem [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-review-reducers/deep-review-reducer.ts:146]. It also gets a case in the three stem switches that end in `assertNeverStem` [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-review-reducers/deep-review-reducer.ts:747] [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-review-reducers/deep-review-reducer.ts:1456] [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-review-reducers/deep-review-reducer.ts:1682]. A missing case there throws at runtime and is not a compile error, so a reducer test folds the event.
- **`convergence.cjs`**: `orderedIterationRecords` and the stuck and consecutive-failure counts skip `type: iteration` rows that carry `kind: refutation`, so an extend or resume does not count the refutation iteration.
- **`reduce-state.cjs`**: `buildClaimAdjudicationByFinding` [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/reduce-state.cjs:494-527] keeps `checkStatus` and identities, `buildFindingRegistry` carries them onto open findings, a new `buildDimensionYield` adds `dimensionYield` to the registry object [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/reduce-state.cjs:2298-2333] and the dashboard gains a yield section beside ACTIVE RISKS [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/reduce-state.cjs:2935-2975].
- **`review-verdict.cjs`**: `registryVerdictInputs` counts abstained P0 and P1, `main` prints them. `deriveReviewVerdict` [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/review-verdict.cjs:107-121] is not touched.
- **`check-documentation-drift.cjs`**: `runFacts` [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/check-documentation-drift.cjs:345-367] gains `factsGateStatusErrors`, which reads `doc-gate-status.json`, finds each gate id in the gate object of `convergence.cjs` under the facts root and compares the doc marker with presence.
- **`deep-review.yaml`**: `step_adversarial_selfcheck` [SOURCE: .skilled/commands/deep/assets/deep-review.yaml:2279] gains the verifier branch and writes the new fields in the gateway heredoc. A new `step_refutation_pass` sits before `step_derive_verdict` [SOURCE: .skilled/commands/deep/assets/deep-review.yaml:2339]. `step_post_iteration_claim_adjudication` [SOURCE: .skilled/commands/deep/assets/deep-review.yaml:2024] validates the optional `reproduction` object and calls `run-reproduction.cjs`.

### Data Flow
After the finding registry is built, the self-check resolves the verifier from `selfCheck.verifierExecutor` or `--verifier-executor`. When it differs from `config.executor`, `adjudicate-claims.cjs` runs the service and prints a status per finding. The Referee applies ADR-002: a refuted finding is written as `finalSeverity: none`, a confirmed or abstained one keeps its severity and every row carries the identities and the status. Without a distinct verifier the Referee runs today's three roles and writes `verifierRelation: "same-model"` with its own status. The reducer refreshes the registry. `review-verdict.cjs` gives a provisional verdict and, on PASS or CONDITIONAL, the refutation step dispatches one iteration in the dimension ADR-005 picks. New P0 or P1 findings go through the packet check and the self-check again, the event is appended, the reducer refreshes and `step_derive_verdict` runs exactly as today.

Code comments in every file this phase touches carry no task ids, finding ids, ADR ids or spec paths. They state the reason the code exists.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `runtime/lib/blinded-adjudication/` | Dark service, consumed only by dark libraries | Unchanged code, new caller | `rg -l blinded-adjudication .skilled/skills/system-deep-loop/runtime/scripts` prints `adjudicate-claims.cjs` |
| `deep_review.claim_adjudication` producers | The workflow heredoc in `step_adversarial_selfcheck` of `deep-review.yaml` | Update | `rg -n 'verifierRelation' .skilled/commands/deep/assets/deep-review.yaml` prints the heredoc line |
| `deep_review.claim_adjudication` consumers | `reduce-state.cjs`, the dashboard, `convergence.cjs` gate read | Update the reducer, gate unchanged | `self-check-adjudication.vitest.ts` and `stop-decision-yaml-contract.vitest.ts` pass |
| `review-verdict.cjs` output | Read by the `bind_from_output` block of `step_derive_verdict` and by fan-out attribution | Additive keys only | `review-verdict.vitest.ts` passes with the old assertions untouched |
| Fan-out root self-check | Report-only pairs | Not a consumer of R6 or R7 | `refutation-pass-yaml-contract.vitest.ts` asserts the fan-out skip |
| `convergence.md` and `deep-review/SKILL.md` | Describe the security overrides | Update | `check-documentation-drift.cjs --facts` exits 0 |

Required inventories:
- Same-class producers of a self-check result: `rg -n 'claim_adjudication' .skilled/commands/deep/assets .skilled/skills/system-deep-loop/runtime/scripts`.
- Consumers of the changed row: `rg -n 'finalSeverity|claimAdjudication' .skilled/skills/system-deep-loop/runtime --glob '*.cjs' --glob '*.ts'`.
- Matrix axes: verifier (none, same as producer, distinct), service result (stable for, stable against, unstable, inconclusive, error), provisional verdict (PASS, CONDITIONAL, FAIL), run shape (single executor, fan-out root, dry run), packet dimension (correctness, security, traceability, maintainability), reproduction (absent, complete, incomplete, timeout).
- Algorithm invariant: no result from the verifier path can raise a finding's severity or change the verdict rule, and only a stable refutation can retire a finding.
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup confirms the runtime dependencies exist, records the suite baseline and reads the self-check, verdict and drift code again at HEAD. Implementation follows `tasks.md` in six work packages: WP1 schema and reducer fields (REQ-004 and the R6 identity fields), WP2 the R6 script and self-check wiring, WP3 the R7 refutation step, WP4 the R49 yield and the refutation focus, WP5 the R15 reproduction, WP6 the R20 banner and drift map. WP7 updates docs and mirrors. Verification reruns every suite named below and closes with a strict validation run.

WP1 comes first because WP2, WP3 and WP4 write or read its fields. WP6 is independent and may run in parallel with any other package.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

All vitest commands run from `.skilled/skills/system-deep-loop/runtime`.

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | R6 script: cross-executor confirm, stable refute, order-sensitive abstain, producer-equivalent verifier refused, prompt payload free of narrative and producer id | `npx vitest run tests/unit/adjudicate-claims.vitest.ts --no-coverage` |
| Unit | R15 helper: reproduced, not-reproduced, timeout gives not-run, working directory outside the scratch root refused, live-tree sentinel hash unchanged | `npx vitest run tests/unit/run-reproduction.vitest.ts --no-coverage` |
| Contract | R7 step placement after the self-check and before the verdict, the provisional-verdict branch, the zero-iteration skip and the report-only fan-out skip | `npx vitest run tests/unit/refutation-pass-yaml-contract.vitest.ts --no-coverage` |
| Unit | Schema accepts and rejects the new fields and stem, and the reducer folds the new stem without a throw | `npx vitest run tests/unit/deep-review-ledger-schema.vitest.ts tests/unit/deep-review-reducers.vitest.ts --no-coverage` |
| Unit | A refutation iteration row leaves the stuck count and the failure count unchanged | `npx vitest run tests/unit/stop-decision.vitest.ts --no-coverage` |
| Integration | Rows with the new fields projected through the gateway, abstained row keeps severity, refuted row retires the finding | `npx vitest run tests/unit/self-check-adjudication.vitest.ts --no-coverage` |
| Unit | R26 counts with an unchanged verdict, R49 yield counts and the empty run | `npx vitest run tests/unit/review-verdict.vitest.ts tests/unit/deep-review-state-reducer.vitest.ts --no-coverage` |
| Unit | R20 map: spec-only doc for a present gate fails, live doc for a missing gate fails, live tree passes | `npx vitest run tests/unit/check-documentation-drift.vitest.ts --no-coverage` |
| Regression | Service, reducers, stop decision and the whole runtime suite | `npx vitest run tests/unit/blinded-adjudication.vitest.ts tests/unit/deep-review-reducers.vitest.ts tests/unit/stop-decision-yaml-contract.vitest.ts --no-coverage`, then `npm test` |
| Regression | Deep-review script tests | `node --test .skilled/skills/system-deep-loop/deep-review/scripts/tests/` from the repo root |
| Contract | Command and mirrors | `node .skilled/skills/system-deep-loop/runtime/scripts/check-contract-drift.cjs` and `sync-runtime-mirrors.cjs --check` |

Each requirement lands with one happy path and one failure case. The R6 tests use a stub judge function in place of a live executor, so the suite spends no model tokens.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| `BlindedAdjudicationService` and its tests | Internal | Green at HEAD | R6 cannot start |
| `runAuditedExecutorCommand` and `parseExecutorConfig` | Internal | Green at HEAD | The verifier cannot be dispatched or configured |
| `recordReplayFingerprintAttestation` and `verifyReplayFingerprint` in `lib/replay-fingerprint` | Internal | Present at HEAD | Without a recorded attestation `acceptRequest` throws `REPLAY_MISMATCH` and R6 falls back to same-model with `adjudication-unavailable` |
| Phase 001 identity shape | Sibling | Planned | Only naming, no code dependency |
| Phase 009 `secret-redaction.cjs` | Sibling | Planned | Reproduction tails go through the gateway without the new rule until 009 lands |
| Phase 012 drift script edits | Sibling | Planned | This phase lands first and 012 rebases onto factsGateStatusErrors |

This phase builds after no other phase. Phases 005, 006, 008, 009 and 012 build after it. The parent spec `../spec.md` holds the full build order.

No new package dependency is planned. The worktree provisioning installed the existing lockfile's packages, and a fallback npm ci installs only those.
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A review verdict changes for a registry the old code would have judged the same way, an existing test fails or the verifier path writes a row that does not project.
- **Procedure**: Revert the work package commit that introduced the fault. WP2 and WP3 are each one commit and their YAML steps are gated by a configured verifier and by `--no-refutation`, so a run can also opt out without a revert. Rerun `npm test`, the contract drift check and the mirror check after the revert. Schema fields are optional, so rows written while the feature was live still validate after a revert of the producers.
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► WP1 ──► WP2 ──► WP3 ──► WP4 ──► WP5 ──► WP7 ──► Verification
              WP6 (any time after Setup) ───────────────┘
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | None | WP1, WP6 |
| WP1 schema and reducer fields | Setup | WP2, WP3, WP4 |
| WP2 cross-executor self-check | WP1 | WP3 |
| WP3 refutation pass | WP2 | WP4 |
| WP4 dimension yield and focus | WP3 | WP5 |
| WP5 reproduction | WP4 | WP7 |
| WP6 banner and drift map | Setup | WP7 |
| WP7 docs and mirrors | WP5, WP6 | Verification |
| Verification | WP7 | Phase handoff |
<!-- /ANCHOR:phase-deps -->
