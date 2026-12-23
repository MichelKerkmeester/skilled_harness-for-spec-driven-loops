---
title: "Cross-mode anti-convergence contract"
description: "Applies the shared minimum-iteration floor, fail-closed stop policy and runtime capability validation to review mode."
trigger_phrases:
  - "cross-mode anti-convergence"
  - "antiConvergence"
  - "fail-closed stop policy"
  - "runtime capability stopPolicy"
version: 1.11.3.0
---

# Cross-Mode Anti-Convergence Contract

## 1. OVERVIEW

Documents the cross-mode `antiConvergence` contract as it applies to `deep-review`: a minimum iteration floor, a default convergence mode, a fail-closed stop policy and runtime capability validation.

For review mode, the shipped config sets `antiConvergence.minIterations` to `2`, `convergenceMode` to `default`, and `stopPolicy` to `fail-closed`. This makes a one-pass STOP illegal at the config layer.

---

## 2. HOW IT WORKS

The review config declares the floor in `assets/deep-review-config.json`. The same `antiConvergence` block holds `convergenceMode`, `depthMode` and `stopPolicy`, while the ordinary thresholds (`convergenceThreshold`, `stuckThreshold`, `maxIterations`) stay outside it.

The runtime capability matrix declares `stopPolicy: "fail-closed"`. The shared runtime capability resolver rejects any matrix where `stopPolicy` is absent or not `fail-closed`, so callers cannot silently fall back to permissive stop behavior.

---

## 3. SOURCE FILES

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

---

## 4. SOURCE METADATA

- Group: Severity system
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `severity-system/cross-mode-anti-convergence-contract.md`
- Primary sources: `assets/deep-review-config.json`, `assets/runtime-capabilities.json`, `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/runtime-capabilities.cjs`

Related references:
- [quality-gates.md](../../feature-catalog/severity-system/quality-gates.md) - Quality gates
- [convergence-signals.md](../../feature-catalog/severity-system/convergence-signals.md) - Semantic convergence signals
