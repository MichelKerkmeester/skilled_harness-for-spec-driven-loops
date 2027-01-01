---
title: "deep-review: Severity system"
description: "Feature catalog for the severity system category of the deep-review skill."
version: 1.11.9.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "severity classification"
  - "P0 P1 P2 severity"
  - "classify finding severity"
  - "newFindingsRatio weight"
  - "blocker required advisory"
  - "adversarial self-check"
  - "re-read blocker evidence"
  - "disprove P0 finding"
  - "blocker validation"
  - "overcalling prevention"
  - "claim adjudication"
  - "adjudicate finding claim"
  - "typed claim packet"
  - "claimAdjudicationGate"
  - "severity downgrade rules"
  - "verdicts"
  - "FAIL CONDITIONAL PASS"
  - "review verdict"
  - "release blocker verdict"
  - "post-verdict routing"
  - "quality gates"
  - "legal-stop gate bundle"
  - "premature stop prevention"
  - "dimensionCoverageGate"
  - "blocked-stop event"
  - "cross-mode anti-convergence"
  - "antiConvergence"
  - "fail-closed stop policy"
  - "runtime capability stopPolicy"
  - "review divergent convergence"
  - "all_dimensions_clean pivot"
  - "read-only review pivot"
  - "review pivot council"
  - "semantic convergence signals"
  - "semanticNovelty findingStability"
  - "supplementary stop signals"
  - "conceptual novelty plateau"
  - "finding-set stability"
  - "security-sensitive fix overrides"
  - "closed-gate replay"
  - "security rerun tighter thresholds"
  - "requiredFixCompletenessGate"
  - "fix completeness replay"
---

# deep-review: Severity system

[All features](feature-catalog.md) · [Severity classification](#severity-classification) · [Adversarial self-check](#adversarial-self-check) · [Claim adjudication](#claim-adjudication) · [Verdicts](#verdicts) · [Quality gates](#quality-gates) · [Cross-mode anti-convergence contract](#cross-mode-anti-convergence-contract) · [Divergent convergence mode](#divergent-convergence-mode) · [Semantic convergence signals](#semantic-convergence-signals) · [Security-sensitive fix overrides](#security-sensitive-fix-overrides)

---

## Severity classification

Use this to see what each severity level means and how much it weighs. The severity system turns raw review observations into blocker, required or suggestion findings. Those levels drive the convergence math, the verdict routing and whether a finding can block release.

### How it works

- Three levels carry fixed weights `10.0 / 5.0 / 1.0`: `P0 = 10.0`, `P1 = 5.0` and `P2 = 1.0`.
- Every severity requires concrete file-line evidence.
- The loop uses the weights to compute `newFindingsRatio`, including half-weight refinements.
- The P0 override raises the ratio to at least `0.50` when any newly discovered blocker appears.
- The meaning of each level is stable across the skill.
- P0 covers correctness failures, security vulnerabilities and hard contradictions.
- P1 covers degraded behavior, incomplete implementation or missing validation.
- P2 covers advisory items such as clarity gaps, naming issues or documentation cleanup.

### Source

| File | Type | Role |
|---|---|---|
| `SKILL.md` | Document | Summarizes P0, P1 and P2 criteria and blocking behavior. |
| `references/convergence/convergence.md` | Document | Defines severity weights, weighted ratio math and the P0 override rule. |
| `references/state/state-format.md` | Document | Defines severity weights, iteration finding sections and finding-registry severity fields. |
| `assets/review-mode-contract.yaml` | Config | Declares the stable severity taxonomy and per-level weights. |
| `manual-testing-playbook/iteration-execution-and-state-discipline/severity-classification-in-jsonl.md` | Playbook | Verifies severities and counts are recorded correctly in iteration state. |
| `manual-testing-playbook/convergence-and-recovery/p0-override-blocks-convergence.md` | Playbook | Confirms the blocker override path in convergence logic. |

### Related

- [Adversarial self-check](#adversarial-self-check)

---

## Adversarial self-check

Use this to see how a blocker claim gets proven. The control stops the review loop from overcalling blockers. Before a P0 is treated as real enough to shape the verdict, the workflow requires a deliberate re-check of the cited evidence.

### How it works

- The skill contract requires an adversarial self-check on every P0 finding.
- Re-read the cited code, actively try to disprove the blocker and keep the P0 label only when the evidence still holds.
- The guard appears in the loop rules and in the success criteria for final review completion.
- The self-check is separate from the typed claim-adjudication packet. Self-check asks whether the blocker is genuine at all, while adjudication records the evidence trail and the final accepted severity.
- Together they keep FAIL verdicts from depending on inference-only or weakly supported blockers.

#### Single-executor runs

- At synthesis, each self-check call is written as a `claim_adjudication` row carrying `findingId` and `finalSeverity`, with `none` for a false positive.
- The reducer applies the row before the verdict is derived, so a downgrade or a false positive lowers the counts the verdict, the report and the closeout use.

#### Runs with a distinct verifier

- The self-check runs through `runtime/scripts/adjudicate-claims.cjs`.
- The script passes each active P0 and P1 claim packet and its cited excerpts through the blinded-adjudication service with the verifier as judge, then maps the verdict to a check status.
- Each row records `producer` and `verifier` as `{executor, model}`, `verifierRelation: "cross-executor"` and the service verdict's evidence id.
- A stable verdict against the claim retires the finding as a false positive, while a confirmed or abstained result keeps its severity.

#### Runs without a distinct verifier

- The Referee runs the same three roles in the producer's session when there is no distinct verifier or the service throws.
- The row records `verifierRelation: "same-model"`.
- A service failure records `checkStatus: "abstained"` with reason `adjudication-unavailable`, so the run continues without claiming a second opinion it did not get.

### Limits

- The script never passes the iteration narrative to the blinded-adjudication service.

### Source

| File | Type | Role |
|---|---|---|
| `SKILL.md` | Document | Requires adversarial self-check on P0 findings in both the loop rules and success criteria. |
| `references/protocol/loop-protocol.md` | Document | Places blocker re-read and severity confirmation in the post-iteration evaluation flow. |
| `references/convergence/convergence.md` | Document | Treats unresolved active P0 findings as a legal-stop blocker and verdict driver. |
| `manual-testing-playbook/iteration-execution-and-state-discipline/adversarial-self-check-runs-on-p0-findings.md` | Playbook | Verifies the blocker re-check path is executed. |
| `manual-testing-playbook/convergence-and-recovery/p0-override-blocks-convergence.md` | Playbook | Confirms confirmed P0 findings still block stop after the self-check path. |

### Related

- [Severity classification](#severity-classification)
- [Claim adjudication](#claim-adjudication)

---

## Claim adjudication

Use this to see how a new P0 or P1 finding becomes a typed, review-visible claim. The packet stops severe findings from floating through the loop as unstructured prose. It records what the finding claims, what evidence supports it, what counterevidence was sought and whether the severity should stand.

### How it works

- Every new P0 or P1 must carry a typed packet embedded in the iteration file.
- Required fields are the finding ID, the single claim, evidence refs, counterevidence search, alternative explanation, final severity, confidence, downgrade trigger and transition history when severity changes.
- The orchestrator parses the packet after evaluation and writes a `claim_adjudication` event into `deep-review-state.jsonl`.

#### Stop veto

- Missing packets or missing required fields fail the adjudication step and trip `claimAdjudicationGate` on the next stop check.
- STOP can be vetoed even when the rest of the convergence math passes.
- Downgraded findings update the accepted final severity while preserving the original finding trail for the audit appendix.

#### Check status

- Every adjudicated row also carries a `checkStatus`.
- A stable result for the claim is `confirmed`, a stable result against it is `refuted` and an unstable or inconclusive result or a judge abstention is `abstained`.
- A refuted claim is retired as a false positive, while confirmed and abstained claims keep their severity. The report lists every P0 whose check abstained.
- On a re-review, the reducer carries the status onto the finding and the verdict reports the abstained P0 and P1 counts without changing its rule.

#### Reproduction

- A correctness or security P0 packet may carry an optional `reproduction` object with `command`, `expectedExit` and `observedExit`.
- The orchestrator runs the command only in a scratch copy of the review target, never the live tree, with a timeout.
- It records `reproductionStatus` of `reproduced`, `not-reproduced` or `not-run` beside the observed exit and a short output tail.
- A not-reproduced P0 reaches the Referee as counterevidence. A reproduction that exits differently on a re-review counts as command evidence for that finding's replay row.

### Limits

- An incomplete `reproduction` object fails the packet, while omitting the object does not.

### Source

| File | Type | Role |
|---|---|---|
| `references/protocol/loop-protocol.md` | Document | Defines the claim-adjudication step, required packet fields and stop-veto behavior. |
| `references/state/state-format.md` | Document | Defines the typed packet schema, required fields, validation rules and severity transitions. |
| `references/convergence/convergence.md` | Document | Includes `claimAdjudicationGate` in blocked-stop event payloads and legal-stop evaluation. |
| `assets/review-mode-contract.yaml` | Config | Declares the claim-adjudication gate as part of the persisted gate-result bundle. |
| `.skilled/skills/system-deep-loop/runtime/scripts/run-reproduction.cjs` | Code | Runs a packet's `reproduction` in a scratch copy and reports its `reproductionStatus`. |
| `manual-testing-playbook/iteration-execution-and-state-discipline/adversarial-self-check-runs-on-p0-findings.md` | Playbook | Covers the severe-finding validation path that precedes adjudication. |
| `manual-testing-playbook/convergence-and-recovery/blocked-stop-reducer-surfacing.md` | Playbook | Verifies failed stop attempts surface through blocked-stop state. |
| `manual-testing-playbook/synthesis-save-and-guardrails/finding-deduplication-and-registry.md` | Playbook | Verifies adjudicated severities survive into synthesis and registry output. |

### Related

- [Adversarial self-check](#adversarial-self-check)
- [Verdicts](#verdicts)

---

## Verdicts

Use this to read the final decision of a review run. Verdicts tell downstream workflows whether the review found release blockers, required fixes or only advisory items.

### How it works

- The verdict contract is stable across the skill.
- FAIL applies when an active P0 remains or any required gate fails.
- CONDITIONAL applies when no P0 remains but at least one active P1 is still open or search debt remains open.
- PASS applies only when active P0, active P1 and open search debt are all zero, with `hasAdvisories=true` when P2 remains.
- FAIL and CONDITIONAL both route to `/speckit:plan`, while PASS routes to `/create:changelog`.
- The same contract appears in the convergence reference, state-format summary, review-mode contract, quick reference and final report structure.

### Source

| File | Type | Role |
|---|---|---|
| `SKILL.md` | Document | Summarizes PASS, CONDITIONAL and FAIL conditions for review mode. |
| `references/convergence/convergence.md` | Document | Defines verdict determination and post-verdict routing. |
| `references/state/state-format.md` | Document | Defines verdict rules in JSONL and review-report semantics. |
| `assets/review-mode-contract.yaml` | Config | Declares the canonical verdict list, conditions and next commands. |
| `manual-testing-playbook/synthesis-save-and-guardrails/review-verdict-determines-post-review-workflow.md` | Playbook | Verifies verdict routing after synthesis. |
| `manual-testing-playbook/synthesis-save-and-guardrails/review-report-synthesis-has-all-9-sections.md` | Playbook | Confirms verdict data appears in the report contract. |

### Related

- [Claim adjudication](#claim-adjudication)
- [Quality gates](#quality-gates)

---

## Quality gates

Use this to see what must hold before the loop may stop or pass. The quality-gate system turns convergence from a simple score threshold into a legal-stop decision. It checks whether the review has enough evidence, enough scope coverage and enough blocker resolution to justify a stop or a clean verdict.

### How it works

- The gate model is split across two layers.
- The contract-level binary gates are Evidence, Scope and Coverage.
- The review-specific legal-stop bundle expands that into nine concrete stop checks that `convergence.cjs` evaluates and records:

| Gate | Checks |
|---|---|
| `convergenceGate` | Rolling average, MAD noise floor and novelty ratio all indicate low-yield churn |
| `dimensionCoverageGate` | Every configured review dimension examined and stabilized, plus the core traceability protocols when traceability is configured |
| `p0ResolutionGate` | No unresolved P0 findings remain active |
| `evidenceDensityGate` | Evidence density across active findings meets the threshold |
| `hotspotSaturationGate` | Review hotspots revisited enough to satisfy saturation |
| `claimAdjudicationGate` | Every new P0/P1 finding carries a typed adjudication packet |
| `fixCompletenessReplayGate` | Security-sensitive fix reruns replay closed gates with producer/consumer/matrix coverage |
| `candidateCoverageGate` | Search debt cleared and required bug classes covered (v2 rollout, passes trivially when inactive) |
| `graphlessFallbackGate` | Required bug classes carry fallback ledger rows when the graph is unavailable (v2 rollout) |

- If any required gate fails, STOP is vetoed and `convergence.cjs` appends a `blocked_stop` event through the append gateway with the failing gates and a recovery hint.
- See `references/convergence/convergence.md` §Section-1 for the authoritative event shape.

### Limits

- A quality-gate failure yields FAIL regardless of raw finding counts.
- Unresolved blockers or missing evidence keep the review in a non-terminal state until a later iteration repairs the packet or closes the gap.

### Source

| File | Type | Role |
|---|---|---|
| `SKILL.md` | Document | Lists the required quality guards and marks them blocking before convergence. |
| `references/convergence/convergence.md` | Document | Defines the legal-stop bundle, blocked-stop persistence, recovery strategies and verdict impact. |
| `references/protocol/loop-protocol.md` | Document | Applies gate evaluation during the loop and before synthesis. |
| `references/state/state-format.md` | Document | Defines blocked-stop records, traceability checks and gate-sensitive registry/report fields. |
| `assets/review-mode-contract.yaml` | Config | Declares binary quality gates, verdict conditions and stop thresholds. |
| `manual-testing-playbook/convergence-and-recovery/review-quality-guards-block-premature-stop.md` | Playbook | Verifies that failed gates block early stop. |
| `manual-testing-playbook/convergence-and-recovery/blocked-stop-reducer-surfacing.md` | Playbook | Confirms gate failures persist as blocked-stop reducer state. |
| `manual-testing-playbook/synthesis-save-and-guardrails/review-verdict-determines-post-review-workflow.md` | Playbook | Verifies gate outcomes shape the final verdict path. |

### Related

- [Verdicts](#verdicts)
- [Semantic convergence signals](#semantic-convergence-signals)

---

## Cross-mode anti-convergence contract

Use this to see the shared stop rules that review mode inherits. For `deep-review` the shipped config declares `antiConvergence.minIterations = 2`, `convergenceMode = "default"` and `stopPolicy = "fail-closed"`. This makes a one-pass STOP illegal at the config layer.

### How it works

- The review config declares the floor in `assets/deep-review-config.json`.
- The same `antiConvergence` block holds `convergenceMode`, `depthMode` and `stopPolicy`.
- The ordinary thresholds (`convergenceThreshold`, `stuckThreshold` and `maxIterations`) stay outside it.
- The runtime capability matrix declares `stopPolicy: "fail-closed"`.

### Limits

- The shared runtime capability resolver rejects any matrix where `stopPolicy` is absent or not `fail-closed`, so callers cannot silently fall back to permissive stop behavior.

### Source

| File | Type | Role |
|---|---|---|
| `assets/deep-review-config.json` | Config | Declares `antiConvergence.minIterations: 2`, `convergenceMode: "default"` and `stopPolicy: "fail-closed"`. |
| `assets/runtime-capabilities.json` | Config | Declares the fail-closed stop policy consumed by the runtime capability resolver. |
| `scripts/runtime-capabilities.cjs` | Code | Binds `deep-review` to the shared runtime capability resolver and local matrix path. |
| `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/runtime-capabilities.cjs` | Code | Validates that every loaded matrix includes `stopPolicy: "fail-closed"`. |
| `manual-testing-playbook/convergence-and-recovery/cross-mode-anti-convergence-contract.md` | Playbook | Verifies the review-facing config, runtime matrix and resolver anchors. |

### Related

- [Quality gates](#quality-gates)
- [Semantic convergence signals](#semantic-convergence-signals)

---

## Divergent convergence mode

Use this to see how a clean review stop can pivot to a new review direction. `divergent` is an opt-in convergence-mode modifier, enabled with `convergenceMode: "divergent"`. It preserves the convergence math, legal-stop gates, security locks, read-only authority and final verdict mapping.

### How it works

- The workflow admits only the exact reason `all_dimensions_clean`, after all nine legal-stop gates have run.
- Candidate sources include unswept dimensions, search debt, producer-consumer paths, negative-test gaps and traceability gaps.
- Under `--depth-mode=expansive`, a sixth source seeds one revisit direction for each frontier node the run closed `exhausted` or `blocked`.
- Candidate generation rejects missing-evidence and mutation-shaped directions.
- The shared adapter runs three native seats in one round.
- A first-attempt quorum miss gets a one-time quorum retry of the same three seats, so one pivot uses at most six seat outputs.
- The adapter persists the transaction under `<artifactRoot>/divergent/pivots/<pivotId>/council/**` and continues with the selected read-only direction.

### Limits

- `maxIterationsReached`, `blockedStop`, `stuckRecovery`, `error`, `manualStop`, `userPaused` and `maxDurationReached` do not pivot.
- Under `--depth-mode=expansive` the pivot is eligible only once the frontier holds no open or active node.
- PASS/CONDITIONAL/FAIL is still derived only in `phase_synthesis`. No pivot candidate authorizes a fix or target mutation.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/commands/deep/assets/deep-review.yaml` | Config | Branches on the `convergence.cjs` stop decision, dispatches native seats, continues the loop and derives the verdict only in synthesis. |
| `.skilled/skills/system-deep-loop/deep-review/scripts/divergent-review-pivot.ts` | Code | Builds evidence-grounded read-only candidates and rejects mutation-shaped directions. |
| `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/divergent-pivot.ts` | Code | Owns the mechanics-only pivot transaction, event vocabulary, quorum, agreement and artifact layout. |
| `.skilled/skills/system-deep-loop/runtime/scripts/convergence.cjs` | Code | Validates the four-value convergence-mode enum without changing verdicts. |
| `.skilled/skills/system-deep-loop/deep-review/references/convergence/convergence.md` | Document | Defines the operator-facing mode, cost, verdict and read-only contract. |
| `.skilled/skills/system-deep-loop/deep-review/manual-testing-playbook/convergence-and-recovery/divergent-convergence-mode.md` | Playbook | Verifies pivot eligibility, verdict isolation, security-gate preservation and read-only behavior. |

### Related

- [Cross-mode anti-convergence contract](#cross-mode-anti-convergence-contract) - shared review floor and stop policy
- [Quality gates](#quality-gates) - review legal-stop gates

---

## Semantic convergence signals

Use this to see the two extra stop signals that watch novelty and stability. They catch a failure mode the severity-weighted composite vote can miss: a review that keeps producing moderate `newFindingsRatio` from reworded refinements while the genuinely new defect categories are already exhausted. They feed the legal-stop gate evaluation rather than the composite stop-score.

### How it works

- Two signals supplement the 3-signal composite vote and participate in legal-stop gate evaluation.

#### semanticNovelty

- `semanticNovelty` (0.0 to 1.0) measures how much conceptually new review insight an iteration contributes beyond overlap with prior findings, independent of severity weighting.
- It is computed as new defect patterns over total patterns in the current iteration.
- When it drops below 0.15 for 2 or more consecutive evidence iterations, it provides strong supporting evidence for a legal STOP.

#### findingStability

- `findingStability` (0.0 to 1.0) measures how stable the cumulative finding set is across iterations.
- It is computed as unchanged findings (same id, severity and status) over the larger of the current and prior registry sizes.
- A value at or above 0.85 supports STOP (the finding set has stabilized). A value below 0.50 prevents STOP (the set is still in flux).
- The metric is surfaced alongside the existing convergence signals and complements the ratio-based churn signals inside the `findingStability` gate, which maps to `convergenceGate` in the event-shape gate model.

### Limits

- When the `semanticNoveltyPlateau` sub-check fails while the existing churn signals pass, the gate records the mismatch as a diagnostic note but does not independently block STOP.

### Source

| File | Type | Role |
|---|---|---|
| `references/convergence/convergence.md` | Document | Semantic Convergence Signals section: definitions, computation, thresholds and gate integration. |
| `.skilled/skills/system-deep-loop/runtime/scripts/reduce-state.cjs` | Code | `computeConvergenceScore` and the registry stability inputs the signals draw from. |
| `manual-testing-playbook/convergence-and-recovery/composite-review-convergence-stop-behavior.md` | Playbook | Verifies composite convergence stop behavior the semantic signals supplement. |
| `manual-testing-playbook/convergence-and-recovery/dimension-coverage-convergence-signal.md` | Playbook | Verifies dimension-coverage signal interaction with stop evaluation. |

### Related

- [Quality gates](#quality-gates)
- [Security-sensitive fix overrides](#security-sensitive-fix-overrides)

---

## Security-sensitive fix overrides

Use this to see the tighter stop contract for reruns after a security-sensitive fix. This entry documents a target contract rather than shipped behavior. It exists so operators know what manual rigor to apply today and so the next implementation pass has a single authoritative spec to build against.

### How it works

- `requiredClosedFindingReplay` and `requiredFixCompletenessGate` exist in no config, YAML or reducer surface (verified by grep).
- Operators running a security-sensitive review must manually tighten thresholds via `--convergence` and `--max-iterations` and manually maintain the closed-gate replay table.
- The target contract applies to reruns after fixes involving security, path disclosure, auth/authz, sandboxing, env precedence, public schemas, persistence or user-visible error payloads.
- Its overrides relative to the general defaults are `minStabilizationPasses` from 1 to 2, `requiredClosedFindingReplay` from false to true (for prior P0/P1 and any prior security or path P2) and `requiredFixCompletenessGate` from false to true.
- When implemented, STOP is not legal until the review report contains a closed-gate replay table marking each prior active or remediated P0/P1 as PASS, FAIL or carried-forward with file:line or command evidence.

### Limits

- This is a SPEC ONLY contract and not yet runtime-enforced. The runtime does not auto-detect security sensitivity and does not apply these overrides.

### Source

| File | Type | Role |
|---|---|---|
| `references/convergence/convergence.md` | Document | Security-Sensitive Fix Overrides section, marked SPEC ONLY, with the override matrix and replay requirement. |
| `features--severity-system.md#quality-gates` | Document | `fixCompletenessReplayGate` is the legal-stop gate that would enforce this contract once shipped. |
| `manual-testing-playbook/convergence-and-recovery/review-quality-guards-block-premature-stop.md` | Playbook | Covers the quality-guard layer the override contract would tighten. |

### Related

- [Semantic convergence signals](#semantic-convergence-signals)
