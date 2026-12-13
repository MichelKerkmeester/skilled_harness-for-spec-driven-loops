---
title: State Format Reference
description: Live state packet hub for the deep-research loop.
trigger_phrases:
  - "research state format"
  - "research state packet hub"
  - "research file ownership model"
  - "research file protection rules"
  - "research packet location"
importance_tier: important
contextType: implementation
version: 1.14.11.0
---

# State Format Reference

Live state packet hub for deep-research files, mutability, and routed state references.

---

## 1. OVERVIEW

### Purpose

Summarize the live deep-research packet files, mutability rules, and focused state references without carrying every JSON shape inline.

### When to Use

Load this hub when navigating packet files, deciding file ownership, or choosing which detailed state reference to load next.

### Routed Details

- `state-jsonl.md` for config, iteration, event, lifecycle, graph, and blocked-stop records.
- `state-outputs.md` for strategy, iteration markdown, `research.md`, dashboard, and resource-map output.
- `state-reducer-registry.md` for reducer ownership, findings registry, validation, reconstruction, and file protection.

For iterative code review state, use `deep-review`. Review-mode state is not part of this skill's live state contract.

### Packet Summary

The deep-research loop persists continuity in packet files so each iteration can run with fresh context.

| File | Format | Purpose | Mutability |
|------|--------|---------|------------|
| `deep-research-config.json` | JSON | Loop parameters and lineage | Created at init, or on a fan-out run by `step_fanout_root_config` before any lineage spawns; afterwards only the workflow writes it, through the terminal status flip, an `--extend=N` rewrite and the derived expansive budget |
| `deep-research-state.jsonl` | JSONL | Append-only structured log | Append-only |
| `deep-research-state.index.json` | JSON | Advisory digest of the iteration records, checked at resume | Append-only, one entry per run through `state-log-index.cjs record` |
| `cost-budget-ledger/` | Directory | Cost and authorization frames of a run with `maxCostUsd` set | Append-only |
| `deep-research-strategy.md` | Markdown | Current research plan and next focus | Reducer-managed sections |
| `deep-research-findings-registry.json` / `findings-registry.json` | JSON | Reducer-owned findings and question state | Auto-generated |
| `deep-research-dashboard.md` | Markdown | Operator summary | Auto-generated |
| `iterations/iteration-NNN.md` | Markdown | Per-iteration narrative | Write-once |
| `deltas/iter-NNN.jsonl` | JSONL | Per-iteration structured delta | Write-once |
| `research.md` | Markdown | Final/progressive synthesis | Workflow-owned |
| `resource-map.md` | Markdown | Optional evidence-derived resource map | Workflow-owned |

The artifact directory is resolved by `resolveArtifactRoot(specFolder, 'research')` from `.skilled/skills/system-spec-kit/shared/review-research-paths.cjs`.

---

## 2. PACKET LOCATION

Root specs use:

```text
{spec_folder}/research/
```

Child-phase and sub-phase targets use flat-first behavior:

- first run with an empty local `research/` directory writes flat at `{spec_folder}/research/`;
- a `{basename(spec_folder)}-pt-NN` subfolder is allocated only when prior content already exists for a non-matching target;
- continuation runs reuse the existing matching packet.

This avoids an unnecessary `pt-01` wrapper on first runs.

**Example (first run on a child phase):** `.../026-graph.../019-system-hardening/001-initial-research/004-desc-regen/` writes to `004-desc-regen/research/` directly.

**Example (subsequent run with prior content for a different target):** `004-desc-regen/research/004-desc-regen-pt-02/` (pt-NN allocated as a sibling to the prior content).

### Frontier Node Store (expansive depth only)

`research/frontier-nodes.jsonl` is the node-status store for a run started with `--depth-mode=expansive`. A default run never creates it, nor the seed step's input `research/frontier-seed.json`, the JSON array of depth-1 sub-questions that `frontier-admit.cjs seed --input` reads. The workflow also writes `research/frontier-focus.txt`, the one-line focus it passes as `--focus-file` to `frontier-admit.cjs block` before each dispatch, and a default run never creates it. Rows are append-only and carry `{nodeId, parentId, depth, scope, question, status, reason, iteration, dedupeKey}`, plus an optional `budget` on an admitted row whose proposal named one. The last row for a node wins, so a status change is one more row rather than an edit. `runtime/scripts/frontier-admit.cjs` writes it for seed, admit and close, a writing reduce appends an `answered` close for each node it derives as answered while the store still holds it `open` or `active`, and `runtime/scripts/fanout-run.cjs` writes the starting store of each fan-out lineage dealt at least one node before the lineage spawns, unless the lineage already has one; a lineage dealt no node gets no store. Each expansive iteration also writes `research/frontier-graph-events.json`, the event file `step_frontier_graph_upsert` passes to `upsert.cjs` for the coverage graph, and a default run never creates it.

Statuses are `open`, `active`, `answered`, `blocked`, `exhausted`, `abstained` and `pruned`. A frontier question resolves when its node reaches a terminal status. The reducer mirrors that resolution into `findings-registry.json`, where the question carries a `frontierStatus` field holding one of `answered`, `blocked`, `exhausted`, `abstained` or `pruned`. It derives `resolvedAtIteration` from the node's `closedAtIteration` when no iteration evidence names one.

The reducer projects the store as `registry.frontier {nodes, stats, budget, activeNodeId}` (`activeNodeId` is the open or active node the next focus picks, or null), applies the depth budget so an unspent share rolls down to the next depth only, closes a spent band's open nodes as `exhausted` with reason `budget`, and adds a `## 6B. FRONTIER` dashboard section. Budget closes stay in the projection and are recomputed on every reduce, because an extension or a band roll-down can reopen them, so the store never carries them.

---

## 3. OWNERSHIP MODEL

| Owner | Writes |
|-------|--------|
| Agent iteration | `iterations/iteration-NNN.md`, JSONL iteration/event append, optional progressive synthesis contribution |
| Workflow reducer | strategy machine-owned sections, findings registry, dashboard |
| Workflow synthesis | `research.md`, lifecycle snapshots |
| Spec anchoring protocol | bounded `spec.md` seed/context/fenced findings block |

The reducer is the source of truth for derived state. Manual edits to reducer-owned outputs are overwritten on the next refresh.

---

## 4. FILE PROTECTION

| Protection | Meaning |
|------------|---------|
| `immutable` | Created once; no agent or reducer modifies it after init (the config still takes the workflow's own writes: the terminal status flip, an `--extend=N` rewrite, the derived expansive budget and a fan-out rerun's `step_fanout_root_config`) |
| `append-only` | New JSONL records may be appended; existing records are not rewritten |
| `write-once` | Each iteration artifact is created once |
| `mutable` | Workflow may update the file under defined ownership rules |
| `auto-generated` | Reducer/workflow regenerates the full file |

The config file carries the protection map; details live in `state-reducer-registry.md`.

---

## 5. ROUTED REFERENCES

| Resource | Use When |
|----------|----------|
| `state-jsonl.md` | Need the JSONL config, iteration, event, lineage, graph, or blocked-stop schemas |
| `state-outputs.md` | Need markdown output structure for strategy, iterations, dashboard, research synthesis, or resource map |
| `state-reducer-registry.md` | Need reducer ownership, registry schema, validation, fault tolerance, or reconstruction |
| `../convergence/convergence.md` | Need STOP contract and legal-stop semantics |
| `../protocol/spec-check-protocol.md` | Need bounded `spec.md` anchoring and generated-fence write-back |

---

## 6. NON-GOALS

- Do not document `deep-review` state here; route to the sibling skill.
- Do not treat legacy aliases as write targets. The workflow reads legacy aliases only for migration windows and writes canonical `deep-research-*` names.
- Do not manually edit reducer-owned dashboard or registry files.

---

## 7. LEDGER VOCABULARY AND PROJECTION CEILING

### Registered vocabulary

The canonical dotted stems for this mode live in `.skilled/skills/system-deep-loop/runtime/lib/deep-research-ledger-schema/deep-research-ledger-types.ts`:

- `DeepResearchEventStems` — the registered stems the ledger accepts.
- `DEEP_RESEARCH_STEM_PRODUCERS` — one entry per stem recording whether a mechanical producer emits it today (`spoken`, with the producer files) or why nothing does (`reserved`).

`.skilled/skills/system-deep-loop/runtime/scripts/check-ledger-stem-producers.cjs` scans the workflow assets and runtime scripts and fails (exit 2) when a registered stem has no producer, a spoken stem has no emitter, or a reserved stem is emitted anyway.

### Which file is authoritative

`deep-research-state.jsonl` is authoritative while the mode's authority record (`authority-deep-research.json`, state `legacy_authoritative`) names the legacy writer. Once the record moves to `new_authoritative_reversible` or `new_authoritative_final` with `selectedWriter: "dark"`, the ledger is authoritative and the append gateway refreshes this file as a projection after each append.

### What a projection refresh can reproduce

The projection folds only registered stems, and its `run_initialized` arm rebuilds a thin config row: `type`, `topic`, `maxIterations`, `generation`, `timestamp`. A pre-flip config row written by the workflow carries more — `convergenceThreshold`, `minIterations`, `minIdeaObservations`, `antiConvergence`, `sessionId`, `executor`, `specFolder`, `createdAt` — and a refresh cannot rebuild those keys.

Because losing them silently would look like a complete projection, a replace that would drop keys from an existing `type: "config"` first row is refused with `ATTRIBUTION_COLLAPSE` (invariant `no-attribution-loss-on-replace`) before any bytes are written. An operator who hits it either migrates the attribution into a registered `deep_research.run_initialized` payload or moves the legacy file aside to accept the loss deliberately.

---

## 8. RUN EVIDENCE FILES

These files and fields record what a run spent and what it left half done, rather than what it knows. None of them is a state source: each is read as evidence and never replayed into the packet.

### Digest Index (`deep-research-state.index.json`)

`runtime/scripts/state-log-index.cjs record` appends one entry per run after that iteration passes its post-dispatch check. The index sits beside the log it describes and is named after it, so a lineage whose log is not the default research name still gets its own index.

```json
{
  "version": 1,
  "entries": [{ "run": 3, "recordDigest": "<64 hex characters>", "lineCount": 412 }]
}
```

`recordDigest` is the sha256 of the run's latest iteration record in canonical JSON, so a record a later write reordered or reindented still matches. `lineCount` is the state log's line count when the entry was written. A redispatch that records the same run again replaces its earlier entry, and the file keeps the newest 500 entries, because resume compares recent runs rather than every generation a long-lived packet ever appended. A record that cannot be written prints a note and exits 0, so the index can never fail an iteration.

`state-log-index.cjs check` runs in the resume branch of session classification and reports one of five results.

| Result | Meaning | Resume |
|--------|---------|--------|
| `ok` | Every indexed run still matches its record | Continue |
| `truncated` | An indexed run has no iteration record, or its record changed while the log lost lines | Session is `invalid-state` |
| `edited` | An indexed run's record changed and the log is no shorter | Session is `invalid-state` |
| `index_missing` | No index sits beside the log | Note, then continue |
| `index_unreadable` | The index is not JSON, has no `entries` array, or holds an entry that is not `{ run, recordDigest, lineCount }` | Note, then continue |

Only indexed runs are compared, so rows a later run appended are not a divergence. A divergence names the first run that diverged. The index is advisory in one more way: nothing rebuilds a projection, a count or a stop from it, and the ledger stays the only source a projection is replayed from.

### Cost Budget Ledger (`cost-budget-ledger/`)

A run with `maxCostUsd` set keeps its budget ledger under `{artifact_dir}/cost-budget-ledger/`, and a run without the cap never creates the directory. It holds the append-only budget frames and the authorization audit frames that `runtime/lib/deep-loop/run-cost-budget.ts` replays through `HierarchicalBudgetAuthority`, so spend, reservations and the anomaly that blocks an overrun survive a crash. A reopened run keeps the cap its ledger was opened with and refuses a different one, naming both values, because a cap change would reinterpret frames that already settled. Delete the directory and the run loses its spend history, not its findings.

### Dispatch Receipt Facts

Every single-executor dispatch writes `dispatch-<dispatch id>.intent.json` before the spawn and `dispatch-<dispatch id>.completion.json` after it, under `{packet_dir}/dispatch-receipts/`. A retry first archives the earlier pair as `dispatch-<id>.attempt-<n>.intent.json` and `.completion.json`, so a failed attempt keeps the record of its exit.

Both facts carry the retry lineage.

| Fact | Value |
|------|-------|
| `attempt` | `1` on the first dispatch of an iteration, and one more than the attempt it archived on a retry. It is read from the receipts on disk, so it survives a crash between dispatch and completion. |
| `retryOf` | The archived intent receipt of the attempt before this one, `dispatch-<id>.attempt-<n>.intent.json`, or null on the first dispatch. |

A research dispatch also carries `focusDigest` in its INTENT facts: the sha256 of the trimmed text of the `--focus-file` the workflow wrote, which is `{artifact_dir}/dispatch-focus.txt`. It is a digest, never the focus text, and a review dispatch through the same script carries none.

### Synthesis Write Inventory

`deep_research.synthesis_complete` and `deep_research.synthesis_incomplete` take an optional `writes` object, built at closeout from those receipts rather than from any log row. It holds `completed` and `uncertain`, the same two keys the loop's own `status` prints at a stop.

`completed` holds a dispatch whose intent has a completion that exited 0. `uncertain` holds a dispatch whose intent has no completion, or one whose completion recorded a signal or a non-zero exit under a write-capable sandbox. A dispatch that ran under a read-only sandbox appears in neither list, because it could not write. The field is optional in the schema, so a ledger written before it existed still replays.
