---
title: "Implementation Summary"
description: "OpenCode Go calls from fan-out, opencode and pi now move to the next account with quota left, and a spent account is skipped by every caller until it resets."
trigger_phrases:
  - "account failover dispatch implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/017-quota-and-stall-recovery/005-account-failover-dispatch"
    last_updated_at: "2026-12-17T16:06:30Z"
    last_updated_by: "generate-context"
    recent_action: "Built and verified account failover for opencode, pi and fan-out"
    next_safe_action: "Commit, merge origin/main and push; operator writes the go-a pi key"
    packet_purpose: "Purpose: Every OpenCode Go call, fan-out or single, opencode or pi, runs on the first account with quota left and skips an account any caller already found spent."
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:b40c6d7e8d465f6d687041a230bf869a4015cd64392b4273035632f26fa3784e"
      session_id: "scaffold-005-account-failover-dispatch"
      parent_session_id: null
    session_ref:
      runtime: "claude"
      sessionId: "3b0a64dc-bc52-4df0-bb90-9a35799bc320"
      workspace: "/Users/michelkerkmeester/worktrees/public/726-omega-recs-build"
      savedAt: "2026-12-17T16:06:30Z"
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
| **Spec Folder** | 005-account-failover-dispatch |
| **Completed** | 2026-12-17 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

An OpenCode Go call no longer gets stuck on a spent account. Fan-out lineages and single `opencode` or `pi` calls now run on the first account with quota left, and an account one caller found spent is skipped by every later caller until it resets.

### Automatic OpenCode Go account failover for single dispatches and fan-out

You dispatch through `quota-failover-run.cjs opencode ...` or `quota-failover-run.cjs pi ...` with the arguments you already use. The helper reads your accounts from `~/.local/share/opencode-pools/quota-pools.json`, runs the call on the first account not marked in `exhausted.json` beside it, and on a usage-limit reply marks that account and retries on the next one. A fan-out run reads and writes the same marks, so a new lineage starts past a spent account instead of spending a failed call on it.

pi keeps its key in its agent folder and ignores `OPENCODE_API_KEY`, so an account serves pi when its data home holds `pi-agent/auth.json`. The helper and the runner point pi at that folder through `PI_CODING_AGENT_DIR` and link your other pi files into it.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `runtime/scripts/lib/quota-account-state.cjs` | Created | Shared marks and holds |
| `runtime/scripts/quota-failover-run.cjs` | Created | Single-dispatch failover |
| `runtime/scripts/lib/quota-pool-registry.cjs` | Modified | Skip marked accounts, pin the dispatched pool, pi grant |
| `runtime/scripts/fanout-pool.cjs`, `runtime/scripts/fanout-run.cjs` | Modified | Mark the account before a reroute |
| `runtime/tests/unit/*` and `runtime/tests/_support/*` | Created and modified | State, helper, registry, hook and ledger-row cases; test state kept in memory |
| cli-opencode and cli-pi dispatch docs, the fallback-router catalog entry, two script READMEs | Modified | Name the helper and the shared marks |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

Two probes settled pi's key source before any code: an env key left pi on the spent account and a per-account agent folder moved it. The helper and registry were tested with stub `opencode` and `pi` binaries that fail on a leaked key or a missing `--standalone`. One live call then ran with the spent Barter account listed first, and it moved to the proton account and answered `ok`.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Mark the account, not the pool | One monthly limit spends every model on that account |
| Hold an account six hours when no reset is printed | One failed call after the hold re-tests it, cheaper than skipping a usable account for weeks |
| Keep a lineage on the pool it was dispatched on | Marking its account would otherwise make the reroute start from the wrong pool, which the first full run caught |
| Put pi's key in `<data home>/pi-agent/auth.json` | pi ignores `OPENCODE_API_KEY`, and a key on the command line would show in the process list |
| Read pi's stderr even on exit 0 | pi's exit code is no availability signal |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Quota suites (`quota-account-state`, `quota-failover-run`, `quota-pool-registry`, `fanout-pool`) | PASS, 94 passed |
| `fanout-run.vitest.ts -t "quota pool"` | PASS, 4 passed |
| Full runtime `npm test` | 4555 passed, 9 skipped, 4 failed; the 4 are contract-digest tests that fail the same with this change stashed |
| `npm run typecheck` | PASS, exit 0 |
| Live call, spent Barter account first | PASS, moved to the proton account, `ok`, exit 0 |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **pi has one account until the operator writes a second key.** Put the proton account's OpenCode Go key in `~/.local/share/opencode-pools/go-a/pi-agent/auth.json`; until then pi calls run unchanged.
2. **A retry follows partial output.** The helper streams as it goes, so a call that hits its limit part-way has printed that part before the retry.
3. **Two writers can race on the state file.** One lost mark costs one extra failed call later, never a wrong dispatch.
<!-- /ANCHOR:limitations -->

---


