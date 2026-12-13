---
title: "deep-loop runtime library"
description: "Core executor, state, evidence and lifecycle helpers for deep-loop runtime execution."
trigger_phrases:
  - "deep-loop runtime library"
  - "deep-loop core helpers"
---

# Deep Loop Runtime Library

---

## 1. OVERVIEW

This folder contains the core helpers shared by deep-loop runtime modes. It owns executor configuration and audit, prompt rendering, atomic state and JSONL repair, loop locking, evidence validation, artifact roots, lifecycle values, permissions checks and pivot coordination.

The public surface is composed from the files listed below. The `continuity-identity/` child supplies the identity boundary used by continuity-aware runtime paths.

---

## 2. DIRECTORY TREE

```text
deep-loop/
└── continuity-identity/
```

---

## 3. FILES

| File | Responsibility |
|---|---|
| `artifact-root.cjs` | Resolves the canonical artifact topology root. |
| `atomic-state.ts` | Writes state atomically across the runtime state boundary. |
| `bayesian-scorer.ts` | Computes a Laplace-smoothed success score and checks it against the demotion threshold. It has no production caller and is exercised only by its unit test. |
| `continuity-thread.cjs` | Reads and writes continuity-thread compatibility data. |
| `divergent-pivot.ts` | Coordinates divergent-pivot transaction and quorum behavior. |
| `divergent-pivot-io.ts` | Holds the mode-neutral JSON, JSONL, text and candidate helpers the research and review pivot input builders share. |
| `evidence-contract.ts` | Validates dispatch-boundary evidence metadata. |
| `executor-audit.ts` | Records executor provenance and dispatch failure evidence. |
| `executor-config.ts` | Parses executor configuration, kinds and sandbox mappings. |
| `fallback-router.ts` | Routes execution to the configured fallback executor. |
| `fanout-effect-dispatch.ts` | Routes each fan-out executor spawn through the effect gateway, recording an intent before the subprocess runs and a confirmation after. A resumed lineage gets a fresh `:redispatch-<n>` effect id, so it never collides with the first dispatch. |
| `finding-identity.cjs` | Groups findings into identities and cross-lineage clusters. `groupFindingIdentities` joins findings on one file whose stopword-stripped titles overlap at 0.5 or more into one keyed identity, so a defect several lineages filed under their own ids counts once. `groupFindingClusters` joins rows carrying one finding key as that merged finding, and any other pair when its 5-character-or-longer content tokens overlap at 0.15 or more and both cite one shared normalized anchor, transitively, under an `fcl-` key that ignores arrival order. A cross-lineage pair meeting only one of those signals returns as a synthesis candidate, the first 50 by overlap. |
| `fs-durability.ts` | Holds `fsyncPath` and `makeTempPath` for the atomic writers in `atomic-state.ts` and `jsonl-repair.ts`. `loop-lock.ts` keeps its own copies because it also loads under native type stripping. |
| `iteration-findings.cjs` | Extracts Markdown findings from iteration files so iteration verification and registry rebuild count the same entries. |
| `jsonl-repair.ts` | Repairs recoverable trailing corruption in state logs. |
| `lifecycle-taxonomy.cjs` | Defines terminal lifecycle and session outcome values. |
| `lineage-timestamp-window.ts` | Checks timestamp windows for lineage records. |
| `loop-lock.ts` | Acquires, heartbeats, reclaims and releases the single-writer loop lock. |
| `observability-events.cjs` | Creates runtime observability event records. |
| `permissions-gate.ts` | Matches permission scopes at the runtime gate. |
| `pivot-candidates.ts` | Builds and evaluates divergent-pivot candidates. |
| `post-dispatch-validate.ts` | Validates iteration markdown, JSONL and delta outputs. |
| `prompt-pack.ts` | Renders prompts and checks required variables. `applyPromptBudget` applies an optional byte budget to one named section: it drops whole lines from the end of each variable in the caller's cut order, never a line that starts with a must-keep marker, until the section with its report line fits or nothing cuttable is left, then ends the section with one `[prompt budget]` report line naming the bytes before and after and the line count and variables it cut. |
| `receipt-crypto.ts` | Derives, signs and verifies receipt keys and signatures. |
| `runtime-capabilities.cjs` | Resolves the parameterized runtime capability matrix. |
| `run-cost-budget.ts` | Bounds one research run by a USD cap, opening its ledger under the artifact directory. `openRunBudget` creates the root once and refuses a reopen whose cap differs, and only cost binds because tokens, iterations and wall time carry limits above any real run. `admitIteration` first settles every reservation an earlier iteration left open, from that iteration's live and rotated `.out` logs, then admits with an estimate equal to the whole remaining cost, denying with `maxCostReached` at zero and with `costUnknown` when an earlier settle could not tell spend from nothing. `settleIteration` treats a null or 0 cost as unknown, never as free spend. |
| `secret-redaction.cjs` | Holds the one pattern table the runtime masks stored text with. A row keeps its class name, its tier and the pattern source and flags rather than a compiled `RegExp`, so each caller compiles its own copy and no shared `lastIndex` carries between them. The credential tier masks wherever text is stored and the identity tier covers URLs, email addresses, JSON id fields, provider ids and id tokens where a log keeps them, so a research narrative keeps the links its claims rest on, and every mask reads `[redacted:<class>]` and leaves already-masked text byte-identical. `redactSecrets` applies the credential tier to one string, `redactJsonStrings` copies a JSON-shaped value with every string inside it masked, and `hasSecret` reports whether a string carries any credential shape on non-global copies. `redactProviderIdentity` and `credentialPatterns` have no production caller and are exercised only by their unit test. |
| `sleep.ts` | Provides `abortableSleep`, an async sleep that waits in 200 ms chunks and rejects with the abort reason once a signal fires, plus `composeAbortSignals`. |
| `write-containment.ts` | Detects runtime writes outside the allowed boundary and reports them. Preserve is the default remedy, so the working tree is left as the lane left it. Restoring is opt-in and targets the pre-dispatch baseline, never HEAD. A path already dirty at the baseline that changes again is reported as contested, and appended to the caller's state log as a `containment_contested` event, with no quarantine copy or revert, because the tree cannot say who wrote it. An artifact dir outside the git worktree is refused by the pre-dispatch snapshot, before any lane is spawned. With no worktree at all both checks are a no-op. |

---

## 4. PUBLIC SURFACE

| Surface | Entry |
|---|---|
| Core runtime helpers | The direct files listed in the FILES table |
| Continuity identity | [`continuity-identity/README.md`](continuity-identity/README.md) |
| Domain library map | [`../README.md`](../README.md) |

Consumers should import the helper that owns the contract they need. There is no single deep-loop barrel that hides lock, evidence, executor and artifact ownership.

---

## 5. SPINE ROLE

This module is the coordination core beneath the runtime event spine. It prepares execution, protects write and lock boundaries, records evidence, repairs recoverable state and supplies the lifecycle and continuity signals consumed by reducers, recovery adapters and mode workflows.

---

## 6. VALIDATION

```bash
.skilled/skills/system-spec-kit/node_modules/.bin/tsc --noEmit -p .skilled/skills/system-deep-loop/runtime/tsconfig.json
```

---

## 7. RELATED

- [Runtime library map](../README.md)
- [Runtime overview](../../README.md)
- [Runtime unit tests](../../tests/unit/README.md)
- [Continuity identity](continuity-identity/README.md)
