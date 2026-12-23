---
title: "Freshness Library: Advisor Cache And Trust State"
description: "Freshness, cache invalidation, SQLite integrity and trust-state helpers for skill-advisor generated data."
trigger_phrases:
  - "advisor freshness"
  - "trust state"
  - "cache invalidation"
---

# Freshness Library: Advisor Cache And Trust State

---

## 1. OVERVIEW

`lib/freshness/` evaluates whether generated advisor data can be trusted. It manages cache invalidation, generation metadata, SQLite integrity checks and trust-state values.

Current state:

- Encodes trust-state values and helpers.
- Checks cache invalidation and SQLite integrity signals.

---

## 2. DIRECTORY TREE

```text
freshness/
+-- cache-invalidation.ts   # Cache invalidation checks
+-- generation.ts           # Generation freshness metadata
+-- sqlite-integrity.ts     # SQLite integrity checks
+-- trust-state-values.ts   # Trust-state constants
+-- trust-state.ts          # Trust-state evaluation
`-- README.md
```

---

## 3. KEY FILES

| File | Responsibility |
|---|---|
| `trust-state.ts` | Evaluates current advisor trust state. |
| `trust-state-values.ts` | Defines trust-state constants. |
| `cache-invalidation.ts` | Detects cache invalidation conditions. |
| `generation.ts` | Reads and compares generation metadata. |
| `sqlite-integrity.ts` | Runs a read-only `quick_check`. `initDb()` in `../skill-graph/skill-graph-db.ts` moves a corrupt file aside on its verdict. |

---

## 4. BOUNDARIES AND FLOW

| Boundary | Rule |
|---|---|
| Imports | May inspect generated metadata, cache state and database integrity helpers. |
| Exports | Export freshness and trust-state helpers only. |
| Ownership | Put advisor generated-data freshness here. Put daemon lifecycle in `../daemon/`. |

Main flow:

```text
generated advisor state
  -> cache, generation and SQLite checks
  -> trust-state evaluation
  -> caller decides live, stale or rebuild behavior
```

---

## 5. ENTRYPOINTS

| Entrypoint | Type | Purpose |
|---|---|---|
| `trust-state.ts` | TypeScript module | Computes advisor trust state. |
| `cache-invalidation.ts` | TypeScript module | Cache invalidation helper. |
| `sqlite-integrity.ts` | TypeScript module | Database integrity helper. |

---

## 6. VALIDATION

Run from the repository root.

```bash
python3 .skilled/skills/sk-doc/scripts/validate_document.py .skilled/skills/system-skilled-advisor/runtime/lib/freshness/README.md
```

Expected result: exit code `0`.

---

## 7. RELATED

- [`../README.md`](../README.md)
- [`../daemon/README.md`](../daemon/README.md)
- [`../../schemas/README.md`](../../schemas/README.md)
