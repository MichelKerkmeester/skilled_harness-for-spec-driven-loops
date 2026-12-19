---
title: "Implementation Summary"
description: "A bridged bots run now carries its spend from host to host, so a re-claimed run can no longer spend its cap once per host. Failed run-state writes refuse the run, and six smaller defects are fixed."
trigger_phrases:
  - "bots runtime fixes implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-deep-loop/review-lineage/006-cross-phase-deep-review/004-remediation/002-bots-runtime-fixes"
    last_updated_at: "2026-12-19T06:27:02Z"
    last_updated_by: "generate-context"
    recent_action: "Child 002 spec written with the mirror-spend-on-renew design"
    next_safe_action: "Record the step 11 review, then commit child 002"
    packet_purpose: "Purpose: Every confirmed bots runtime finding is fixed, and each behavior fix is held by a test."
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:bc53f511fd63753364fbec629770ae1ed37f94c8908736ffbf001b6c02a6a26d"
      session_id: "scaffold-002-bots-runtime-fixes"
      parent_session_id: null
    session_ref:
      runtime: "claude"
      sessionId: "26f0e159-8dcc-4ef4-8bb4-5b1d4843a39e"
      workspace: "/Users/michelkerkmeester/MEGA/Development/Skilled"
      savedAt: "2026-12-19T06:27:02Z"
      locatorKind: "transcript_path"
      version: 1
    completion_pct: 15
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
<!-- FILL: Fill the folder name, the completion date and the level. Use the real date. GOOD: `004-rotate-logs-keep`. Completed 2026-10-24. Level 1. WEAK: Folder: TBD. -->

| Field | Value |
|-------|-------|
| **Spec Folder** | 002-bots-runtime-fixes |
| **Completed** | 2026-12-19 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

A bridged run that another host re-claims now starts from the spend the first host reported, so its cap holds across hosts. Two run-state writes that failed silently now stop the run with a `state-service-unavailable` refusal, as the first write already did.

### Phase 2: bots-runtime-fixes

Before this change the bridge started each claimed ready run as a fresh run, so the gateway opened a new empty ledger on whichever host ran it. If your host lost its lease mid-run, the next host spent the cap again from zero. Now the ledger is keyed by the ready run, every lease renewal reports its spend, the state service keeps the highest value it has seen, and the claiming host raises its local ledger to that value before the run starts. The spend reader counts only what a host spent itself, so the cross-host spend window never counts carried spend twice.

The rest are smaller: a sandbox fast-forward now checks the host branch as well as its commit, a refused shared spend write pauses the bot closed, and four comments and one constant now say what the code does.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/skills/system-skilled-bots/runtime/lib/gateway.ts` | Modified | Route `ledgerKey`, `raiseLedgerFloor`, `ready-` ledgers read net of `carriedUsd` |
| `.skilled/skills/system-skilled-bots/runtime/lib/spend-window.ts` | Modified | Resolves and dedupes `ready-` ledger entries by their run |
| `.skilled/skills/system-skilled-bots/runtime/lib/bridge.ts` | Modified | `ready-<id>` ledger key, floor raised from the claim, spend sent on renew |
| `.skilled/skills/system-skilled-bots/runtime/state-service/server.ts` | Modified | `spent_usd` column with migration, highest renewed spend kept and returned on claim, lease term imported |
| `.skilled/skills/system-skilled-bots/runtime/lib/runner.ts` | Modified | `ledgerKey` threaded to the route, failed tree writes refused, refused spend write pauses closed, JSDoc |
| `.skilled/skills/system-skilled-bots/runtime/lib/sandbox.ts` | Modified | Host branch check before the fast-forward |
| `.skilled/skills/system-skilled-bots/runtime/lib/request-drain.ts`, `.skilled/bin/bots.cjs` | Modified | Comments match the retry and the channel-list read |
| `.skilled/skills/system-skilled-bots/runtime/tests/{gateway,bridge,shared-lease,sandbox,spend-window}.vitest.ts` | Modified | One case or more per behavior fix |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

DeepSeek Flash max workers wrote the gateway, state service and sandbox changes, and the orchestrating session wrote the runner and bridge changes and read every worker diff in full. Each behavior case was then run with its fix reverted, where it failed, and with the fix restored, where it passed. The nine suites and `npm run typecheck` ran last on the final tree.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Mirror spend on renew, chosen by the operator over parking re-claimed runs | It keeps re-claim working after a lost lease and bounds the overshoot to the calls since the last renewal |
| Record carried spend in the ledger as `carriedUsd` | The spend window sums every host's own spend, so a carried amount counted as local spend would be counted twice |
| Keep the highest renewed value with `MAX` in the state service | A late or replayed renewal with a lower value can then never lower the floor a later host inherits |
| Put the runner cases in `shared-lease.vitest.ts` | That suite runs the real state service, and a proxy in front of it can fail one chosen write |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Nine bots suites | PASS, `Tests  258 passed | 4 skipped (262)` against a baseline of 242 |
| Step 11 review | No P0. One P1 found to predate the change (Known Limitations 2). One P2 fixed: ready-ledger owners now resolve to the latest local attempt |
| `npm run typecheck` | PASS, exit 0 |
| Revert check | PASS, every new behavior case failed with its fix reverted |
| `validate.sh --strict` | PASS, `RESULT: PASSED` |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Spend after the last renewal is not carried.** A host that loses its lease can spend up to one renewal interval of calls that the next host never learns about, because its final report is fenced. Shorten the renewal interval if that window matters.
2. **The rolling window can miss a dead host's renewed spend.** When a host renews, then dies before its shared-spend entry is written, the next host carries that spend against the per-run cap but the rolling window still counts only the new host's own spend. This predates the change. Counting carried spend in the window would double-count it whenever the first host did write its entry, so a fix needs the window to match carried spend against shared entries by run. It is left for a follow-up.
<!-- /ANCHOR:limitations -->

---
