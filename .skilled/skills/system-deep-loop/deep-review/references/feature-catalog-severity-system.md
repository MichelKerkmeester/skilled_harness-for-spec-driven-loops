---
title: "deep-review: SEVERITY SYSTEM"
description: "Feature catalog for the SEVERITY SYSTEM category of the deep-review skill."
version: 1.11.5.0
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

# deep-review: SEVERITY SYSTEM

These entries cover how the loop classifies findings, verifies blocker claims, adjudicates evidence, determines verdicts, and blocks premature stop attempts.

## Severity classification

Assigns P0 or P1 or P2 meaning and severity weight to each finding.

Assigns P0 or P1 or P2 meaning and severity weight to each review finding.

The severity system converts raw review observations into blocker, required, or suggestion findings. Those levels control convergence math, verdict routing, and whether a finding can block release.

### How It Works

The live contract uses three severity levels with fixed weights: `P0 = 10.0`, `P1 = 5.0`, `P2 = 1.0`. All severities require concrete file-line evidence. The loop uses those weights to compute `newFindingsRatio`, including half-weight refinements, and applies the P0 override so any newly discovered blocker raises the ratio to at least `0.50`.

The semantic meaning of each level is stable across the skill. P0 covers correctness failures, security vulnerabilities, and hard contradictions. P1 covers degraded behavior, incomplete implementation, or missing validation. P2 covers advisory items such as clarity gaps, naming issues, or documentation cleanup.

### Implementation

| File | Layer | Role |
|---|---|---|
| `SKILL.md` | Skill contract | Summarizes P0, P1, and P2 criteria and blocking behavior. |
| `references/convergence/convergence.md` | Protocol | Defines severity weights, weighted ratio math, and the P0 override rule. |
| `references/state/state-format.md` | Schema | Defines severity weights, iteration finding sections, and finding-registry severity fields. |
| `assets/review-mode-contract.yaml` | Contract | Declares the stable severity taxonomy and per-level weights. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `manual-testing-playbook/iteration-execution-and-state-discipline/severity-classification-in-jsonl.md` | Manual playbook | Verifies severities and counts are recorded correctly in iteration state. |
| `manual-testing-playbook/convergence-and-recovery/p0-override-blocks-convergence.md` | Manual playbook | Confirms the blocker override path in convergence logic. |

### Related

- Primary sources: `SKILL.md`, `references/convergence/convergence.md`, `references/state/state-format.md`, `assets/review-mode-contract.yaml`
- [Adversarial self-check](#adversarial-self-check)

## Adversarial self-check

Re-reads blocker evidence before a P0 can shape the verdict.

Re-reads blocker evidence before a P0 can become a confirmed review conclusion.

This control keeps the review loop from overcalling blockers. Before a P0 is treated as real enough to shape the verdict, the workflow requires a deliberate re-check of the cited evidence.

### How It Works

The skill contract requires an adversarial self-check on every P0 finding. The guidance is simple but strict: re-read the cited code, actively try to disprove the blocker, and only keep the P0 label when the evidence still holds. This guard appears both in the loop rules and in the success criteria for final review completion.

The adversarial re-check is separate from the typed claim-adjudication packet. Self-check focuses on whether the blocker is genuine at all, while adjudication records the evidence trail and the final accepted severity. Together they keep FAIL verdicts from depending on inference-only or weakly supported blockers. At synthesis on a single-executor run, each self-check call is written as a `claim_adjudication` row carrying `findingId` and `finalSeverity`, with `none` for a false positive. The reducer applies it before the verdict is derived, so a downgrade or a false positive lowers the counts the verdict, the report and the closeout use.

On a run with a distinct verifier executor, the self-check runs through `runtime/scripts/adjudicate-claims.cjs`. That script passes each active P0 and P1 claim packet and its cited excerpts, never the iteration narrative, through the blinded-adjudication service with the verifier as judge, then maps the verdict to a check status. Each row records `producer` and `verifier` as `{executor, model}`, `verifierRelation: "cross-executor"` and the service verdict's evidence id. A stable verdict against the claim retires the finding as a false positive, while a confirmed or abstained result keeps its severity. Without a distinct verifier, or when the service throws, the Referee runs the same three roles in the producer's session: the row records `verifierRelation: "same-model"`, and a service failure records `checkStatus: "abstained"` with reason `adjudication-unavailable`, so the run continues without claiming a second opinion it did not get.

### Implementation

| File | Layer | Role |
|---|---|---|
| `SKILL.md` | Skill contract | Requires adversarial self-check on P0 findings in both the loop rules and success criteria. |
| `references/protocol/loop-protocol.md` | Protocol | Places blocker re-read and severity confirmation in the post-iteration evaluation flow. |
| `references/convergence/convergence.md` | Protocol | Treats unresolved active P0 findings as a legal-stop blocker and verdict driver. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `manual-testing-playbook/iteration-execution-and-state-discipline/adversarial-self-check-runs-on-p0-findings.md` | Manual playbook | Verifies the blocker re-check path is executed. |
| `manual-testing-playbook/convergence-and-recovery/p0-override-blocks-convergence.md` | Manual playbook | Confirms confirmed P0 findings still block stop after the self-check path. |

### Related

- Primary sources: `SKILL.md`, `references/protocol/loop-protocol.md`, `references/convergence/convergence.md`
- [Severity classification](#severity-classification)
- [Claim adjudication](#claim-adjudication)

## Claim adjudication

Turns new P0 and P1 findings into typed, review-visible claims.

Turns new P0 and P1 findings into typed, review-visible claims with evidence and downgrade rules.

Claim adjudication is the typed review packet that stops severe findings from floating through the loop as unstructured prose. It records what the finding claims, what evidence supports it, what counterevidence was sought, and whether the severity should stand.

### How It Works

Every new P0 or P1 must carry a typed packet embedded in the iteration file. Required fields include the finding ID, the single claim, evidence refs, counterevidence search, alternative explanation, final severity, confidence, downgrade trigger, and transition history when severity changes. The orchestrator parses this packet after evaluation and writes a `claim_adjudication` event into `deep-review-state.jsonl`.

Missing packets or missing required fields fail the adjudication step and trip `claimAdjudicationGate` on the next stop check. That means STOP can be vetoed even when the rest of the convergence math passes. Downgraded findings update the accepted final severity while preserving the original finding trail for the audit appendix.

Every adjudicated row also carries a `checkStatus`. A stable result for the claim is `confirmed`, a stable result against it is `refuted`, and an unstable or inconclusive result or a judge abstention is `abstained`. A refuted claim is retired as a false positive, confirmed and abstained claims keep their severity, and the report lists every P0 whose check abstained. On a re-review, the reducer carries the status onto the finding and the verdict reports the abstained P0 and P1 counts without changing its rule.

A correctness or security P0 packet may carry an optional `reproduction` object with `command`, `expectedExit` and `observedExit`. An incomplete object fails the packet, while omitting it does not. The orchestrator runs the command only in a scratch copy of the review target, never the live tree, with a timeout, and records `reproductionStatus` of `reproduced`, `not-reproduced` or `not-run` beside the observed exit and a short output tail. A not-reproduced P0 reaches the Referee as counterevidence, and a reproduction that exits differently on a re-review counts as command evidence for that finding's replay row.

### Implementation

| File | Layer | Role |
|---|---|---|
| `references/protocol/loop-protocol.md` | Protocol | Defines the claim-adjudication step, required packet fields, and stop-veto behavior. |
| `references/state/state-format.md` | Schema | Defines the typed packet schema, required fields, validation rules, and severity transitions. |
| `references/convergence/convergence.md` | Protocol | Includes `claimAdjudicationGate` in blocked-stop event payloads and legal-stop evaluation. |
| `assets/review-mode-contract.yaml` | Contract | Declares the claim-adjudication gate as part of the persisted gate-result bundle. |
| `.skilled/skills/system-deep-loop/runtime/scripts/run-reproduction.cjs` | Runtime script | Runs a packet's `reproduction` in a scratch copy and reports its `reproductionStatus`. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `manual-testing-playbook/iteration-execution-and-state-discipline/adversarial-self-check-runs-on-p0-findings.md` | Manual playbook | Covers the severe-finding validation path that precedes adjudication. |
| `manual-testing-playbook/convergence-and-recovery/blocked-stop-reducer-surfacing.md` | Manual playbook | Verifies failed stop attempts surface through blocked-stop state. |
| `manual-testing-playbook/synthesis-save-and-guardrails/finding-deduplication-and-registry.md` | Manual playbook | Verifies adjudicated severities survive into synthesis and registry output. |

### Related

- Primary sources: `references/protocol/loop-protocol.md`, `references/state/state-format.md`, `references/convergence/convergence.md`, `assets/review-mode-contract.yaml`
- [Adversarial self-check](#adversarial-self-check)
- [Verdicts](#verdicts)

## Verdicts

Maps active finding state into FAIL or CONDITIONAL or PASS.

Maps active findings and gate status into FAIL or CONDITIONAL or PASS.

Verdicts are the final decision surface for the review loop. They tell downstream workflows whether the review found release blockers, required fixes, or only advisory items.

### How It Works

The verdict contract is stable across the skill. FAIL applies when active P0 remains or any required gate fails. CONDITIONAL applies when no P0 remains but at least one active P1 is still open or search debt remains open. PASS applies only when active P0, active P1 and open search debt are all zero, with `hasAdvisories=true` when P2 remains.

Verdicts also carry workflow routing. FAIL and CONDITIONAL both point to `/speckit:plan`, while PASS points to `/create:changelog`. The same contract appears in the convergence reference, state-format summary, review-mode contract, quick reference, and final report structure.

### Implementation

| File | Layer | Role |
|---|---|---|
| `SKILL.md` | Skill contract | Summarizes PASS, CONDITIONAL, and FAIL conditions for review mode. |
| `references/convergence/convergence.md` | Protocol | Defines verdict determination and post-verdict routing. |
| `references/state/state-format.md` | Schema | Defines verdict rules in JSONL and review-report semantics. |
| `assets/review-mode-contract.yaml` | Contract | Declares the canonical verdict list, conditions, and next commands. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `manual-testing-playbook/synthesis-save-and-guardrails/review-verdict-determines-post-review-workflow.md` | Manual playbook | Verifies verdict routing after synthesis. |
| `manual-testing-playbook/synthesis-save-and-guardrails/review-report-synthesis-has-all-9-sections.md` | Manual playbook | Confirms verdict data appears in the report contract. |

### Related

- Primary sources: `SKILL.md`, `references/convergence/convergence.md`, `references/state/state-format.md`, `assets/review-mode-contract.yaml`
- [Claim adjudication](#claim-adjudication)
- [Quality gates](#quality-gates)

## Quality gates

Prevents the loop from stopping or passing on weak evidence.

Prevents the review loop from stopping or passing on weak evidence, missing coverage, or unresolved blockers.

The quality-gate system turns convergence from a simple score threshold into a legal-stop decision. It checks whether the review has enough evidence, enough scope coverage, and enough blocker resolution to justify a stop or a clean verdict.

### How It Works

#### Quality Gates & Validation

The gate model is split across two layers. The contract-level binary gates are Evidence, Scope, and Coverage. The review-specific legal-stop bundle expands that into nine concrete stop checks that `convergence.cjs` evaluates and records:

| Gate | Checks |
|---|---|
| `convergenceGate` | Rolling average, MAD noise floor, and novelty ratio all indicate low-yield churn |
| `dimensionCoverageGate` | Every configured review dimension examined and stabilized, plus the core traceability protocols when traceability is configured |
| `p0ResolutionGate` | No unresolved P0 findings remain active |
| `evidenceDensityGate` | Evidence density across active findings meets the threshold |
| `hotspotSaturationGate` | Review hotspots revisited enough to satisfy saturation |
| `claimAdjudicationGate` | Every new P0/P1 finding carries a typed adjudication packet |
| `fixCompletenessReplayGate` | Security-sensitive fix reruns replay closed gates with producer/consumer/matrix coverage |
| `candidateCoverageGate` | Search debt cleared and required bug classes covered (v2 rollout, passes trivially when inactive) |
| `graphlessFallbackGate` | Required bug classes carry fallback ledger rows when the graph is unavailable (v2 rollout) |

If any required gate fails, STOP is vetoed and `convergence.cjs` appends a `blocked_stop` event through the append gateway with the failing gates and a recovery hint. See `references/convergence/convergence.md` §Section-1 for the authoritative event shape.

#### Edge Cases & Caveats

Gate failures also affect verdicts. A quality-gate failure yields FAIL regardless of raw finding counts, and unresolved blockers or missing evidence keep the review in a non-terminal state until a later iteration repairs the packet or closes the gap.

### Implementation

| File | Layer | Role |
|---|---|---|
| `SKILL.md` | Skill contract | Lists the required quality guards and marks them blocking before convergence. |
| `references/convergence/convergence.md` | Protocol | Defines the legal-stop bundle, blocked-stop persistence, recovery strategies, and verdict impact. |
| `references/protocol/loop-protocol.md` | Protocol | Applies gate evaluation during the loop and before synthesis. |
| `references/state/state-format.md` | Schema | Defines blocked-stop records, traceability checks, and gate-sensitive registry/report fields. |
| `assets/review-mode-contract.yaml` | Contract | Declares binary quality gates, verdict conditions, and stop thresholds. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `manual-testing-playbook/convergence-and-recovery/review-quality-guards-block-premature-stop.md` | Manual playbook | Verifies that failed gates block early stop. |
| `manual-testing-playbook/convergence-and-recovery/blocked-stop-reducer-surfacing.md` | Manual playbook | Confirms gate failures persist as blocked-stop reducer state. |
| `manual-testing-playbook/synthesis-save-and-guardrails/review-verdict-determines-post-review-workflow.md` | Manual playbook | Verifies gate outcomes shape the final verdict path. |

### Related

- Primary sources: `SKILL.md`, `references/convergence/convergence.md`, `references/protocol/loop-protocol.md`, `references/state/state-format.md`, `assets/review-mode-contract.yaml`
- [Verdicts](#verdicts)
- [Semantic convergence signals](#semantic-convergence-signals)

## Cross-mode anti-convergence contract

Applies the shared minimum-iteration floor, fail-closed stop policy and runtime capability validation to review mode.

Documents the cross-mode `antiConvergence` contract as it applies to `deep-review`: a minimum iteration floor, a default convergence mode, a fail-closed stop policy and runtime capability validation.

For review mode, the shipped config sets `antiConvergence.minIterations` to `2`, `convergenceMode` to `default`, and `stopPolicy` to `fail-closed`. This makes a one-pass STOP illegal at the config layer.

### How It Works

The review config declares the floor in `assets/deep-review-config.json`. The same `antiConvergence` block holds `convergenceMode`, `depthMode` and `stopPolicy`, while the ordinary thresholds (`convergenceThreshold`, `stuckThreshold`, `maxIterations`) stay outside it.

The runtime capability matrix declares `stopPolicy: "fail-closed"`. The shared runtime capability resolver rejects any matrix where `stopPolicy` is absent or not `fail-closed`, so callers cannot silently fall back to permissive stop behavior.

### Implementation

| File | Layer | Role |
|---|---|---|
| `assets/deep-review-config.json` | Config | Declares `antiConvergence.minIterations: 2`, `convergenceMode: "default"` and `stopPolicy: "fail-closed"`. |
| `assets/runtime-capabilities.json` | Runtime matrix | Declares the fail-closed stop policy consumed by the runtime capability resolver. |
| `scripts/runtime-capabilities.cjs` | Mode shim | Binds `deep-review` to the shared runtime capability resolver and local matrix path. |
| `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/runtime-capabilities.cjs` | Shared runtime | Validates that every loaded matrix includes `stopPolicy: "fail-closed"`. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `manual-testing-playbook/convergence-and-recovery/cross-mode-anti-convergence-contract.md` | Manual playbook | Verifies the review-facing config, runtime matrix and resolver anchors. |

### Related

- Primary sources: `assets/deep-review-config.json`, `assets/runtime-capabilities.json`, `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/runtime-capabilities.cjs`
- [Quality gates](#quality-gates)
- [Semantic convergence signals](#semantic-convergence-signals)

## Divergent convergence mode

Turns an eligible clean review STOP into a bounded read-only pivot toward a new in-target review direction.

`divergent` is an opt-in convergence-mode modifier. It preserves review's convergence math, legal-stop gates, security locks, read-only authority, and final verdict mapping.

### How It Works

The workflow admits only the exact reason `all_dimensions_clean`, after all nine legal-stop gates have run. Candidate sources include unswept dimensions, search debt, producer-consumer paths, negative-test gaps, and traceability gaps. Under `--depth-mode=expansive`, a sixth source seeds one revisit direction for each frontier node the run closed `exhausted` or `blocked`. Candidate generation rejects missing-evidence and mutation-shaped directions. The shared adapter runs three native seats in one round. A first-attempt quorum miss gets a one-time quorum retry of the same three seats, so one pivot uses at most six seat outputs. The adapter persists the transaction under `<artifactRoot>/divergent/pivots/<pivotId>/council/**`, and continues with the selected read-only direction.

`maxIterationsReached`, `blockedStop`, `stuckRecovery`, `error`, `manualStop`, `userPaused` and `maxDurationReached` do not pivot. Under `--depth-mode=expansive` the pivot is eligible only once the frontier holds no open or active node. PASS/CONDITIONAL/FAIL is still derived only in `phase_synthesis`, and no pivot candidate authorizes a fix or target mutation.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/commands/deep/assets/deep-review.yaml` | Workflow | Branches on the `convergence.cjs` stop decision, dispatches native seats, continues the loop, and derives the verdict only in synthesis. |
| `.skilled/skills/system-deep-loop/deep-review/scripts/divergent-review-pivot.ts` | Mode adapter | Builds evidence-grounded read-only candidates and rejects mutation-shaped directions. |
| `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/divergent-pivot.ts` | Shared runtime | Owns the mechanics-only pivot transaction, event vocabulary, quorum, agreement, and artifact layout. |
| `.skilled/skills/system-deep-loop/runtime/scripts/convergence.cjs` | Shared runtime | Validates the four-value convergence-mode enum without changing verdicts. |
| `.skilled/skills/system-deep-loop/deep-review/references/convergence/convergence.md` | Reference | Defines the operator-facing mode, cost, verdict, and read-only contract. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-review/manual-testing-playbook/convergence-and-recovery/divergent-convergence-mode.md` | Manual playbook | Verifies pivot eligibility, verdict isolation, security-gate preservation, and read-only behavior. |

### Related

- [Cross-mode anti-convergence contract](#cross-mode-anti-convergence-contract) - Shared review floor and stop policy
- [Quality gates](#quality-gates) - Review legal-stop gates

## Semantic convergence signals

Two supplementary stop signals (semanticNovelty and findingStability) that measure conceptual novelty and finding-set stability beyond the severity-weighted composite vote.

Measures whether a review iteration is still uncovering genuinely new defect patterns and whether the finding set has stabilized, independent of severity weighting.

These two signals catch a failure mode the severity-weighted composite vote can miss: a review that keeps producing moderate `newFindingsRatio` from reworded refinements while the genuinely new defect categories are already exhausted. They feed the legal-stop gate evaluation rather than the composite stop-score.

### How It Works

Two signals supplement the 3-signal composite vote and participate in legal-stop gate evaluation.

`semanticNovelty` (0.0 to 1.0) measures how much conceptually new review insight an iteration contributes beyond overlap with prior findings, independent of severity weighting. It is computed as new defect patterns over total patterns in the current iteration. When it drops below 0.15 for 2 or more consecutive evidence iterations, it provides strong supporting evidence for a legal STOP. When this `semanticNoveltyPlateau` sub-check fails while the existing churn signals pass, the gate records the mismatch as a diagnostic note but does not independently block STOP.

`findingStability` (0.0 to 1.0) measures how stable the cumulative finding set is across iterations, computed as unchanged findings (same id, severity, and status) over the larger of the current and prior registry sizes. A value at or above 0.85 supports STOP (the finding set has stabilized), a value below 0.50 prevents STOP (the set is still in flux). The metric is surfaced alongside the existing convergence signals and complements the ratio-based churn signals inside the `findingStability` gate (which maps to `convergenceGate` in the event-shape gate model).

### Implementation

| File | Layer | Role |
|---|---|---|
| `references/convergence/convergence.md` | Protocol | Semantic Convergence Signals section: definitions, computation, thresholds, and gate integration. |
| `.skilled/skills/system-deep-loop/runtime/scripts/reduce-state.cjs` | Reducer | `computeConvergenceScore` and the registry stability inputs the signals draw from. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `manual-testing-playbook/convergence-and-recovery/composite-review-convergence-stop-behavior.md` | Manual playbook | Verifies composite convergence stop behavior the semantic signals supplement. |
| `manual-testing-playbook/convergence-and-recovery/dimension-coverage-convergence-signal.md` | Manual playbook | Verifies dimension-coverage signal interaction with stop evaluation. |

### Related

- Primary sources: `references/convergence/convergence.md`, `.skilled/skills/system-deep-loop/runtime/scripts/reduce-state.cjs`
- [Quality gates](#quality-gates)
- [Security-sensitive fix overrides](#security-sensitive-fix-overrides)

## Security-sensitive fix overrides

A spec-only contract for tighter convergence thresholds and closed-gate replay on review reruns after security-sensitive fixes.

Describes the tighter stop contract a review should apply when re-reviewing a fix that touched a security-sensitive surface, so a rerun cannot stop without replaying the previously closed gates.

This entry documents a target contract rather than shipped behavior. It exists so operators know what manual rigor to apply today and so the next implementation pass has a single authoritative spec to build against.

### How It Works

This is a SPEC-ONLY contract. As of the current release, the runtime does NOT auto-detect security sensitivity and does NOT apply these overrides. `requiredClosedFindingReplay` and `requiredFixCompletenessGate` exist in no config, YAML, or reducer surface (verified by grep). Operators running a security-sensitive review must manually tighten thresholds via `--convergence` and `--max-iterations` and manually maintain the closed-gate replay table.

The target contract applies to reruns after fixes involving security, path disclosure, auth/authz, sandboxing, env precedence, public schemas, persistence, or user-visible error payloads. Its overrides relative to the general defaults are: `minStabilizationPasses` 1 to 2, `requiredClosedFindingReplay` false to true (for prior P0/P1 and any prior security or path P2), and `requiredFixCompletenessGate` false to true. When implemented, STOP would not be legal until the review report contains a closed-gate replay table marking each prior active or remediated P0/P1 as PASS, FAIL, or carried-forward with file:line or command evidence.

### Implementation

| File | Layer | Role |
|---|---|---|
| `references/convergence/convergence.md` | Protocol | Security-Sensitive Fix Overrides section, marked SPEC ONLY, with the override matrix and replay requirement. |
| `feature-catalog-severity-system.md#quality-gates` | Catalog | `fixCompletenessReplayGate` is the legal-stop gate that would enforce this contract once shipped. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `manual-testing-playbook/convergence-and-recovery/review-quality-guards-block-premature-stop.md` | Manual playbook | Covers the quality-guard layer the override contract would tighten. |

### Related

- Primary sources: `references/convergence/convergence.md`
- Status: SPEC ONLY (not yet runtime-enforced)
- [Semantic convergence signals](#semantic-convergence-signals)
