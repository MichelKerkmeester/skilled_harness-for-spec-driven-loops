# Adversarial Review 7: Phase 9 approval-narrowing

- Diff reviewed: `git diff $(git merge-base worktrees/679-bots-claude-code-dark-match HEAD)..HEAD` (merge-base `5d2cdf67573a4fba4e1a66a9980cf133b4bbf297`, HEAD `5dc86ddf7190565a188413dac29f2f014c44545b`).
- Seventh fix round read: `git show HEAD` (`5dc86ddf7190565a188413dac29f2f014c44545b`) against `HEAD~1` (`aef2b0cf570ddf9c13964568df71ccf4fbcae512`).
- Read first: `review/review-6.md`, then `spec.md`, the round diff, the current library code (`lib/runner.ts`, `lib/needs-you.ts`, `lib/dispatch.ts`, `lib/delegate.ts`, `lib/gateway.ts`), the executor path (`system-deep-loop/runtime/lib/deep-loop/executor-audit.ts`), and `tests/approval-run-path.vitest.ts`.
- Scope: the round's `lib/runner.ts` and `tests/approval-run-path.vitest.ts`, plus `spec.md`. The accepted runner-crash window (`spec.md:93`) is out of scope and is not a finding; F-006 coverage wishes remain observations.

## Verdict

Both carried findings from review 6 are fixed. R6-001 is fixed on all three post-spend refusal returns and the failed-exit branch through the new `withReleaseFailure` helper (`lib/runner.ts:650-658`), with no raw `outcome.detail` entering a refusal detail that did not already carry it. R6-002 is fixed: the terminal observability event now writes the record's composed `exit.detail` (`lib/runner.ts:3094-3098`) instead of raw `outcome.detail`, so excluded reasons no longer leak raw builder output into `observability.jsonl`. Both new test assertions fail on the pre-round `lib/runner.ts`, and all 17 tests in `tests/approval-run-path.vitest.ts` pass on HEAD. No new findings.

## Carried findings from review 6

### R6-001 — Fixed

`withReleaseFailure` (`lib/runner.ts:650-658`) appends `releaseFailure` to a detail or returns it alone. `releaseFailure` is still built only from the fixed reason enum at `lib/runner.ts:2563` (`approval release failed: ${released.reason}`), where `releaseApproval` returns only `approval-unreadable` or `item-busy` (`lib/needs-you.ts:928-952`, with `item-unknown` mapped to `approval-unreadable` at `:935`); `released.detail` is never read.

All three post-spend no-child refusal returns now include it:

- `delegate-unavailable`: detail composed at `lib/runner.ts:2583`, passed to `refusalRecord` at `:2584`. The base expression is the same pre-round `delegated.reason ?? outcome.detail ?? 'vendor CLI unavailable'`, so no additional raw detail is admitted.
- `read-only-unconfined`: `withReleaseFailure(outcome.detail, releaseFailure)` at `lib/runner.ts:2593`.
- `vibe-metered-key` / `metered-key-in-run`: detail composed at `lib/runner.ts:2598`, passed at `:2599`.

The failed-exit branch now uses the same helper at `lib/runner.ts:2811-2815` with unchanged gating: `DETAILED_EXITS.has(reason) && outcome.detail !== null` keeps the allowlisted detail plus any release failure, and every excluded reason or null detail gets only `releaseFailure`. The new refusal test (`tests/approval-run-path.vitest.ts:434-460`) passes on HEAD (`refused.detail` and `exit.refusal.detail` are `READONLY-RAW; approval release failed: approval-unreadable` at `:453`, `:456`) and fails on the pre-round code at `:453` (`READONLY-RAW` only).

### R6-002 — Fixed

The terminal observation at `lib/runner.ts:3094-3098` now spreads `{ detail: exit.detail }` only when `exit.detail` is not undefined or null, instead of writing `outcome.detail` unconditionally. For a failed exit, `exit.detail` comes from the `DETAILED_EXITS`-gated composition at `lib/runner.ts:2811-2815`; for an excluded reason such as `executor-unavailable` it is only `releaseFailure` or absent, so raw builder-thrown probe output can no longer reach `evidence.observabilityStream` after the redaction scan (`lib/runner.ts:2605-2608`). The extended test (`tests/approval-run-path.vitest.ts:401-432`) now reads the stream at `:424-427` and asserts `RAW-PROBE-OUTPUT` is absent at `:427` and `approval release failed` is present at `:428`. It passes on HEAD and fails on the pre-round code at `:427` (`observability.jsonl` terminal payload `"detail":"RAW-PROBE-OUTPUT"`).

## New findings

None.

## Answers to the review questions

1. **Can any post-spend refusal or failed exit still drop a release failure?** Not on any path this round changed or on any returned refusal after the spend. `useApproval` refusal (`lib/runner.ts:2470-2473`) precedes `spentApproval`; all three dispatch refusal returns after the spend carry it (`:2584`, `:2593`, `:2599`); the failed-exit branch carries it for both allowlisted and excluded reasons (`:2811-2815`). Two pre-existing paths outside the round's lines still drop it, recorded as observations below: a thrown `dispatchHeadless` exception leaves the inner `finally` (`:2556-2564`) and reaches the outer catch (`:3148-3154`), whose `closeFailedRun`/`closeThrownRun` (`:1434-1437`, `:1399-1414`) writes `runner-error` with no detail; and a failed result-event send (`:2840-2844`) replaces `exit` with `RESULT_EVENT_UNRECORDED`, discarding the composed `detail`.
2. **Can the terminal observability event or any refusal detail now carry raw outcome detail it did not carry before the round?** No for raw `outcome.detail`. The terminal event now carries `exit.detail` (`lib/runner.ts:3097`): for failed exits this is gated by `DETAILED_EXITS` at `:2811-2815`; for other branches `exit.detail` is local or already-scanned data that the record already held (postcheck detail `checked.detail` from local exit-status strings at `:2785` and `:852-858`, spec-validate detail at `:2802`, `args-invalid` parse detail from the scanned answer at `:2766`/`dispatch.ts:955-981`, signal name at `:2824`/`:1418-1419`). It withholds raw `outcome.detail` for excluded reasons and adds only the fixed-enum release failure where allowed. The refusal-detail base expressions are unchanged from pre-round: delegate at `:2583` still short-circuits on `delegated.reason`, read-only/metered still use `outcome.detail` at `:2593`/`:2598`, and only the fixed-enum `releaseFailure` suffix is new. The pre-existing raw builder message in the read-only refusal (`READONLY-RAW`) is not introduced by the round.
3. **Do the new tests fail on the pre-round code?** Yes, both test changes. In a throwaway mirror with HEAD tests and `HEAD~1` `lib/runner.ts`, the filtered run of the two tests produced `Test Files 1 failed (1)`, `Tests 2 failed | 15 skipped (17)`, exit 1: the observability assertion fails at `tests/approval-run-path.vitest.ts:427` (`"detail":"RAW-PROBE-OUTPUT"` present in the stream), and the read-only-unconfined refusal assertion fails at `tests/approval-run-path.vitest.ts:453` (`'READONLY-RAW'` instead of `'READONLY-RAW; approval release failed: approval-unreadable'`). Both pass on HEAD.
4. **Are F-006 coverage wishes findings?** No; they remain observations.

## Observations

- **O7-001 — O6-002 still open (thrown dispatch):** a thrown `dispatchHeadless` exception after the spend still returns through the outer catch (`lib/runner.ts:3148-3154`) to `closeFailedRun` -> `closeThrownRun` (`lib/runner.ts:1434-1437`, `:1399-1414`), which writes `runner-error` without `releaseFailure`; the inner `finally` sets it at `lib/runner.ts:2556-2564` but the local is out of scope for the catch. The approval stays spent with no record that the release failed. This is untouched by the round and remains the residual from review 5/6.
- **O7-002 — Result-event replacement drops detail:** if `sendResultEvent` fails after a post-spend failed exit, `lib/runner.ts:2840-2844` replaces `exit` with `{ reason: RESULT_EVENT_UNRECORDED, refusal: null }`, discarding `releaseFailure` from both the record and the terminal observation. Pre-existing and outside the round's lines.
- **O7-003 — F-006 coverage wishes remain:** no two-process `useApproval` race test, no `[ACTION: ...]` declaration-token ungated case, no standing-grant auto-answer/resume concurrency test, and no escape-boundary preview test. The round adds one refusal-path test only: `delegate-unavailable` and metered-key refusal paths are checked by reading code, not tests, the terminal-event test covers the release-failure case only (successful-release suppression is code-read), and there is no retry assertion after restoring folder permissions.
- **O7-004 — Earlier observations remain:** O6-004 (delegate `dispatched` relies on `result.sent` rather than the new spawn wrapper), O5-003 (release can report failure after clearing the spend when unlock throws; stale lock can make retry `item-busy`), O4-001 millisecond-instant release guard, O4-003 narrow stop-after-reread window, O4-002 `dispatching` event before the re-read, and O5-004 stale packet counts in `implementation-summary.md`.

## Verification run (this review)

- Throwaway `HOME`, `SKILLED_BOTS_STATE_ROOT`, and `TMPDIR` under `$TMPDIR`; each removed after. No repository file changed except this review file (git status clean before writing it).
- Named test: `(cd .skilled/skills/system-skilled-bots/runtime && HOME=$TMPROOT/home SKILLED_BOTS_STATE_ROOT=$TMPROOT/state TMPDIR=$TMPROOT/tmp ./node_modules/.bin/vitest run --no-coverage tests/approval-run-path.vitest.ts)` -> `Test Files 1 passed (1)`, `Tests 17 passed (17)`, 0 failed, exit 0 (47.01s).
- Typecheck: `(cd .skilled/skills/system-skilled-bots/runtime && HOME=$TMPROOT/type-home SKILLED_BOTS_STATE_ROOT=$TMPROOT/type-state TMPDIR=$TMPROOT/type-tmp npm run typecheck)` -> no diagnostics, exit 0.
- Pre-round mirror baseline (throwaway rsync copy with sibling skills symlinked, HEAD tests, `HEAD~1` `lib/runner.ts`, `tests/approval-run-path.vitest.ts` filtered to the two new test names): `Test Files 1 failed (1)`, `Tests 2 failed | 15 skipped (17)`, exit 1; failures at `tests/approval-run-path.vitest.ts:427` and `:453` as named under question 3.

Review status: clean
COUNTS p0=0 p1=0 p2=0
