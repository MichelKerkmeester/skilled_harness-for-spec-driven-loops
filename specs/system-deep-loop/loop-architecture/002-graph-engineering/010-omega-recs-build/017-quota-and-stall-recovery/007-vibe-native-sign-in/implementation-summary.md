---
title: "Implementation Summary"
description: "Vibe account pools are gone. Every Vibe run seeds its own fresh VIBE_HOME from the one native sign-in in ~/.vibe, copies a newer token back under the writer lock and ends a usage limit without rotation."
trigger_phrases:
  - "vibe native sign-in implementation summary"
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
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

Vibe runs use the operator's native file-mode sign-in. The dual Vibe account pools, the `vibeHome` quota pool source and the pool docs are removed. OpenCode Go and pi quota pools are untouched.

### Native sign-in seeding

The operator signs in once with `VIBE_TOKEN_STORE=file vibe --setup`, which writes `~/.vibe/oidc_tokens.json` and `~/.vibe/auth_mechanism.json`. Every Vibe dispatch still runs in its own fresh disposable `VIBE_HOME`. Before the run the runner copies both files from the native home (`~/.vibe`, or `VIBE_NATIVE_HOME` for tests) into the run home, sets `VIBE_TOKEN_STORE=file`, `VIBE_TEST_DISABLE_KEYRING=1` and `VIBE_CLI_OIDC_ENABLED=1`, and removes `MISTRAL_API_KEY`. After the run it copies a newer token back to the native home under the writer lock and clears the run home sign-in.

A missing native sign-in fails with `sign in with: VIBE_TOKEN_STORE=file vibe --setup`. A usage limit ends the run with a clear message and no account switch.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `runtime/scripts/lib/vibe-account-home.cjs` | Modified | Native home resolver, seed, copy-back, file-store env and export error text |
| `runtime/scripts/lib/quota-pool-registry.cjs` | Modified | Removed the Vibe source, kind and grant |
| `runtime/scripts/quota-failover-run.cjs` | Modified | Native Vibe path and usage-limit end |
| `runtime/scripts/fanout-run.cjs` | Modified | Native seed and copy-back per lineage, no Vibe reroute |
| `runtime/scripts/dispatch-iteration.cjs` | Modified | Native seed and copy-back for single-executor Vibe runs |
| `runtime/lib/deep-loop/executor-audit.ts` | Modified | File-store env allowlist and no keychain injection |
| `runtime/tests/unit/{vibe-account-home,quota-pool-registry,quota-failover-run,fanout-run}.vitest.ts` | Modified | Native sign-in and usage-limit cases |
| `runtime/tests/stress/cli-adapter/cli-mistral-vibe.vitest.ts` | Modified | Native sign-in fixture |
| cli-mistral-vibe and deep-loop docs, feature catalogs and changelogs | Modified | Native sign-in and pool removal |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The baseline suites were recorded before any runtime edit. The code and tests changed under the Vibe runtime lock in one burst. The same suites were rerun and one live `mistral-5-flash` dispatch through `quota-failover-run.cjs` proved the native path end to end.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Seed every Vibe run from `~/.vibe` | The operator chose one native sign-in by default with no pool configuration |
| Keep both sign-in files in the run home | The auth mechanism file names the file store and ignores a shell API key |
| Copy back only a later `expires_at` under the writer lock | A refresh hands out a new refresh token and parallel runs share one native home |
| End a Vibe usage limit with no rotation | There is one account and no second account to switch to |
| Remove `vibeHome` from the registry | Vibe is not a pool kind and a stale entry must fail instead of silently starting a pool path |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Runtime vitest baseline (5 named files) | 321 passed, 1 skipped, exit 0 |
| Runtime vitest final (5 named files) | 328 passed, 1 skipped, exit 0 |
| Node test baseline (6 named files) | 96 passed, 2 failed on the first run (dispatch-audit harness and a transient git index lock) |
| Node test final (6 named files) | 97 passed, 1 failed (the same dispatch-audit harness mismatch), exit 0 on the other files |
| Dispatch-iteration and executor-audit suites | 140 passed, 12 skipped |
| Skilled bots dispatch, executor-login and runner suites | 182 passed, 1 skipped |
| `npm run typecheck` | PASS, exit 0 |
| Documentation drift check | PASS, `"errors": []` |
| Live `mistral-5-flash` dispatch through `quota-failover-run.cjs vibe` | `VIBE_NATIVE_OK`, exit 0, export `exit_code` 0, `outcome` `finished`, `active_model` `mistral-5-flash`, `vibe_version` 3.2.4, native token expiry advanced |
| Packet validation | `RESULT: PASSED` for 006 and 007 |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **One account only.** A usage limit ends the run and waits for the plan to reset.
2. **Manual dispatches copy the sign-in themselves.** The deep-loop runners seed and copy back, while a manual shell dispatch copies both files into its own `VIBE_HOME` and sets the three switches itself.
3. **`VIBE_TEST_DISABLE_KEYRING` carries a test name in Vibe's source.** It was checked on `vibe 3.2.4`, the version the runner pins.
4. **A manual pool file clean-up is left to the operator.** Remove any Vibe entries left in `~/.local/share/opencode-pools/quota-pools.json`.
<!-- /ANCHOR:limitations -->

---
