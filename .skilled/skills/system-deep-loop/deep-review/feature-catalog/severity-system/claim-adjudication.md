---
title: "Claim adjudication"
description: "Turns new P0 and P1 findings into typed, review-visible claims."
trigger_phrases:
  - "claim adjudication"
  - "adjudicate finding claim"
  - "typed claim packet"
  - "claimAdjudicationGate"
  - "severity downgrade rules"
version: 1.11.1.0
---

# Claim adjudication

## 1. OVERVIEW

Turns new P0 and P1 findings into typed, review-visible claims with evidence and downgrade rules.

Claim adjudication is the typed review packet that stops severe findings from floating through the loop as unstructured prose. It records what the finding claims, what evidence supports it, what counterevidence was sought, and whether the severity should stand.

---

## 2. HOW IT WORKS

Every new P0 or P1 must carry a typed packet embedded in the iteration file. Required fields include the finding ID, the single claim, evidence refs, counterevidence search, alternative explanation, final severity, confidence, downgrade trigger, and transition history when severity changes. The orchestrator parses this packet after evaluation and writes a `claim_adjudication` event into `deep-review-state.jsonl`.

Missing packets or missing required fields fail the adjudication step and trip `claimAdjudicationGate` on the next stop check. That means STOP can be vetoed even when the rest of the convergence math passes. Downgraded findings update the accepted final severity while preserving the original finding trail for the audit appendix.

Every adjudicated row also carries a `checkStatus`. A stable result for the claim is `confirmed`, a stable result against it is `refuted`, and an unstable or inconclusive result or a judge abstention is `abstained`. A refuted claim is retired as a false positive, confirmed and abstained claims keep their severity, and the report lists every P0 whose check abstained. On a re-review, the reducer carries the status onto the finding and the verdict reports the abstained P0 and P1 counts without changing its rule.

A correctness or security P0 packet may carry an optional `reproduction` object with `command`, `expectedExit` and `observedExit`. An incomplete object fails the packet, while omitting it does not. The orchestrator runs the command only in a scratch copy of the review target, never the live tree, with a timeout, and records `reproductionStatus` of `reproduced`, `not-reproduced` or `not-run` beside the observed exit and a short output tail. A not-reproduced P0 reaches the Referee as counterevidence, and a reproduction that exits differently on a re-review counts as command evidence for that finding's replay row.

---

## 3. SOURCE FILES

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

---

## 4. SOURCE METADATA

- Group: Severity system
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `severity-system/claim-adjudication.md`
- Primary sources: `references/protocol/loop-protocol.md`, `references/state/state-format.md`, `references/convergence/convergence.md`, `assets/review-mode-contract.yaml`
Related references:
- [adversarial-self-check.md](../../feature-catalog/severity-system/adversarial-self-check.md) — Adversarial self-check
- [verdicts.md](verdicts.md) — Verdicts
