---
title: "Implementation Summary"
description: "Open with a hook: what changed and why it matters. One paragraph, impact first."
trigger_phrases:
  - "quota error classes and reset parse implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/017-quota-and-stall-recovery/001-quota-error-classes-and-reset-parse"
    last_updated_at: "2026-12-17T06:58:13Z"
    last_updated_by: "generate-context"
    recent_action: "Built phase 001: rate_limit class and reset parser, suites at baseline"
    next_safe_action: "Build phase 002 recovery decider and retry ladder"
    packet_purpose: "Purpose: A short rate limit is classed as retryable and its reset time, when printed, travels with the failure, while real allowance exhaustion stays `quota`."
    blockers: []
    key_files:
      - ".skilled/skills/system-deep-loop/runtime/scripts/lib/cli-guards.cjs"
      - ".skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs"
      - ".skilled/skills/system-deep-loop/runtime/tests/unit/cli-guards-quota-classes.vitest.ts"
    session_dedup:
      fingerprint: "sha256:46e6b68325790ca0ac327e28e9160a1750461a4f7f65b97b241b3a724a151d7a"
      session_id: "scaffold-001-quota-error-classes-and-reset-parse"
      parent_session_id: null
    session_ref:
      runtime: "claude"
      sessionId: "cbcf205f-d661-4c9d-a038-8904d3a2f791"
      workspace: "/Users/michelkerkmeester/worktrees/public/726-omega-recs-build"
      savedAt: "2026-12-17T06:58:13Z"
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
| **Spec Folder** | 001-quota-error-classes-and-reset-parse |
| **Status** | Complete |
| **Completed** | 2026-12-17 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

A fan-out worker that hits a plain 429 now fails as `rate_limit`, which is retryable, instead of as a terminal `quota`. When the provider prints when its limit resets, that time now travels on the failure as `reset_at`, ready for phase 002 to wait on.

### Phase 1: quota-error-classes-and-reset-parse

`detectQuotaExhaustion` checks every output line for spent-allowance wording first and only then for throttling wording, and returns which it found as `kind`. So output that mentions both a 429 and an exhausted quota stays a quota. `parseQuotaResetAt` reads a reset from a retry-after value, an epoch or ISO value, or a printed wall-clock time such as "resets 12:50pm (Europe/Amsterdam)". It returns null for anything unreadable, in the past or more than 7 days out. The runner passes the kind and the reset into the failure, and the failure message now says "provider rate limited" when that is what happened.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/skills/system-deep-loop/runtime/scripts/lib/cli-guards.cjs` | Modified | `rate_limit` class, split pattern lists, `parseQuotaResetAt`, `reset_at` on the result |
| `.skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs` | Modified | Both quota sites set `quotaKind`, `quotaResetAt` and a kind-specific reason and message |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/cli-guards-quota-classes.vitest.ts` | Created | 26 table cases for the split and the parser |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/cli-guards-needs-input.vitest.ts` | Modified | The exact-shape assertion now includes `kind: 'quota'` |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/fanout-claude-stream-json.vitest.ts` | Modified | The same exact-shape update |
| `.skilled/skills/system-deep-loop/runtime/lib/result-envelopes/legacy-shadow.ts` | Modified | The legacy shadow reports `reset_at: null`, so its parity test still matches the live classification. Added after the full suite caught the shape change during phase 003 |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The baseline suites ran first (261 passed). The classifier change went in, then the two runner sites, then the new test file. The measured command, the new tests and the baseline suites ran again in that order, and all passed.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| "rate limit exceeded" moved to the rate-limit list along with "too many requests" | Left in the exhaustion list it would have kept throttling terminal, the exact bug this phase fixes. "usage limit" and "credit limit" stay exhaustion. |
| A bare 429 matches only at line start or after status, http, error or code | A count such as "processed 429 files" must not read as throttling. |
| `failure.reason` carries the kind (`quota` or `rate_limit`) | The pool copies `reason` into the bounded error, so the ledger row names what happened. |
| The pool's failure-class rollup is left for phase 002 | Phase 002 already edits `fanout-pool.cjs` and its tests. Until then a `rate_limit` failure is counted in no rollup bucket. |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Measured command, with `quotaKind:q&&q.kind` added as the runner now passes it | `{"quota":{"cause":"Error: 429 Too Many Requests","kind":"rate_limit"},"failure_class":"rate_limit","retryable":true,"retry_verdict":"transient"}`, exit 0 |
| `npx vitest run tests/unit/cli-guards-quota-classes.vitest.ts` | exit 0, 26 passed |
| `npx vitest run tests/unit/cli-guards-needs-input.vitest.ts tests/unit/fanout-run.vitest.ts` | exit 0, 2 files, 261 passed, equal to the baseline |
| `npx vitest run tests/unit/fanout-claude-stream-json.vitest.ts tests/unit/cli-guards-quota-classes.vitest.ts` | exit 0, 34 passed |
| `node --check` on both scripts | exit 0 |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **The spec's measured command needs one more argument.** As written it passes only `quotaExhausted`, which carries no kind, so it still prints `quota`. The runner passes `quotaKind`, and the command above shows the result with it.
2. **No real DeepSeek reset line was available.** The recorded ledgers hold none, so the parser's forms come from the OpenCode Go refusal, the Hapimatic sample and common header forms. A DeepSeek format the parser misses leaves `reset_at` null, and phase 002 then falls back to its fixed ladder.
<!-- /ANCHOR:limitations -->

---


