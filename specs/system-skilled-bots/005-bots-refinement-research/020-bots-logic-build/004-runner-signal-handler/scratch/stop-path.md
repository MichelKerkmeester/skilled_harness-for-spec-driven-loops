# How the stop verb ends a run, and how a run frees its lease

Read on `f8cef094476` before the handler was written. Line numbers are the final state of this phase.

## Ending a child group

- `run-control.ts:142` `requestStop` writes a stop file beside the lease, naming one run.
- `run-control.ts:153` `readStopRequest` is what the run's control timer reads each tick (`runner.ts:2093`).
- On a stop, the control timer sets `ended` to `stopped-by-operator` and calls `control.abort()` (`runner.ts:2096`).
- The abort reaches the audited executor runner (`executor-audit.ts:2018`), which sends the group SIGTERM and SIGKILL after the dispatch grace of 5 s (`DISPATCH_KILL_GRACE_MS`).
- `run-control.ts:262` `signalGroup` and `run-control.ts:270` `waitForGroupExit` back `run-control.ts:310` `endChildGroup`: SIGTERM, wait the grace, SIGKILL, wait 2 s, answer `ended` only when no member is left. `bots stop` uses it for a dead run's leftover child (`run-control.ts:369`).

The stop path fits the signal: the handler aborts the same control, so the run records itself under its own reason through the stop path's flow. The handler also calls `endChildGroup` on the group the spawn named, because the dispatch's own SIGKILL timer does not keep the process alive past a leader that exited while a group member ignores SIGTERM.

## Freeing the lease

- Before this phase, `runSeeded`'s `finally` cleared the heartbeat, removed this run's stop file and side file, and called `releaseLoopLock` with the run's nonce.
- That body is now `releaseRunLease` (`runner.ts:1273`, the lock release at `runner.ts:1286`), called once through the watch (`runner.ts:2564`), either by the run's own `finally` or by the handler for a run that could not close in time.
- `releaseLoopLock` checks the pid and the nonce, so a second release, or a release after another run took the lease, changes nothing.
