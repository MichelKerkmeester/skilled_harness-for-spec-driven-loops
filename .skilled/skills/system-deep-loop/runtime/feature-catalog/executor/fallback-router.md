---
title: "Fallback router"
description: "Chooses whether a failed model should fall back to a configured target or fail fast."
trigger_phrases:
  - "fallback router"
  - "fallback-router.ts"
  - "route fallback"
  - "quota pool fallback"
  - "fail-fast model routing"
version: 1.4.12.0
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

A config that names no `quotaPools` key takes the operator's default pools file, `$HOME/.local/share/opencode-pools/quota-pools.json`, and the runner names that file on stderr when it loads pools from it. `DEEP_LOOP_QUOTA_POOLS_FILE` names another file, and an empty value turns the default off. A config's own `quotaPools`, an empty list included, always wins over the file. A data-home pool covers `cli-opencode` lineages, because a data home switches an OpenCode client's account and other kinds reach the same model ids with their own keys. A data home counts as logged in when its `opencode/opencode.db` holds a credential row, which is where OpenCode 2 keeps a login, or when it holds an older `opencode/auth.json`. A pool also covers `cli-pi` lineages when its data home holds a `pi-agent/auth.json` with that account's key, because pi reads its provider keys from its agent folder and ignores an env key. A pi child on that account runs with `PI_CODING_AGENT_DIR` set to that folder, whose other entries link to the operator's `~/.pi/agent`. Vibe is not a pool kind: `vibeHome` is refused by the registry, and on macOS every `cli-mistral-vibe` lineage and single Vibe dispatch keeps its own fresh `VIBE_HOME` with the repository config and rendered hooks, runs with no token-store switch and no `MISTRAL_API_KEY`, and reads the shared macOS Keychain sign-in `ai.mistral.vibe.oidc`. Vibe serializes refreshes across processes with a lock keyed to the OS user and keychain slot, not to `VIBE_HOME`, so concurrent runs share one sign-in safely and no token file is copied in or out. On Linux a lineage with a sign-in file shares the operator's `~/.vibe` and keeps its config and hooks in `.vibe/` of its own folder. A missing sign-in fails closed with a message ending `sign in with vibe --setup`. A Vibe refusal is read from the attempt's own `export.json`, so a usage-limit code or a 402 budget body counts as a `quota` failure, and a usage limit ends the run with a clear message instead of rotating to another account.

Exhaustion is remembered per account. A `quota` failure marks the lineage's account in `$HOME/.local/share/opencode-pools/exhausted.json` until the reset the provider stated, else for six hours, and writes a `quota_account_exhausted` ledger row. A new lineage then starts on the first pool whose account is not marked, or on the first pool when every account is marked, and a reroute never targets a marked account. `DEEP_LOOP_QUOTA_STATE_FILE` names another file, and an empty value keeps the marks in memory.

A single dispatch reaches the same pools through `scripts/quota-failover-run.cjs`. It takes `opencode`, `pi` or `vibe` and then the CLI's own arguments. For `opencode` and `pi` it runs the call on the first pool for the named model whose account is not marked. When every account is marked, the one whose hold ends first gets a single try, because a mark can be stale. On a usage-limit failure it marks that account and retries on the next pool. It strips `OPENCODE_API_KEY` and adds `--standalone` for an OpenCode data-home pool. A model no pool declares runs unchanged. The `vibe` form does not read the pools: it runs in the caller's disposable `VIBE_HOME` with no token-store switch, reads the shared keychain sign-in and ends on a usage limit without rotation. It does not call the router, and no other failure class reroutes.

The failover helper reads an optional context budget from the `DEEP_LOOP_CONTEXT_BUDGET` environment variable (one JSON object), or from `.skilled/hooks/hook-flags.env` when the environment has no value, and applies it per executor kind in each attempt, reporting a control the kind cannot honor on stderr. The `/deep:loop` workflow tells the AI to launch its OpenCode, Pi and Vibe items through this helper. No runtime code path hands a dispatch off to it: the deep-loop single-iteration dispatcher (`scripts/dispatch-iteration.cjs`) builds and spawns the executor command itself and applies the budget directly through the shared command builder, and the workflow YAMLs invoke it directly. The env channel is therefore the interface for those loop items and for the operator-copied single-dispatch commands the cli-* docs document: a caller that wraps a call in `quota-failover-run.cjs` sets `DEEP_LOOP_CONTEXT_BUDGET` to the budget JSON so failover keeps the budget, and a missing or malformed value means no budget, never a guessed one. The budget reaches every path the helper runs: each pooled attempt, a call whose model has no pool (an OpenCode call gains `--standalone` so its private server reads the budget environment), and a Vibe call, whose budget is written into the config file of the call's own disposable home. An OpenCode output cap merges into the inherited `OPENCODE_CONFIG_CONTENT`, and an inherited value that is not a JSON object stops the call with exit 2 rather than being overwritten. A handoff file is written under `quota-handoffs/` beside the state file, named per process and time, so two calls that share a state file never read each other's state.

---

## 3. SOURCE FILES

### Implementation

| File | Layer | Role |
|---|---|---|
| `lib/deep-loop/fallback-router.ts` | Runtime | Model registry lookup, fallback target selection, disabled fallback, and fail-fast reasons. |
| `scripts/lib/quota-pool-registry.cjs` | Runtime | Builds the registry from `quotaPools`, grants each pool's credential and applies a reroute. |
| `scripts/fanout-run.cjs` | Runtime | Calls the registry on a `quota` failure, marks the account, narrows the child env and writes the `quota_reroute` row. |
| `scripts/lib/quota-account-state.cjs` | Runtime | Shared exhausted-account marks and the reset or default hold each mark keeps. |
| `scripts/quota-failover-run.cjs` | Runtime | Runs one OpenCode or pi call on the first account with quota left and retries on the next. Runs one Vibe call on the shared keychain sign-in and ends a usage limit without rotation. |
| `scripts/lib/vibe-account-home.cjs` | Runtime | Checks the shared macOS Keychain sign-in entry, finds the sign-in file off macOS, builds the Vibe child env with no token-store switches or `MISTRAL_API_KEY` and reads a Vibe export error. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `tests/unit/fallback-router.vitest.ts` | Automated test | Primary regression coverage for Fallback router. |
| `tests/unit/quota-pool-registry.vitest.ts` | Automated test | Registry build, grants, one-hop reroute and malformed pool lists. |
| `tests/unit/fanout-run.vitest.ts` | Automated test | End-to-end reroute through the runner with a stub executor. |
| `tests/unit/quota-account-state.vitest.ts` | Automated test | Shared marks, holds and the reset pi prints. |
| `tests/unit/quota-failover-run.vitest.ts` | Automated test | Single-dispatch failover with stub `opencode` and `pi` binaries, and Vibe shared keychain sign-in, no token env or copy, missing sign-in and usage-limit end cases. |
| `tests/unit/vibe-account-home.vitest.ts` | Automated test | Keychain presence probe, sign-in file off macOS, missing sign-in error and token-store-free child env. |

---

## 4. SOURCE METADATA

- Group: Executor
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `executor/fallback-router.md`
- Primary sources: `lib/deep-loop/fallback-router.ts`, `tests/unit/fallback-router.vitest.ts`
Related references:
- [executor-audit.md](../../feature-catalog/executor/executor-audit.md) — Executor audit
