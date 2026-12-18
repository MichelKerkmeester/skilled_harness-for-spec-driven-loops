---
title: "Implementation Summary"
description: "A Vibe call now moves to the operator's second signed-in Vibe account when the first reports its usage limit, in fan-out lineages and single dispatches alike, and a refreshed sign-in goes back to its pool."
trigger_phrases:
  - "vibe account pools implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/017-quota-and-stall-recovery/006-vibe-account-pools"
    last_updated_at: "2026-12-18T14:01:18Z"
    last_updated_by: "generate-context"
    recent_action: "Confirmed a live switch from vibe-a to vibe-b on the shared pools file"
    next_safe_action: "Verify the first real Vibe usage-limit reply marks its account"
    packet_purpose: "Purpose: A Vibe call, fan-out or single, runs on the first signed-in account with quota left and moves to the next one when Vibe reports a usage limit."
    blockers: []
    key_files:
      - "specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/017-quota-and-stall-recovery/006-vibe-account-pools/spec.md"
    session_dedup:
      fingerprint: "sha256:14f894330b101dc1ebd2cfa57f5c336039a9df5f743c50d0f0f278c507c68338"
      session_id: "scaffold-006-vibe-account-pools"
      parent_session_id: null
    session_ref:
      runtime: "claude"
      sessionId: "d72781c7-0ea4-4e3e-a4c2-d46847fa744a"
      workspace: "/Users/michelkerkmeester/MEGA/Development/Skilled"
      savedAt: "2026-12-18T14:01:18Z"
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
| **Spec Folder** | 006-vibe-account-pools |
| **Completed** | 2026-12-18 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

A Vibe run no longer stops when its signed-in account runs out. The quota pools now hold Vibe accounts beside OpenCode Go accounts, and a Vibe call moves to the next signed-in account on a usage limit, in a fan-out lineage or through the single-dispatch helper.

### Vibe account pools with automatic quota failover

A pool entry with a `vibeHome` names one file-mode Vibe home that the operator signed in once. Before each attempt the runner copies that home's `oidc_tokens.json` into the run's own `VIBE_HOME` and runs Vibe with the file token store, the keychain read off and no `MISTRAL_API_KEY`. After the attempt it copies the token file back when the run refreshed it, because each refresh hands out a new refresh token. A refusal is read from the attempt's own `export.json`, so a `usage_limit` code or a 402 budget body marks the account and the next attempt seeds the next pool.

You run a single call as `quota-failover-run.cjs vibe -p ... --model deepseek-flash --output-dir ...` with your own `VIBE_HOME`. The cli-mistral-vibe providers reference carries the setup guide.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `runtime/scripts/lib/vibe-account-home.cjs` | Created | Seed, copy-back, pooled env and export error text |
| `runtime/scripts/lib/quota-pool-registry.cjs` | Modified | `vibeHome` source, start check, grant |
| `runtime/scripts/quota-failover-run.cjs` | Modified | `vibe` executor |
| `runtime/scripts/fanout-run.cjs` | Modified | Seed and copy-back per attempt, attempt-scoped export read |
| `runtime/scripts/lib/cli-guards.cjs` | Modified | 402 and `billing_*` quota patterns |
| `runtime/tests/unit/{quota-failover-run,quota-pool-registry,fanout-run}.vitest.ts` | Modified | Vibe cases |
| cli-mistral-vibe `SKILL.md` and providers reference, two script READMEs, the fallback-router catalog and playbook entries | Modified | Name the option, the setup and the source |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

Vibe's source settled the account model before any code: the keychain slot is per user, the file store is per home and one test-named switch turns the keychain fallback off. Stub `vibe` binaries then drove the helper and the fan-out runner, and two fan-out tests were each shown to fail with their fix removed. One live call through the helper ran on the first pool account, answered and left a refreshed sign-in in that pool.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Keep an account as its token file, copied per attempt | Vibe has no account switch, and the run's own home keeps its config, trust and hooks |
| Copy back only a later `expires_at` | A pool must never lose a newer sign-in to an older copy |
| Read an export only when this attempt wrote it | A retry reuses the output folder, and the first attempt's record made a crash read as a second quota refusal |
| Name a Vibe account by pool id in the ledger | Paths and tokens stay out of shared logs |
| Leave the live pools file unchanged until merge | The registry on main refuses a `vibeHome` entry and would stop every fan-out run that reads the file |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| `quota-failover-run`, `quota-pool-registry`, `cli-guards-quota-classes` suites | PASS, 61 passed |
| `fanout-run.vitest.ts -t "quota pool"` | PASS, 6 passed |
| Full runtime suite | PASS, 4589 passed, 9 skipped, exit 0 (baseline 4580 passed) |
| `npm run typecheck` | PASS, exit 0 |
| Documentation drift check | PASS, `"errors": []`, 54 passed |
| Live call through the helper on vibe-a | PASS, `PONG`, exit 0, refreshed sign-in copied back |
| Live switch on the shared pools file, vibe-a marked exhausted in a scratch state file | PASS, `PONG`, exit 0, the seeded token matched vibe-b, vibe-a untouched, vibe-b's refreshed token copied back |
| Barter after the re-pin: `quota-failover-run` and `quota-pool-registry` suites | PASS, 35 passed |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **The single-executor path reads no pools.** `dispatch-iteration.cjs` runs `/deep:review` and `/deep:research` with one executor and reads no pools for any kind, so a Vibe run there uses its own home's sign-in.
2. **Plan exhaustion wording was not seen live.** The `usage_limit` and `billing_denied` codes, the 402 status and the `billing_*` types cover the shapes in Vibe's source and the recorded 402 export.
3. **`VIBE_TEST_DISABLE_KEYRING` has a test name.** It was checked on `vibe 3.2.4`, which the runner pins, and the start check refuses a pool home with no token file.
4. **The pools file lives on this Mac only.** `~/.local/share/opencode-pools/quota-pools.json` now holds the Vibe entries for Skilled and Barter runs on this machine, with the earlier file kept as `quota-pools.json.bak-20261218`. Neither repository ships it.
<!-- /ANCHOR:limitations -->

---
