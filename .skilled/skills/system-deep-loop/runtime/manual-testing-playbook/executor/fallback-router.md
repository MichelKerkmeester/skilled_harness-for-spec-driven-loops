---
title: "DLR-003 -- Fallback router"
description: "Manual validation scenario for Fallback router in the runtime/ skill."
version: 1.4.8.0
---

# DLR-003 -- Fallback router

This document captures the realistic user-testing contract, execution flow, and metadata for `DLR-003`.

---

## 1. OVERVIEW

Resolves the fallback route when a model exhausts its quota pool. Returns fallback (to a configured target in a different pool) or fail-fast based on the model registry. The scenario also covers the account switch built on it: the quota pool registry, the shared exhausted-account marks and the `quota-failover-run.cjs` helper for single `opencode` and `pi` calls. A `vibe` call runs on the shared macOS Keychain sign-in instead, in its own fresh `VIBE_HOME` with no token file copy, and a usage limit ends it without rotation.

### Why This Matters

This feature is a shared runtime primitive. If it drifts, both deep-review and deep-research inherit inconsistent loop behavior.

---

## 2. SCENARIO CONTRACT

- Objective: Confirm fallback router behaves as documented and remains aligned with its implementation and tests.
- Layer partition: executor runtime.
- Real user request: `Validate Fallback router and report whether the current source, script surface, and tests agree with the runtime/ contract.`
- Expected signals: Runtime behavior matches the source contract and primary regression test.
- Pass/fail: PASS if source inspection and matching tests prove the documented behavior; FAIL if expected signals are absent or contradicted.

---

## 3. TEST EXECUTION

### Prerequisites

- Working directory is repository root.
- `runtime/` source tree is present.
- Feature catalog entry exists at `references/feature-catalog/features--executor-and-prompts.md#fallback-router`.

### Prompt

- Prompt: `Validate Fallback router and report whether the current source, script surface, and tests agree with the runtime/ contract.`

### Commands

1. Inspect `lib/deep-loop/fallback-router.ts` for the implementation contract.
2. Inspect `tests/unit/fallback-router.vitest.ts` for the primary regression coverage.
3. Run or inspect the matching test assertions for this feature.
4. Run `npx vitest run tests/unit/quota-pool-registry.vitest.ts tests/unit/quota-account-state.vitest.ts tests/unit/quota-failover-run.vitest.ts` from `runtime/` and confirm it exits 0.
5. Confirm the failover budget channel: `rg -n 'DEEP_LOOP_CONTEXT_BUDGET' scripts/quota-failover-run.cjs` shows the env read, and `rg -n 'contextBudgetFromEnv' tests/unit/context-budget.vitest.ts` shows the failover budget cases. No dispatch path invokes the helper (`rg -ln 'quota-failover-run' scripts/ lib/ --glob '*.cjs' --glob '*.ts'` lists only the helper itself), so the env channel is set by the caller that wraps a single dispatch, not by the deep-loop dispatcher, which applies the budget directly through the shared command builder.
6. Optional live check, only on a machine with two OpenCode Go accounts in `~/.local/share/opencode-pools/`: write a scratch pools file that lists the spent account first, then run `DEEP_LOOP_QUOTA_POOLS_FILE=<scratch file> DEEP_LOOP_QUOTA_STATE_FILE=<scratch state> node scripts/quota-failover-run.cjs opencode run -m opencode-go/deepseek-v4.1-flash "Reply with exactly: ok" </dev/null`. Expect a `[quota-failover] <pool> hit its usage limit` line, then `ok` and exit 0. Repeat with `pi -p ... --model opencode-go/deepseek-v4.1-flash --mode text --offline` when each data home holds `pi-agent/auth.json`. On a machine with the shared Vibe keychain sign-in `ai.mistral.vibe.oidc`, run `VIBE_HOME=<scratch home with the repo .vibe/config.toml> node scripts/quota-failover-run.cjs vibe -p "Reply with exactly: ok" --model deepseek-flash --output-dir <scratch out> --trust </dev/null` and expect `ok`, exit 0, no token file in the scratch home and no change to any token file in `~/.vibe`. A usage-limit export ends the run with a clear message and rotates no account. Set `DEEP_LOOP_CONTEXT_BUDGET='{"skipProjectContext":true}'` on any of these runs to see the budget applied per attempt, with a not-supported warning for a control the kind cannot honor.
7. Capture the source lines, command output, or test assertions that prove the expected signals.
8. Record PASS or FAIL with rationale; record SKIP only when a named sandbox blocker — an unavailable native module, a missing runtime dependency, or an unavailable external CLI credential — prevents the command from running.

### Expected Outcome

Fallback router matches the documented current reality, the source anchors are accurate, and validation evidence is reproducible.

### Evidence

- Source excerpts from `lib/deep-loop/fallback-router.ts` showing the anchors named in the commands above, read from the current files rather than recalled.
- Captured stdout and exit status for every command run in this section.
- Output from `tests/unit/fallback-router.vitest.ts` naming the assertions that carry the expected signals.
- A triage note for any non-PASS outcome that names which expected signal was absent or contradicted.

### Failure Triage

- Source file no longer exposes the documented function, type, script argument, or output field.
- Matching test coverage is missing, renamed, or contradicts the documented behavior.
- Script or runtime output changes without corresponding catalog and playbook updates.
- Evidence is inferred from memory instead of captured from current source or command output.

---

## 4. SOURCE FILES

### Implementation

| File | Role |
|---|---|
| `lib/deep-loop/fallback-router.ts` | Model registry lookup, fallback target selection, disabled fallback, and fail-fast reasons. |
| `scripts/lib/quota-pool-registry.cjs` | Pools, grants, marked-account skipping and the reroute. |
| `scripts/lib/quota-account-state.cjs` | Shared exhausted-account marks and holds. |
| `scripts/quota-failover-run.cjs` | Single-dispatch account failover for `opencode` and `pi`, plus the shared keychain sign-in path for `vibe`. |
| `scripts/lib/vibe-account-home.cjs` | Shared Vibe keychain sign-in presence check, token-store-free child env and export error text. |

### Validation

| File | Role |
|---|---|
| `tests/unit/fallback-router.vitest.ts` | Primary regression coverage for Fallback router. |
| `tests/unit/quota-pool-registry.vitest.ts` | Registry, grants, pi folder and marked-account cases. |
| `tests/unit/quota-account-state.vitest.ts` | Shared marks, holds and reset reading. |
| `tests/unit/quota-failover-run.vitest.ts` | Helper failover with stub `opencode`, `pi` and `vibe` binaries. |

---

## 5. SOURCE METADATA

- Group: Executor
- Playbook ID: DLR-003
- Feature catalog entry: `references/feature-catalog/features--executor-and-prompts.md#fallback-router`
- Scenario file path: `manual-testing-playbook/executor/fallback-router.md`
- Canonical root source: `manual-testing-playbook/manual-testing-playbook.md`
- Expected verdict mode: GREEN when current tests and source anchors agree
- Wall-time estimate: 5-15 min

