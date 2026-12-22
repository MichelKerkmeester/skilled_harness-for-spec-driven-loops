---
title: "Strict validation add-ons: continuity freshness and evidence markers"
description: "Extends `validate.sh --strict` with strict-only checks for continuity freshness, evidence state and generated metadata, next to a standalone evidence-marker audit."
trigger_phrases:
  - "strict validation add-ons"
  - "continuity-freshness"
  - "evidence-marker lint"
  - "bracket-depth audit"
version: 1.6.2.0
---

# Strict validation add-ons: continuity freshness and evidence markers

## 1. OVERVIEW

`validate.sh --strict` runs four rules that a default run leaves out. They check whether a completion claim, a verified row or a generated metadata file still matches the packet as it is now.

A standalone audit script sits next to them. It finds malformed `[EVIDENCE:...]` markers and can repair those that close with `)`. It is not part of the strict run.

---

## 2. HOW IT WORKS

The four rules carry `strict_only` in `runtime/cli/lib/validator-registry.json`.

1. `CONTINUITY_FRESHNESS` compares a completion claim with the fingerprint stored in `implementation-summary.md` and with the packet's uncommitted changes. A packet without a completion claim gets a timestamp check, which warns when `_memory.continuity.last_updated_at` lags `derived.last_save_at` in `graph-metadata.json` by more than 10 minutes. The rule is off until `SPECKIT_COMPLETION_FRESHNESS` is set. A stale claim is a warning, or an error with `SPECKIT_COMPLETION_FRESHNESS_ENFORCE`.
2. `EVIDENCE_STATE_FINGERPRINT` warns when a finished task or a `Met` acceptance row was verified at a commit that a Watch Set path has since moved past, or when the row's text no longer matches its recorded digest. It is on by default and `SPECKIT_EVIDENCE_STATE_FINGERPRINT=0` turns it off.
3. `GENERATED_METADATA_INTEGRITY` checks `description.json` and `graph-metadata.json` against their schemas, path prefixes and status values. A violation is an error, or a non-blocking report with `SPECKIT_GENERATED_METADATA_GRANDFATHER`. A complete status that the completion evidence does not support is only reported until `SPECKIT_STATUS_COMPLETION_CONSISTENCY_GATE` is set.
4. `GENERATED_METADATA_DRIFT` derives the description and causal summary again and compares them with the stored ones. Drift is an error while `SPECKIT_GENERATED_METADATA_DRIFT_GATE` is on, which is the default.

The audit script is `runtime/cli/validation/evidence-marker-audit.ts`. It counts bracket depth, so parentheses inside the evidence text do not raise a false finding. It reports markers that close with `)` and markers that never close, and a plain report run exits 1 when it finds one. With `--json` only a marker that never closes exits 1. `--rewrap` turns a wrong closing `)` into `]`. Markers that never close stay a manual fix.

---

## 3. SOURCE FILES

### Implementation

| File | Layer | Role |
|------|-------|------|
| `runtime/cli/spec/validate.sh` | Orchestrator | Entry point that passes `--strict` to the compiled validator |
| `runtime/cli/lib/validator-registry.json` | Registry | Marks the four rules `strict_only` |
| `runtime/cli/validation/continuity-freshness.ts` | Validation rule | Checks a completion claim or, without one, the continuity timestamp |
| `runtime/cli/validation/evidence-state-fingerprint.ts` | Validation rule | Checks verified rows against the Watch Set paths |
| `runtime/cli/validation/generated-metadata-integrity.ts` | Validation rule | Checks generated metadata against schemas and invariants |
| `runtime/cli/validation/generated-metadata-drift.ts` | Validation rule | Compares stored synopsis fields with a fresh derivation |
| `runtime/cli/validation/evidence-marker-audit.ts` | Script | Audits and repairs malformed evidence markers, run by hand |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `runtime/cli/tests/continuity-freshness.vitest.ts` | Automated test | Continuity timestamp warning behavior |
| `runtime/tests/continuity-freshness.vitest.ts` | Automated test | Completion claim, enforce and opt-in behavior |
| `runtime/cli/tests/evidence-state-fingerprint.vitest.ts` | Automated test | Verified row and Watch Set behavior |
| `runtime/cli/tests/generated-metadata-drift.vitest.ts` | Automated test | Synopsis drift behavior |
| `runtime/cli/tests/evidence-marker-audit.vitest.ts` | Automated test | Bracket-depth audit behavior |

---

## 4. SOURCE METADATA
- Group: Tooling And Scripts
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `tooling-and-scripts/strict-validation-addons-continuity-freshness-and-evidence-markers.md`
Related references:
- [research-metadata-backfill.md](../../feature-catalog/tooling-and-scripts/research-metadata-backfill.md) — Research metadata backfill
