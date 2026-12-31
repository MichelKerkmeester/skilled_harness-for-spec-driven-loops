---
title: "deep-review: REVIEW DIMENSIONS"
description: "Feature catalog for the REVIEW DIMENSIONS category of the deep-review skill."
version: 1.11.2.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "correctness"
  - "audit logic invariants"
  - "behavior correctness review"
  - "logic errors dimension"
  - "highest-priority review dimension"
  - "security"
  - "audit trust boundaries"
  - "exploit paths review"
  - "vulnerability dimension"
  - "authz authn exposure"
  - "traceability"
  - "audit artifact alignment"
  - "cross-reference integrity"
  - "spec code alignment"
  - "traceabilityChecks"
  - "maintainability"
  - "audit codebase clarity"
  - "follow-on change safety"
  - "fourth review dimension"
  - "documentation quality review"
  - "custom review dimension"
  - "custom dimension review"
  - "configured review dimension"
  - "review dimension coverage custom"
---

# deep-review: REVIEW DIMENSIONS

These entries capture the four canonical audit dimensions, plus any configured custom dimension, that define loop coverage and shape findings, convergence, and the strategy checklist.

## Correctness

Audits logic, invariants, and behavior against observable intent.

Correctness is the review loop's highest-priority audit dimension. It asks whether the reviewed system does what it claims, handles edge cases, and preserves its own invariants under real execution paths.

### How It Works

The review contract ranks correctness first in the default dimension order. It is required for severity coverage and is one of the dimensions that must be examined before a clean stop is possible. The loop uses this dimension for logic errors, broken state transitions, off-by-one mistakes, wrong return behavior, and other direct behavior mismatches.

Correctness also feeds the severity system directly. Findings in this dimension can rise to P0 when they reflect hard failures or contradictions to intended behavior, which is why the dimension is prioritized before security, traceability, and maintainability in the initial review charter.

### Implementation

| File | Layer | Role |
|---|---|---|
| `assets/review-mode-contract.yaml` | Contract | Declares correctness as dimension `1`, labels its checks, and marks it as required for severity coverage. |
| `SKILL.md` | Skill contract | Summarizes correctness as the first review dimension in the live four-dimension model. |
| `references/protocol/loop-protocol.md` | Protocol | Orders correctness first during initialization and treats it as part of required dimension coverage. |
| `assets/deep-review-strategy.md` | Template | Seeds correctness as the first checkbox in the strategy file. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `manual-testing-playbook/initialization-and-state-setup/scope-discovery-and-dimension-ordering.md` | Manual playbook | Verifies dimension ordering starts with correctness. |
| `manual-testing-playbook/iteration-execution-and-state-discipline/review-iteration-writes-findings-jsonl-and-strategy-update.md` | Manual playbook | Exercises dimension coverage updates during iterations. |
| `manual-testing-playbook/convergence-and-recovery/dimension-coverage-convergence-signal.md` | Manual playbook | Verifies correctness participates in the full-dimension stop signal. |

### Related

- Primary sources: `assets/review-mode-contract.yaml`, `SKILL.md`, `references/protocol/loop-protocol.md`, `assets/deep-review-strategy.md`
- [Security](#security)

## Security

Audits trust boundaries, exploit paths, and exposure risk.

Security is the second review dimension. It examines whether the target exposes vulnerabilities through input handling, authn or authz drift, secrets leakage, or other attacker-controlled paths.

### How It Works

The review contract ranks security second, immediately after correctness, and marks it as required for severity coverage. Its checks explicitly cover trust boundaries, authentication and authorization behavior, input handling, secrets exposure, and exploit paths.

Because security findings can escalate to P0, this dimension sits near the front of the loop and participates in both the core coverage model and the claim-adjudication path. A confirmed security blocker can keep the loop in `release-blocking` state and prevent PASS even when the rest of the review is clean.

### Implementation

| File | Layer | Role |
|---|---|---|
| `assets/review-mode-contract.yaml` | Contract | Declares security as dimension `2`, defines its checks, and marks it as required for severity coverage. |
| `SKILL.md` | Skill contract | Lists security in the live four-dimension model and ties it to vulnerability review. |
| `references/protocol/loop-protocol.md` | Protocol | Orders security second and includes it in required convergence coverage. |
| `assets/deep-review-strategy.md` | Template | Seeds the strategy checklist with the security dimension. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `manual-testing-playbook/initialization-and-state-setup/scope-discovery-and-dimension-ordering.md` | Manual playbook | Verifies security stays in the default second position. |
| `manual-testing-playbook/iteration-execution-and-state-discipline/adversarial-self-check-runs-on-p0-findings.md` | Manual playbook | Exercises blocker validation on high-severity findings, including security blockers. |
| `manual-testing-playbook/convergence-and-recovery/p0-override-blocks-convergence.md` | Manual playbook | Confirms critical findings, often security-driven, block early stop. |

### Related

- Primary sources: `assets/review-mode-contract.yaml`, `SKILL.md`, `references/protocol/loop-protocol.md`, `assets/deep-review-strategy.md`
- [Correctness](#correctness)
- [Traceability](#traceability)

## Traceability

Audits whether claims and artifacts line up with shipped behavior.

Audits whether claims and linked artifacts line up with shipped behavior.

Traceability is the review dimension that checks alignment across docs, specs, catalogs, playbooks, and code. It is where the review loop executes the protocol-based evidence checks that prove whether claims about the system are actually supported.

### How It Works

The review contract ranks traceability third. Its checks cover spec alignment, completion evidence, and cross-reference integrity across linked artifacts. During traceability-focused iterations, the loop can execute core protocols such as `spec_code` and `checklist_evidence`, then add overlay checks like `skill_agent`, `feature_catalog_code`, and `playbook_capability` when the target type makes them applicable.

Traceability is not marked `requiredForSeverityCoverage` in the contract, but when it is among the configured dimensions (the default four include it) it is required for full review coverage and for a legal clean stop. A run configured without it owes no core traceability protocol at stop. Its protocol results feed the strategy's cross-reference table, JSONL `traceabilityChecks`, the final report's traceability section, and the stop decision's coverage gate.

### Implementation

| File | Layer | Role |
|---|---|---|
| `assets/review-mode-contract.yaml` | Contract | Declares traceability checks and the core and overlay cross-reference protocols. |
| `references/protocol/loop-protocol.md` | Protocol | Defines protocol execution during traceability iterations and required protocol coverage in convergence. |
| `references/state/state-format.md` | Schema | Defines `traceabilityChecks`, protocol status summaries, and report surfaces for traceability output. |
| `assets/deep-review-strategy.md` | Template | Provides the `cross-reference-status` table maintained during traceability work. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `manual-testing-playbook/iteration-execution-and-state-discipline/cross-reference-verification-detects-misalignment.md` | Manual playbook | Exercises protocol execution and misalignment reporting. |
| `manual-testing-playbook/convergence-and-recovery/dimension-coverage-convergence-signal.md` | Manual playbook | Verifies required protocol coverage participates in the stop vote. |
| `manual-testing-playbook/synthesis-save-and-guardrails/review-report-synthesis-has-all-9-sections.md` | Manual playbook | Confirms traceability status is preserved in the final report. |

### Related

- Primary sources: `assets/review-mode-contract.yaml`, `references/protocol/loop-protocol.md`, `references/state/state-format.md`, `assets/deep-review-strategy.md`
- [Security](#security)
- [Maintainability](#maintainability)

## Maintainability

Audits codebase clarity and the safety of follow-on change.

Maintainability is the loop's fourth default audit dimension. It looks at patterns, readability, documentation quality, and how hard the reviewed system will be to change safely after the current review.

### How It Works

The contract ranks maintainability fourth and does not mark it as required for severity coverage, but it is still part of the mandatory four-dimension coverage model. The dimension's checks focus on codebase patterns, documentation quality, clarity, and ease of safe follow-on changes.

This dimension often becomes the least-covered pivot target during stuck recovery because it is lower priority than correctness and security but still required before STOP is legal. Its findings usually land as P2 or P1, yet they still shape the final remediation workstreams and the strategy's exhaustion history.

### Implementation

| File | Layer | Role |
|---|---|---|
| `assets/review-mode-contract.yaml` | Contract | Declares maintainability as dimension `4` and defines its checks. |
| `SKILL.md` | Skill contract | Summarizes maintainability in the four-dimension model. |
| `references/protocol/loop-protocol.md` | Protocol | Orders maintainability last by default and uses it as a recovery pivot when coverage lags. |
| `assets/deep-review-strategy.md` | Template | Provides the maintainability checkbox and completed-dimension tracking surface. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `manual-testing-playbook/initialization-and-state-setup/scope-discovery-and-dimension-ordering.md` | Manual playbook | Verifies maintainability appears in the default dimension ordering. |
| `manual-testing-playbook/convergence-and-recovery/stuck-recovery-widens-dimension-focus.md` | Manual playbook | Confirms recovery pivots toward less-covered dimensions such as maintainability. |
| `manual-testing-playbook/convergence-and-recovery/dimension-coverage-convergence-signal.md` | Manual playbook | Verifies maintainability is still required for the full stop signal. |

### Related

- Primary sources: `assets/review-mode-contract.yaml`, `SKILL.md`, `references/protocol/loop-protocol.md`, `assets/deep-review-strategy.md`
- [Traceability](#traceability)

## Custom review dimensions

A review run accepts configured custom dimensions after the four canonical ones, tracks them in dimension coverage, and lets a covered custom dimension reach the all-dimensions-clean stop.

A review normally audits four canonical dimensions: correctness, security, traceability and maintainability. A setup can name more. A configured name outside the canonical four is a custom dimension. It is tracked and covered like the others, ordered after the canonical four, and judged by its own name. It is not required for severity coverage. Custom names apply to a single-executor run only: a fan-out run binds `review_dimensions: all` in every lineage, so each lineage reviews the canonical four.

### How It Works

#### Setup And Ordering

`.skilled/commands/deep/assets/deep-review.yaml` accepts custom names at setup, normalizes them, and orders them after the canonical four in the risk order. The review registry seeds the four canonical keys less traceability when the configured reviewDimensions list leaves it out, plus the custom keys.

#### Coverage Tracking

`runtime/scripts/reduce-state.cjs` derives each finding's dimension by matching it against the configured dimension universe, so a custom name that appears as a whole word in the iteration focus or the finding's title or description is kept as its own dimension. A short name such as `ui` inside `build` or `guide` does not count, while a canonical name still matches anywhere in that text. The universe is checked in order with the canonical four first, so when that text also names a canonical dimension such as `security`, the finding goes to the canonical one. When nothing matches, the derivation falls back to the iteration's first addressed dimension and then to `correctness`. `buildDimensionCoverage` builds coverage from the iteration records and the strategy dimensions.

#### Review Contract And Agent

`deep-review/assets/review-mode-contract.yaml` carries a `customDimensionRule`: priority after the canonical four, configured order, judged by its own name under the shared P0/P1/P2 severity doctrine, and `requiredForSeverityCoverage: false`. The review agent definition allows a configured custom dimension under the same rubric rule.

#### Stop Behavior

A covered custom dimension counts toward the all-dimensions-clean stop, so a review with every configured dimension covered and clean can reach that stop.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/commands/deep/assets/deep-review.yaml` | Command workflow | Accepts, normalizes and orders custom names, and seeds the registry keys. |
| `.skilled/skills/system-deep-loop/runtime/scripts/reduce-state.cjs` | Script | Derives each finding's dimension against the configured universe and builds dimension coverage. |
| `.skilled/skills/system-deep-loop/deep-review/assets/review-mode-contract.yaml` | Contract | The `customDimensionRule` block. |
| `.skilled/agents/deep-review.md` | Agent contract | Allows a configured custom dimension under the custom rubric rule. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/runtime/tests/integration/review-depth-convergence.vitest.ts` | Vitest | The custom dimension stop-path case. |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/deep-review-state-reducer.vitest.ts` | Vitest | Dimension coverage with custom names. |
| `.skilled/skills/system-deep-loop/deep-review/manual-testing-playbook/initialization-and-state-setup/custom-dimension-setup-and-universe.md` | Manual playbook | DRV-074: a configured custom dimension joins the review dimension set. |
| `.skilled/skills/system-deep-loop/deep-review/manual-testing-playbook/review-depth-v2-rollout/stop-gate-custom-dimension-coverage.md` | Manual playbook | DRV-075: a covered custom dimension reaches the all-dimensions-clean stop. |

### Related

- [Correctness](#correctness)
- [Security](#security)
- [Traceability](#traceability)
- [Maintainability](#maintainability)
