---
title: "Findings registry"
description: "Holds the reducer-owned view of active, resolved, repeated, and blocked findings."
trigger_phrases:
  - "findings registry"
  - "deep-review-findings-registry.json"
  - "reducer-owned findings"
  - "active resolved findings"
  - "fail-closed reducer"
version: 1.11.1.0
---

# Findings registry

## 1. OVERVIEW

Holds the reducer-owned view of active, resolved, repeated, and blocked findings.

`deep-review-findings-registry.json` is the reduced state surface for the loop. It condenses raw iteration history into the totals and lists that convergence, dashboards, and synthesis read directly.

The registry also carries the `evidenceIntegrity` block, which reports what the per-iteration evidence sidecars can still prove: the citations whose quote or bytes no longer hold, each finding's oracle kind and trust tier, and the iterations that declared benchmark gold or private data.

---

## 2. HOW IT WORKS

The findings registry is machine-owned and regenerated after every iteration and lifecycle transition. It stores open and resolved findings, dimension coverage, severity totals, open and resolved counts, convergence score, blocked-stop history, graph convergence fields, repeated or severity-changed findings, corruption warnings, and the `evidenceIntegrity` block built from every `evidence/iter-NNN.json` sidecar.

The reducer contract is fail-closed by default. Malformed JSONL or missing machine-owned strategy anchors are treated as reducer failures unless an explicit escape hatch is used. That makes the registry both a summary artifact and a guardrail surface that can stop the loop from trusting broken packet state.

### The Evidence Block

`evidenceIntegrity` is added only when at least one sidecar exists; a run with no sidecar keeps the registry shape it had before evidence capture. It holds the `findings`, `citations` and `contaminatedIterations` lists, plus `malformed` when a sidecar failed to parse.

`findings` lists one `{findingId, iteration, oracleKind, trustTier}` row per finding a sidecar recorded, ordered `strong`, `medium`, `weak`, `unrated`, then by iteration and finding id. A finding row that declares no oracle kind reads `unspecified`, and a tier outside those four values reads `unrated`; neither row is rewritten. Capture caps the tier it derives at `medium`; the reducer raises a finding to `strong` only when the latest `claim_adjudication` row for its `findingId` carries `verifierRelation: cross-executor` and `checkStatus: confirmed`, because that check is written after capture ran. A same-model check leaves the sidecar's tier as written.

`citations` lists `{iteration, findingId, ref, status}` for the citations that no longer hold: `quote_not_found` when the leaf's quote never matched the cited lines, and `drifted` when the excerpt hash no longer matches the bytes on disk. Every sidecar is re-checked, including the last iteration's, because verify only reads the sidecars below the iteration it accepts. A citation that already reads `quote_not_found` lists once, never again as drift.

`contaminatedIterations` lists `{iteration, benchmarkGold, privateData, note?}` for each sidecar whose `evidenceUse` declared either flag. Only an explicit `true` is a declaration, so a missing field and a `false` read the same.

### The Sidecar And Snapshots

`{artifact_dir}/evidence/iter-NNN.json` is written by the capture step after `post_dispatch_validate` passes, one file per accepted iteration. It holds the citation hashes and statuses, the seal over the narrative and delta, the read coverage, the finding oracle kinds and tiers, and the evidence-use declaration. The registry reads it and never writes it.

A URL citation binds to a page copy the leaf leaves under `{artifact_dir}/source-snapshots/iter-NNN/`. The capture step truncates the copy at 256 KB, redacts it, rewrites the file in place and hashes the rewritten bytes, so the sidecar carries only the relative path and the hash and never the page text. A URL citation with no readable snapshot records `unverifiable` and contributes no registry row.

---

## 3. SOURCE FILES

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/runtime/scripts/reduce-state.cjs` | Reducer | Builds `evidenceIntegrity`, orders the findings by tier and raises a confirmed cross-executor finding to `strong`. |
| `.skilled/skills/system-deep-loop/runtime/scripts/record-iteration-evidence.cjs` | Capture step | Writes `evidence/iter-NNN.json`, hashes each citation and rewrites a web snapshot before hashing it. |
| `.skilled/commands/deep/assets/deep-review.yaml` | Command workflow | Runs the capture step after post-dispatch validation accepts an iteration. |
| `references/state/state-format.md` | Schema | Defines the registry schema, blocked-stop history, graph fields, and fail-closed semantics. |
| `references/protocol/loop-protocol.md` | Protocol | Defines reducer refresh inputs, outputs, and metrics consumed during the loop. |
| `SKILL.md` | Skill contract | Declares canonical reducer inputs, outputs, and metric names. |
| `assets/review-mode-contract.yaml` | Contract | Declares reducer IO and output surfaces that stay aligned with the registry. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/runtime/tests/unit/deep-review-state-reducer.vitest.ts` | Vitest | The tier order, the cross-executor `strong` raise, the citation re-check and the contamination list. |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/record-iteration-evidence.vitest.ts` | Vitest | The sidecar fields, the snapshot redaction and hash, and a tier capped at `medium`. |
| `manual-testing-playbook/convergence-and-recovery/blocked-stop-reducer-surfacing.md` | Manual playbook | Verifies blocked-stop history reaches reducer-owned state. |
| `manual-testing-playbook/convergence-and-recovery/fail-closed-reducer.md` | Manual playbook | Exercises fail-closed reducer behavior. |
| `manual-testing-playbook/synthesis-save-and-guardrails/finding-deduplication-and-registry.md` | Manual playbook | Verifies registry alignment with synthesis-time deduplication. |

---

## 4. SOURCE METADATA

- Group: State management
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `state-management/findings-registry.md`
- Primary sources: `references/state/state-format.md`, `references/protocol/loop-protocol.md`, `SKILL.md`, `assets/review-mode-contract.yaml`, `.skilled/skills/system-deep-loop/runtime/scripts/reduce-state.cjs`, `.skilled/skills/system-deep-loop/runtime/scripts/record-iteration-evidence.cjs`
Related references:
- [config-management.md](../../feature-catalog/state-management/config-management.md) — Config management
- [dashboard.md](dashboard.md) — Dashboard
