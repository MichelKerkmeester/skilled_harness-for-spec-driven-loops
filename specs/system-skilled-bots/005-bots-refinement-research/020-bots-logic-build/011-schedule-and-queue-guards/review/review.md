---
title: "Review: 011-schedule-and-queue-guards"
description: "Independent review of the built child before merge."
trigger_phrases:
  - "011-schedule-and-queue-guards review"
importance_tier: "normal"
contextType: "general"
---
# Review: 011-schedule-and-queue-guards

Three passes, all in the build worktree `724-r020-011`:

- First pass: `git diff 2ddd075fb65..a3eb18cf714`, the build commit.
- Re-check: `git diff a3eb18cf714..92eb1e7a308`.
- Second re-check: `git diff 92eb1e7a308..HEAD`, fix commit `01b51d9bd76`.

Lens: sk-code review mode (`sk-code-review/references/review-core.md` severity, reach and evidence rules). The quality runner's explain entry places every changed `.ts` file in the SKILLED surface. The only override row is `review.todo-tracking` (replace) from the SKILLED universal checklist. I judged the code against `spec.md` REQ-001 to REQ-004, `acceptance-criteria.md` AC-001 to AC-005 and the three ADRs in `decision-record.md`.

## Findings

| ID | Severity | Status | File:line | What is wrong | Why it matters | Suggested fix |
|----|----------|--------|-----------|---------------|----------------|---------------|
| F-10 | P1 | Fixed | `.skilled/skills/system-skilled-bots/runtime/lib/runner.ts:2303`; `runtime/lib/stuck-judge.ts:85-89`, `:182` | Was: a stuck ending kept `provider-unavailable` whenever the dispatch's classifier found a provider word anywhere in the output. Now: each error carries its source. Only a top-level JSON `type: "error"` event, or a top-level `type: "result"` with `is_error`, is the executor's own. `provider-unavailable` survives a stuck ending only when the repeated error was the executor's own and the dispatch classed the run that way. | Probes (a), one 429 on stderr plus a looping ENOENT, and (b), a looping tool `401 Unauthorized`, are now tests that end `stuck-repeating-error`. Both fail on `92eb1e7a308`, where they ended `provider-unavailable`. Both pass at HEAD. The remaining hole is F-12. | Done. |
| F-12 | P2 | Open (new in the second re-check) | `.skilled/skills/system-skilled-bots/runtime/lib/stuck-judge.ts:85-89`; test `runner-hardening.vitest.ts:244` | The judge decides "executor's own" by line shape alone. It does not know the executor's log format. On a `text`-format kind (`cli-codex` and the other `text` kinds in `executor-config.ts`), the executor never writes JSON events. So any top-level JSON `{"type":"error",...}` line on stdout comes from the model or from tool output the executor echoed. That line is still counted as executor-own. The builder's own executor-429 test shows it: its bot is `cli-codex`, and a repeated top-level JSON error line with `429` ends `provider-unavailable`. On a JSON-stream kind (Claude stream, OpenCode), tool output arrives nested inside a tool result. Nested errors are already counted as tool errors, so those kinds cannot be spoofed this way. | Cost of the spoof: a real stuck loop on a `text` kind whose repeated line is a JSON error event holding a provider word is treated as an outage. The drain defers it instead of quarantining it (`request-drain.ts:260`: at least 10 minutes, doubling, no attempt counted), and it is dispatched again until the 6-hour wait-age bound. Each re-run is stopped again by the judge, so the cost is a handful of short runs and a misattributed reason, not an endless loop. This also conflicts with the recorded decision that a plain-text executor's output cannot be attributed. | Pass the executor's log format into `createStuckJudge`. Treat every error as `tool` when the format is `text`, and allow `executor` only for `claude-stream-json`, `opencode-json` and `dsh-json`. Move the executor-429 test to a JSON-stream kind, and add a `cli-codex` case where the same JSON line ends `stuck-repeating-error`. |
| F-09 | P2 | Fixed | `.skilled/skills/system-skilled-bots/runtime/lib/stuck-judge.ts:131-134`, `:182` | Was: a 12-hex unkeyed digest of the error was written to the record. Now: the detail is exactly `the same tool error came N times in a row`. The full SHA-256 is computed only for the in-memory comparison, and the digest is no longer exported. | The unit case now asserts `toEqual({ detail: 'the same tool error came 3 times in a row', executorError: false })`, which fails on `92eb1e7a308`. There, the same test fails earlier, on the new `source` field. The detail on `92eb1e7a308` was `... (error sha256:<12 hex>)`, so the exact-equality assertion is the guard. The secret case (record, `summarizeRecord`, `bots runs show`) still passes. | Done. |
| F-01 | P0 | Fixed (first re-check) | `.skilled/skills/system-skilled-bots/runtime/lib/stuck-judge.ts:182` | Was: the raw error text went into `exit.detail`. | The vault-secret test fails on `a3eb18cf714` and passes at HEAD. | Done. |
| F-02 | P1 | Fixed (first re-check) | `.skilled/skills/system-skilled-bots/runtime/lib/stuck-judge.ts:171-176` | Was: successful tool results did not reset the count. | The error/success alternation case fails on `a3eb18cf714` and passes at HEAD. | Done. |
| F-03 | P1 | Fixed (first re-check) | `.skilled/skills/system-skilled-bots/runtime/lib/stuck-judge.ts:178-180` | Was: errors were cut to 300 characters before comparison. The source is now part of the compared key too. | The 330-character shared-head case fails on `a3eb18cf714` and passes at HEAD. | Done. |
| F-06 | P2 | Fixed (its over-reach was F-10, now fixed) | `.skilled/skills/system-skilled-bots/runtime/lib/runner.ts:2303` | Was: a stuck abort overrode `provider-unavailable`. | The executor-429 case (a JSON error event) still ends `provider-unavailable`. On `text` kinds this is the F-12 caveat. | Done. |
| F-11 | P2 | Open, accepted in ADR-003 | `.skilled/skills/system-skilled-bots/runtime/lib/stuck-judge.ts:128` | On a plain-text executor, any non-error line between two errors resets the count. Error/noise alternation never trips the judge, and `stall_minutes` does not catch it either. | No run goes on forever: the run's timeout and budget still end it. ADR-003's alternatives row names this con. | Optional. |
| F-04 | P2 | Open (left by the builder) | `.skilled/skills/system-skilled-bots/runtime/lib/request-queue.ts:561-580`; ADR-002 risk row | A third claimer in the aside-rename gap, or a claimer that dies there, leaves the live winner with no sidecar. ADR-002's risk row ("no claim runs twice") is still not corrected. | Narrow reach, bounded by the claim-time ageing and the working-child check. | Winner self-heal after its rename, and correct the risk row. |
| F-05 | P2 | Open, reach reduced | `.skilled/skills/system-skilled-bots/runtime/lib/stuck-judge.ts:128` | A plain line holding the word `error` is an error, for example `} catch (error) {`. Only back-to-back identical lines can trip the judge now. | Low. | Narrow the plain error rule. |
| F-07 | P2 | Open (left by the builder) | `.skilled/skills/system-skilled-bots/runtime/lib/stuck-judge.ts:169` | After a dropped unfinished line over 1 MiB, its tail is read as a fresh line. | Low. | Skip input until the next newline. |
| F-08 | P2 | Partly fixed | `.skilled/skills/system-skilled-bots/feature-catalog/`, `ARCHITECTURE.md`, `runtime/lib/README.md` | The guide, `bot-definition.md` and the template are current. The feature catalog, `ARCHITECTURE.md` and the lib README still name neither key nor `stuck-judge.ts`. | Omission only. | A follow-up sk-doc pass. |

## What I verified and how

### Second re-check, on `01b51d9bd76`
- **Read** the diff `92eb1e7a308..HEAD`: `runner.ts`, `stuck-judge.ts`, `runner-hardening.vitest.ts`, `bot-template.txt`, `USER-GUIDE.md`, `bot-definition.md`, ADR-003 and `implementation-summary.md`.
- **The tests fail on `92eb1e7a308`.** I extracted `92eb1e7a308`'s runtime into a scratch mirror and ran HEAD's `runner-hardening.vitest.ts` against it with `-t 'stuck judge'`. Result: 3 failed, 7 passed.
  - The stderr-429 case ended `provider-unavailable`.
  - The tool-401 case ended `provider-unavailable`.
  - The JSON reader case failed with `expected { kind: 'error', …(1) } to deeply equal { kind: 'error', …(2) }`, the missing `source` field. That case also carries the F-09 exact-detail assertion.
  - All of them pass at HEAD.
- **Spoofing.**
  - JSON-stream kinds: a tool cannot spoof executor-own. Tool output is nested inside a tool result (depth above 0), and nested errors are tool errors.
  - `text` kinds: spoofing works, because a JSON line on a `text` executor's stdout is not the executor's own. The builder's `cli-codex` executor-429 test is itself the demonstration. Its cost is recorded in F-12.
- **The decision is recorded.** ADR-003 says that every plain line is a tool's. It also says a repeated tool error ends stuck even when `429` or `Unauthorized` appears in it or on a stray stderr line, because the provider classifier reads those words anywhere. `USER-GUIDE.md` names the executor-own rule (a top-level JSON `error` event or a failed `result`), and says a plain-line `401 Unauthorized` or a stray 429 still ends stuck. `bot-definition.md` and the template carry the count-only detail. Neither ADR-003 nor the guide says outright that a plain-text executor's own repeated 429 is quarantined rather than deferred, or that an operator can queue it again. Both follow from the stated rule, but naming them would help an operator.
- **Tests at HEAD, 9 files.** `npx vitest run --no-coverage tests/slot-accounting.vitest.ts tests/race.vitest.ts tests/runner-hardening.vitest.ts tests/request-queue.vitest.ts tests/definition.vitest.ts tests/run-logic-review.vitest.ts tests/run-control.vitest.ts tests/cli-golden-output.vitest.ts tests/cli-json-error.vitest.ts`, run with a throwaway `SKILLED_BOTS_STATE_ROOT` and `HOME`: `Test Files 9 passed (9)`, `Tests 176 passed (176)`, exit 0.
- **Typecheck.** `npm run typecheck`: exit 0, no diagnostics.
- **Comment hygiene.** The new comments carry no spec paths, phase numbers or ids.

### Earlier passes
- First re-check (`92eb1e7a308`): the F-01, F-02, F-03 and F-06 tests failed on `a3eb18cf714` and passed after the fix. Nine files: 174 passed. Typecheck exit 0. Probes found F-09, F-10 and F-11.
- First pass (`a3eb18cf714`):
  - Tests: nine files 170 passed. Typecheck exit 0. `queue-property`, `orphan-race` and `orphan-recovery`: 11 passed.
  - Claim race: the race test failed on `2ddd075fb65` and passes after.
  - `misfire-skipped`: the slot is counted once, an on-time fire is never refused, and it exits 4. Both keys are off by default, and the parser refuses invalid values.
  - Untouched and extra files: `channel-queue.ts` and `channel.ts` are untouched, and the `run-context.ts` and `run-record.ts` changes are justified.

## Context only, not a finding

A separate research run proposes a 60 s late-fire skip default. The design makes that easy: `catch_up: 1` already means 60 s. The default belongs at `definition.ts:658` (`catchUp ?? 'run'`), not in `parseCatchUp`, or the `catch_up-needs-cron` check would refuse every non-cron bot. It needs its own ADR, because ADR-001 requires that absent runs as today.

COUNTS p0=0 p1=0
