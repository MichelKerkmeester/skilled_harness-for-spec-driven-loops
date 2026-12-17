---
title: "Implementation Summary"
description: "Open with a hook: what changed and why it matters. One paragraph, impact first."
trigger_phrases:
  - "recovery decider and retry ladder implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/017-quota-and-stall-recovery/002-recovery-decider-and-retry-ladder"
    last_updated_at: "2026-12-17T07:04:51Z"
    last_updated_by: "generate-context"
    recent_action: "Built phase 002: recovery decider, delayed requeue and reset wait"
    next_safe_action: "Build phase 003 quota-pool registry and account switch"
    packet_purpose: "Purpose: One pure decider picks the recovery action for every quota-family failure, and the pool and the wait checkpoint carry that action out."
    blockers: []
    key_files:
      - ".skilled/skills/system-deep-loop/runtime/scripts/lib/quota-recovery.cjs"
      - ".skilled/skills/system-deep-loop/runtime/scripts/fanout-pool.cjs"
      - ".skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs"
    session_dedup:
      fingerprint: "sha256:1a8780e7beedf26cb2dcc5ee1ebd4c074362a5fde0eb96264d1369bf3f26f04d"
      session_id: "scaffold-002-recovery-decider-and-retry-ladder"
      parent_session_id: null
    session_ref:
      runtime: "claude"
      sessionId: "cbcf205f-d661-4c9d-a038-8904d3a2f791"
      workspace: "/Users/michelkerkmeester/worktrees/public/726-omega-recs-build"
      savedAt: "2026-12-17T07:04:51Z"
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
<!-- FILL: Fill the folder name, the completion date and the level. Use the real date. GOOD: `004-rotate-logs-keep`. Completed 2026-10-24. Level 1. WEAK: Folder: TBD. -->

| Field | Value |
|-------|-------|
| **Spec Folder** | 002-recovery-decider-and-retry-ladder |
| **Status** | Complete |
| **Completed** | 2026-12-17 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

A fan-out worker that hits a provider limit is no longer retried within seconds into the same limit. A throttled worker now backs off 1, 5 and then 15 minutes, a worker with a known reset waits for it (up to 6 hours), and a spent quota with nowhere to go fails at once with the reason on its ledger row.

### Phase 2: recovery-decider-and-retry-ladder

`decideQuotaAction` is a pure table from failure class, reset time and quota-pool registry to one of four verdicts: `retry_after_delay`, `reroute`, `wait_until_reset` or `fail`. A lineage gets at most 3 recoveries in any rolling hour. The pool sends every `rate_limit` and `quota` failure through it instead of its plain retry rule. A delayed lineage leaves the queue and holds no slot until its delay ends, and the pool stays open while any lineage waits. A wait for a known reset runs through the runner's wait checkpoint, kept in the lineage's own folder as `quota-wait-checkpoint.json`. Every recovery writes `quota_action`, `delay_ms` and `quota_reason` on its `retry_scheduled` row.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/skills/system-deep-loop/runtime/scripts/lib/quota-recovery.cjs` | Created | The decider, the ladder and the caps |
| `.skilled/skills/system-deep-loop/runtime/scripts/fanout-pool.cjs` | Modified | Quota-family failures go through the decider; delayed requeue; event fields; `rate_limit` rollup bucket |
| `.skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs` | Modified | `waitForQuotaReset` and the pool's `quotaRecovery` option |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/quota-recovery.vitest.ts` | Created | 14 decision-row cases |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/fanout-pool.vitest.ts` | Modified | 3 quota-recovery cases with a fake clock; the rollup expectations gain `rate_limit: 0` |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The baseline pair ran first (305 passed). The decider went in with its tests, then the pool wiring, then the runner's wait hook. The decider tests, the pool tests and the baseline pair then ran again, and all passed (308).
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Quota-family failures follow the decider's caps, not `maxRetries` | `maxRetries` defaults to 0, which would switch recovery off in every default run. The hourly cap bounds it instead. |
| A recovery still advances the attempt number | Attempt numbers name per-attempt logs and ledger rows, so they must stay unique. A later timeout retry therefore sees the recoveries in its count. |
| The decider takes a fourth `options` argument | The hourly cap needs the lineage's recovery history, and the clock comes from the caller so a decision replays the same. |
| A `quota` with a reset inside 6 hours waits too | The plan's reset rule names no class, and a weekly allowance that resets in 3 hours is worth waiting for when no other pool exists. |
| `reroute` falls back to `fail` until a caller applies it | The pool can only move a lineage through a `reroute` hook, which phase 003 supplies. |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| `node -e` decider call from T003 | `retry_after_delay` |
| `npx vitest run tests/unit/quota-recovery.vitest.ts` | exit 0, 14 passed |
| `npx vitest run tests/unit/fanout-pool.vitest.ts` | exit 0, 59 passed |
| `npx vitest run tests/unit/fanout-pool.vitest.ts tests/unit/fanout-run.vitest.ts` | exit 0, 308 passed, baseline 305 |
| `node --check` on the three scripts | exit 0 |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **SC-002 was proven at the pool, not in a live fan-out.** The fake-clock pool test shows `retry_scheduled` with `delay_ms: 60000` and no early start. A scripted end-to-end 429 run would take about 20 minutes of real backoff, so it was not run.
2. **A wait does not survive a runner restart.** The lineage's checkpoint records when it will run again, but a restarted run does not read it back and starts the lineage at once.
<!-- /ANCHOR:limitations -->

---


