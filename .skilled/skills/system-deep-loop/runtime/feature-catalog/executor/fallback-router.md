---
title: "Fallback router"
description: "Chooses whether a failed model should fall back to a configured target or fail fast."
trigger_phrases:
  - "fallback router"
  - "fallback-router.ts"
  - "route fallback"
  - "quota pool fallback"
  - "fail-fast model routing"
version: 1.4.2.0
---

# Fallback router

---

## 1. OVERVIEW

Chooses whether a failed model should fall back to a configured target or fail fast.

This feature belongs to the executor group and is catalogued as F003 in the `runtime/` inventory.

---

## 2. HOW IT WORKS

The router looks a failed model up in a registry and returns either a fallback target in a separate quota pool or a fail-fast reason. It refuses a target in the same pool, a target the caller did not approve, a cycle and a chain longer than one hop.

One runtime caller uses it today: the fan-out runner, when a lineage stops on a `quota` failure. The registry comes from the fan-out config's `quotaPools` list, built by `scripts/lib/quota-pool-registry.cjs`. Each pool is one account with one credential source, an environment key (`credentialEnv`) or an OpenCode data home (`dataHome`, passed to the child as `XDG_DATA_HOME`). A rerouted lineage keeps its model, moves to the fallback pool, holds only that pool's credential and writes a `quota_reroute` ledger row naming both pools and the grant id. It reroutes once. With no second pool it fails with the router's `no separate-pool fallback configured` reason.

A config that names no `quotaPools` key takes the operator's default pools file, `$HOME/.local/share/opencode-pools/quota-pools.json`, and the runner names that file on stderr when it loads pools from it. `DEEP_LOOP_QUOTA_POOLS_FILE` names another file, and an empty value turns the default off. A config's own `quotaPools`, an empty list included, always wins over the file. Pools cover `cli-opencode` lineages only, because a data home switches only an OpenCode client's account and other kinds reach the same model ids with their own keys. A data home counts as logged in when its `opencode/opencode.db` holds a credential row, which is where OpenCode 2 keeps a login, or when it holds an older `opencode/auth.json`.

The single-executor dispatch path does not call the router, and no other failure class reroutes.

---

## 3. SOURCE FILES

### Implementation

| File | Layer | Role |
|---|---|---|
| `lib/deep-loop/fallback-router.ts` | Runtime | Model registry lookup, fallback target selection, disabled fallback, and fail-fast reasons. |
| `scripts/lib/quota-pool-registry.cjs` | Runtime | Builds the registry from `quotaPools`, grants each pool's credential and applies a reroute. |
| `scripts/fanout-run.cjs` | Runtime | Calls the registry on a `quota` failure, narrows the child env and writes the `quota_reroute` row. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `tests/unit/fallback-router.vitest.ts` | Automated test | Primary regression coverage for Fallback router. |
| `tests/unit/quota-pool-registry.vitest.ts` | Automated test | Registry build, grants, one-hop reroute and malformed pool lists. |
| `tests/unit/fanout-run.vitest.ts` | Automated test | End-to-end reroute through the runner with a stub executor. |

---

## 4. SOURCE METADATA

- Group: Executor
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `executor/fallback-router.md`
- Primary sources: `lib/deep-loop/fallback-router.ts`, `tests/unit/fallback-router.vitest.ts`
Related references:
- [executor-audit.md](../../feature-catalog/executor/executor-audit.md) — Executor audit
