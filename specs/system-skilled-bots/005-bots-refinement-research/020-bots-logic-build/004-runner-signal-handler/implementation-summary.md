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
    recent_action: "Fixed the second re-check findings R-12 and R-13 and reran the targeted gates"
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
- **The process is marked as stopping.** A caught signal sets a process-wide state, `processStopping()` in the new `process-stop.ts`, that never clears. From then on no new work starts in the process. A drain pass claims no further request and stops with the rest still in the inbox. Under `--scheduled`, a pass a signal stopped writes no drain back-off and leaves any back-off a real fault opened as it was, so a reinstall or bootout does not hold the queue. A chat request whose run was refused this way goes back to the inbox rather than to quarantine, because it never ran. `runBot` refuses with `process-stopping` before it writes a record or takes a lease. `withRunToken` refuses with `process-stopping` before it mints or adds a listener. After the result event, a stopping run starts no memory proposal, no until check and no continuation.
- **The signal goes on.** Once the run is closed and its group has ended, the handlers come off. The signal is raised again whenever only run handlers and token-hold listeners are left. Another run's handler then ends its own run and passes the signal on in turn, and a hold removes its file and does the same. The last of them ends the process with the signal's own status. A listener the process added for itself keeps the signal.
- **A signalled run starts no delivery.** Nothing sends a record's notices later, because `deliverRecord` has one caller, so a signalled run's notices are dropped. The record still says why the run ended.
- **A signalled run that throws is still killed.** A throw while the signal ends the run is recorded as `runner-killed`, not `runner-error`, so the drain does not retry it.
- **The handlers live only for the run.** A run that ends normally removes both listeners. A process that added its own listener for the signal, such as a chat send, keeps its behavior: its listener asks the run to stop, and the run handler leaves that signal alone.
- **The drain quarantines `runner-killed`.** It joins the no-retry set, so a killed run is never dispatched twice.

### Token cleanup beside the handler

The token-file handler in `github-app.ts` (`withRunToken`) keeps working beside the run handler rather than hooking into it. A hold's listener runs, removes its file and raises the signal again only when no other listener is left. The run handler passes the signal on once only run and hold listeners remain, so the hold's listener hears it if it was not yet called, and the last one ends the process. The run handler must not mistake a hold's listener for one the process added for itself, so `github-app.ts` marks its listeners and exports `isRunTokenListener`. A hold asked for after the signal is refused before it mints or adds a listener, so it cannot block the signal. No run calls `withRunToken` on this branch yet; the combined tests are listed under Seams for the merge.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/skills/system-skilled-bots/runtime/lib/runner.ts` | Modified | `watchRunSignals`, `releaseRunLease`, `closeSignalledRun`, `closeFailedRun`, the dispatch abort, the precheck group hook, the late-signal exit, the stopping refusal at `runBot`'s start, the post-event skips, `watch.close()` in a `finally`, `RUNNER_SIGNALS`, `runner-killed` in `FAILED_RUN_REASONS` and `DETAILED_EXITS`, the one-record guard in `writeTerminal` |
| `.skilled/skills/system-skilled-bots/runtime/lib/process-stop.ts` | Created | `processStopping()`, `markProcessStopping()` and `PROCESS_STOPPING` |
| `.skilled/skills/system-skilled-bots/runtime/lib/run-context.ts` | Modified | The `process-stopping` refusal cause, class `environment` |
| `.skilled/skills/system-skilled-bots/runtime/lib/run-record.ts` | Modified | The `RUNNER_KILLED` exit reason, which joins `STREAK_EXEMPT_REASONS` |
| `.skilled/skills/system-skilled-bots/runtime/lib/run-control.ts` | Modified | `endChildGroup` exported for the handler |
| `.skilled/skills/system-skilled-bots/runtime/lib/request-drain.ts` | Modified | `runner-killed` joins `NO_RETRY_FAILURES`; a stopping process ends the pass before its next claim; `process-stopping` joins the put-back causes, a chat request included |
| `.skilled/skills/system-skilled-bots/runtime/lib/installer.ts` | Modified | `scheduledDrain` writes no back-off for a pass a signal stopped |
| `.skilled/bin/bots.cjs` | Modified | The channel listener holds SIGINT and SIGTERM with `process.on` and explicit removal; a second signal removes both and raises it again |
| `.skilled/skills/system-skilled-bots/runtime/tests/request-queue.vitest.ts` (second change) | Modified | A chat request refused `process-stopping` goes back to the inbox |
| `.skilled/skills/system-skilled-bots/runtime/lib/github-app.ts` | Modified | Token-hold listeners marked, `isRunTokenListener` exported, a hold refused once the process is stopping |
| `.skilled/skills/system-skilled-bots/runtime/tests/runner-kill.vitest.ts` | Modified | Spawn-and-signal cases for SIGTERM and SIGHUP (with the streak check), the drain case, a SIGTERM-ignoring child with a second signal, the own-listener and handler-removed case |
| `.skilled/skills/system-skilled-bots/runtime/tests/request-queue.vitest.ts` | Modified | The `runner-killed` routing row |
| `.skilled/skills/system-skilled-bots/runtime/tests/github-app.vitest.ts` | Modified | A hold's listener is marked, another is not; a hold asked for after the signal mints nothing and the process dies by the signal |
| `review/review.md` | Created by the reviewer | Committed unchanged |
| `.skilled/skills/system-skilled-bots/runtime/tests/fixtures/stub-executor/codex-stub.cjs` | Modified | `STUB:ignore-term` directive |
| `scratch/stop-path.md` | Created | How the stop verb ends a group and how the lease is freed (T002) |

<!-- /ANCHOR:what-built -->
---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The worktree `704-r020-004` was already at `f8cef094476`, the integration head; the fast-forward merge reported "Already up to date". I read the stop path first, then wrote the code and the tests. To prove the tests catch the defect, I put back the base versions of the five library files for one run. `tests/runner-kill.vitest.ts tests/request-queue.vitest.ts` then printed 5 failed | 55 passed (60): the routing row and all four new runner-kill cases. Then I restored the fixed files and ran the gates below from the final state.

The review (`review/review.md`) found one P0, one P1 and six P2s; all eight are fixed here. Its re-check found R-09 (P1) and R-10 and R-11 (P2), fixed in a third commit. With `installer.ts` put back, the `--scheduled` drain case failed on its back-off assertion. With `request-drain.ts` put back, the chat put-back case failed. The second re-check found R-12 and R-13 (P2), fixed in a fourth commit. With the `process.once` listener of `48a60da4d4c` put back, the first-SIGTERM listener case failed. With the R-10 listener that has no forced quit, the two-SIGINT case failed. The two new tests fail on the first commit `5ba2c627a8a`: with its five library files put back, `-t "drain at the signal|told to end"` printed 2 failed. The drain case timed out at 60 s because the drain went on to the next request. The hold case minted a token after the signal.

<!-- /ANCHOR:how-delivered -->
---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Rationale |
|----------|-----------|
| Grace of 5 s, the dispatch's own `DISPATCH_KILL_GRACE_MS`, not the proposed 10 s | The aborted dispatch already sends SIGKILL at 5 s, so a 10 s handler grace would never be reached. 5 s matches a timeout and `bots stop`, and leaves room under launchd's default 20 s exit timeout. |
| The run's own flow writes the record; the handler writes it only as a fallback | The stop path already ends a dispatch and records it consistently, with tree, result event and streak. The fallback covers a run stuck in an await, 2 s after the child group has ended. |
| Raise the signal again once the run is closed, whenever only run and hold listeners remain, rather than call `process.exit` | The process ends with the signal's conventional status. The first version raised only when no listener was left, so a drain's next run kept the process alive and the signal was swallowed (review R-01). |
| A process-wide stopping state that never clears | A process told to end must not start new runs, claims or token holds, or the signal waits on work that began after it. |
| After the result event, skip the memory proposal, the until check and the continuation, but still move the cursor | A run whose signal came after its event was sent keeps its outcome, so the cursor records work it finished. The skipped steps start new work. |
| Leave a signal to a listener the process added itself | Without this, `chat --message` would record `runner-killed` where it records `stopped-by-operator` today. |
| Skip delivery for a signalled run; its notices are dropped | A send may hang on the network while launchd or systemd waits. Nothing sends a record's notices later, so they are dropped, not deferred. The record says why the run ended. |
| Keep the SIGKILL test expecting `unknown` | See Deviations. |
| Streak-exempt | A reinstall or logout says nothing about the bot, like `stopped-by-operator` and `stalled`, so `runner-killed` no longer moves a bot toward the failure notice and fatigue (review R-06). |

<!-- /ANCHOR:decisions -->
---

<!-- ANCHOR:verification -->
## Verification

| Test Type | Status | Notes |
|-----------|--------|-------|
| Before the fix | Fails as expected | `tests/runner-kill.vitest.ts tests/request-queue.vitest.ts` with the base library files: 5 failed / 55 passed (60) |
| Runner kill | Pass | `npx vitest run --no-coverage tests/runner-kill.vitest.ts`: 6 passed (6), 0 failed, in the targeted run |
| Review fixes before the fix | Fails as expected | With the five library files of `5ba2c627a8a` put back: the drain case and the late-hold case, 2 failed |
| Per criterion | Pass | `-t SIGHUP` 1 passed, `-t group` 3 passed, `-t lease` 3 passed, `-t 'handler removed'` 1 passed, `request-queue.vitest.ts -t routeOutcome` 35 passed, 0 failed each |
| Targeted set | Pass | First build: 55 files that import runner.ts, run-control.ts, request-drain.ts or github-app.ts, plus cli-chat, cli-channel, run-record, orphan-recovery, import-closure and suite-shape. They printed 1126 passed (1126), 0 failed, against a base of 1120 passed (1120). After the review fixes the set adds `repo-config` and `routine-state`, which import run-context or routine-state: 57 passed (57), 1168 passed (1168), 0 failed, exit 0. That is 1126 plus the 2 new tests plus the 40 tests of the two added files. After the re-check fixes, the set adds the files that drive `scheduledDrain` or the channel listener (`installer`, `cli-run`, `cli-intake`, `cli-verb-aliases`, `event-intake`, `channel-transports`, `status`): 61 passed (61), 1285 passed (1285), 0 failed, exit 0. After the merge of 679 the 62-file set printed 1334 passed (1334). After R-12 and R-13: `runner-kill`, `cli-channel`, `cli-chat`, `channel-transports`, `cli-intake`, `cli-run`, `cli-verb-aliases`, `request-queue`, `installer`, `github-app`, `import-closure` and `suite-shape` printed 12 passed (12), 483 passed (483), 0 failed, exit 0 |
| Typecheck | Pass | `npm run typecheck` exit 0, before and after |
| Stray processes | Pass | `pgrep -f codex-stub.cjs` after the runs: no process, exit 1 |

The builder did not run the whole runtime suite, because the brief reserved it for the coordinator. It passed on 2026-12-21, on `82630f56658` plus the open-ends closeout edits: 3,558 passed, 10 skipped, 0 failed, 148 files.

### Test Coverage Summary

| Surface | Happy path | Edge case |
|---------|------------|-----------|
| SIGTERM to a running CLI | Record `runner-killed`, group gone, lease folder empty, next run completes | A child that ignores SIGTERM is ended by SIGKILL after the grace, and a second signal changes nothing |
| SIGHUP | Same record and lease | - |
| Handler life | Removed when the run ends | A process listener of its own keeps the signal, and the run completes |
| Drain routing | `runner-killed` routes to quarantine | Every `FAILED_RUN_REASONS` entry still has a row |
| Token marker | A hold's listener is marked | A plain listener is not |
| Drain | SIGTERM during the first of three queued runs, plain and `--scheduled`: exit by SIGTERM, one stub run, `runner-killed` | The other two requests stay in the inbox, and no drain back-off is written |
| Chat put-back | A chat request whose run is refused `process-stopping` goes back to the inbox | Nothing is quarantined |
| Channel listener | `channel listen terminal` keeps a first SIGTERM: the run finishes `converged` and the process exits 0 | Two SIGINTs during the run end the process by SIGINT |
| Late hold | A hold asked for after the signal is refused `process-stopping` | No mint, no listener added, the process dies by the signal |
| Streak | The killed run leaves the bot's failure streak at 0 | - |

<!-- /ANCHOR:verification -->
---

## NFR Verification

| NFR ID | Target | Actual | Status |
|--------|--------|--------|--------|
| NFR-P01 | Record and lease within the grace plus 2 s | The SIGTERM-ignoring case ends about 5 s after the signal, and the test asserts at least the grace. The worst case is 9 s, not 7 s: the 5 s grace, plus the 2 s SIGKILL wait, plus the 2 s close bound before the handler's fallback. That is still well under launchd's 20 s exit timeout, so the NFR as written is not met at its worst case (review R-07) | Amended to 9 s |
| NFR-S01 | Only the run's own group | `watch.child` is set from the spawn's pid in `onSpawn` and `runPrecheck`, never from a side file | Pass |
| NFR-R01 | A second signal writes no second record | The listener returns once a signal is caught; the second-signal case passes | Pass |

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **SIGKILL.** It cannot be caught, so a run ended that way is still closed as `unknown` by the next run, as before.
2. **Channel listener jobs.** `bots channel listen` keeps its own SIGINT and SIGTERM listeners on (`process.on`, removed when the listener ends) rather than `process.once`, which Node removes before calling it. A run it drains in-process therefore leaves SIGTERM to the listener: the listener stops and the run in flight finishes, as before this phase. SIGHUP there is handled by the run. A second SIGINT or SIGTERM is a forced quit: both listeners come off and the signal is raised again. A second SIGTERM then reaches the run's handler, which records `runner-killed` and ends the child group. A second SIGINT ends the process by SIGINT at once, because runs do not watch SIGINT. The executor child of a run in flight is then left working until its deadline, as a second Ctrl-C left it before this phase. Two spawn tests in `runner-kill.vitest.ts` pin both cases: first SIGTERM keeps the run and exits 0, two SIGINTs end the process by SIGINT. The intake listener keeps `process.once`: it runs no bot in-process, and `once` keeps its second-signal force quit.
3. **Synchronous steps.** A run blocked in a synchronous call, such as a worktree create, handles the signal only once that call returns.
4. **Live checks.** A systemd stop on the Linux VM and a launchd bootout mid-run on macOS were not run live; both are operator checks in the parent spec. The spawn-and-signal tests stand in for them.
5. **Dropped notices.** A signalled run's delivery notices are dropped, because nothing sends a record's notices after its run. The record and the run list still show the `runner-killed` run.
6. **No test for a signalled run that throws.** Provoking a throw during a real signal needs a spawned process and a fault seam that does not exist; `closeFailedRun` is covered by reading only.
7. **README.** CHK-042 (P2) is deferred. Files to Change names no README, and the user guide and feature catalog belong to a docs pass.

### Seams for the merge

- `runSeeded` now takes a `watch: RunSignalWatch` argument, and its `finally` calls `watch.release()` in place of the inline lease release. A sibling that edits that `finally`, the dispatch block around `ended` or `onSpawn`, or the `runPrecheck` signature will conflict.
- `FAILED_RUN_REASONS` and `FAILED_ROUTES` in `request-queue.vitest.ts` gained a row at their tails. Siblings that add reasons will conflict there.
- `github-app.ts` exports `isRunTokenListener`, and `process-stop.ts` exports `processStopping()`. `withRunToken` already refuses once the process is stopping.
- `run-context.ts` gained the `process-stopping` refusal cause.
- **What the push and PR step must check, whichever of this phase and the push step merges second.**
  1. Call `processStopping()` before minting or opening a hold, and skip the push and the PR when it is not null. `withRunToken` refuses with `process-stopping` in that case anyway, so treat that refusal as "the run was stopped", not as a push failure. The runner's own `signalledLate` check comes before `await sendResultEvent`, so the push step cannot rely on the run's exit alone.
  2. Do not start the push step at all when `processStopping()` is not null after the result event, the same way the memory proposal, the until check and the continuation are skipped (`stoppingAfterEvent` in `runSeeded`).
  3. Keep both lines where both phases edit the `onSpawn` block: this phase's `watch.child(...)` and the push step's `runChild` and SIGKILL.
- **The three combined tests the second merge adds** (from `review/review.md`):
  1. Signal while a token is held. A `pullRequest` bot with a local bare `pushUrl`, and a fake GitHub whose `GET /pulls` hangs about 4 s. Start `bots run`, wait for `runTokenFile(...)` to exist, then send SIGTERM. Expect: exit `{code:null, signal:'SIGTERM'}`, no token file, an empty lease folder, one run record whose pull-request evidence matches what the fake API received (at most one POST), and no live process in the stub's group.
  2. Signal before the PR step starts. Send SIGTERM while `sendResultEvent` is awaited, through a delay seam on the result ledger (add one if none exists). Expect: no push reaches the bare repository, no token minted, the process exits by SIGTERM and the lease folder is empty. The record keeps the outcome the result event recorded.
  3. Drain variant. Queue two requests for the PR bot and send SIGTERM during the first push. Expect: exit by SIGTERM, one stub run, and the second request still in the inbox.
- Files likely to conflict with siblings: `runtime/lib/runner.ts`, `runtime/lib/request-drain.ts` (`NO_RETRY_FAILURES`, `ENVIRONMENT_CAUSES`, the top of the pass's `handle`), `runtime/lib/run-context.ts` (the `REFUSAL_CAUSES` tail), `runtime/lib/github-app.ts` (the top of `withRunToken`), `runtime/tests/request-queue.vitest.ts`, `runtime/tests/fixtures/stub-executor/codex-stub.cjs`.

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
| Files to Change listed no `github-app.ts` | `github-app.ts` gained the listener marker and the stopping refusal | Coordinator direction to coordinate with the token-file handler, and review R-02 |
| Files to Change listed no `installer.ts` or `bots.cjs` | `scheduledDrain` and the channel listener changed | Review R-09 and R-10 |
| Files to Change listed no `process-stop.ts` or `run-context.ts` | A new `process-stop.ts` and a `process-stopping` refusal cause | Review R-01 and R-02: the stopping state must be readable by the drain, the runner and `github-app.ts` without an import cycle |
| Streak behavior unchanged | `runner-killed` is streak-exempt | Review R-06 |
