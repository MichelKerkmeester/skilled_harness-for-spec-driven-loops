---
title: "Implementation Summary"
description: "Each test-suite finding landed as its own commit, and the bots suite runs in 394.11 s with 0 failures."
trigger_phrases:
  - "test suite slimming pass 2 implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/029-test-suite-slimming-pass-2"
    last_updated_at: "2026-12-18T16:02:52Z"
    last_updated_by: "generate-context"
    recent_action: "All findings committed; full suite 394.11 s, 0 failed"
    next_safe_action: "Review gate, then merge worktree 784 after operator approval"
    packet_purpose: "Purpose: Cut more default wall time and make each remaining test prove one named thing, keeping a change only when a before-and-after measurement shows a saving or a check shows the test still fails on the fault it guards."
    blockers: []
    key_files:
      - ".skilled/skills/system-skilled-bots/runtime/tests/seatbelt.vitest.ts"
      - ".skilled/skills/system-skilled-bots/runtime/tests/support.ts"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-029-test-suite-slimming-pass-2"
      parent_session_id: null
    session_ref:
      runtime: "claude"
      sessionId: "ba56c7ac-203c-4d7a-802c-d542986e6b01"
      workspace: "/Users/michelkerkmeester/worktrees/public/784-bots-test-suite-slimming-pass-2"
      savedAt: "2026-12-18T16:02:52Z"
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
| **Spec Folder** | 029-test-suite-slimming-pass-2 |
| **Completed** | 2026-12-18 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

The bots suite now runs in 394.11 s with 0 failures, down from the 413.24 s baseline on main. The biggest cut is one empty Git repository copied per test file instead of a `git init` per helper call, which took the 26 files that call it from 151.33 s to 117.76 s.

### Phase 29: test-suite-slimming-pass-2

Each remaining test now proves one named thing. Where a test re-ran the code it was checking, such as pricing a call a second time to get the expected charge, it now reads what the gateway actually recorded. Where a test pinned whole sentences that a golden test already holds, it now checks the code and the values. Wall-clock bounds that a busy machine can break run only in the stress run, while the behaviour checks on large inputs stay in the default run.

Every finding landed as its own commit. A speed finding stayed only when a before-and-after run of its files showed a saving, and a test-shape finding stayed only when a deliberate fault made the changed test fail.

### Per-finding results

Times are what Vitest reports for the named file or test, measured back to back before and after each change in worktree 784. The machine load average stayed between 14 and 20 throughout, so small deltas are noise and the check that decided each keep is named.

| Task | Commit | Change | Before → after | Keep check |
|------|--------|--------|----------------|------------|
| T003 | `c1633cdbd15` | Heartbeat tests end on the observed heartbeat | lease-heartbeat file 10.38 s → 4.00 s | Raising `leaseHeartbeatMs` to 30_000 failed on "saw 1 heartbeats before the deadline" |
| T004 | `005284bc968` | Run-control waits for the log size, then four polls | run-control file 38.94 s → 37.65 s | Ceiling tests 6397 → 5879 ms and 11929 → 11501 ms |
| T005 | `c279592ccf0` | Approved-config run proves a live fake sandbox; unreadable case asserts `config-invalid` | no runtime change | Forcing the host path failed on "expected -1 to be 1" |
| T006 | `e55f65d7d84` | Conformance cases from `it.each` over the capability matrix | no runtime change | All 101 test names identical to the baseline |
| T007 | `37c409bb14c` | One denial fixture for the six shared Git write targets | seatbelt file 11337 ms → 6639 ms | Pointing one row at a writable path failed naming "a sibling worktree index" |
| T008 | `45b1cc371ee` | `tempRepo()` copies a per-file empty repository template | 26 caller files 151.33 s → 117.76 s (summed 794.6 s → 518.8 s) | 935 of 935 tests pass, no template folder left in the temp dir |
| T009 | none needed | Status helpers already call `tempRepo()`, so T008 covers them | installer 120679 → 58368 ms, first-run-setup 38144 → 35793 ms | Measured in the T008 after run |
| T010 | `2248a998442` | Capped retry and recovery dispatched once | that test 369 ms → 211 ms | 27 passed, 1 skipped, as before |
| T011 | `f3ddaa14fcf` | Shared-spend test split; repeated under-cap check dropped | spend-window file 3548 ms → 3149 ms | `windowSpend` only reads, so the pause switch still proves the shared entry crossed the cap |
| T012 | `272724d51ac` | Partition check asks Vitest what each project collects | suite-shape 10 ms → 49 ms (costs 39 ms) | Excluding gateway.vitest.ts from the process project failed naming that file |
| T013 | `71555c9ee04` | Per-verb JSON refusal tests from one table | no runtime change | Titles identical; a wrong class on the channel list row failed that row |
| T014 | `6ff007703de` | Runner world's test marker checked in run-control | channel-imessage file 1354 ms → 909 ms | The check still runs in "says there is no live run to stop for an idle bot" |
| T015 | `68e9ba97271` | Unreported charge compared with the recorded hold | gateway file 3797 ms → 3706 ms | Charging twice the hold in `lib/gateway.ts` failed both tests; lib restored clean |
| T016 | none | No project reclassification | light 4.45 s, process 515.73 s | See Key Decisions |
| T017 | `ca5bbd7b34b` | Digest and nonce format left to the narrowing suite | no runtime change | A sha1 digest and a base64 nonce failed eight narrowing tests |
| T018 | `6439ad910c9` | Codes and values instead of whole sentences | no runtime change | Golden suite pins `help all`; the cap sentence stays pinned at gateway.vitest.ts line 763 |
| T019 | `9365a1054b6` | Six per-test timeouts equal to the project default dropped | no runtime change | `rg 120_000 tests/shared-lease.vitest.ts tests/race.vitest.ts` prints only the afterEach hook limit at `tests/race.vitest.ts:51` |
| T020 | `723802bf1fa`, `61e3a37576a` | Three throughput tests to `stressIt`, seven bounds behind `STRESS` | three moved tests cost 29 ms together | Default run skips 3 of 65; stress runs pass 65 of 65 and 161 of 161 |

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `runtime/tests/support.ts` | Modified | Per-file empty repository template |
| `runtime/tests/lease-heartbeat.vitest.ts`, `run-control.vitest.ts`, `sandbox.vitest.ts`, `channel-conformance.vitest.ts`, `seatbelt.vitest.ts` | Modified | Event waits, sandbox receipt, conformance table, one denial fixture |
| `runtime/tests/gateway.vitest.ts`, `spend-window.vitest.ts`, `suite-shape.vitest.ts`, `cli-json-error.vitest.ts`, `channel-imessage.vitest.ts` | Modified | Duplicate dispatch, shared-spend split, real partition check, verb table, marker move |
| `runtime/tests/approval-run-path.vitest.ts`, `cli-verb-aliases.vitest.ts`, `shared-lease.vitest.ts`, `race.vitest.ts` | Modified | Owner-only assertions, no pinned prose, no repeated timeouts |
| `runtime/tests/action-kind`, `channel-sms`, `conversation`, `cron-translator`, `fixture-candidate`, `run-cost`, `slot-lister` `.vitest.ts` | Modified | Wall-clock bounds moved to the stress run |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

Each finding went to an OpenCode Go worker (`deepseek-v4.1-flash` at max) as one short brief with one allowed write path, one dispatch at a time. Every diff was read before it was kept. The files were measured before the dispatch and again after, and the keep check in the table above ran before the commit. Mutations to `runtime/lib/` were reverted at once, and `git diff --stat main -- runtime/lib` printed nothing after each.

The full `npm test` ran once on the final tree: 147 files passed, 1 skipped, 3518 tests passed, 9 skipped, Duration 394.11 s, exit 0. The load average during that run was 8 to 10, lower than during the baseline, so part of the gap below 413.24 s comes from a quieter machine. Skipped tests rose from 6 to 9, exactly the three tests moved to the stress run. The stress run then covered all 21 changed test files.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| No project reclassification for finding 15 | The light project took 4.45 s against 515.73 s for process in the T002 baseline, so the most a light-project reshuffle could save is under 1% of the suite. Moving process-spawning files changes worker contention with no measured gain. |
| One denial test with a named six-row loop instead of six tests | The file's `afterEach(cleanupTemp)` deletes every temp folder after each test, so a shared fixture across tests is not possible. Each row passes its name to every expect, so a failure still names the target. |
| `%s` titles instead of `$name` in `it.each` | Vitest quotes string values interpolated with `$`, which would have changed the test titles. |
| Keep T012 despite a 39 ms cost | The old check only read the top tests folder with a hand-made glob. The new one fails when Vitest itself would not collect a file, at any depth. |
| Keep T020's three moved tests despite a 29 ms saving | Their only assertion is a wall-clock bound, which fails on a machine as loaded as this one. Other tests cover their behaviour. |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| `npm test` in `runtime/` | 147 passed, 1 skipped, 0 failed; 3518 tests passed, 9 skipped; Duration 394.11 s (baseline 413.24 s); exit 0 |
| `npm run typecheck` | exit 0 after every change |
| `git diff --stat main -- runtime/lib` | empty |
| Stress run on changed files | `SKILLED_BOTS_STRESS=1` over 21 changed files: 482 passed, exit 0 |
| Mutation checks for T003, T005, T007, T012, T013, T015, T017 | each failed on the fault and passed after the revert |
| Review gate: one read-only OpenCode Go review in place of the Agent-tool @review, recorded as a deviation | Five P2 findings. Two rejected after checking: the seatbelt profile deny stays asserted at seatbelt.vitest.ts line 124, and signed SMS posts still answer 200 at channel-sms.vitest.ts line 510. Three fixed: each hold pinned to a literal, the 402 body checks the $0.018 amount, and the conformance driver checks the literal 65/38/27 counts again. A 4_096_000 default output budget and a dropped react operation now fail. |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **The golden suite does not pin the unknown-verb line.** The `bots: ` prefix is still asserted in full by `tests/cli-logic.vitest.ts:257`, which expects `bots: unknown verb: teleport`, so only the golden copy of that line was dropped.
2. **Timings are noisy.** The load average stayed near 15 to 20 from other apps, so deltas under a few hundred milliseconds are not evidence. The keep decisions for those findings rest on the fault checks.
<!-- /ANCHOR:limitations -->
