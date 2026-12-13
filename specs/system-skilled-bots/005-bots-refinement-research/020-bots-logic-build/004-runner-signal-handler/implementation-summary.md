---
title: "Implementation Summary: Phase 4: runner-signal-handler"
description: "A run whose process is sent SIGTERM or SIGHUP now ends its child's process group, records itself as runner-killed and frees its lease before the signal ends the process, and the drain quarantines such a run."
trigger_phrases:
  - "runner signal handler implementation summary"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/020-bots-logic-build/004-runner-signal-handler"
    last_updated_at: "2026-12-13T02:40:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Built the runner signal handler and recorded the gate evidence"
    next_safe_action: "Review and merge into the integration branch"
    blockers: []
    key_files:
      - ".skilled/skills/system-skilled-bots/runtime/lib/runner.ts"
      - ".skilled/skills/system-skilled-bots/runtime/tests/runner-kill.vitest.ts"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "build-020-004"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
# Implementation Summary

<!-- SPECKIT_LEVEL: 2 -->
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core + level2-verify | v2.2 -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 004-runner-signal-handler |
| **Completed** | 2026-12-13 |
| **Level** | 2 |
| **Status** | Complete |

<!-- /ANCHOR:metadata -->
---

<!-- ANCHOR:what-built -->
## What Was Built

A schedule reinstall, a job bootout, a logout or a service stop used to end a running bot with no record. The run stayed open until a later run reclaimed its lease and closed it as `unknown`. On macOS its executor child, which leads a process group of its own, kept working until its deadline. Now each run watches SIGTERM and SIGHUP from its seed until it has closed.

- **The signal ends the run's current child group.** The handler sends SIGTERM to the group the spawn named and waits the grace. It sends SIGKILL to whatever is left, then waits up to 2 s more. The group is the executor's during dispatch and the shell's during a precheck, postcheck or until check. It always comes from the spawn and never from disk.
- **The run records itself as `runner-killed`.** The signal aborts the dispatch the way `bots stop` does. The run's own flow then writes one terminal record: reason `runner-killed`, class `environment`, with the signal name as its detail. A signal caught before the lease writes the record and takes no lease. A signal during the precheck or the postcheck also records `runner-killed`, not a check failure. A stop the operator already asked for keeps its own reason. So does a parked question.
- **The lease is freed.** The lease release moved into `releaseRunLease` and now runs once, through the watch. A run that cannot close itself within 2 s of its child group ending is closed by the handler: the record (unless the run wrote one), then the lease. A guard drops any later write from the run's suspended flow, so the run keeps one record.
- **The signal goes on.** Once the run is closed and its group has ended, the handlers come off. The signal is raised again if no other listener is left, so the process ends with the signal's own status. A signalled run starts no delivery; its notices stay queued on the record.
- **The handlers live only for the run.** A run that ends normally removes both listeners. A process that added its own listener for the signal, such as a chat send, keeps its behavior: its listener asks the run to stop, and the run handler leaves that signal alone.
- **The drain quarantines `runner-killed`.** It joins the no-retry set, so a killed run is never dispatched twice.

### Token cleanup beside the handler

The token-file handler in `github-app.ts` (`withRunToken`) keeps working beside the run handler rather than hooking into it. Both follow the same rule: remove your own state, then raise the signal again only when no other listener is left. A hold's listener runs, removes its file and leaves the signal to the run handler, which raises it once the run is closed. The run handler must not mistake a hold's listener for one the process added for itself, so `github-app.ts` now marks its listeners and exports `isRunTokenListener`. No run calls `withRunToken` on this branch yet, so the pairing is covered by the marker test and the shared rule. No combined run-and-hold test exists yet.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/skills/system-skilled-bots/runtime/lib/runner.ts` | Modified | `watchRunSignals`, `releaseRunLease`, `closeSignalledRun`, the dispatch abort, the precheck group hook, the late-signal exit, `RUNNER_SIGNALS`, `runner-killed` in `FAILED_RUN_REASONS` and `DETAILED_EXITS`, the one-record guard in `writeTerminal` |
| `.skilled/skills/system-skilled-bots/runtime/lib/run-record.ts` | Modified | The `RUNNER_KILLED` exit reason |
| `.skilled/skills/system-skilled-bots/runtime/lib/run-control.ts` | Modified | `endChildGroup` exported for the handler |
| `.skilled/skills/system-skilled-bots/runtime/lib/request-drain.ts` | Modified | `runner-killed` joins `NO_RETRY_FAILURES` |
| `.skilled/skills/system-skilled-bots/runtime/lib/github-app.ts` | Modified | Token-hold listeners marked, `isRunTokenListener` exported |
| `.skilled/skills/system-skilled-bots/runtime/tests/runner-kill.vitest.ts` | Modified | Spawn-and-signal cases for SIGTERM and SIGHUP, a SIGTERM-ignoring child with a second signal, the own-listener and handler-removed case |
| `.skilled/skills/system-skilled-bots/runtime/tests/request-queue.vitest.ts` | Modified | The `runner-killed` routing row |
| `.skilled/skills/system-skilled-bots/runtime/tests/github-app.vitest.ts` | Modified | A hold's listener is marked, another is not |
| `.skilled/skills/system-skilled-bots/runtime/tests/fixtures/stub-executor/codex-stub.cjs` | Modified | `STUB:ignore-term` directive |
| `scratch/stop-path.md` | Created | How the stop verb ends a group and how the lease is freed (T002) |

<!-- /ANCHOR:what-built -->
---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The worktree `704-r020-004` was already at `f8cef094476`, the integration head; the fast-forward merge reported "Already up to date". I read the stop path first, then wrote the code and the tests. To prove the tests catch the defect, I put back the base versions of the five library files for one run. `tests/runner-kill.vitest.ts tests/request-queue.vitest.ts` then printed 5 failed | 55 passed (60): the routing row and all four new runner-kill cases. Then I restored the fixed files and ran the gates below from the final state.

<!-- /ANCHOR:how-delivered -->
---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Rationale |
|----------|-----------|
| Grace of 5 s, the dispatch's own `DISPATCH_KILL_GRACE_MS`, not the proposed 10 s | The aborted dispatch already sends SIGKILL at 5 s, so a 10 s handler grace would never be reached. 5 s matches a timeout and `bots stop`, and leaves room under launchd's default 20 s exit timeout. |
| The run's own flow writes the record; the handler writes it only as a fallback | The stop path already ends a dispatch and records it consistently, with tree, result event and streak. The fallback covers a run stuck in an await, within the grace plus 2 s. |
| Raise the signal again once the run is closed, rather than call `process.exit` | The process ends with the signal's conventional status. A chat or channel CLI, or a second run in the same drain process, still has its own listener act first. |
| Leave a signal to a listener the process added itself | Without this, `chat --message` would record `runner-killed` where it records `stopped-by-operator` today. |
| Skip delivery for a signalled run | A send may hang on the network while launchd or systemd waits. The record is written first and the notices stay queued on it. |
| Keep the SIGKILL test expecting `unknown` | See Deviations. |
| Not streak-exempt | `runner-killed` counts toward the failure streak, as `unknown` did before. Exempting it would change fatigue behavior outside this phase's scope. |

<!-- /ANCHOR:decisions -->
---

<!-- ANCHOR:verification -->
## Verification

| Test Type | Status | Notes |
|-----------|--------|-------|
| Before the fix | Fails as expected | `tests/runner-kill.vitest.ts tests/request-queue.vitest.ts` with the base library files: 5 failed / 55 passed (60) |
| Runner kill | Pass | `npx vitest run --no-coverage tests/runner-kill.vitest.ts`: 5 passed (5), 0 failed |
| Per criterion | Pass | `-t SIGHUP` 1 passed, `-t group` 3 passed, `-t lease` 3 passed, `-t 'handler removed'` 1 passed, `request-queue.vitest.ts -t routeOutcome` 35 passed, 0 failed each |
| Targeted set | Pass | the 55 test files that import runner.ts, run-control.ts, request-drain.ts or github-app.ts, plus cli-chat, cli-channel, run-record, orphan-recovery, import-closure and suite-shape: 55 passed (55), 1126 passed (1126), 0 failed, exit 0. The baseline on the base files was 1120 passed (1120), so the delta is +6 tests, all passing |
| Typecheck | Pass | `npm run typecheck` exit 0, before and after |
| Stray processes | Pass | `pgrep -f codex-stub.cjs` after the runs: no process, exit 1 |

The whole runtime suite was not run in this worktree. The builder brief reserves it for the coordinator's run on the integration branch at merge time.

### Test Coverage Summary

| Surface | Happy path | Edge case |
|---------|------------|-----------|
| SIGTERM to a running CLI | Record `runner-killed`, group gone, lease folder empty, next run completes | A child that ignores SIGTERM is ended by SIGKILL after the grace, and a second signal changes nothing |
| SIGHUP | Same record and lease | - |
| Handler life | Removed when the run ends | A process listener of its own keeps the signal, and the run completes |
| Drain routing | `runner-killed` routes to quarantine | Every `FAILED_RUN_REASONS` entry still has a row |
| Token marker | A hold's listener is marked | A plain listener is not |

<!-- /ANCHOR:verification -->
---

## NFR Verification

| NFR ID | Target | Actual | Status |
|--------|--------|--------|--------|
| NFR-P01 | Record and lease within the grace plus 2 s | The SIGTERM-ignoring case ends in about 5 s after the signal, and the test asserts at least the grace; the handler falls back at 2 s after the group ends | Pass |
| NFR-S01 | Only the run's own group | `watch.child` is set from the spawn's pid in `onSpawn` and `runPrecheck`, never from a side file | Pass |
| NFR-R01 | A second signal writes no second record | The listener returns once a signal is caught; the second-signal case passes | Pass |

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **SIGKILL.** It cannot be caught, so a run ended that way is still closed as `unknown` by the next run, as before.
2. **Channel listener jobs.** `bots channel listen` adds its own SIGTERM listener, so a run it drains in-process leaves SIGTERM to the listener, as before this phase. SIGHUP there is handled by the run.
3. **Synchronous steps.** A run blocked in a synchronous call, such as a worktree create, handles the signal only once that call returns.
4. **Live checks.** A systemd stop on the Linux VM and a launchd bootout mid-run on macOS were not run live; both are operator checks in the parent spec. The spawn-and-signal tests stand in for them.
5. **README.** CHK-042 (P2) is deferred. Files to Change names no README, and the user guide and feature catalog belong to a docs pass.

### Seams for the merge

- `runSeeded` now takes a `watch: RunSignalWatch` argument, and its `finally` calls `watch.release()` in place of the inline lease release. A sibling that edits that `finally`, the dispatch block around `ended` or `onSpawn`, or the `runPrecheck` signature will conflict.
- `FAILED_RUN_REASONS` and `FAILED_ROUTES` in `request-queue.vitest.ts` gained a row at their tails. Siblings that add reasons will conflict there.
- `github-app.ts` exports `isRunTokenListener`. A later phase that calls `withRunToken` inside a run gets the pairing above with no further change.
- Files likely to conflict with siblings: `runtime/lib/runner.ts`, `runtime/lib/request-drain.ts` (`NO_RETRY_FAILURES`), `runtime/tests/request-queue.vitest.ts`, `runtime/tests/fixtures/stub-executor/codex-stub.cjs`.

### Screenshots

Nothing the terminal screen draws changed, so no screenshot was retaken.

<!-- /ANCHOR:limitations -->
---

## Deviations from Plan

| Planned | Actual | Reason |
|---------|--------|--------|
| Change line 89 of `runner-kill.vitest.ts` to expect `runner-killed` | Line 89 still expects `unknown`; the new SIGTERM and SIGHUP cases expect `runner-killed` | That test sends SIGKILL, which the spec's own Out of Scope says still ends as `unknown`. Changing it would drop the only test of the reclaim path. |
| Grace 10 s | 5 s | See Key Decisions |
| Whole runtime suite in T008 | The 55 test files that import the changed modules, plus the chat, channel, closure and shape files | Builder brief: the coordinator runs the whole suite on the integration branch at merge |
| Files to Change listed no `github-app.ts` | `github-app.ts` gained the listener marker | Coordinator direction to coordinate with the token-file handler |
