# Adversarial Review 6: Phase 9 approval-narrowing

- Diff reviewed: `git diff $(git merge-base worktrees/679-bots-claude-code-dark-match HEAD)..HEAD` (merge-base `5d2cdf67573a4fba4e1a66a9980cf133b4bbf297`, HEAD `aef2b0cf570ddf9c13964568df71ccf4fbcae512`).
- Sixth fix round read: `git show HEAD` (`aef2b0cf570ddf9c13964568df71ccf4fbcae512`) against `HEAD~1` (`9943b37f385a8d3f582e4759d5df45be42a66d5c`).
- Read first: `review/review-5.md`, then `spec.md`, the round diff, the current library code (`lib/dispatch.ts`, `lib/runner.ts`, `lib/delegate.ts`, `lib/gateway.ts`, `lib/needs-you.ts`, `lib/status-index.ts`, `lib/run-history.ts`, `lib/request-drain.ts`, `lib/run-cost.ts`), the executor path (`system-deep-loop/runtime/lib/deep-loop/executor-audit.ts`), and the named tests (`tests/approval-run-path.vitest.ts`, `tests/dispatch.vitest.ts`, `tests/runner.vitest.ts`).
- Scope: the round's `lib/dispatch.ts`, `lib/runner.ts`, `tests/approval-run-path.vitest.ts`, `tests/dispatch.vitest.ts`, and `spec.md`. The accepted runner-crash window (`spec.md:93`) is out of scope and is not a finding; F-006 coverage wishes remain observations.

## Verdict

The round fixes R4-001 and R5-001's exit-detail leak, and all three new tests fail on the pre-round code. It introduces one P2 regression (R6-001): moving the release-failure text out of `outcome.detail` and into only the failed-exit branch drops the release failure silently on the returned refusal paths after an approval is spent. A second P2 (R6-002) is a raw-detail sink this round's test does not cover: the terminal observability event still writes raw `outcome.detail` for reasons outside `DETAILED_EXITS`, after the redaction scan. R6-002 is pre-existing on `HEAD~1`, but it is the same raw-output exposure the R5-001 fix and its test claim to close.

## Carried findings from review 5

### R4-001 — Fixed

`dispatchInLineage` now derives `dispatched` from its own observed spawn wrapper: `let spawned = false` at `lib/dispatch.ts:1294`, `onSpawn: (pid) => { spawned = true; input.onSpawn?.(pid); }` at `lib/dispatch.ts:1323-1326`, and every post-spawn return uses `dispatched: spawned` (`:1335`, `:1343`, `:1346`, `:1354`, `:1359`, `:1363`, `:1364`, `:1366`). Pre-spawn builder/seatbelt/metered refusals still return `dispatched: false` (`:1240`, `:1252`, `:1271`, `:1128`, `:1129`, `:1155`). On a spawn error, `executor-audit.ts` records the failure row at `:2005-2007`, returns `0` at `:2179`, and never calls `onSpawn` because `childPid` is null (`:1946-1955`), so `dispatchInLineage` returns `reason: 'crash', dispatched: false` at `:1366`.

The two consumers that R4-001 named now use that value: the resumed-parked-tree branch `runner.ts:3026-3029` calls `settleUnusedTree` when `!outcome.dispatched`, keeping the tree for the retry, and the budget write at `runner.ts:3092` records `iterations: 0`. The new worktree resume spawn-error test (`tests/approval-run-path.vitest.ts:312-353`) passes on HEAD (tree disposed `kept`/`awaiting-decision`, `iterations: 0`, retry completes) and fails on `HEAD~1` at `:342` (`expected 1 to be 0`). The dispatch-level regression (`tests/dispatch.vitest.ts:991-997`) also passes on HEAD and fails on `HEAD~1` at `:996` (`dispatched: true` instead of `false`).

### R5-001 — Fixed for the exit detail; refusal-path regression recorded as R6-001

The mutation of `outcome.detail` with `releaseFailure` is gone. The failed-exit branch now composes detail at `lib/runner.ts:2799-2803`:

```ts
const reason = outcome.reason ?? 'error';
const detail = DETAILED_EXITS.has(reason) && outcome.detail !== null
  ? (releaseFailure !== null ? `${outcome.detail}; ${releaseFailure}` : outcome.detail)
  : releaseFailure;
```

`DETAILED_EXITS` is the same allowlist at `runner.ts:195`. `releaseFailure` is only `approval release failed: ${released.reason}` (`runner.ts:2553`), where `released.reason` is a fixed refusal-reason enum from `releaseApproval` (`needs-you.ts:928-952`), never `released.detail`. Therefore raw `outcome.detail` cannot enter `record.exit.detail` for a reason outside `DETAILED_EXITS`; for an excluded reason the record carries only `releaseFailure` (or no detail). The new test `tests/approval-run-path.vitest.ts:401-427` passes on HEAD (`exit.detail === 'approval release failed: approval-unreadable'`, record file contains no `RAW-PROBE-OUTPUT`) and fails on `HEAD~1` at `:421` with `'RAW-PROBE-OUTPUT; approval release failed: approval-unreadable'`. A HEAD probe reproduced the safe record detail and the raw absence in the record file.

The removal of the `outcome.detail` mutation did, however, drop `releaseFailure` from the returned refusal paths after the spend — see R6-001.

## New findings

### R6-001 — P2 — `.skilled/skills/system-skilled-bots/runtime/lib/runner.ts:2571-2587, :2798-2803`

**Failure scenario:** An ungated item's approval is spent, the dispatch returns one of the no-child refusals before reaching the failed-exit branch, and rolling the approval back fails (`releaseApproval` returns `not ok`, e.g. an unwritable needs-you folder or held lock). `releaseFailure` is computed in the inner `finally` at `runner.ts:2546-2554`, but it is now consumed only in the failed-exit branch at `:2800-2803`. The three earlier post-spend refusal returns never include it — `delegate-unavailable` at `:2571-2574`, `read-only-unconfined` at `:2579-2583`, and `vibe-metered-key` / `metered-key-in-run` at `:2585-2588` — and they do not record it in an observation either. The refusal record therefore reports the dispatch refusal while omitting that the release failed, and the nonce stays spent, so the next resume is refused `approval-reused` with no record of why the approval was not returned.

Observed on HEAD with a resumed ungated item whose builder throws `OpencodeReadOnlyUnconfinedError("READONLY-RAW")` and a `chmod 0o500` needs-you folder: result and record are `{kind:"refused", cause:"read-only-unconfined", detail:"READONLY-RAW"}` with `exit.refusal.detail: "READONLY-RAW"`, `nonceSpentAt` remains a timestamp, and the observability stream contains no `approval release failed`. The same probe on `HEAD~1` (before this round removed the `outcome.detail` merge) produced result detail and `exit.refusal.detail` `"READONLY-RAW; approval release failed: approval-unreadable"`. The round thus regresses release-failure reporting on `read-only-unconfined` and the metered-key refusals (`delegate-unavailable` also drops it at HEAD, and already dropped it on `HEAD~1` when `delegated.reason` was set because `delegated.reason ?? outcome.detail` short-circuited).

**Fix:** Record `releaseFailure` on every post-spend exit, not only the failed branch. For example, pass a composed refusal detail (`detail` plus `; ${releaseFailure}`) into `refusalRecord` at `:2573`, `:2582`, `:2587` without re-merging it into `outcome.detail` or widening raw `outcome.detail`, or write a dedicated safe observation per no-child outcome (and include the thrown-dispatch path from O5-002). Add a refusal-path regression test asserting the refusal detail carries the release failure and no approval stays spent once the folder is writable.

### R6-002 — P2 — `.skilled/skills/system-skilled-bots/runtime/lib/runner.ts:3082-3086, :2593`

**Failure scenario:** The terminal observability event at `runner.ts:3082-3086` writes `outcome.detail` unconditionally:

```ts
observe(seed, 'terminal', 'stopped', {
  reason: exit.reason,
  duration_ms: outcome.elapsedMs,
  ...(outcome.detail !== null ? { detail: outcome.detail } : {}),
});
```

This happens after the post-run redaction scan at `:2593`, so for reasons outside `DETAILED_EXITS` (for example a builder-thrown `ExecutorUnavailableError` carrying raw CLI probe output) the raw external detail is appended to `evidence.observabilityStream` (`observability.jsonl`) after the scan and is never redacted. `readRunSteps` (`lib/skill-proposal.ts:285`) and run evidence consumers read that stream. Observed on HEAD in the same builder-throw probe as the new test: `record.exit.detail` is the safe `'approval release failed: approval-unreadable'`, but `observability.jsonl` contains a terminal payload `"detail":"RAW-PROBE-OUTPUT"`. The new test at `tests/approval-run-path.vitest.ts:422-423` asserts only the record file, so it passes while the raw string is still persisted in the run folder's evidence stream. This path is pre-existing on `HEAD~1`, not introduced by the round, but it is the same raw-output exposure the R5-001 fix and allowlist rationale cover.

**Fix:** Have the terminal observation record the already-composed safe `exit.detail` (or a `DETAILED_EXITS.has(exit.reason)`-gated detail / redacted value) instead of raw `outcome.detail`. Extend the release-failure test to read `record.evidence.observabilityStream` and assert `RAW-PROBE-OUTPUT` is absent there too.

## Answers to the review questions

1. **Every reader of `outcome.dispatched` / `.dispatched` in `lib/`:**
   - `lib/dispatch.ts:1141` — gateway attaches `gatewayCost` only when `outcome.dispatched` is true. A no-child run reported false is correct: a refused gateway preparation returns earlier (`:1126-1130`), and a routed spawn error made no gateway calls, so `settled.cost` has nothing to charge; omitting `gatewayCost` leaves the record cost `null`, per the no-child rule in `buildRecord` (`lib/runner.ts:564-566`). A child that really ran reaches this function through `dispatchDirect` (`:1134`), which spreads `input` and preserves `onSpawn`; `dispatchInLineage`'s wrapper (`:1323-1326`) is called by `executor-audit.ts:1947-1955`, so a spawned child cannot be reported false here. No misbehavior.
   - `lib/runner.ts:2610` — `decoded = outcome.dispatched && !stopped ? finalAnswerText(...) : null`. No-child false skips decoding; previously empty output also decoded to null, and no answer is expected from a run with no child. Child-ran true decodes as before. No misbehavior.
   - `lib/runner.ts:3026-3029` — resumed parked worktree settlement. No-child false keeps the parked tree via `settleUnusedTree`; this is the R4-001 fix and makes the retry work. A child-ran true goes to `finishBotWorktree` in the following branch; delegate and gateway paths report child-spawn consistently. For a fresh (non-parked) worktree run with no child, `parkedTree` is null so it takes the `finishBotWorktree` branch and removes the unused fresh tree, which is correct. No misbehavior.
   - `lib/runner.ts:3092` — `iterations: outcome.dispatched ? 1 : 0`. Spawn error now records `0`; a child that ran records `1`. No misbehavior.
   - `lib/runner.ts:3097-3099` — `cost: outcome.gatewayCost ?? (outcome.dispatched ? readRunCost(...) : null)`. No-child false records `null`; child-ran true prices output or uses gateway cost (which gateway attached only for true). No misbehavior.
   - Producers, not readers: `lib/dispatch.ts:1112` delegate `dispatched: result.sent`; `:1128`, `:1129`, `:1155`, `:1240`, `:1252`, `:1271` pre-spawn `false`; `:1335-1366` `spawned`; `lib/runner.ts:2469` stopped synthetic outcome `false`. `lib/delegate.ts:692` / `:787` set `sent: true` only after `call.spawned` is true (`:377-379`), and `runCommand` calls `control.onSpawn?.(child.pid)` synchronously when `child.pid` exists (`:413-419`), so the delegate path is consistent with the wrapper.
   - No direct `.dispatched` readers in `lib/request-drain.ts`, `lib/status.ts`, `lib/status-index.ts`, `lib/run-history.ts`, or `lib/run-cost.ts` (nor `lib/delegate.ts` / `lib/gateway.ts`). They read record fields instead: `request-drain.ts:409-445` uses the request join and record/side-file existence, `status-index.ts:387-405` reads exit/duration/detail, `run-history.ts:67-72,173-197` reads exit/duration/cost, and `run-cost.ts` is called conditionally by `runner.ts:3098`. They see the corrected zero-iteration/null-cost no-child record and are unaffected.
   - **Any path where a child runs but `onSpawn`/the wrapper is not called?** None found. Gateway preserves `onSpawn` through `dispatchDirect({ ...input, ... })` (`dispatch.ts:1134`). The `buildCommand` test seam and `sandboxExecPath` seam still reach `runAuditedExecutorCommandAsync` (`dispatch.ts:1295-1327`) and the same wrapper. The delegate path has no wrapper but calls `onSpawn` synchronously when `child.pid` is defined and only sets `sent: true` after `call.spawned`; `result.sent` and `onSpawn` agree. `executor-audit.ts:1946-1955` computes `childPid` before handlers and invokes `onSpawn` only when it is a number; on successful spawn `child.pid` is set, and on spawn failure (`spawnError !== null`) the child never ran and the `crash` row plus return `0` make `dispatchInLineage` return `dispatched: false`. The wrapper sets `spawned = true` before forwarding to `input.onSpawn` (`dispatch.ts:1323-1326`), and `executor-audit` and `delegate.runCommand` both swallow a callback throw, so a child that ran cannot lose the flag. **No reader misbehaves when a no-child run is reported false.**

2. **Can the exit detail composition carry raw outcome detail outside `DETAILED_EXITS`?** No for `record.exit.detail`: `runner.ts:2799-2803` only admits `outcome.detail` when `DETAILED_EXITS.has(reason)`; otherwise the only detail is `releaseFailure`, which is built solely from the fixed `released.reason` enum (`runner.ts:2553`, `needs-you.ts:928-952`). The removed pre-round mutation is no longer present. Two adjacent matters are reported above: refusal paths drop `releaseFailure` (R6-001), and the terminal observability event still writes raw `outcome.detail` (R6-002). The pre-existing refusal detail fields (`runner.ts:2573`, `:2582`, `:2587`) still carry the dispatch refusal's own `outcome.detail`, but the production builders for those causes return local validation/refusal messages; the raw builder-exception messages of `executor-unavailable`/`executor-command-invalid` reach only the failed branch gated by `DETAILED_EXITS`.

3. **Do the new tests fail on the pre-round code?** Yes, all three. In a throwaway mirror with HEAD tests and `HEAD~1` `lib/dispatch.ts` and `lib/runner.ts`, the filtered run of the three new tests produced `Test Files 2 failed (2)`, `Tests 3 failed | 68 skipped (71)`, `MIRROR_VITEST_EXIT_CODE=1`: dispatch spawn-error test at `tests/dispatch.vitest.ts:996` (`dispatched: true` instead of `false`), worktree resume spawn-error test at `tests/approval-run-path.vitest.ts:342` (`iterations` 1 instead of 0), release-failure detail test at `tests/approval-run-path.vitest.ts:421` (`'RAW-PROBE-OUTPUT; approval release failed: approval-unreadable'` instead of `'approval release failed: approval-unreadable'`). All three pass on HEAD.

4. **Are F-006 coverage wishes findings?** No; they remain observations as before.

## Observations

- **O6-001 — F-006 coverage wishes remain:** no new two-process `useApproval` race test, no `[ACTION: ...]` declaration-token ungated case, no standing-grant auto-answer/resume concurrency test, and no escape-boundary preview test. The round adds direct spawn-error and builder-throw release-failure coverage only; the gateway and delegate spawn paths that the review asks about are still checked by reading code, not tests.
- **O6-002 — O5-002 still open:** a thrown `dispatchHeadless` still loses `releaseFailure`. The inner `finally` sets it (`runner.ts:2546-2554`), but the exception reaches the outer catch (`runner.ts:3136-3142`) and `closeFailedRun` writes `runner-error` without the release refusal. R6-001's fix should cover this path too.
- **O6-003 — Earlier observations remain:** O5-003 (release can report failure after `writeNeedsYouItem` already cleared the spend when the lock unlock throws, and a stale lock can make the next retry `item-busy`), O4-001 millisecond-instant release guard, O4-003 narrow stop-after-reread window, O4-002 `dispatching` event before the re-read, and O5-004 stale packet counts in `implementation-summary.md`.
- **O6-004 — Delegate `dispatched` does not use the new wrapper:** `dispatchDelegate` (`dispatch.ts:1112`) returns `result.sent` rather than observing `onSpawn` with the `spawned` wrapper used by `dispatchInLineage`. The two agree on every path checked today (`delegate.ts:377-379`, `:413-419`, `:692`, `:787`), so this is not a defect, but the consistency depends on `runCommand` keeping `child.pid !== undefined` in lockstep with `call.spawned`.

## Verification run (this review)

- Throwaway `HOME`, `SKILLED_BOTS_STATE_ROOT`, and `TMPDIR` under `$TMPDIR`; each removed after. No repository file changed except this review file (git status clean before writing it).
- Named tests: `(cd .skilled/skills/system-skilled-bots/runtime && HOME=$TMPROOT/home SKILLED_BOTS_STATE_ROOT=$TMPROOT/state TMPDIR=$TMPROOT/tmp ./node_modules/.bin/vitest run --no-coverage tests/approval-run-path.vitest.ts tests/dispatch.vitest.ts tests/runner.vitest.ts)` -> `Test Files 3 passed (3)`, `Tests 169 passed (169)`, 0 failed, exit 0 (219.22s). Per-file totals: `approval-run-path.vitest.ts` 16, `dispatch.vitest.ts` 55, `runner.vitest.ts` 98.
- Typecheck: `(cd .skilled/skills/system-skilled-bots/runtime && HOME=$TMPROOT/home SKILLED_BOTS_STATE_ROOT=$TMPROOT/state npm run typecheck)` -> no diagnostics, exit 0.
- Pre-round mirror baseline (throwaway rsync copy with sibling skills symlinked, HEAD tests, `HEAD~1` `lib/dispatch.ts` and `lib/runner.ts`, only `tests/approval-run-path.vitest.ts` and `tests/dispatch.vitest.ts`, filtered to the three new test names): `Test Files 2 failed (2)`, `Tests 3 failed | 68 skipped (71)`, vitest exit 1; three failures named under question 3. (An initial mirror attempt failed on a missing `sk-git` symlink before reaching the test; the rerun with sibling skill symlinks is the recorded baseline.)
- Read-only probes in throwaway mirrors (throwaway HOME/state, removed): HEAD builder-throw release-failure probe -> `record.exit.detail` `'approval release failed: approval-unreadable'`, `observability.jsonl` terminal payload contains `"detail":"RAW-PROBE-OUTPUT"`; HEAD read-only-unconfined + unwritable-folder probe -> `exit.refusal.detail: "READONLY-RAW"`, stream has no `approval release failed`, `nonceSpentAt` still set; same probe on `HEAD~1` -> result detail and `exit.refusal.detail: "READONLY-RAW; approval release failed: approval-unreadable"`.

Review status: changes-needed
COUNTS p0=0 p1=0 p2=2
