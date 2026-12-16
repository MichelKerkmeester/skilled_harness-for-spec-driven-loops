# Adversarial Review 5: Phase 9 approval-narrowing

- Diff reviewed: `git diff $(git merge-base worktrees/679-bots-claude-code-dark-match HEAD)..HEAD` (merge-base `5d2cdf67573a4fba4e1a66a9980cf133b4bbf297`, HEAD `9943b37f385a8d3f582e4759d5df45be42a66d5c`).
- Fifth fix round read: `git show HEAD` (`9943b37f385a8d3f582e4759d5df45be42a66d5c`) against `HEAD~1` (`aef3fa19f40fb9f688b2f34ff60ba2aaa717f130`).
- Read first: `review/review-4.md`, then `spec.md`, the round diff, the current library code (`lib/runner.ts`, `lib/needs-you.ts`, `lib/dispatch.ts`, `lib/delegate.ts`, `lib/approval-ladder.ts`, `lib/run-record.ts`, `lib/status-index.ts`, `lib/run-history.ts`), the executor path (`system-deep-loop/runtime/lib/deep-loop/executor-audit.ts`), the fan-out command builders (`system-deep-loop/runtime/scripts/fanout-run.cjs`, `opencode-version.cjs`) and the named tests.
- Scope: the round's `lib/runner.ts`, `lib/needs-you.ts`, `tests/approval-run-path.vitest.ts`, `tests/approval-narrowing.vitest.ts`, and `spec.md`.

## Verdict

The round fixes R3-001's thrown-dispatch release gap and R4-002's throwing/discarded release result. It fixes the approval-loss half of R4-001, but R4-001 is still open: `dispatchInLineage` still returns `dispatched:true` for a spawn error, so a worktree resume removes the parked tree and a shared resume records `iterations: 1` even though no child started. The new release-failure recording introduces R5-001: when release fails, the `releaseFailure !== null` condition admits raw `outcome.detail` into `record.exit.detail` for reasons the `DETAILED_EXITS` allowlist deliberately withholds it. F-006 remains unmet coverage wishes and is recorded as observations, not findings.

## Carried findings from review 4

### R3-001 — Fixed (remaining crash window accepted out of scope)

The thrown-dispatch part is fixed: the release now sits in the `finally` at `runner.ts:2537-2554` alongside the returned-dispatch path, and `childSpawned` is set first in `onSpawn` (`runner.ts:2518-2519`). The pre-spawn env-key throw test at `tests/approval-run-path.vitest.ts:312-330` passes on HEAD and fails on `HEAD~1` at `:329` (`nonceSpentAt` set to a timestamp). The spawn-error test at `tests/approval-run-path.vitest.ts:285-310` also passes on HEAD and fails on `HEAD~1` at `:298`.

The spend-to-child process crash window is now explicitly accepted by the operator in `spec.md:93`: the approval stays spent and the operator approves again. It is out of scope and not a finding.

### R4-001 — Still open (P1, partially fixed)

The approval-loss failure is fixed: the runner now keys release on its own `onSpawn` observation (`runner.ts:2518-2519`, `:2546-2554`) instead of `outcome.dispatched`, and the spawn-error test (`tests/approval-run-path.vitest.ts:285-310`) passes on HEAD and fails on `HEAD~1` at `:298`.

The wrong `outcome.dispatched` flag is still present: a spawn error emits a `crash` failure row at `executor-audit.ts:2005-2007`, returns `0` at `:2179`, and `dispatchInLineage` reads the failure row and returns `dispatched:true` at `dispatch.ts:1361` even though `childPid` was `null` (`executor-audit.ts:1946-1955`). Two reachable consequences remain on HEAD:

- **Wrong worktree settlement / blocked retry.** `runner.ts:3027-3035` treats the no-child spawn-error resume as a run that used its tree (`!outcome.dispatched` is false), so `finishBotWorktree` removes a clean parked worktree instead of calling `settleUnusedTree`. Probe on a worktree-isolated bot with an approved parked ungated item and a nonexistent resume command: the approval is released (`nonceSpentAt: null`) but the parked tree no longer exists (`disposition: "removed"`), and the retry is refused `{kind:"refused", cause:"parked-worktree-missing"}` with no child. The release is therefore not enough to let the request retry for worktree bots.
- **Wrong budget record.** `runner.ts:3093` writes `iterations: outcome.dispatched ? 1 : 0`, so the same spawn-error probe records `budget.measured.iterations: 1` with zero children started.

**Fix:** derive `dispatched` from an actual spawn (an `onSpawn`/pid flag or return `dispatched:false` from the spawn-error branch of `dispatchInLineage`), and use the actual-spawn value at `runner.ts:3027`, `:3093` and the other `outcome.dispatched` reads. Add a worktree resume spawn-error regression asserting the kept tree survives and the retry runs, plus the iterations assertion.

### R4-002 — Fixed

`releaseApproval` now catches filesystem errors from lock, read, write and unlock and returns a refusal (`needs-you.ts:928-952`); the runner reads its `Result` and records `approval release failed: <reason>` (`runner.ts:2546-2554`), keeps the dispatch outcome (`runner.ts:2562-2564`, `:2804`) and no longer turns a builder-throw run into `runner-error`. The new unwritable-folder unit test (`tests/approval-narrowing.vitest.ts:484-503`) and the builder-throw release-failure test (`tests/approval-run-path.vitest.ts:332-356`) pass on HEAD; both fail on `HEAD~1` (the unit test throws `EACCES`; the resume test ends `runner-error` instead of `executor-unavailable`).

### F-006 — Still open as observations only (not a finding)

The round adds release tests, not the previously requested coverage. None of these were added: a two-process `useApproval` race, an `[ACTION: ...]` declaration-token item for the ungated `always` channel refusal, a standing-grant auto-answer/resume execution or concurrent held-lease case, or an escape-boundary preview test. The pre-spawn refusal set improved with the spawn-error and thrown-env tests (`tests/approval-run-path.vitest.ts:285-330`). Per the review brief, these test-coverage wishes are observations and are not counted as findings.

## New findings

### R5-001 — P2 — `.skilled/skills/system-skilled-bots/runtime/lib/runner.ts:2562-2564, :2804`

**Failure scenario:** When a release fails (`releaseFailure !== null`), `runner.ts:2804` evaluates `(DETAILED_EXITS.has(reason) || releaseFailure !== null)` and admits `outcome.detail` into `record.exit.detail` even for reasons the `DETAILED_EXITS` allowlist (`runner.ts:194-195`) deliberately excludes. The raw detail already placed on `outcome` at `dispatch.ts:1225-1252` (for example `executor-unavailable` or `executor-command-invalid` builder error messages) is then persisted beside the release failure. Probe on HEAD with a parked ungated item, an unwritable needs-you folder and a builder throwing `ExecutorUnavailableError("RAW-EXECUTOR-STDERR-SECRET-VALUE-12345")` produced `exit.detail`:

`RAW-EXECUTOR-STDERR-SECRET-VALUE-12345; approval release failed: approval-unreadable`

In production the builder wraps raw OpenCode probe output into its error: `fanout-run.cjs:4476-4478` throws `ExecutorUnavailableError(\`cli-opencode executor unavailable: ${error.message}\`)`, and `opencode-version.cjs:35-43` includes `Probe output: ${probeOutput}` from the binary's `--version` stdout/stderr. That raw external output thus lands in the run record's `exit.detail`, the status index summary (`status-index.ts:402-405`) and `bots runs show` (`run-history.ts:197`), bypassing the allowlist and the post-run redaction (which scans stdout/stderr/receipt files, not `outcome.detail`). The same `|| releaseFailure !== null` also writes the release string alone into `exit.detail` for non-`DETAILED_EXITS` reasons, and because `outcome.detail` was mutated before the refusal checks at `runner.ts:2577-2591`, the same combined string enters `exit.refusal.detail` on those refusal paths.

**Fix:** keep the record detail rule gated by `DETAILED_EXITS.has(reason)`. Do not merge `releaseFailure` into `outcome.detail` before the gate. Compose `exit.detail` from the allowed `outcome.detail` plus `releaseFailure` when the reason is allowed, and only `releaseFailure` (or a dedicated safe observation field) when it is not; never include raw `outcome.detail` for an excluded reason just because release failed. The new release-failure test still passes because it only asserts the detail contains `approval release failed`.

## Answers to the review questions

1. **Can a run that spawned a child still release its approval?** No reachable path found. Every dispatch route forwards `onSpawn`: direct and gateway via `dispatch.ts:1321` to `executor-audit.ts:1934-1955`, and delegate via `dispatch.ts:1096` to `delegate.ts:678,773` and `runCommand` at `:366,413-419`. `executor-audit` calls `onSpawn` immediately when `childPid !== null` before any awaited work; `runCommand` calls `onSpawn` synchronously when `child.pid` is defined before returning to the event loop. The runner's callback sets `childSpawned = true` first (`runner.ts:2518-2519`), so a later throw in the callback or in `watch.child` cannot clear it. The only theoretical synchronous throw between `spawn` and `onSpawn` is `closeSync(stdoutFd)` at `executor-audit.ts:1940-1943` or handler registration at `delegate.ts:377-412`; no reachable failure was found there. A spawned child that later exits nonzero still records a failure row and returns `0`, and is not released.
2. **Can a run with no child skip the release?** No live path found after the spend. `spentApproval` is assigned inside the `try` (`runner.ts:2464-2466`); every return or throw exits through the inner `finally` (`runner.ts:2537-2554`), and `restoreTreeUtcpConfig` catches its own errors (`apps.ts:206-217`). Stop paths skip the spend before spending (`runner.ts:2443-2452`); a `useApproval` refusal returns before `spentApproval` is set (`:2460-2462`). A discarded release refusal still leaves the approval spent (fail-closed), which R4-002 now records. The accepted process crash between spend and child remains the one unreleased window in `spec.md:93`.
3. **Can the release failure detail leak into a record field that should not carry it?** Yes: R5-001. `released.detail` itself (the filesystem error message from `needs-you.ts:949-950`) is not placed in the record because the runner only formats `released.reason` (`runner.ts:2553`), but the `releaseFailure` path unlocks the raw `outcome.detail` into `record.exit.detail` for reasons outside `DETAILED_EXITS`.
4. **Do the new tests fail on the pre-round code?** Yes, all four new tests fail on `HEAD~1` in a throwaway mirror with HEAD tests and `HEAD~1` `lib/runner.ts` and `lib/needs-you.ts`, while the 36 pre-existing tests pass: `approval-narrowing.vitest.ts` release unit test fails with thrown `EACCES`; `approval-run-path.vitest.ts` spawn-error and thrown-env tests fail on `nonceSpentAt` at `:298`/`:329`; the release-failure test fails on `reason: "runner-error"` instead of `"executor-unavailable"`.
5. **Are F-006 items findings?** No; they are coverage wishes/observations as noted above.

## Observations

- **O5-001 — F-006 coverage wishes remain:** listed under the carried finding; no new race, `[ACTION: ...]`, standing-grant auto-answer or escape-preview tests were added.
- **O5-002 — Thrown-dispatch release refusal is dropped:** `releaseFailure` is assigned in the inner `finally` (`runner.ts:2537-2554`), but when `dispatchHeadless` throws, the exception propagates to the outer catch at `runner.ts:3137-3143` and `closeFailedRun` writes `runner-error` without the release refusal. The nonce stays spent and the retry is refused `approval-reused` with no record of the release failure. This is the thrown-path residual of R4-002, not a new field leak.
- **O5-003 — Release can report failure after clearing the spend:** `releaseApproval` catches an error from `releaseItemLock` in its inner `finally` (`needs-you.ts:946-950`) even when `writeNeedsYouItem` at `:943` already wrote `nonceSpentAt: null`; the runner then records `approval release failed` that is false, though the retry itself succeeds. Also the stale lock can make the next retry wait `item-busy` until the stale bound.
- **O5-004 — Earlier observations remain:** the millisecond-instant release guard (O4-001), the narrow stop-after-reread window (O4-003), the `dispatching` event before the re-read (O4-002), and the stale packet counts in `implementation-summary.md:59,81` (still says 12 and 29 cases; current files hold 26 and 14).

## Verification run (this review)

- Throwaway `HOME`, `SKILLED_BOTS_STATE_ROOT` and temp roots under `$TMPDIR`; removed after every run. No repository file changed except this review file.
- Current named run: `(cd .skilled/skills/system-skilled-bots/runtime && HOME=$TMPROOT/home SKILLED_BOTS_STATE_ROOT=$TMPROOT/state npx vitest run --no-coverage tests/approval-run-path.vitest.ts tests/approval-narrowing.vitest.ts tests/runner.vitest.ts)` -> `Test Files 3 passed (3)`, `Tests 138 passed (138)`, 0 failed, exit 0 (235.02s); per-file: `approval-narrowing.vitest.ts` 26, `approval-run-path.vitest.ts` 14, `runner.vitest.ts` 98.
- Typecheck: `(cd .skilled/skills/system-skilled-bots/runtime && HOME=$TMPROOT/type-home SKILLED_BOTS_STATE_ROOT=$TMPROOT/type-state npm run typecheck)` -> no diagnostics, exit 0.
- Pre-round baseline in a throwaway mirror (HEAD tests, `HEAD~1` `lib/runner.ts` and `lib/needs-you.ts`; only the two approval test files): `Test Files 2 failed (2)`, `Tests 4 failed | 36 passed (40)`, exit 1; the four failures are the new tests named above.
- Read-only `tsx` probes against the current runtime (throwaway HOME/state, cleaned): unwritable-folder builder throw -> `exit.detail` contains `RAW-EXECUTOR-STDERR-SECRET-VALUE-12345; approval release failed: approval-unreadable`; spawn error on shared resume -> failed `crash`, `nonceSpentAt` null, `budget.measured.iterations: 1`; worktree resume spawn error -> parked tree `disposition: "removed"`, `treeExists: false`, retry refused `parked-worktree-missing`.

Review status: changes-needed
COUNTS p0=0 p1=1 p2=1
