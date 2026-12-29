---
title: "runtime scripts internal library"
description: "CLI-only guards and writer-lock helpers shared by runtime scripts."
trigger_phrases:
  - "runtime scripts lib"
  - "CLI guards"
---

# Scripts Internal Library

---

## 1. OVERVIEW

This folder contains the internal CommonJS helpers used by runtime CLI scripts. It validates command inputs, protects writer-lock ownership, classifies subprocess failures, maps errors to exit behavior and installs signal cleanup.

The folder is intentionally narrower than the [runtime library](../../lib/README.md). It owns CLI infrastructure, not domain state or mode policy.

---

## 2. FILES

| File | Responsibility |
|---|---|
| `quota-account-state.cjs` | Keeps the exhausted OpenCode Go accounts every fan-out run and single dispatch share, in `$HOME/.local/share/opencode-pools/exhausted.json` or the file `DEEP_LOOP_QUOTA_STATE_FILE` names. A mark holds until the stated reset, a printed `resets in` time or six hours. |
| `quota-pool-registry.cjs` | Builds the fallback router's registry from a run's `quotaPools` list, one account per pool (an OpenCode Go account or a data home), and refuses a malformed list, a fallback cycle or a data home with no OpenCode login before any dispatch. A run whose config names no `quotaPools` reads `$HOME/.local/share/opencode-pools/quota-pools.json` or the file `DEEP_LOOP_QUOTA_POOLS_FILE` names, and an empty value turns that default off. It also links the operator's pi agent folder into an account's folder, so a pi child changes only its key. Vibe is not a pool kind and a `vibeHome` entry is refused. |
| `vibe-account-home.cjs` | Checks the shared macOS Keychain sign-in entry `ai.mistral.vibe.oidc` without printing the secret, fails closed with `sign in with vibe --setup`, builds the Vibe child env with no token-store switches and no `MISTRAL_API_KEY`, and turns a Vibe export error into text the quota patterns read. Concurrent runs in separate `VIBE_HOME` folders share the one keychain sign-in safely. Off macOS it names the operator's Vibe home when that holds a plan sign-in in a file, without opening the token file, and those runs share that home. |
| `quota-recovery.cjs` | Decides how a lineage recovers from a `rate_limit` or `quota` failure: reroute a `quota` failure to a separate pool, wait for a printed reset up to six hours away, or retry a rate limit after 1, 5 then 15 minutes. Past three recoveries in an hour, a reset beyond six hours or a `quota` failure with no separate pool, the lineage fails and names the reason. `fanout-pool.cjs` calls it. |
| `cli-guards.cjs` | Validates namespaces and paths, coordinates the exclusive writer lock, classifies lineage failures, maps CLI errors to exit codes and installs signal cleanup. It also reads the final answer from a Claude stream-json log, detects pending-question and quota-exhaustion text and provides synchronous stdin and sleep helpers. `maybeThrowTestFault` throws a synthetic fault when `DEEP_LOOP_TEST_FAULT` is set, for contract tests. |

---

## 3. PUBLIC SURFACE

| Surface | Entry |
|---|---|
| CLI guard helpers | `cli-guards.cjs` |

Top-level scripts import these helpers for command-boundary checks. They are not a consumer-facing runtime API.

---

## 4. SPINE ROLE

The helper sits at the outer edge of the runtime spine. It protects the transition from process arguments and subprocess outcomes into durable script behavior before domain modules mutate state.

---

## 5. VALIDATION

The runtime typecheck covers only the TypeScript under `../../lib/`, so it does not check this folder. From the repository root, syntax-check the helper and run the tests that exercise it through the runtime configuration.

```bash
node --check .skilled/skills/system-deep-loop/runtime/scripts/lib/cli-guards.cjs
.skilled/skills/system-deep-loop/runtime/node_modules/.bin/vitest run --config .skilled/skills/system-deep-loop/runtime/vitest.config.ts cli-guards
```

---

## 6. RELATED

- [Runtime scripts](../README.md)
- [Runtime overview](../../README.md)
- [Runtime tests](../../tests/README.md)
