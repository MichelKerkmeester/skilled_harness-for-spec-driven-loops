---
title: "runtime/: COVERAGE GRAPH"
description: "Feature catalog for the COVERAGE GRAPH category of the runtime skill."
version: 1.4.2.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "coverage graph db"
  - "coverage-graph-db.ts"
  - "initialize coverage graph"
  - "sqlite namespace scoping"
  - "node edge crud graph"
  - "coverage graph query"
  - "coverage-graph-query.ts"
  - "query coverage gaps"
  - "provenance chain lookup"
  - "hot-node read model"
  - "coverage graph signals"
  - "coverage-graph-signals.ts"
  - "compute convergence signals"
  - "node centrality momentum"
  - "research review graph signals"
  - "observation-threshold guard"
  - "observation-threshold-guard"
  - "observation-threshold guard runtime"
  - "coverage graph observation-threshold guard"
  - "coverage-graph time decay"
  - "coverage-graph-time-decay"
  - "coverage-graph time decay runtime"
  - "coverage graph coverage-graph time decay"
  - "coverage-graph fuzzy merge"
  - "coverage-graph-fuzzy-merge"
  - "coverage-graph fuzzy merge runtime"
  - "coverage graph coverage-graph fuzzy merge"
  - "source quality class"
  - "quality_class"
  - "source diversity quality"
  - "source node quality class"
---

# runtime/: COVERAGE GRAPH

These entries cover the session-scoped SQLite graph store, graph read models, convergence signals, snapshots, and momentum.

## Coverage graph DB

Owns the SQLite schema, namespace scoping, node and edge mutations, snapshots, and connection lifecycle.

This feature belongs to the coverage graph group and is catalogued as F011 in the `runtime/` inventory.

### How It Works

Schema v2, node and edge CRUD, snapshots, stats, composite namespace keys, and DB lifecycle.

Each fan-out CLI lineage keeps its coverage graph in `graph-db/` inside its own directory: `fanout-run.cjs` exports `DEEP_LOOP_COVERAGE_DB_DIR` to it, so the graph steps stay inside the lineage write surface instead of the shared runtime database.

The implementation is source-backed and covered by runtime-owned tests under `.skilled/skills/system-deep-loop/runtime/tests/`. Treat this as shipped behavior, not a roadmap claim.

### Implementation

| File | Layer | Role |
|---|---|---|
| `lib/coverage-graph/coverage-graph-db.ts` | Runtime | Schema v2, node and edge CRUD, snapshots, stats, composite namespace keys, and DB lifecycle. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `tests/lifecycle/db-open-close.vitest.ts` | Automated test | Primary regression coverage for Coverage graph DB. |
| `tests/integration/upsert-script.vitest.ts` | Integration | Storage behavior through public script. |
| `tests/integration/review-depth-graph.vitest.ts` | Integration | Review graph fixture coverage. |

### Related

- Primary sources: `lib/coverage-graph/coverage-graph-db.ts`, `tests/lifecycle/db-open-close.vitest.ts`
- [Coverage graph query](#coverage-graph-query)

## Coverage graph query

Builds coverage-gap, contradiction, provenance-chain, unverified-claim, and hot-node read models.

This feature belongs to the coverage graph group and is catalogued as F012 in the `runtime/` inventory.

### How It Works

Session-scoped query helpers for research and review coverage graph reads.

The implementation is source-backed and covered by runtime-owned tests under `.skilled/skills/system-deep-loop/runtime/tests/`. Treat this as shipped behavior, not a roadmap claim.

### Implementation

| File | Layer | Role |
|---|---|---|
| `lib/coverage-graph/coverage-graph-query.ts` | Runtime | Session-scoped query helpers for research and review coverage graph reads. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `tests/integration/query-script.vitest.ts` | Automated test | Primary regression coverage for Coverage graph query. |

### Related

- Primary sources: `lib/coverage-graph/coverage-graph-query.ts`, `tests/integration/query-script.vitest.ts`
- [Coverage graph DB](#coverage-graph-db)
- [Coverage graph signals](#coverage-graph-signals)

## Coverage graph signals

Computes convergence signals, node centrality signals, snapshots, and momentum for research and review graphs.

This feature belongs to the coverage graph group and is catalogued as F013 in the `runtime/` inventory.

### How It Works

Node degree/depth, research signals, review signals, snapshots, and momentum.

The implementation is source-backed and covered by runtime-owned tests under `.skilled/skills/system-deep-loop/runtime/tests/`. Treat this as shipped behavior, not a roadmap claim.

### Implementation

| File | Layer | Role |
|---|---|---|
| `lib/coverage-graph/coverage-graph-signals.ts` | Runtime | Node degree/depth, research signals, review signals, snapshots, and momentum. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `tests/integration/convergence-script.vitest.ts` | Automated test | Primary regression coverage for Coverage graph signals. |
| `tests/integration/status-script.vitest.ts` | Integration | Status signal coverage. |
| `tests/integration/review-depth-convergence.vitest.ts` | Integration | Review-depth convergence fixture coverage. |

### Related

- Primary sources: `lib/coverage-graph/coverage-graph-signals.ts`, `tests/integration/convergence-script.vitest.ts`
- [Coverage graph query](#coverage-graph-query)

## Observation-threshold guard

Adds a default-off minimum-observations guard that blocks stop or promotion decisions until leading evidence repeats enough times.

This feature belongs to the coverage graph group and is catalogued as F039 in the `runtime/` inventory.

### How It Works

`convergence.cjs` reads `minObservations` from argv/config/env, `coverage-graph-signals.ts` exposes observation signals, and sub-threshold leading findings are flagged as blockers without changing default parity.

The implementation is source-backed and covered by runtime-owned tests under `.skilled/skills/system-deep-loop/runtime/tests/`. Treat this as shipped behavior, not a roadmap claim.

### Implementation

| File | Layer | Role |
|---|---|---|
| `lib/coverage-graph/coverage-graph-signals.ts` | Runtime | observation-threshold guard. |
| `scripts/convergence.cjs` | Runtime | observation-threshold guard. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `tests/integration/convergence-script.vitest.ts` | Automated test | Primary regression coverage for Observation-threshold guard. |
| `tests/unit/convergence-score-delta.vitest.ts` | Automated test | Primary regression coverage for Observation-threshold guard. |
| `tests/unit/coverage-graph-signals.vitest.ts` | Automated test | Primary regression coverage for Observation-threshold guard. |

### Related

- Primary sources: `lib/coverage-graph/coverage-graph-signals.ts`, `scripts/convergence.cjs`, `tests/integration/convergence-script.vitest.ts`, `tests/unit/convergence-score-delta.vitest.ts`, `tests/unit/coverage-graph-signals.vitest.ts`
- [coverage graph](feature-catalog-coverage-graph.md) — Coverage graph category

## Coverage-graph time decay

Adds optional time-decay weighting to coverage-graph signal ranking while preserving raw historical coverage counts.

This feature belongs to the coverage graph group and is catalogued as F040 in the `runtime/` inventory.

### How It Works

`timeDecayWeight()` applies half-life decay when `decayDays` is enabled and returns full weight when disabled; signal ranking multiplies edge weight by the decay result without mutating stored graph counts.

The implementation is source-backed and covered by runtime-owned tests under `.skilled/skills/system-deep-loop/runtime/tests/`. Treat this as shipped behavior, not a roadmap claim.

### Implementation

| File | Layer | Role |
|---|---|---|
| `lib/coverage-graph/coverage-graph-signals.ts` | Runtime | coverage-graph time decay. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `tests/unit/coverage-graph-signals.vitest.ts` | Automated test | Primary regression coverage for Coverage-graph time decay. |

### Related

- Primary sources: `lib/coverage-graph/coverage-graph-signals.ts`, `tests/unit/coverage-graph-signals.vitest.ts`
- [coverage graph](feature-catalog-coverage-graph.md) — Coverage graph category

## Coverage-graph fuzzy merge

Adds deterministic fuzzy-merge query helpers for near-duplicate coverage nodes without mutating graph rows.

This feature belongs to the coverage graph group and is catalogued as F041 in the `runtime/` inventory.

### How It Works

`findSimilarNodes()` compares names inside one namespace and category, while `findConsolidationCandidates()` returns candidate clusters and leftovers; callers decide whether to merge results.

The implementation is source-backed and covered by runtime-owned tests under `.skilled/skills/system-deep-loop/runtime/tests/`. Treat this as shipped behavior, not a roadmap claim.

### Implementation

| File | Layer | Role |
|---|---|---|
| `lib/coverage-graph/coverage-graph-query.ts` | Runtime | coverage-graph fuzzy merge. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `tests/unit/coverage-graph-query.vitest.ts` | Automated test | Primary regression coverage for Coverage-graph fuzzy merge. |

### Related

- Primary sources: `lib/coverage-graph/coverage-graph-query.ts`, `tests/unit/coverage-graph-query.vitest.ts`
- [coverage graph](feature-catalog-coverage-graph.md) — Coverage graph category

## Source quality class

**Source quality class (quality_class)**

Research SOURCE nodes carry a quality_class derived at the graph upsert from where the source lives, and the source-diversity signal reads that derived value.

The graph upsert sets `quality_class` on each research SOURCE node from where the source lives. A `quality_class` the leaf supplies is overwritten, so a leaf cannot raise source diversity by naming a class. The source-diversity signal reads the derived value.

### How It Works

#### Derivation

`runtime/scripts/upsert.cjs` `deriveSourceQualityClass` derives the class from the source `path`, then `name`, then `label`, then `id`, and writes it on research SOURCE nodes. `classifySourceLocation` classifies each field in turn, and the first field that names a real location decides the class. A free-text field, such as a name with spaces, classifies as `unclassified` and falls through to the next field. The derived value replaces any leaf-supplied `quality_class`.

Only a `.jsonl` path, or a `.json` path whose file name mentions a ledger, is `ledger-state`. A `.ts`, `.cjs` or doc file whose name mentions a ledger keeps its code, spec or doc class, so citing a ledger schema or a ledger script does not add a ledger source kind.

#### Closed Vocabulary

`runtime/lib/coverage-graph/coverage-graph-query.ts` exports the frozen `SOURCE_QUALITY_CLASS` vocabulary: `repo-code`, `repo-test`, `repo-spec`, `skill-doc`, `ledger-state`, `external-doc`, `external-other` and `unclassified`.

#### Diversity Signal

The source-diversity signal counts the distinct derived classes a question's cited sources reach, not a value the leaf wrote. It skips `unclassified`, which names no location, so an unclassified source adds no source kind and does not raise the count. The stored class on each source is unchanged.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/runtime/scripts/upsert.cjs` | Script | Derives and writes `quality_class` in the node loop for research SOURCE nodes. |
| `.skilled/skills/system-deep-loop/runtime/lib/coverage-graph/coverage-graph-query.ts` | Shared | Exports the closed `SOURCE_QUALITY_CLASS` vocabulary and the safe metadata keys. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/runtime/tests/integration/upsert-script.vitest.ts` | Vitest | Derivation and strip cases. |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/deep-research-graph-upsert.vitest.ts` | Vitest | A leaf-supplied value does not survive the research upsert path. |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/coverage-graph-signals.vitest.ts` | Vitest | Fixtures seeded through `upsert` whose source names derive distinct classes. |
| `.skilled/skills/system-deep-loop/runtime/tests/integration/convergence-script.vitest.ts` | Vitest | An unclassified source is not counted as a distinct source kind. |
| `.skilled/skills/system-deep-loop/runtime/manual-testing-playbook/coverage-graph/source-quality-class-derivation.md` | Manual playbook | DLR-061: derived `quality_class` on research SOURCE nodes. |

### Related

- [Coverage graph signals](#coverage-graph-signals)
- [Coverage graph query](#coverage-graph-query)
