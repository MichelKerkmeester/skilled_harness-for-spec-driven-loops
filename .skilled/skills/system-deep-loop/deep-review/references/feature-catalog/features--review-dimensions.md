---
title: "deep-review: Review dimensions"
description: "Feature catalog for the review dimensions category of the deep-review skill."
version: 1.11.5.0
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

# deep-review: Review dimensions

[All features](feature-catalog.md) · [Correctness](#correctness) · [Security](#security) · [Traceability](#traceability) · [Maintainability](#maintainability) · [Custom review dimensions](#custom-review-dimensions)

---

## Correctness

Use this dimension to check that the reviewed system does what it claims. It asks whether the system handles edge cases and preserves its own invariants under real execution paths. Correctness is the review loop's highest-priority audit dimension.

### How it works

- The review contract ranks correctness first in the default dimension order, and the strategy template seeds it as the first checkbox.
- The initial review charter prioritizes it before security, traceability and maintainability.
- Its checks validate logic, invariants, state transitions, edge cases and behavior against observable intent.
- The loop uses this dimension for logic errors, broken state transitions, off-by-one mistakes, wrong return behavior and other direct behavior mismatches.
- It is required for severity coverage and is one of the dimensions that must be examined before a clean stop is possible.
- It feeds the severity system directly. Findings here can rise to P0 when they reflect hard failures or contradictions to intended behavior.

### Source

| File | Type | Role |
|---|---|---|
| `assets/review-mode-contract.yaml` | Config | Declares correctness as dimension `1`, labels its checks and marks it as required for severity coverage. |
| `SKILL.md` | Document | Summarizes correctness as the first review dimension in the live four-dimension model. |
| `references/protocol/loop-protocol.md` | Document | Orders correctness first during initialization and treats it as part of required dimension coverage. |
| `assets/deep-review-strategy.md` | Document | Seeds correctness as the first checkbox in the strategy file. |
| `manual-testing-playbook/initialization-and-state-setup/scope-discovery-and-dimension-ordering.md` | Playbook | Verifies dimension ordering starts with correctness. |
| `manual-testing-playbook/iteration-execution-and-state-discipline/review-iteration-writes-findings-jsonl-and-strategy-update.md` | Playbook | Exercises dimension coverage updates during iterations. |
| `manual-testing-playbook/convergence-and-recovery/dimension-coverage-convergence-signal.md` | Playbook | Verifies correctness participates in the full-dimension stop signal. |

### Related

- [Security](#security)

---

## Security

Use this dimension to check whether the target exposes vulnerabilities. It examines input handling, authn or authz drift, secrets leakage and other attacker-controlled paths. Security is the second review dimension.

### How it works

- The review contract ranks security second, immediately after correctness, and marks it as required for severity coverage.
- Its checks cover trust boundaries, authentication and authorization behavior, input handling, secrets exposure and exploit paths.
- Security findings can escalate to P0, so the dimension sits near the front of the loop and has direct impact on P0 and P1 classification.
- It participates in both the core coverage model and the claim-adjudication path.
- A confirmed security blocker can keep the loop in `release-blocking` state and prevent PASS even when the rest of the review is clean.

### Source

| File | Type | Role |
|---|---|---|
| `assets/review-mode-contract.yaml` | Config | Declares security as dimension `2`, defines its checks and marks it as required for severity coverage. |
| `SKILL.md` | Document | Lists security in the live four-dimension model and ties it to vulnerability review. |
| `references/protocol/loop-protocol.md` | Document | Orders security second and includes it in required convergence coverage. |
| `assets/deep-review-strategy.md` | Document | Seeds the strategy checklist with the security dimension. |
| `manual-testing-playbook/initialization-and-state-setup/scope-discovery-and-dimension-ordering.md` | Playbook | Verifies security stays in the default second position. |
| `manual-testing-playbook/iteration-execution-and-state-discipline/adversarial-self-check-runs-on-p0-findings.md` | Playbook | Exercises blocker validation on high-severity findings, including security blockers. |
| `manual-testing-playbook/convergence-and-recovery/p0-override-blocks-convergence.md` | Playbook | Confirms critical findings, often security-driven, block early stop. |

### Related

- [Correctness](#correctness)
- [Traceability](#traceability)

---

## Traceability

Use this dimension to check that claims and linked artifacts line up with shipped behavior. It audits alignment across docs, specs, catalogs, playbooks and code.

### How it works

- The review contract ranks traceability third.
- Its checks cover spec alignment, completion evidence and cross-reference integrity across linked artifacts.
- The loop executes protocol-based evidence checks that prove whether claims about the system are actually supported.
- During traceability-focused iterations it can execute core protocols such as `spec_code` and `checklist_evidence`.
- It then adds overlay checks like `skill_agent`, `feature_catalog_code` and `playbook_capability` when the target type makes them applicable.
- When traceability is among the configured dimensions (the default four include it) it is required for full review coverage and for a legal clean stop.
- Its protocol results feed the strategy's `cross-reference-status` table, JSONL `traceabilityChecks`, the final report's traceability section and the stop decision's coverage gate.

### Limits

- Traceability is not marked `requiredForSeverityCoverage` in the contract.
- A run configured without it owes no core traceability protocol at stop.

### Source

| File | Type | Role |
|---|---|---|
| `assets/review-mode-contract.yaml` | Config | Declares traceability checks and the core and overlay cross-reference protocols. |
| `references/protocol/loop-protocol.md` | Document | Defines protocol execution during traceability iterations and required protocol coverage in convergence. |
| `references/state/state-format.md` | Document | Defines `traceabilityChecks`, protocol status summaries and report surfaces for traceability output. |
| `assets/deep-review-strategy.md` | Document | Provides the `cross-reference-status` table maintained during traceability work. |
| `manual-testing-playbook/iteration-execution-and-state-discipline/cross-reference-verification-detects-misalignment.md` | Playbook | Exercises protocol execution and misalignment reporting. |
| `manual-testing-playbook/convergence-and-recovery/dimension-coverage-convergence-signal.md` | Playbook | Verifies required protocol coverage participates in the stop vote. |
| `manual-testing-playbook/synthesis-save-and-guardrails/review-report-synthesis-has-all-9-sections.md` | Playbook | Confirms traceability status is preserved in the final report. |

### Related

- [Security](#security)
- [Maintainability](#maintainability)

---

## Maintainability

Use this dimension to judge how clear the codebase is and how safely it can change after the current review. Maintainability is the loop's fourth default audit dimension.

### How it works

- The contract ranks maintainability fourth.
- It is still part of the mandatory four-dimension coverage model and required for full coverage.
- Its checks focus on codebase patterns, readability, documentation quality, clarity and ease of safe follow-on changes.
- It often becomes the least-covered pivot target during stuck recovery, because it is lower priority than correctness and security but still required before STOP is legal.
- Its findings usually land as P2 or P1, yet they still shape the final remediation workstreams and the strategy's exhaustion history.

### Limits

- The contract does not mark it as required for severity coverage.

### Source

| File | Type | Role |
|---|---|---|
| `assets/review-mode-contract.yaml` | Config | Declares maintainability as dimension `4` and defines its checks. |
| `SKILL.md` | Document | Summarizes maintainability in the four-dimension model. |
| `references/protocol/loop-protocol.md` | Document | Orders maintainability last by default and uses it as a recovery pivot when coverage lags. |
| `assets/deep-review-strategy.md` | Document | Provides the maintainability checkbox and completed-dimension tracking surface. |
| `manual-testing-playbook/initialization-and-state-setup/scope-discovery-and-dimension-ordering.md` | Playbook | Verifies maintainability appears in the default dimension ordering. |
| `manual-testing-playbook/convergence-and-recovery/stuck-recovery-widens-dimension-focus.md` | Playbook | Confirms recovery pivots toward less-covered dimensions such as maintainability. |
| `manual-testing-playbook/convergence-and-recovery/dimension-coverage-convergence-signal.md` | Playbook | Verifies maintainability is still required for the full stop signal. |

### Related

- [Traceability](#traceability)

---

## Custom review dimensions

A review normally audits four canonical dimensions: correctness, security, traceability and maintainability. A setup can name more, and a configured name outside the canonical four is a custom dimension. It is tracked and covered like the others.

### How it works

#### Setup and ordering

- `.skilled/commands/deep/assets/deep-review.yaml` accepts custom names at setup, normalizes them and orders them after the canonical four in the risk order.
- The review registry seeds the four canonical keys less traceability when the configured reviewDimensions list leaves it out, plus the custom keys.

#### Coverage tracking

- `runtime/scripts/reduce-state.cjs` derives each finding's dimension by matching it against the configured dimension universe.
- A custom name that appears as a whole word in the iteration focus or the finding's title or description is kept as its own dimension.
- A short name such as `ui` inside `build` or `guide` does not count, while a canonical name still matches anywhere in that text.
- The universe is checked in order with the canonical four first, so when that text also names a canonical dimension such as `security`, the finding goes to the canonical one.
- When nothing matches, the derivation falls back to the iteration's first addressed dimension and then to `correctness`.
- `buildDimensionCoverage` builds coverage from the iteration records and the strategy dimensions.

#### Review contract and agent

- `deep-review/assets/review-mode-contract.yaml` carries a `customDimensionRule` with priority after the canonical four, configured order and judgment by its own name under the shared P0/P1/P2 severity doctrine.
- The rule sets `requiredForSeverityCoverage: false`, and the review agent definition allows a configured custom dimension under the same rubric rule.

#### Stop behavior

- A covered custom dimension counts toward the all-dimensions-clean stop, so a review with every configured dimension covered and clean can reach that stop.

### Limits

- A custom dimension is not required for severity coverage.
- Custom names apply to a single-executor run only. A fan-out run binds `review_dimensions: all` in every lineage, so each lineage reviews the canonical four.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/commands/deep/assets/deep-review.yaml` | Config | Accepts, normalizes and orders custom names, and seeds the registry keys. |
| `.skilled/skills/system-deep-loop/runtime/scripts/reduce-state.cjs` | Code | Derives each finding's dimension against the configured universe and builds dimension coverage. |
| `.skilled/skills/system-deep-loop/deep-review/assets/review-mode-contract.yaml` | Config | The `customDimensionRule` block. |
| `.skilled/agents/deep-review.md` | Document | Allows a configured custom dimension under the custom rubric rule. |
| `.skilled/skills/system-deep-loop/runtime/tests/integration/review-depth-convergence.vitest.ts` | Test | The custom dimension stop-path case. |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/deep-review-state-reducer.vitest.ts` | Test | Dimension coverage with custom names. |
| `.skilled/skills/system-deep-loop/deep-review/manual-testing-playbook/initialization-and-state-setup/custom-dimension-setup-and-universe.md` | Playbook | DRV-074: a configured custom dimension joins the review dimension set. |
| `.skilled/skills/system-deep-loop/deep-review/manual-testing-playbook/review-depth-v2-rollout/stop-gate-custom-dimension-coverage.md` | Playbook | DRV-075: a covered custom dimension reaches the all-dimensions-clean stop. |
| `.skilled/skills/system-deep-loop/deep-review/manual-testing-playbook/entry-points-and-modes/live-custom-dimension-review.md` | Playbook | Scenario that names this feature |

### Related

- [Correctness](#correctness)
- [Security](#security)
- [Traceability](#traceability)
- [Maintainability](#maintainability)
