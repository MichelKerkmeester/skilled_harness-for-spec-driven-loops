---
title: "Implementation Summary"
description: "Every Vibe dispatch keeps its own fresh temp VIBE_HOME and reads the shared macOS Keychain sign-in ai.mistral.vibe.oidc. Runs set no token-store switch, copy no token file, strip inherited token switches and end a missing sign-in with sign in with vibe --setup."
trigger_phrases:
  - "vibe shared keychain sign-in implementation summary"
importance_tier: "normal"
contextType: "general"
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
| **Spec Folder** | 007-vibe-native-sign-in |
| **Completed** | 2026-12-19 |
| **Level** | 2 |
| **Code + tests commit** | `6eebe038db6` |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

Vibe runs now read Vibe's shared macOS Keychain sign-in. The private file-token seed and copy-back are gone, the dual Vibe account pools stay removed and OpenCode Go and pi quota pools are untouched.

### Shared keychain sign-in

The operator signs in once with `vibe --setup`, which stores the OIDC grant in the macOS Keychain service `ai.mistral.vibe.oidc`. Every Vibe dispatch still runs in its own fresh disposable `VIBE_HOME` with the repository `config.toml` and rendered `hooks.toml`. It sets no `VIBE_TOKEN_STORE`, `VIBE_TEST_DISABLE_KEYRING`, `VIBE_CLI_OIDC_ENABLED` or `MISTRAL_API_KEY`, copies no token file in or out and adds no machine-wide run lock.

Vibe 3.2.4 serializes refreshes across processes with a lock keyed to the OS user and keychain slot, not to `VIBE_HOME`, and re-reads the stored token after taking the lock. Runs in separate temp homes therefore share one sign-in safely, which lets 20 or more concurrent runs from 10 or more parent sessions use one grant.

The missing sign-in check runs `security find-generic-password -s ai.mistral.vibe.oidc` with output discarded and no `-w`, so it never prints the secret. A missing entry fails closed with an error ending `sign in with vibe --setup`. A usage limit still ends the run with a clear message and no rotation.

### Hard rule

The cli-mistral-vibe sidecar now carries eight rules. The new rule `shared-keychain-sign-in` blocks a Vibe dispatch that sets `VIBE_TOKEN_STORE=file` or `VIBE_TEST_DISABLE_KEYRING=1`, with a message that says to drop them and use the keychain sign-in because a private token copy forks the shared sign-in and revokes it for every other run.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `runtime/scripts/lib/vibe-account-home.cjs` | Modified | Keychain presence probe, missing-sign-in hint, token-store-free Vibe env, operator home path and export error text |
| `runtime/scripts/quota-failover-run.cjs` | Modified | Keychain check before spawn, no seeding, no copy-back, usage-limit end |
| `runtime/scripts/fanout-run.cjs` | Modified | Keychain check in the Vibe builder, no token env, no seed or copy-back |
| `runtime/scripts/dispatch-iteration.cjs` | Modified | Single-executor Vibe path sets no token env and removes copy-back |
| `runtime/lib/deep-loop/executor-audit.ts` | Modified | Denies inherited token-store switches and removes them from `DISPATCH_ENV_KEYS` |
| `cli-mistral-vibe/hard-rules.json` | Modified | Added `shared-keychain-sign-in` |
| `.skilled/hooks/cli-dispatch/lib/dispatch-rule-checks.mjs` | Modified | Implemented `shared-keychain-sign-in` |
| `runtime/tests/unit/{vibe-account-home,quota-failover-run,fanout-run,dispatch-iteration,executor-audit}.vitest.ts` | Modified | Keychain, no-token-env/no-token-copy, missing sign-in and filter cases |
| `runtime/tests/stress/cli-adapter/{cli-mistral-vibe.vitest.ts,fixtures/adapter-fixture.ts}` | Modified | Stub `security` fixture replaces seeded file token |
| `.skilled/hooks/cli-dispatch/lib/dispatch-rule-checks.test.mjs` | Modified | New rule case and dedicated hard-rule test |
| `.skilled/skills/system-skilled-bots/runtime/tests/fixtures/stub-executor/security` | Added | Hermetic keychain presence stand-in for bot runner tests, which dispatch through the shared Vibe builder |
| cli-mistral-vibe docs, references, playbooks, feature catalogs, fallback-router docs, scripts READMEs, `.env.example`, `ENV-REFERENCE.md` | Modified | Shared keychain sign-in across concurrent runs and the new rule |
| `cli-mistral-vibe/changelog/v1.0.5.0.md`, `system-cli-orchestration/changelog/v2.1.8.0.md`, `system-deep-loop/changelog/v2.3.8.0.md` | Added | Patch-step skill changelog entries |
| `specs/.../007-vibe-native-sign-in` | Modified | Requirements, acceptance criteria, tasks, plan, decision record and this summary |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The baseline suites were recorded before any runtime edit. The code, hook and tests changed in one burst under the Vibe runtime lock `/Users/michelkerkmeester/muesli-recovery/lanes/.mistral-lock`, which was removed once all named suites passed. No live Vibe call was made. Docs and records followed in a second commit on main, staged only from this change and not pushed.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Read Vibe's shared macOS Keychain sign-in `ai.mistral.vibe.oidc` | Vibe serializes refreshes on a lock keyed to the OS user and keychain slot, not `VIBE_HOME`, so concurrent runs share one sign-in safely |
| Copy no token file and set no token-store switch | Mistral rotates refresh tokens, so private copies revoke the shared sign-in for every other run |
| Strip inherited token-store switches and `MISTRAL_API_KEY` | A parent shell export would otherwise leave the keychain sign-in path or bill an API budget |
| Block `VIBE_TOKEN_STORE=file` and `VIBE_TEST_DISABLE_KEYRING=1` in the hard rule | The dispatch preflight catches the forbidden command before a child starts |
| Fail closed with `sign in with vibe --setup` from a presence-only probe | The check never prints the secret and gives the person the one command that fixes it |
| Add no machine-wide run lock | 20 or more concurrent runs from 10 or more parent sessions are the requirement |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Baseline | Final |
|-------|----------|-------|
| Runtime vitest (6 named files) | 448 passed, 8 skipped (456), exit 0 | 449 passed, 8 skipped (457), exit 0 |
| `vibe-account-home.vitest.ts` | 8 passed | 9 passed |
| `quota-failover-run.vitest.ts` | 16 passed | 16 passed |
| `fanout-run.vitest.ts` | 257 passed | 257 passed |
| `dispatch-iteration.vitest.ts` | 50 passed, 7 skipped | 50 passed, 7 skipped |
| `executor-audit.vitest.ts` | 95 passed | 95 passed |
| `stress/cli-adapter/cli-mistral-vibe.vitest.ts` | 22 passed, 1 skipped | 22 passed, 1 skipped |
| `npm run typecheck` | exit 0 | exit 0 |
| `node --test .skilled/hooks/cli-dispatch/lib/dispatch-rule-checks.test.mjs` | 59 passed, 0 failed | 60 passed, 0 failed |
| Extra stress `fanout.vitest.ts` | not recorded | 20 passed, 1 skipped, exit 0 |
| Extra bots `executor-login.vitest.ts` + `dispatch.vitest.ts` | not recorded | 74 passed, exit 0 |
| Extra bots `runner.vitest.ts` | not recorded | 108 passed, 1 skipped, exit 0 |
| Bots `npm run typecheck` | not recorded | exit 0 |
| Documentation drift check | not recorded | `"errors": []` |
| Compiled route sync check | not recorded | all 8 hubs resolve, 63 served copies match |
| Packet validation | `RESULT: PASSED` | `RESULT: PASSED` |
| Live Vibe call | not made | not made |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **macOS only.** Vibe's shared keychain store is the macOS Keychain entry `ai.mistral.vibe.oidc`. Off macOS the presence check finds no `security` tool and fails closed with `sign in with vibe --setup`.
2. **One account only.** A usage limit ends the run and waits for the plan to reset.
3. **Manual dispatches must leave the token-store switches unset.** The hard rule refuses `VIBE_TOKEN_STORE=file` and `VIBE_TEST_DISABLE_KEYRING=1`, and the runners strip them from inherited env.
4. **Vibe 3.2.4 pin.** The keychain service and refresh lock behavior were verified on the pinned release. A Vibe upgrade requires rechecking that contract.
<!-- /ANCHOR:limitations -->

---
