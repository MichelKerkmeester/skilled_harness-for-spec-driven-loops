---
title: "Review: 004-runner-signal-handler"
description: "Independent review of the built child before merge."
trigger_phrases:
  - "004-runner-signal-handler review"
importance_tier: "normal"
contextType: "general"
---
# Review: 004-runner-signal-handler

Reviewed `git diff f8cef094476..HEAD` (commit `5ba2c627a8a`) in worktree `704-r020-004`, against `spec.md`, `acceptance-criteria.md` and the builder's `implementation-summary.md`. Every changed library file was read in full where the diff was not enough. The sibling push step was read from `706-r022-007` (`37076e84d7a`) to judge the combined case. Paths below are relative to `.skilled/skills/system-skilled-bots/runtime/`.

## Findings

| ID | Sev | File:line | What is wrong | Why it matters | Suggested fix |
|----|-----|-----------|---------------|----------------|---------------|
| R-01 | P0 | `lib/runner.ts:1349` (`passOn`) | The signal is raised again only when `process.listenerCount(caught) === 0`. In a drain the signalled run returns, the drain routes it and starts the next run, and that run's own handlers are on the process before the first handler's 50 ms poll reaches `passOn`. The count is then above 0, so the signal is never raised and the drain goes on. Observed (scratch test, 3 runs, same result each time): `bots drain` with three queued `slow` requests, SIGTERM during the first run, gave exit `{"code":0,"signal":null}`, 3 stub runs, records `runner-killed:SIGTERM`, `converged`, `converged`. | This is a regression. On the base there is no listener in the drain path, so SIGTERM ends the drain at once. Now a bootout or service stop is swallowed and the drain keeps dispatching new work. launchd then sends SIGKILL after its exit timeout, so the next run is closed as `unknown` and on macOS its child is orphaned. That is the defect this phase exists to fix. The same race applies to `drainLanes > 1`. | (a) In `passOn`, raise when `!signalOwnedElsewhere(caught)`, meaning only run-marked and token-marked listeners are left, instead of when the count is 0. The raised signal then reaches any other run's handler, and any hold's handler, so each of them ends and the last one ends the process. (b) Latch the caught signal for the whole process, so a `runBot` that starts after it refuses before its lease, and have the drain stop its pass on a `runner-killed` outcome. (c) Add a drain CLI test: two queued requests, SIGTERM during the first; expect exit by SIGTERM and one stub run. |
| R-02 | P1 | `lib/runner.ts:2343` with the sibling PR step | Latent on this branch; it becomes live when the sibling push and PR step merges. `signalledLate` is read once, before `await sendResultEvent` (`runner.ts:2358`), and the sibling's PR step runs after that. A signal caught during the result-event send leaves `result.kind === 'completed'`, so the push and PR still run. `withRunToken` then adds its listeners after the catch, so the hold's listener never fires for that signal. The push is a `spawnSync`, so the handler's timer is already overdue when it returns. At the hold's first `await`, `closeInPlace` writes `runner-killed`, frees the lease and calls `passOn`. The hold's listener keeps the count at 1, so there is no re-raise. The process lives on and opens the PR. The flow's `completed` record, which carries the PR evidence, is then dropped by `signalClosedRuns`, and `bots run` exits with the outcome's code, not by signal. | The record says `runner-killed` and loses the PR it opened. The lease is free while the push and API calls go on, the stop signal is swallowed, and the exit status is wrong. | Fix (a) of R-01 covers the listener half: the re-raised signal goes to the hold's listener, which removes the file and raises it again with the count at 0. The sibling must also gate the PR step on `watch.caught() === null`, and the merge must add the combined tests listed below. |
| R-03 | P2 | `lib/runner.ts:1499`, `:1510` | `watch.close()` is not in a `finally`. If `closeThrownRun` throws in the catch (`writeGenerationStamp` or `observe` failing on a full disk), `runBot` rejects with both listeners still on the process. | A leaked handler in a long-lived drain or listener answers a later signal for a run that is long over: `closeInPlace` finds no record by that id and writes a stale `runner-killed` record. Its marker also makes later runs read it as a run listener. | Put `watch.close()` in a `finally` around the seeded block. |
| R-04 | P2 | `lib/runner.ts` (runSeeded catch, `closeThrownRun(context.stateRoot, seed, nonce, error)`) | A signalled run whose flow throws while it is being aborted is recorded as `runner-error`, not `runner-killed`. `closeThrownRun` does not read `watch.caught()`. | The drain retries `runner-error` but quarantines `runner-killed`, so a killed run can be dispatched again. | In the catch, use `closeSignalledRun` when `watch.caught() !== null`. |
| R-05 | P2 | `lib/runner.ts:1512`; summary "notices stay queued on the record" | Nothing sends a queued notice later: `deliverRecord` has one caller, `runner.ts:700`. A signalled run's failure notice is therefore never sent, not deferred. | The operator is not told that a scheduled run was killed. The summary's wording implies a later send that does not exist. | Keep the skip, which is defensible because the senders are synchronous and the process is going down, but say "dropped" in the summary and the user docs. Or send with a short bound before raising the signal again. |
| R-06 | P2 | `lib/run-record.ts:77` | `runner-killed` (class `environment`) counts toward the failure streak. The other exits that say nothing about the bot are exempt: `stopped-by-operator` and `stalled`. | A reinstall or logout during a run moves a bot toward the failure notice and fatigue. Before this change the run was `unknown`, which also counted, so this is preserved behavior and not a regression. | Add `RUNNER_KILLED` to `STREAK_EXEMPT_REASONS` in a later phase, or record the decision as an ADR. |
| R-07 | P2 | `implementation-summary.md` NFR table | NFR-P01 is marked Pass against "grace plus 2 s". The handler's worst case is the grace (5 s) plus the SIGKILL wait (2 s) plus `SIGNAL_CLOSE_MS` (2 s), so 9 s. | The documentation is inaccurate. 9 s is still well under launchd's 20 s exit timeout. | State the 9 s bound, or amend the NFR. |
| R-08 | P2 | `acceptance-criteria.md` AC-001 | The verification cell reads "line 89 expecting runner-killed", but line 89 still expects `unknown`. The closure statement explains why. | A Met row whose stated verification is not what was checked. The doc's own rules call for an ADR on a superseded criterion. | Reword the cell to name the SIGTERM case, or add an ADR. |

## Judgement of the deviations

- **5 s grace instead of 10 s.** Agree. The aborted dispatch already sends SIGKILL at `DISPATCH_KILL_GRACE_MS` (5 s), so a 10 s handler grace would never be reached. The total bound (R-07) stays under launchd's 20 s and systemd's default 90 s stop timeout.
- **A signalled run skips delivery.** Acceptable, because the senders are synchronous and would delay a process that is being stopped. The documentation must say the notices are dropped (R-05).
- **runner-killed counts toward the failure streak.** Acceptable as preserved behavior. Exempting it is the better long-term rule (R-06).
- **The SIGKILL test still expects `unknown`.** Correct. SIGKILL cannot be caught and the spec's Out of Scope says so. Changing that test would drop the only test of the reclaim path. The issue is only in how the docs record it (R-08).

## Signal-handling and coexistence checks

- **Single `bots run` CLI, SIGTERM and SIGHUP.** One `runner-killed` record with the signal name as its detail. The child group is gone, the lease folder is empty, and the process exits by the signal itself (`{code:null, signal}`). Both are covered by the new test, which passed.
- **A second signal during the grace.** The listener returns once `caught !== null`. Because the run's listener is still attached, Node does not apply the default action, so the second signal is absorbed. The test sends a second SIGTERM after 1 s and gets one record and an exit at or after the grace.
- **SIGKILL after the grace.** `endChildGroup` sends SIGTERM, waits 5 s, sends SIGKILL and waits 2 s. The `STUB:ignore-term` case shows the group is gone. The group gets SIGTERM twice, once from the dispatch abort and once from `endChildGroup`; this is harmless and is the only "double" signal.
- **Handlers removed after a normal run.** `close()` with `caught === null` calls `detach()`. The `handler removed` case shows the process's listener set is the same as before the run. Exception: R-03.
- **No handler leak across many runs.** No listeners leak after normal runs. In a drain, the signal does not end the process (R-01). Verified with the scratch drain test above. The test was written in the scratchpad, never in the worktree, and has been removed.
- **Coexistence with `withRunToken`, hold active when the signal arrives.** Listeners are in add order: the run's, then the hold's. The run catches the signal and starts handling. The hold calls `detach()`, which also removes its `exit` listener, then removes the token file and sees the count at 1, so it does not re-raise. The run's `passOn` raises the signal once and the process dies by the signal. A signal death emits no `exit` event, but the file is already gone. Result: exactly one re-raise and no double kill. This is my reading of the code. It cannot be run on this branch, because no run calls `withRunToken` here.
- **Hold started after the signal.** Broken; see R-02.
- **Can the marker be spoofed?** No. `tokenListeners` and `runSignalListeners` are module-private `WeakSet`s, filled only inside `withRunToken` and `watchRunSignals`. `isRunTokenListener` only reports membership and nothing else can add to either set. `runner.ts` and the sibling's `pull-request.ts` both import `./github-app.js`, so they share one module instance.
- **NFR-S01.** `watch.child` is set only from `onSpawn(pid)` and from `runPrecheck`'s own `child.pid`, never from disk. Confirmed in the diff.
- **Comment hygiene.** `git diff -U0 f8cef094476..HEAD -- .skilled | rg '^\+.*(020-|[Pp]hase [0-9]|T0[0-9]{2}|REQ-0|ADR-|AC-0)'` printed nothing (exit 1).
- **Merge seam with the sibling.** The sibling adds `runChild` and a SIGKILL inside the same `onSpawn` block where this child adds `watch.child(...)`. Expect a textual conflict there. Keep both lines.

## Combined tests the later merge must add (runner signal handler plus push and PR step)

1. **Hold active at the signal.** Use a `pullRequest` bot with a local bare `pushUrl` and a fake GitHub whose `GET /pulls` response hangs for about 4 s. Start `bots run`, wait until `runTokenFile(...)` exists, then send SIGTERM. Expect: exit `{code:null, signal:'SIGTERM'}`, no token file, an empty lease folder, exactly one run record whose pull-request evidence matches what the fake API received (at most one POST), and no live process in the stub's group.
2. **Signal caught before the PR step starts.** Send SIGTERM while `sendResultEvent` is awaited, through a delay seam on the result ledger (add one if none exists). Expect: no push reaches the bare repository, the record is `runner-killed`, the process exits by SIGTERM and the lease folder is empty. This test fails today because of R-02.
3. **Drain variant.** Queue two requests for the PR bot and send SIGTERM during the first push. Expect: exit by SIGTERM, one stub run, and the second request still in the inbox (R-01).

## Verified how

- `npx vitest run --no-coverage tests/runner-kill.vitest.ts tests/request-queue.vitest.ts tests/github-app.vitest.ts` from the runtime folder printed `Test Files 3 passed (3)` and `Tests 84 passed (84)`.
- `pgrep -f codex-stub.cjs` after the runs printed nothing (exit 1).
- `npm run typecheck` exit 0.
- R-01 evidence: a scratch vitest outside the worktree (`bots drain` CLI, three queued `slow` requests, SIGTERM once the first stub receipt appeared, fast flag written right after). Each of three runs printed `{"code":0,"signal":null,"afterMs":5009,"stubRuns":3}` with records `runner-killed:SIGTERM`, `converged:`, `converged:`.
- The base-branch behavior in R-01 (immediate death) is inferred, not run: the spec's measured `rg` shows no SIGTERM listener in the drain path on the base.
- The whole suite was not run; per the brief, it runs only on the integration branch.

## Re-check of 48a60da4d4c

Reviewed `git diff 5ba2c627a8a..48a60da4d4c`, which adds `lib/process-stop.ts` and edits runner, request-drain, github-app, run-context, run-record, the tests and the packet docs.

### Status of the original findings

| ID | Status | Evidence |
|----|--------|----------|
| R-01 | Fixed | `passOn` now raises the signal again when `!signalOwnedElsewhere(caught)`. A caught signal sets the process-wide mark, and the drain's `handle` returns `drain-stopped` before its next claim. My original reproduction, rerun twice for each of `bots drain` and `bots drain --scheduled`, gave `{"code":null,"signal":"SIGTERM"}` about 0.9 s after the signal. It also gave 1 stub run, records `runner-killed:SIGTERM` only, inbox 2, claimed 0, done 0, and quarantine holding only the killed request. No request was lost or run twice. The new drain case in `runner-kill.vitest.ts` covers this. |
| R-02 | Fixed on this branch; the merge tests are still owed | `withRunToken` refuses `process-stopping` before it mints, counts a holder or adds a listener. A hold active at the signal now ends correctly through the new `passOn` rule. The "told to end" test proves the refusal in a spawned process that dies by SIGTERM. The three combined tests and the push-step gate are recorded in the summary's merge seams and stay a requirement of whichever merge comes second. |
| R-03 | Fixed | `watch.close()` is in a `finally` around the seeded block. |
| R-04 | Fixed | `closeFailedRun` records `runner-killed` when `watch.caught()` is set and no record exists, and the kept tree's reason follows. As the summary says, it is covered by reading only. |
| R-05 | Fixed | The code comment and the summary now say the notices are dropped. |
| R-06 | Fixed | `RUNNER_KILLED` is in `STREAK_EXEMPT_REASONS`, and the SIGTERM case asserts `failureStreak` is 0. |
| R-07 | Fixed | The NFR row states the 9 s worst case and is marked amended. |
| R-08 | Fixed | The AC-001 cell names the SIGTERM case and explains the SIGKILL case. |

### Adversarial checks

- **Who can set the mark.** `markProcessStopping` has one library call site, `runner.ts:1409`. It sits inside the run listener, after the `caught !== null` and `signalOwnedElsewhere` guards. The only other caller is the test's spawned script. The mark never clears, which fits a process on its way out.
- **A window between the check and the run.** In `handle` there is no `await` between the `processStopping()` check and the call to `runBot`. In `runBot` there is no `await` between its own check and `watchRunSignals`. So a signal cannot slip in between, whether the drain runs one lane or several.
- **No listener leak.** The `process-stopping` refusals in `runBot` and `withRunToken` return before any listener is added, and before the holder count changes. The close sits in a `finally`.
- **`channel listen` draining in-process.** Only the terminal channel drains requests in-process, through `drainRequest`. Its SIGTERM listener is added with `process.once`, which causes R-10 below. SIGHUP there is caught by the run and raised again, the same as the base default.

### New findings

| ID | Sev | File:line | What is wrong | Why it matters | Suggested fix |
|----|-----|-----------|---------------|----------------|---------------|
| R-09 | P1 | `lib/installer.ts:2015` (`scheduledDrain`), reached via `lib/request-drain.ts:716` | A scheduled drain stopped by a signal now returns `drain-stopped` to `scheduledDrain` while the process is still alive. `scheduledDrain` records that as a fault and writes a drain back-off. Observed in both `--scheduled` reruns: `{"failures":1,"until":"<now + 300 s>","reason":"drain-stopped: process-stopping: SIGTERM"}`. | The back-off is meant for setup faults (the CLI help says "backs off after a setup fault"). Now every reinstall or bootout during a scheduled drain holds the queue for 5 minutes, and repeats double the wait up to 1 hour. On the base the process died before writing anything, so this behavior is new with the fix. | In `scheduledDrain`, write no back-off when `processStopping() !== null`; return `refused` with `backoffUntil: null`. Add an assertion that no back-off file exists to a `--scheduled` variant of the drain case. |
| R-10 | P2 | `bin/bots.cjs:2335`; `lib/runner.ts:1331` (`signalOwnedElsewhere`) | The terminal channel's listener uses `process.once('SIGTERM', stop)`. Node removes a `once` listener before calling it, so when the run's listener runs next, `process.listeners('SIGTERM')` holds only the run's own listener. The run then catches SIGTERM, records `runner-killed` and raises it again, and the listener's graceful close never runs. I confirmed the Node behavior directly: after a `once` handler fired, a later listener saw 1 listener, itself. Known Limitation 2 in the summary says the opposite. | Documented behavior is wrong on a low-traffic path: a terminal channel sent SIGTERM mid-run. The result is not harmful, since the process was told to end, but the doc and the design disagree. | Either correct Limitation 2, or make the listener use `process.on` with explicit removal so it keeps SIGTERM. The second option touches `bots.cjs`, which is outside this child's Files to Change. |
| R-11 | P2 | `lib/request-drain.ts:188`, the `stop` route | `process-stopping` joins `ENVIRONMENT_CAUSES`, so it takes the `stop` route. That route quarantines a chat-source request rather than releasing its claim. It is unreachable today, because no `await` separates the drain's check from `runBot`'s. | It is only defense in depth, but if it were ever reached it would quarantine a chat message that never ran. | Release the claim for `process-stopping` whatever the source, or leave a comment saying the path is unreachable. |

### Re-check verification

- From the runtime folder: `npx vitest run --no-coverage tests/runner-kill.vitest.ts tests/request-queue.vitest.ts tests/github-app.vitest.ts tests/drain-lanes.vitest.ts tests/queued-run.vitest.ts tests/quarantine.vitest.ts tests/queue-property.vitest.ts tests/orphan-recovery.vitest.ts tests/orphan-race.vitest.ts tests/orphan-live-child.vitest.ts tests/orphan-triage.vitest.ts` exited 0, printing `Test Files 11 passed (11)` and `Tests 134 passed (134)`.
- `npm run typecheck` exit 0.
- Stray processes: no `codex-stub.cjs` from this worktree was alive afterwards. A bare `pgrep -f codex-stub.cjs` did match one process, but its command path was in worktree `706-r022-007`, from that sibling's own tests.
- The R-01 and R-09 runs were scratch vitests kept outside the worktree and deleted afterwards. The whole suite was not run, per the brief.

## Second re-check of daa4136be59 and the merge f5b7e9162a0

Reviewed `git diff 48a60da4d4c..daa4136be59`, which touches `installer.ts`, `request-drain.ts`, `bots.cjs` and the tests. I also reviewed the merge of integration head `8a897d1341d` as `f5b7e9162a0`, which git made without a conflict. Every probe ran from a scratch folder outside the worktree, with a throwaway `SKILLED_BOTS_STATE_ROOT`: one for the vitest process, and a fresh one passed to each test world, so every world's state root was inside the scratch folder. The scratch folder was deleted afterwards.

### Status of the re-check findings

| ID | Status | Evidence |
|----|--------|----------|
| R-09 | Fixed | When `processStopping()` is set, `scheduledDrain` returns `refused` with `backoffUntil: null` and writes nothing. Probes on the merged head: `bots drain --scheduled` with SIGTERM during the first run wrote no back-off file. A fault back-off planted beforehand (failures 2, past `until`) was byte-identical afterwards (`backoffUntil` check: true). The drain case in `runner-kill.vitest.ts` now runs plain and `--scheduled` and asserts `readDrainBackoff` is null. |
| R-10 | Fixed | `channel listen` holds SIGINT and SIGTERM with `process.on`, guards against a second stop, and removes both listeners at the end. Probe: `bots channel listen terminal` with piped stdin and the line `@slow hello there`, then SIGTERM during the run. The process stayed alive, the run finished `converged`, and the process exited with code 0. As before this phase, the listener kept SIGTERM and the run in flight finished. There is no test of this in the suite (see R-13). |
| R-11 | Fixed | In the `stop` route, a `process-stopping` refusal releases the claim even for a chat request. The new `routeOutcome` case puts a chat request back, and the quarantine stays empty. |

### Merged head checks

- **R-01 reproduction, rerun on `f5b7e9162a0`.** Plain, `--scheduled`, and `--scheduled` with a fault back-off already present all gave the same result. The process exited by SIGTERM (`code:null, signal:"SIGTERM"`) about 1.2 s after the signal. There was 1 stub run, the records were `runner-killed:SIGTERM` only, inbox 2, claimed 0, quarantine 1 (the killed request), done 0. No request was lost or run twice.
- **The headless-login and metered-key work kept beside the signal watch.** In `runSeeded`, the dispatch passes `parentEnv: withLoginToken(...)` and `metered: definition.metered`. `onSpawn` still calls `watch.child(...)` before the side-file write. The `VIBE_METERED_KEY` and `METERED_KEY_IN_RUN` refusals follow the `READ_ONLY_UNCONFINED` refusal after the dispatch's `finally`. `executor-login.vitest.ts` passed in the targeted run.
- **The intake listener (`bin/bots.cjs:2960`, `process.once('SIGINT'/'SIGTERM')`).** No finding: it does not have R-10's effect. `runIntakeVerb` only starts `event-intake` and the ClickUp poller. Neither module imports `runner`, `request-drain` or `github-app`; they only enqueue. So no run watch and no token hold ever exist in that process, and no run handler can misread the signal. Keeping `once` there is the better choice, because it keeps the second-signal force quit that R-12 shows the listen fix lost. Changing it to `process.on` would bring that regression into intake.

### New findings

| ID | Sev | File:line | What is wrong | Why it matters | Suggested fix |
|----|-----|-----------|---------------|----------------|---------------|
| R-12 | P2 | `bin/bots.cjs:2360` | The R-10 fix holds SIGINT and SIGTERM for the listener's whole life, and the stop guard makes a second signal a no-op. Before, the `once` listener was gone after the first signal, so a second Ctrl-C ended the process. Probe: terminal listen, a run in flight, SIGINT twice 1.5 s apart. The process was still alive after the second SIGINT and exited 0 only once the run finished. | An operator in a terminal can no longer force-quit a listener that is waiting on a long bot run; only SIGKILL or closing the terminal works. Services are unaffected, because launchd and systemd escalate to SIGKILL. | On a second signal, remove both listeners and raise the signal again. A run in flight then hears it as nobody else's and ends as `runner-killed`, which is the right result for a forced quit. |
| R-13 | P2 | `tests/cli-channel.vitest.ts` | Nothing in the suite pins R-10. The channel tests stop the listener through `io.signal`, never a process signal, so a return to `process.once` would pass every test. | A regression of the documented behavior would go unnoticed. | Add a spawn test like the probe above: terminal listen, `@slow` line, SIGTERM during the run, then expect exit code 0 and a `converged` record. |

### Second re-check verification

- From the runtime folder: `npx vitest run --no-coverage tests/runner-kill.vitest.ts tests/request-queue.vitest.ts tests/installer.vitest.ts tests/github-app.vitest.ts tests/executor-login.vitest.ts tests/drain-lanes.vitest.ts tests/queued-run.vitest.ts tests/quarantine.vitest.ts tests/queue-property.vitest.ts tests/orphan-recovery.vitest.ts tests/orphan-race.vitest.ts tests/orphan-live-child.vitest.ts tests/orphan-triage.vitest.ts` exited 0, printing `Test Files 13 passed (13)` and `Tests 280 passed (280)`.
- `npm run typecheck` exit 0.
- Stray processes: no process whose command line holds this worktree's `codex-stub.cjs` was alive after the runs (grep exit 1).
- The suite files ran with `SKILLED_BOTS_STATE_ROOT` unset in the shell, and the suite's own `botWorld` isolates state in temp folders. The probes used the throwaway roots described above.
- The whole suite was not run, per the brief.

COUNTS p0=0 p1=0
