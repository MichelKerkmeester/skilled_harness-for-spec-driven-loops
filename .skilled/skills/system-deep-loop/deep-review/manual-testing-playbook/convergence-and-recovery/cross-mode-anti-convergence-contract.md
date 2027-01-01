---
title: "DRV-068 -- Cross-mode anti-convergence contract"
description: "Verify that deep-review participates in the cross-mode antiConvergence contract with a minimum iteration floor and a fail-closed runtime stop policy."
version: 1.11.4.0
---

# DRV-068 -- Cross-mode anti-convergence contract

This document captures the realistic user-testing contract, current behavior, execution flow, source anchors, and metadata for `DRV-068`.

---

## 1. OVERVIEW

This scenario validates the `deep-review` slice of the cross-mode anti-convergence contract. The objective is to confirm that review mode declares a minimum iteration floor, exposes a fail-closed runtime stop policy and resolves capabilities through the shared runtime helper.

### WHY THIS MATTERS

Review loops can produce convincing but incomplete early STOP decisions when only one pass has run. The anti-convergence floor makes that early stop illegal unless the configured minimum has been satisfied, while the runtime guard keeps capability loading from weakening the stop policy.

---

## 2. SCENARIO CONTRACT

Operators should run this as a deterministic documentation-and-config check against the shipped files.

- Objective: Verify `deep-review` has `antiConvergence.minIterations: 2`, `convergenceMode: "default"`, `stopPolicy: "fail-closed"` and a runtime capability matrix with fail-closed stop policy.
- Real user request: Check whether deep-review can stop after one iteration or load without a fail-closed stop policy.
- Prompt: `Validate the deep-review anti-convergence floor, fail-closed stop policy and runtime capability resolver.`
- Expected execution process: Inspect the review config and runtime capability matrix, then inspect the shared runtime resolver.
- Desired user-facing outcome: The user understands that review mode declares a 2-iteration floor and fails closed when runtime stop policy is missing or wrong.
- Expected signals: `antiConvergence.minIterations` equals `2`; `stopPolicy` equals `fail-closed`; `runtime-capabilities.cjs` rejects missing or non-fail-closed stop policy.
- Pass/fail posture: PASS if all three anchors agree. FAIL if any anchor is missing, permissive, or contradictory.

---

## 3. TEST EXECUTION

### RECOMMENDED ORCHESTRATION PROCESS

1. Restate the user request in plain language.
2. Follow the command sequence in order.
3. Capture grep outputs for every expected signal.
4. Return a concise verdict with any drift called out explicitly.

### Prompt

Validate the deep-review anti-convergence floor, fail-closed stop policy and runtime capability resolver.

### Commands

1. `bash: rg -n '"antiConvergence"|"minIterations": 2|"convergenceMode": "default"|"stopPolicy": "fail-closed"' .skilled/skills/system-deep-loop/deep-review/assets/deep-review-config.json`
2. `bash: rg -n '"stopPolicy": "fail-closed"' .skilled/skills/system-deep-loop/deep-review/assets/runtime-capabilities.json`
3. `bash: rg -n 'missing stopPolicy|stopPolicy must be "fail-closed"|validateStopPolicy' .skilled/skills/system-deep-loop/runtime/lib/deep-loop/runtime-capabilities.cjs`

### Expected

The config declares the review floor and fail-closed policy, the runtime matrix repeats fail-closed policy, and the shared resolver rejects missing or invalid stop policy.

### Evidence

Capture the matching lines from the three command outputs.

### Pass/Fail

PASS if all commands return the expected anchors with no contradictory values. FAIL if `minIterations`, `stopPolicy` or resolver validation is absent or permissive.

### Failure Triage

Privilege the live config and runtime helper over older references.

---

## 4. SOURCE FILES

### PLAYBOOK SOURCES

| File | Role |
|---|---|
| `manual-testing-playbook.md` | Root directory page, integrated review protocol, and scenario summary |
| `../../references/feature-catalog/features--severity-system.md#cross-mode-anti-convergence-contract` | Feature-catalog source describing the shipped contract |

### IMPLEMENTATION AND RUNTIME ANCHORS

| File | Role |
|---|---|
| `.skilled/skills/system-deep-loop/deep-review/assets/deep-review-config.json` | Review anti-convergence config |
| `.skilled/skills/system-deep-loop/deep-review/assets/runtime-capabilities.json` | Review runtime capability matrix with fail-closed stop policy |
| `.skilled/skills/system-deep-loop/deep-review/scripts/runtime-capabilities.cjs` | Review shim around the shared runtime capability resolver |
| `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/runtime-capabilities.cjs` | Shared fail-closed stop-policy validation |

---

## 5. SOURCE METADATA

- Group: CONVERGENCE AND RECOVERY
- Playbook ID: DRV-068
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `convergence-and-recovery/cross-mode-anti-convergence-contract.md`
- Feature catalog: `../../references/feature-catalog/features--severity-system.md#cross-mode-anti-convergence-contract`
