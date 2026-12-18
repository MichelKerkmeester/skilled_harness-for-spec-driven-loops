---
title: "Implementation Summary"
description: "The default bots test run drops from 465.05 s to 414.63 s: fewer stress repetitions, wall-clock budgets behind an opt-in stress run, and timer waits replaced by explicit synchronization."
trigger_phrases:
  - "test suite slimming implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/028-test-suite-slimming"
    last_updated_at: "2026-12-18T15:45:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Landed six slimming findings as six commits and recorded the before and after figures"
    next_safe_action: "Finish worktree 783 through sk-git after operator approval"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-028-test-suite-slimming"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.4 -->
# Implementation Summary

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 028-test-suite-slimming |
| **Completed** | 2026-12-18 |
| **Level** | 1 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

The default `npm test` run in the bots runtime now takes 414.63 s, down from the 465.05 s baseline on the same machine. That is about 50 s, or 11%, faster with 0 failed. The high-repetition races and the wall-clock budgets still run on request through `npm run test:stress`, which passed on all seven changed files.

Six findings from the Astra test-architecture review landed, one commit each:

| Finding | Commit | Change | Summed test time, before → after |
|---------|--------|--------|----------------------------------|
| 1 | `b29e6fb50da` | Drain race runs 5 rounds by default and 50 under stress. The barrier still makes the loser lose a claim in nearly every round: 49 of 50 at baseline and 5 of 5 now | race 61.0 s → 12.5 s |
| 3 | `640dcddc0eb` | Wall-clock budgets in shared-lease, gateway, sandbox and runner, plus the whole spend-window-timing file, run only under stress | spend-window-timing 2.29 s → skipped. runner 130.7 s → 127.5 s |
| 7 | `ad30916f099` | Shared-lease uses 5 distinct keys and 5 two-host races by default, 1,000 and 100 under stress | shared-lease 22.5 s → 14.9 s (with finding 3) |
| 2 | `d8604e05b4d` | Lease refresh contention is bounded by 300 acquisitions (5,000 under stress) instead of 4 s busy loops | lease-refresh-window 10.1 s → 3.0 s |
| 9 | `c5b665a987d` | The fake gateway upstream holds answers until released instead of answering after a delay | gateway 12.6 s → 8.7 s (with finding 3) |
| 10 | `51d7d3c51fe` | The sandbox start-report case is folded into the stdout case and the egress refusal case | sandbox 44.3 s → 39.9 s (with finding 3) |

Per-file times are the summed test durations Vitest reports for that file, from a run of the changed files on main before the edits and in the worktree after.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `runtime/tests/stress-support.ts` | Created | The `SKILLED_BOTS_STRESS=1` switch with `stressIt`, `stressDescribe` and `repetitions()` |
| `runtime/package.json` | Modified | Adds the `test:stress` script |
| `runtime/vitest.config.ts` | Modified | Names the stress run in the header comment |
| `runtime/tests/race.vitest.ts` | Modified | Round count through `repetitions(5, 50)` |
| `runtime/tests/shared-lease.vitest.ts` | Modified | p99 budget under stress, load repetitions through `repetitions()` |
| `runtime/tests/lease-refresh-window.vitest.ts` | Modified | Attempt-bounded contention with start and stop files |
| `runtime/tests/gateway.vitest.ts` | Modified | Hold and release in the fake upstream, per-call budget under stress |
| `runtime/tests/sandbox.vitest.ts` | Modified | Start-report assertions merged, budget under stress and retitled |
| `runtime/tests/runner.vitest.ts` | Modified | Pre-dispatch budget under stress |
| `runtime/tests/spend-window-timing.vitest.ts` | Modified | Whole file under stress |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The edits were made inline in worktree 783 on branch `worktrees/783-bots-test-suite-slimming`. The changed files were measured on main first and again after the edits. The settled-spend gateway case was checked against the old cap logic by reverting `reserveCall` in `lib/gateway.ts`: the case failed in 80 ms on "expected length 1 but got 2", and the library file was then restored clean. The typecheck, the stress run on the changed files and the full suite ran from the final tree before the six commits were split out of it.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Rationale |
|----------|-----------|
| The opt-in run is an environment switch plus an npm script, not a separate Vitest project | A project would need its own include list kept in step with the tests it gates. `it.runIf` keeps each budget next to the code it measures and needs no config change. This deviates from the spec's "opt-in project" wording |
| Keep the "more than half the rounds lost a claim" assertion in the race test | With the barrier the loser lost a claim in 49 of 50 baseline rounds and 5 of 5 new ones, so the assertion still proves the competition is real at 5 rounds |
| Retitle the sandbox budget | The old title claimed overhead over a host run, which the case never measured. It times a whole sandboxed dispatch |
| Run the full suite once on the final tree rather than after every commit | Each run takes about seven minutes. The commits were split from a tree that already passed, and each is a test-only change |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Status | Evidence |
|-------|--------|----------|
| Typecheck | Pass | `npm run typecheck` exit 0 |
| Full suite | Pass | `npm test`: 147 passed and 1 skipped files, 3525 passed and 6 skipped tests, 0 failed, Duration 414.63 s, exit 0 |
| Stress run | Pass | `SKILLED_BOTS_STRESS=1 npx vitest run` on the seven changed files: 7 files, 190 tests passed, exit 0 |
| Gateway mutation check | Pass | The settled-spend case fails against the pre-027 cap logic |
| Essential coverage | Pass | The concurrent drain race, both lease contention states and the shared-service fencing tests still run by default |

The 6 skipped tests are the 1 skipped at baseline plus the 5 budget cases now gated on the stress switch. The test count is 3531 against 3532 at baseline because finding 10 removed one sandbox case.
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Smaller timing assertions are untouched.** The review lists more in `action-kind`, `channel-imessage`, `channel-sms`, `conversation`, `cron-translator`, `fixture-candidate`, `run-cost`, `seatbelt` and `slot-lister`. They were out of scope for this pass.
2. **Findings 6, 8 and 11 to 23 are left for a later pass**, as the spec scoped.
3. **Durations depend on machine load.** Both full runs came from the same machine, but a single run per side cannot separate a 50 s saving from load noise exactly.
<!-- /ANCHOR:limitations -->
