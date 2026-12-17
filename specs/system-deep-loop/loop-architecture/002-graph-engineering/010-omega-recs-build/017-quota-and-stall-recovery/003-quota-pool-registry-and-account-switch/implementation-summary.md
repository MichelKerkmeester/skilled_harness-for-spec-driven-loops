---
title: "Implementation Summary"
description: "A fan-out lineage that spends one OpenCode Go account's quota now moves to a second account, through the fallback router's first runtime caller, holding only that account's login."
trigger_phrases:
  - "quota pool registry and account switch implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/017-quota-and-stall-recovery/003-quota-pool-registry-and-account-switch"
    last_updated_at: "2026-12-17T10:06:07Z"
    last_updated_by: "generate-context"
    recent_action: "Wired both Go accounts as pools; default pools file"
    next_safe_action: "Commit, merge origin/main and push HEAD:main from worktree 726"
    packet_purpose: "Purpose: A lineage that exhausts one quota pool moves to a separate approved pool with only that pool's credential, and the docs say what actually runs."
    blockers: []
    key_files:
      - ".skilled/skills/system-deep-loop/runtime/scripts/lib/quota-pool-registry.cjs"
      - ".skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs"
      - ".skilled/skills/system-deep-loop/runtime/tests/_support/no-default-quota-pools.ts"
    session_dedup:
      fingerprint: "sha256:174ad2435ba4c41d84b59c2c584de0e41e48eb353c2312cdb9a83782382659b4"
      session_id: "scaffold-003-quota-pool-registry-and-account-switch"
      parent_session_id: null
    session_ref:
      runtime: "claude"
      sessionId: "3b0a64dc-bc52-4df0-bb90-9a35799bc320"
      workspace: "/Users/michelkerkmeester/worktrees/public/726-omega-recs-build"
      savedAt: "2026-12-17T10:06:07Z"
      locatorKind: "transcript_path"
      version: 1
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.4 -->
# Implementation Summary

<!-- SPECKIT_LEVEL: 2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 003-quota-pool-registry-and-account-switch |
| **Status** | Complete |
| **Completed** | 2026-12-17 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

A fan-out worker that spends one OpenCode Go account's quota no longer dies. When a second account is declared, the worker moves to it on the next attempt, keeps its model and holds only the second account's login. The manual login swap is replaced by one login per account, made once.

### Phase 3: quota-pool-registry-and-account-switch

You declare accounts in the fan-out config as a `quotaPools` list. Each pool names one model and one credential source: an env key (`credentialEnv`) or an OpenCode data home (`dataHome`). A data home is a folder holding one OpenCode login, a credential row in its `opencode/opencode.db` or an older `opencode/auth.json`. A lineage starts in the first pool declared for its model, and only `cli-opencode` lineages join pools, because Pi and other kinds reach the same model ids with their own keys.

You can also declare the pools once for every run. A config that names no `quotaPools` key takes `$HOME/.local/share/opencode-pools/quota-pools.json`, and the runner names that file on stderr. `DEEP_LOOP_QUOTA_POOLS_FILE` points at another file, and an empty value turns the default off, which the test setup does so no test touches the real accounts.

Your two OpenCode Go accounts are set up that way now. `go-a` holds the older account and `go-b` the account added on 2026-12-17, each exported from the background service and imported into its own data home. The pools file gives `opencode-go/deepseek-v4.1-flash` and `opencode-go/muse-ember-1.1` each a go-a pool that falls back to go-b.

When a lineage stops on a `quota` failure, the decider from phase 002 returns `reroute`, and the runner asks the fallback router where to go. The router approves only a target that runs the same model, so a reroute changes the account and never the model. The lineage moves once. A rerouted attempt gets `XDG_DATA_HOME` set to the target pool's folder and no provider key at all, and the run writes a `quota_reroute` ledger row naming both pools and the grant id. With no second pool, the lineage fails with the router's `no separate-pool fallback configured` reason on its terminal row. A malformed pool list, a cycle, a chain longer than one hop or a data home with no login stops the run before any lineage starts.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/skills/system-deep-loop/runtime/scripts/lib/quota-pool-registry.cjs` | Created | Build and validate the registry; grant, reroute and profile-id lookups |
| `.skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs` | Modified | Build the registry at start, check pool keys against the kind filter, wire `modelIdOf` and `reroute`, narrow the dispatch env, write `quota_reroute` |
| `.skilled/skills/system-deep-loop/runtime/scripts/lib/quota-recovery.cjs` | Modified | Word the single-pool refusal as the router does |
| `.skilled/skills/system-deep-loop/runtime/scripts/fanout-pool.cjs` | Modified | Keep the reason string a refusing reroute hook returns |
| `.skilled/skills/system-deep-loop/runtime/feature-catalog/executor/fallback-router.md` | Modified | §2 names the one runtime caller and its limits; source table gains the new files |
| `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/README.md` | Modified | The `fallback-router.ts` row names the fan-out quota reroute |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/quota-pool-registry.vitest.ts` | Created | 12 cases: build, grants, reroute, one hop, unapproved model, malformed lists, missing login |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/fanout-run.vitest.ts` | Modified | 3 runner cases with a stub executor: reroute, single pool, missing login |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/quota-recovery.vitest.ts`, `tests/unit/fanout-pool.vitest.ts` | Modified | The single-pool reason assertion follows the new wording |
| `.skilled/skills/system-deep-loop/runtime/tests/_support/no-default-quota-pools.ts`, `vitest.config.ts`, `tests/_support/README.md` | Created / Modified | Turn the default pools file off for every test and its children |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The account-switch mechanism was probed first, against a scratch data home with a fake key, never the real `auth.json`. The router and runner pair baseline ran next (259 passed). The registry went in, then the runner wiring, then the doc corrections. The new registry file, the three runner cases, the decider and pool suites, the pair and the full runtime suite then ran.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| One OpenCode data home per account, passed as `XDG_DATA_HOME` | The probe showed a `--standalone` client reads `auth.json` from `$XDG_DATA_HOME/opencode`, and a fake key there failed with `Invalid credential`. `OPENCODE_API_KEY` alone cannot pick the account, because either source carries the call. |
| A login counts from `opencode.db` as well as `auth.json` | OpenCode 2 stores a login in the credential table of the data home's database. A home holding only that row was refused before. |
| Pools cover `cli-opencode` lineages only | cli-pi dispatches the same `opencode-go/...` ids with `OPENCODE_API_KEY`, so a default file matched by model alone would strip a Pi seat's key. |
| The default file loads only when the config has no `quotaPools` key | A run can still opt out with `"quotaPools": []`, and an explicit list stays authoritative. |
| A data-home pool's child holds no provider key | With a fake `auth.json` and the real `OPENCODE_API_KEY`, the call still succeeded, so an inherited key would bill the first account. |
| `XDG_DATA_HOME` is added after the kind filter, not to it | The runner already adds its own keys after the filter, and widening the `cli-opencode` filter would let an operator's shell value through to every lineage. |
| Pools live in `quotaPools` outside the zod schema | The stall watchdog and budget guards are read the same way, and the change stays out of `executor-config.ts`. |
| Router profiles are keyed `<model>@<pool>` | Two accounts run the same model, and the router keys profiles by id. |
| Only a same-model target is approved | A reroute that changed the model would change the work, which the caller never asked for. |
| The decider's single-pool reason and the pool's hook reason changed (phase 002 files) | REQ-003 asks for the router's reason. Without these two edits the row said `no separate pool` or `reroute ... was not applied`. |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Probe A: `--standalone`, fake `auth.json` in a scratch `XDG_DATA_HOME`, no env key | `Error: Invalid credential` |
| Probe B: same, with the real `OPENCODE_API_KEY` | answered `ok` |
| `node -e` two-pool fixture (T003) | prints `go-a go-b` |
| `npx vitest run tests/unit/quota-pool-registry.vitest.ts tests/unit/quota-recovery.vitest.ts tests/unit/fanout-pool.vitest.ts` | exit 0, 3 files, 85 passed |
| `npx vitest run tests/unit/fanout-run.vitest.ts -t 'quota pool reroute'` | exit 0, 3 passed |
| `npx vitest run tests/unit/fallback-router.vitest.ts tests/unit/fanout-run.vitest.ts` (T009) | exit 0, 2 files, 262 passed, baseline 259 |
| Full `npm test` rerun after the fix | exit 0, 249 files passed and 1 skipped, 4528 passed and 9 skipped; baseline 246 files, 4470 passed |
| Account probe: `opencode --standalone auth export` per data home, account id only | go-a `acc_01K9VBSQ...` (older account), go-b `acc_01KEYW9D...` (added 2026-12-17) |
| Live probe: `--standalone run` per home and model, `OPENCODE_API_KEY` unset | four of four answered `ok`; an empty home failed with `Model unavailable` |
| `npx vitest run tests/unit/quota-pool-registry.vitest.ts tests/unit/fallback-router.vitest.ts` after the default-file change | exit 0, 29 passed |
| `npx vitest run tests/unit/fanout-run.vitest.ts -t 'quota pool'` after the default-file change | exit 0, 4 passed |
| Full `npm test` after the default-file change | exit 0, 249 files passed and 1 skipped, 4536 passed and 9 skipped; baseline 4528 and 9, the eight new cases are the delta |
| `npm run typecheck` after the default-file change | exit 0 |
| `rg -l 'resolveFallback\|createFallbackRouter' .skilled .opencode` | lists `fallback-router.ts`, `scripts/lib/quota-pool-registry.cjs` and the two test files |
| `rg -n 'shipped behavior' feature-catalog/executor/fallback-router.md` | exit 1, no output |
| `node --check` on the four changed scripts | exit 0 |
| First full `npm test` in the runtime folder | exit 1: 4527 passed, 1 failed, 9 skipped. `result-envelopes.vitest.ts` legacy parity broke on phase 001's new `reset_at` field; fixed in `lib/result-envelopes/legacy-shadow.ts`, that file then 31 passed and `npm run typecheck` exit 0 |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **No live quota-exhaustion run.** Both accounts answer from their data homes, but no real run has spent go-a's quota, so the reroute itself is proven with a stub executor.
2. **A data home keeps its own OpenCode history.** Sessions, logs and the database of a rerouted attempt land in the pool's folder, not in `~/.local/share/opencode`.
3. **Only fan-out lineages reroute.** The single-executor dispatch path does not call the router.
4. **An OAuth token is refreshed per data home.** Each home refreshes its own copy. If a refresh in one home invalidates the other copy of that account, log in to the pool's home again with `XDG_DATA_HOME=<home> opencode --standalone auth login`.
<!-- /ANCHOR:limitations -->

---
