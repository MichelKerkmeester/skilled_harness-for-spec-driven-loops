---
title: "Feature Specification: Phase 4: review-second-opinion"
description: "Deep-review checks its own P0 and P1 findings in the same session that wrote them, never challenges a clean verdict and records no outcome for a check that could not decide. This phase wires the dark blinded-adjudication service to a second executor, adds a refutation pass, a check status, an optional reproduction, a per-dimension yield signal and a truthful security-override banner."
trigger_phrases:
  - "review second opinion"
  - "phase 4 review second opinion"
  - "cross-executor self-check"
  - "refutation pass clean verdict"
  - "claim check status abstained"
importance_tier: "important"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 4: review-second-opinion

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-13 |
| **Branch** | `worktrees/726-omega-recs-build` |
| **Parent Spec** | ../spec.md |
| **Phase** | 4 of 12 |
| **Predecessor** | 003-loop-scorer-isolation |
| **Successor** | 005-citation-and-evidence-integrity |
| **Handoff Criteria** | Every acceptance criterion is `Met`, the deep-loop runtime vitest suite shows no failure beyond the baseline recorded before the first edit, the review verdict line and enum are unchanged and strict validation prints `RESULT: PASSED` |
<!-- /ANCHOR:metadata -->

> **Close-out 2026-12-14:** every acceptance criterion is `Met` and the status is `Complete`. One fact is disclosed rather than claimed fixed: the whole runtime suite still fails one two-second wall-clock assertion in `tests/unit/run-cost-budget.vitest.ts`, a file that arrived with the run-budgets phase and is not edited here. T002 recorded that same failure before this phase's first edit, so the suite shows no failure beyond that baseline and no failure traces to this packet. The owning phase holds the fix.

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 4** of the omega recommendations build for the system-deep-loop hub, parent `specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build`.

**Build order**: this phase depends on no other phase, so it starts at once, beside 001. Phase 005 builds after 004. Phases 006 and 008 build after 004 and 005. Phase 009 builds after 004, 005, 007 and 008. Phase 012 builds after every other phase. Those phases share files with this one and rebase onto it. The parent spec `../spec.md` holds the full build order.

**Scope Boundary**: Deep-review only. The six omega recommendations R6, R7, R15, R20, R26 and R49 from the study at `../../009-omega-study/research/research.md` section 11. The review verdict wording contract stays exactly as it is: the final line `Review verdict: PASS|CONDITIONAL|FAIL` and the `review-verdict.cjs` output keys. New output keys are additive.

**Dependencies**:
- The blinded-adjudication service already in the tree at `.skilled/skills/system-deep-loop/runtime/lib/blinded-adjudication/`, with its passing vitest file.
- The single-executor dispatch path of `/deep:review` and the audited executor runner.
- Phase 001 (R5) for the identity shape. It records `reviewer: {executor, model}` on its `verify_review` row. This phase uses the same `{executor, model}` shape for `producer` and `verifier`.

**Deliverables**:
- A second-executor self-check that runs through the blinded-adjudication service and records producer and verifier identity.
- One bounded refutation iteration on a PASS or CONDITIONAL run.
- A check status of confirmed, refuted or abstained on every self-check row, reported for P0 and P1.
- An optional reproduction on correctness and security P0 claim packets, run only in a scratch copy.
- A rewritten security-override banner and a gate-status drift check.
- An advisory per-dimension yield block in the findings registry.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The final self-check runs Hunter, Skeptic and Referee over active P0 and P1 findings inside the orchestrator that wrote them [SOURCE: .skilled/commands/deep/assets/deep-review.yaml:2279] [SOURCE: .skilled/commands/deep/assets/deep-review.yaml:2283-2286], while a reviewer-blind service that refuses producer self-scoring sits unused [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/blinded-adjudication/README.md:12]. A run with no P0 or P1 is never challenged, the adjudication row records a severity but not whether the check confirmed, refuted or could not decide [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-review-ledger-schema/deep-review-ledger-schema.ts:489-503], claim packets carry no runnable reproduction [SOURCE: .skilled/commands/deep/assets/deep-review.yaml:2029] and the convergence doc calls a live gate "SPEC ONLY" [SOURCE: .skilled/skills/system-deep-loop/deep-review/references/convergence/convergence.md:76].

### Purpose
A blocking review finding and a clean review verdict each rest on a check by someone other than the producer, and the record says which check ran and what it concluded.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior

```text
$ rg -l "blinded-adjudication" .skilled/skills/system-deep-loop/runtime/scripts .skilled/commands/deep; echo "exit $?"
exit 1
$ rg -c "checkStatus|verifierRelation|refutation|reproduction|dimensionYield" .skilled/skills/system-deep-loop/runtime/scripts .skilled/commands/deep/assets/deep-review.yaml; echo "exit $?"
exit 1
$ rg -n "STATUS: SPEC ONLY" .skilled/skills/system-deep-loop/deep-review/references/convergence/convergence.md | cut -c1-80
76:> **STATUS: SPEC ONLY (future implementation).** The override matrix below de
$ node .skilled/skills/system-deep-loop/runtime/scripts/check-documentation-drift.cjs --facts >/dev/null; echo facts_exit=$?
facts_exit=0
```

No script or command names the service and none of the new fields exist. An import trace from every `runtime/lib` folder the scripts load never reaches `blinded-adjudication`, so the only consumers are the dark libraries `provenance-reduction` and `mode-contracts` [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/mode-contracts/substrate-ports.ts:9]. The default drift run with no flag exits 1 at HEAD with one existing `report index mismatch` under `benchmark/reports`, which this phase does not own.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add `runtime/scripts/adjudicate-claims.cjs`, which runs each active P0 and P1 claim through `BlindedAdjudicationService` with judge assignments dispatched to a second executor, and wire it into `step_adversarial_selfcheck` (R6).
- Add a `--verifier-executor=TYPE [--verifier-model=X]` flag to `/deep:review` and a `selfCheck.verifierExecutor` config block, with a recorded same-model fallback (R6).
- Add `step_refutation_pass` between the self-check and `step_derive_verdict` that runs one bounded iteration on a provisional PASS or CONDITIONAL and records a `deep_review.refutation_pass` event (R7).
- Add optional `checkStatus`, `producer`, `verifier`, `verifierRelation`, `adjudicationEvidenceId`, `reproductionStatus`, `reproductionObservedExit` and `reproductionTail` fields to the `deep_review.claim_adjudication` row, route the new `deep_review.refutation_pass` stem in `deep-review-reducer.ts`, carry `checkStatus` through the reducer and add `abstained_p0` and `abstained_p1` to the `review-verdict.cjs` output (R26).
- Allow an optional `reproduction` object on correctness and security P0 claim packets, run it in a scratch copy through `runtime/scripts/run-reproduction.cjs` and reuse it as replay evidence on a re-review (R15).
- Rewrite the security-override banner in `convergence.md` and the matching line in `deep-review/SKILL.md`, and add a gate-status map read by `check-documentation-drift.cjs --facts` (R20).
- Add a `dimensionYield` block to the findings registry with per-dimension confirmed, refuted, abstained and refutation-raised counts, used only to pick the refutation dimension and shown in the dashboard and report (R49).
- Keep refutation iteration rows out of the stuck, failure and coverage signals in `convergence.cjs` (R7).

### Out of Scope
- A verifier quorum or effective-independence threshold for P0 (R14) - sibling 006 defers it, and its telemetry runs before this phase's rows exist.
- Trust tiers and oracle kinds on iteration evidence (R25) - sibling 005 owns it.
- A cross-run index that would accumulate dimension yield across runs (R53) - sibling 012 owns it.
- The dark-library wiring inventory (R21) and the claims registry (R56) - sibling 012 owns them, though they touch the same drift script.
- Secret redaction of stored output tails (R42) - sibling 009 owns `runtime/lib/deep-loop/secret-redaction.cjs`. This phase calls it when it exists and adds no redaction of its own.
- Any change to `/deep:research`, `/deep:loop` or `loop.cjs` - none of them runs the review self-check.
- A change to the verdict rule in `deriveReviewVerdict` - an abstained or contested P0 is still an active P0.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| .skilled/skills/system-deep-loop/runtime/scripts/adjudicate-claims.cjs | Create | Run the blinded-adjudication session per claim batch and print one JSON line per finding |
| .skilled/skills/system-deep-loop/runtime/scripts/run-reproduction.cjs | Create | Run a claim reproduction in a scratch copy with a timeout and report reproduced, not-reproduced or not-run |
| .skilled/skills/system-deep-loop/runtime/scripts/doc-gate-status.json | Create | Map each documented gate to its doc, marker text and expected live status |
| .skilled/skills/system-deep-loop/runtime/scripts/check-documentation-drift.cjs | Modify | Read the gate-status map under `--facts` and compare it with the gate object in `convergence.cjs` |
| .skilled/skills/system-deep-loop/runtime/scripts/reduce-state.cjs | Modify | Carry `checkStatus`, count abstained findings, build `dimensionYield`, fold the refutation event |
| .skilled/skills/system-deep-loop/runtime/scripts/review-verdict.cjs | Modify | Add `abstained_p0` and `abstained_p1` to the registry-mode output, rule unchanged |
| .skilled/skills/system-deep-loop/runtime/scripts/convergence.cjs | Modify | Skip `kind: refutation` iteration rows in `orderedIterationRecords` and in the stuck and consecutive-failure counts |
| .skilled/skills/system-deep-loop/runtime/lib/deep-review-ledger-schema/deep-review-ledger-schema.ts | Modify | Optional self-check and reproduction fields and the `deep_review.refutation_pass` stem |
| .skilled/skills/system-deep-loop/runtime/lib/deep-review-ledger-schema/deep-review-ledger-types.ts | Modify | Types and the stem census entry for the new stem |
| .skilled/skills/system-deep-loop/runtime/lib/deep-review-reducers/deep-review-reducer.ts | Modify | Route the stem in `DEEP_REVIEW_EVENT_ROUTING`, which tsc enforces, and add it to the three stem switches in `foldReviewLoopEvent` and the two status and projection folds. A missing case throws at runtime through `assertNeverStem` and is not a compile error |
| .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts | Modify | Parse the optional `selfCheck.verifierExecutor` block with `parseExecutorConfig` |
| .skilled/skills/system-deep-loop/runtime/tests/unit/executor-config.vitest.ts | Modify | A valid verifier block parses to its kind and model and an absent block returns null |
| .skilled/commands/deep/assets/deep-review.yaml | Modify | Self-check pre-step, refutation step, reproduction validation, new gateway fields |
| .skilled/commands/deep/review.md | Modify | Document `--verifier-executor`, `--verifier-model` and `--no-refutation` |
| .skilled/commands/deep/assets/compiled/deep-review.contract.markdown | Modify | Regenerated by compile-command-contracts.cjs --command deep/review --write after every review contract source edit |
| .skilled/skills/system-deep-loop/deep-review/assets/prompt-pack-iteration.md.tmpl | Modify | Refutation section and the optional `reproduction` packet field |
| .skilled/skills/system-deep-loop/deep-review/assets/deep-review-config.json | Modify | Optional `selfCheck` block |
| .skilled/skills/system-deep-loop/deep-review/references/convergence/convergence.md | Modify | Truthful banner for the security-sensitive overrides |
| .skilled/skills/system-deep-loop/deep-review/references/state/state-format.md | Modify | Packet `reproduction` field and the new row fields |
| .skilled/skills/system-deep-loop/deep-review/references/protocol/loop-protocol.md | Modify | Self-check, refutation and check status steps |
| .skilled/skills/system-deep-loop/deep-review/SKILL.md | Modify | Fix the override line and describe the second opinion |
| .skilled/skills/system-deep-loop/deep-review/feature-catalog/severity-system/adversarial-self-check.md | Modify | Cross-executor path and fallback |
| .skilled/skills/system-deep-loop/deep-review/feature-catalog/severity-system/claim-adjudication.md | Modify | Check status and reproduction |
| .skilled/skills/system-deep-loop/runtime/lib/blinded-adjudication/README.md | Modify | Name the new script consumer and the shadow-evidence role |
| .skilled/skills/system-deep-loop/runtime/lib/README.md | Modify | Update the service row |
| .skilled/skills/system-deep-loop/runtime/tests/unit/adjudicate-claims.vitest.ts | Create | Cross-executor, refuted, abstained, self-scoring refusal and payload tests |
| .skilled/skills/system-deep-loop/runtime/tests/unit/run-reproduction.vitest.ts | Create | Reproduced, not-reproduced, timeout and live-tree protection tests |
| .skilled/skills/system-deep-loop/runtime/tests/unit/refutation-pass-yaml-contract.vitest.ts | Create | Step placement, branches, the zero-iteration skip and the report-only fan-out skip |
| .skilled/skills/system-deep-loop/runtime/tests/unit/self-check-adjudication.vitest.ts | Modify | Rows with the new optional fields through the gateway |
| .skilled/skills/system-deep-loop/runtime/tests/unit/deep-review-ledger-schema.vitest.ts | Modify | Accept and reject cases for the new fields and stem |
| .skilled/skills/system-deep-loop/runtime/tests/unit/deep-review-reducers.vitest.ts | Modify | Fold a `deep_review.refutation_pass` event without a throw |
| .skilled/skills/system-deep-loop/runtime/tests/unit/stop-decision.vitest.ts | Modify | A refutation row leaves the stuck count and the failure count unchanged |
| .skilled/skills/system-deep-loop/runtime/tests/unit/review-verdict.vitest.ts | Modify | Abstained counts with an unchanged verdict |
| .skilled/skills/system-deep-loop/runtime/tests/unit/deep-review-state-reducer.vitest.ts | Modify | Dimension yield counts and the empty run |
| .skilled/skills/system-deep-loop/runtime/tests/unit/check-documentation-drift.vitest.ts | Modify | Gate-status map cases under `--facts` |
| .skilled/skills/system-deep-loop/runtime/tests/fixtures/golden-review-default/ | Modify | Hand-edit registry.json, dashboard.md and prompt-pack.md for dimensionYield, the yield section and the template change, diff reviewed, no GOLDEN_UPDATE run |
| .claude/commands/deep/review.md and the other runtime mirrors | Check only | Symlinks to the command source, so no mirror file is written. sync-runtime-mirrors.cjs --check prints PASS |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

REQ ids run in one sequence across the P0, P1 and P2 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | The review verdict wording contract holds after every work package. `deriveReviewVerdict` keeps its rule, every iteration file still ends with exactly `Review verdict: PASS`, `CONDITIONAL` or `FAIL`, the existing `review-verdict.cjs` keys keep their names and values and the runtime vitest suite shows no failure beyond the baseline recorded before the first edit and no deleted test. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-002 | R6. When a verifier executor is configured and differs from the producer executor, `step_adversarial_selfcheck` runs `adjudicate-claims.cjs`, which passes each active P0 and P1 claim packet and its cited file excerpts, never the iteration narrative, through the full `BlindedAdjudicationService` protocol with judge assignments dispatched to the verifier. Each self-check row records `producer` and `verifier` as `{executor, model}`, `verifierRelation: "cross-executor"` and `adjudicationEvidenceId` set to the service verdict's `verdictEvidenceId`. Without a distinct verifier the self-check runs as today and every row records `verifierRelation: "same-model"`. |
| REQ-003 | R7. When the provisional verdict is PASS or CONDITIONAL on a single-executor run, `step_refutation_pass` dispatches exactly one iteration that hunts for a P0 or P1 in one dimension before `step_derive_verdict` runs. Any new P0 or P1 passes the typed packet check and the R6 check. A `deep_review.refutation_pass` event records `dimension`, `outcome` (`none-found`, `finding-raised` or `skipped`), `findingIds` and `reason`. A FAIL, a zero-iteration stop or `--no-refutation` appends a `skipped` event with its reason and dispatches nothing. A fan-out root skips the step and states it in the report only, because the root has no state log before closeout. A dry run never reaches the step. The refutation iteration row carries `kind: refutation` and `convergence.cjs` leaves it out of its stuck, failure and coverage signals. |

### P2 - Optional (complete OR documented deferral)

| ID | Requirement |
|----|-------------|
| REQ-004 | R26. Every self-check row carries `checkStatus` of `confirmed`, `refuted` or `abstained`. A stable service preference for the claim is confirmed, a stable preference against it is refuted, an unstable or inconclusive result or a judge abstention is abstained. The reducer carries the status onto the finding and `review-verdict.cjs` prints `abstained_p0` and `abstained_p1` in registry mode while the verdict for the same registry is unchanged. The report lists every P0 whose check abstained. |
| REQ-005 | R15. A correctness or security P0 claim packet may carry `reproduction: {command, expectedExit, observedExit}`. An incomplete object fails the packet and a missing one does not. `run-reproduction.cjs` reruns the command only inside a scratch copy under the run's artifact directory with a timeout and records `reproductionStatus` of `reproduced`, `not-reproduced` or `not-run`. The self-check row for that finding carries the optional `reproductionStatus`, `reproductionObservedExit` and `reproductionTail` fields. A not-reproduced P0 reaches the Referee as counterevidence. On a re-review, a reproduction that now exits differently counts as command evidence for the replay row of that finding. |
| REQ-006 | R20. The banner in `convergence.md` states that `fixCompletenessReplayGate` vetoes STOP on a security-sensitive fix rerun and on every re-review generation after the first, that the workflow derives the scope flag from the prior report and that `minStabilizationPasses=2` is not applied. `deep-review/SKILL.md` says the same. `check-documentation-drift.cjs --facts` reads `doc-gate-status.json` and reports a doc that calls a present gate spec-only or calls a missing gate live, naming the doc and line. |
| REQ-007 | R49. The findings registry carries `dimensionYield` with, per configured dimension, `raised`, `confirmed`, `refuted`, `abstained`, `falsePositive` and `refutationRaised`, plus `missRate` as `refutationRaised / max(1, confirmed + refutationRaised)` and the sample size. The refutation dimension is the one with the highest share of refuted plus abstained checks among its P0 and P1 claims, `(refuted + abstained) / max(1, raised)`, with ties and an empty yield broken by the canonical order. `missRate` stays a reported field. It is advisory: it picks the refutation dimension and appears in the dashboard and report, and no convergence weight, gate or verdict reads it. The study's coverage weighting is limited to the refutation focus in this phase, because a per-run miss rate is noise until runs accumulate. |
| REQ-008 | The command doc, workflow asset, prompt pack, config asset, state and protocol references, feature catalog entries, the service README and the runtime mirrors describe REQ-002 to REQ-007 in the words the code uses. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:decisions -->
## Rule Decisions

The choices the requirements rest on are fixed here and argued in `decision-record.md`.

| ADR | Rule | Choice and reason |
|-----|------|-------------------|
| ADR-001 | How R6 uses the service | Run the full protocol, two mirrored judgments and the four probes the `deep-review` decision kind requires, batched into one dispatch per assignment slot across all claims. Admission refuses a request without the four probes [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/blinded-adjudication/contracts.ts:32-41], so a cheaper single-call form cannot use the service. |
| ADR-002 | What a cross-executor result does to severity | A stable refutation retires the finding as a false positive with both identities recorded. Confirmed and abstained keep the severity. With no distinct verifier the run proceeds same-model and says so on every row. |
| ADR-003 | Where check status and identity live | Optional fields on the spoken `deep_review.claim_adjudication` stem, not the reserved `claim_adjudication_recorded` stem, which has mandatory fields no producer writes. |
| ADR-004 | Refutation shape | One extra iteration before the verdict locks, recorded by a new `deep_review.refutation_pass` stem, never counted toward convergence. |
| ADR-005 | Refutation focus | The dimension with the highest share of refuted plus abstained checks among its P0 and P1 claims, ties and empty yield broken by the canonical risk order. `missRate` is reported only. |
| ADR-006 | Who runs a reproduction | The orchestrator, through `run-reproduction.cjs`, in a scratch copy with a timeout and only for correctness and security P0 packets that carry one. |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: A review run with `--verifier-executor` set to a different kind writes self-check rows whose `producer` and `verifier` differ and whose `verifierRelation` is `cross-executor`.
- **SC-002**: A review that reaches a provisional PASS records exactly one `deep_review.refutation_pass` event before its verdict, and a planted P1 found by that pass turns the verdict into CONDITIONAL.
- **SC-003**: A registry holding one abstained P0 prints `verdict: FAIL` and `abstained_p0: 1`.
- **SC-004**: `check-documentation-drift.cjs --facts` exits 0 on the live tree and exits 1 on a fixture that calls `fixCompletenessReplayGate` spec-only.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | `BlindedAdjudicationService` keeps sessions in memory [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/blinded-adjudication/service.ts:158] and needs a verified replay fingerprint [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/blinded-adjudication/service.ts:756-770] | The whole adjudication must run in one process with a fingerprint it can prove | Run accept to finalize inside `adjudicate-claims.cjs`, append the claim packet snapshot to a script-owned ledger, derive its fingerprint, record it with `recordReplayFingerprintAttestation` and pass the verified result of `verifyReplayFingerprint` to `acceptRequest`. When the session throws, record `checkStatus: abstained` with reason `adjudication-unavailable` and fall back to the same-model path. |
| Dependency | Phase 001 (R5) | Two shapes for "who checked" would split the audit | Use `{executor, model}` for `producer` and `verifier`, the shape 001 uses for `reviewer`. Neither phase calls the other's code. |
| Dependency | Phase 005 (R25) | Reads `verifierRelation` and `checkStatus` at read time after the self-check | This phase fixes the names: `producer` and `verifier` as `{executor, model}` objects plus `verifierRelation` and `checkStatus`. 005 already uses these names and raises a finding to `strong` only on `verifierRelation: cross-executor` with `checkStatus: confirmed`. Sibling 006 reads none of these fields, because its stop-decision telemetry runs before the self-check writes them. |
| Dependency | Phase 012 (R21, R56) edits `check-documentation-drift.cjs` | Concurrent edits to one script | This phase lands first. Phase 012 owns the runFacts rule list, its marker helpers and the claims registry, and adds its rules beside factsGateStatusErrors. The gate-status map stays in doc-gate-status.json and never joins the claims registry, because its entries are statuses, not counts. |
| Dependency | Phase 009 (R42) owns `secret-redaction.cjs` | A reproduction output tail could hold a secret | Store only the exit code and a short tail through the gateway, in the declared `reproductionObservedExit` and `reproductionTail` fields, which 009 covers. Add no second redaction rule. |
| Risk | Cost. The study priced R6 at one dispatch per claim, the service needs six judgments per claim for a stable verdict | Six times the expected spend on a large run | Batch by assignment slot so an adjudication round costs `6 x ceil(claims / 20)` verifier dispatches, with at most two rounds per run. State the formula in the command doc. |
| Risk | The refutation iteration raises weak P1s | Noisy CONDITIONAL verdicts | Every new P0 or P1 passes the typed packet gate and the R6 check before the verdict. |
| Risk | A refutation row read as a normal iteration on resume | A finished run could reopen convergence | The refutation writes its own stem and its iteration row is marked `kind: refutation`. `convergence.cjs` skips that row in `orderedIterationRecords` and in the stuck and failure counts, and `step_compile_review_report` counts only iteration rows whose kind is not refutation for the zero-iteration check. |
| Risk | A reproduction command writes to the live tree | Damage outside the scratch copy | `run-reproduction.cjs` refuses a working directory outside the scratch root and the test hashes a sentinel file before and after. |
| Risk | Small samples in `dimensionYield` | A misleading miss rate | Print the sample size beside every rate and keep the block advisory. |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS

### Performance
- **NFR-P01**: R6 adds `6 x ceil(claims / 20)` verifier dispatches per adjudication round, and at most two rounds per run, the self-check and the re-check of findings the refutation pass raised.
- **NFR-P02**: R7 adds at most one iteration dispatch per run, under the same `executor.timeoutSeconds` as any iteration.

### Security
- **NFR-S01**: A judge prompt carries the blinded candidate views and cited excerpts only, with no producer identity and no iteration narrative.
- **NFR-S02**: A reproduction command never runs with the live tree as its working directory.

### Reliability
- **NFR-R01**: A verifier failure, a malformed judge answer or a service error yields `abstained`, never `confirmed` or `refuted`.
- **NFR-R02**: Rows written before this phase still validate and project, because every new field is optional.
<!-- /ANCHOR:nfr -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: a run with no active P0 or P1 makes no verifier dispatch and writes no self-check row, and a run with no findings yields a `dimensionYield` of zeros and `missRate` 0 with no division error.
- Maximum input: a round over N claims costs `6 x ceil(N / 20)` verifier dispatches, so 21 claims cost 12, and a reproduction that runs past its timeout is `not-run`.
- Failure path: a verifier equal to the producer is refused by the service and the step falls back to `same-model`, and an incomplete `reproduction` object fails the packet and trips `claimAdjudicationGate` as a missing field does today.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 14/25 | Three new scripts, the review workflow, the reducer, the ledger schema and docs across two packets |
| Risk | 12/25 | The self-check and verdict path decide release readiness, and the verifier adds spend |
| Research | 8/20 | The service protocol and its cost were read in code, the study estimate was corrected |
| **Total** | **34/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- How often does a review run have a second executor configured? The study leaves it open [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/009-omega-study/research/research.md:290]. Decision: the run proceeds same-model and says so, as ADR-002 records, so the answer changes the value of R6 but not its design.
- How large is the R7 gain? The planted-defect fixtures of sibling 010 (R9) are the measurement. This phase does not wait on them.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- Parent packet: ../spec.md
- Research: ../../009-omega-study/research/research.md, rows R6, R7, R15, R20, R26 and R49
- Service: .skilled/skills/system-deep-loop/runtime/lib/blinded-adjudication/README.md
- Workflow: .skilled/commands/deep/assets/deep-review.yaml
- Decisions: decision-record.md
