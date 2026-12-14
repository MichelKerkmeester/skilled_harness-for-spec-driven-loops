---
title: "Review: 001-offline-send-classification"
description: "Independent review of the built child before merge."
trigger_phrases:
  - "001-offline-send-classification review"
importance_tier: "normal"
contextType: "general"
---
# Review: 001-offline-send-classification

## Code Review Summary

**Files reviewed**: 16 files, 781 insertions and 87 deletions (`git diff 0b276ed2397..78eed5b2f0e`)
**Overall assessment**: APPROVED
**Baseline used**: sk-code (`sk-code-review`)
**Surface evidence used**: SKILLED
**Quality gate evidence**: absent
Rule sources: none. Overrides: none. Refused: none. Ignored: none. Conflicts: none

All five requirements are met. I found no P0 or P1 issue. The four P2 findings are about scope and documentation: no send path is wrong.

## Findings

| ID | Severity | File:line | What is wrong | Why it matters | Suggested fix |
|----|----------|-----------|---------------|----------------|---------------|
| F1 | P2 | `runtime/lib/channel-queue.ts:885-893`, `runtime/lib/channel-errors.ts:36-42` | The comment on `CHANNEL_OFFLINE` says the pass stops "because no later entry of the same channel could go out". The `break` stops the whole pass, and `bots channel drain` builds a transport for every configured channel (`bin/bots.cjs:2071-2091`). Example: DNS for `api.telegram.org` fails while Slack is reachable. The oldest Telegram entry refuses on every manual drain, its attempt count never rises, and every Slack or WhatsApp entry after it is skipped in that pass. The command exits 4. On the base commit the same Telegram entry ended `unknown` and blocked nothing. | A manual drain can no longer send healthy channels while one cloud channel cannot be reached. Each channel's listener still drains only its own transport (`transports: { [name]: transport }`), so listeners are unaffected. Reach: `bots channel drain` with no key, two or more cloud channels configured, and one of them unreachable. The spec says the drain stops its pass (REQ-001), so this is the spec's behaviour, but the comment states a narrower one. | Make the comment say what the code does. Or, in a later phase, skip the remaining entries of the refused channel instead of using `break`, which would need a spec amendment to REQ-001. |
| F2 | P2 | `runtime/lib/channel-errors.ts:28-34` | The allowlist assumes `ENETUNREACH` and `EHOSTUNREACH` happen only before a connection exists. undici reports a socket error on a reused keep-alive connection with the socket's own code on the `cause`. If such an error comes after the request bytes were written, a send the provider may have read is classified `channel-offline` and sent again. This is inferred from undici's socket-error path and was not probed. The 30 second send timeout usually fires first, because the kernel reports these codes on an established socket only after retransmission or keepalive timeouts. | In the rare case where the error does come first, the result is a duplicate notice, not a lost one. Reach is narrow: a pooled socket that gets an ICMP unreachable error within 30 seconds of a fully written request. | Keep the list as it is, and record the assumption in the module comment. A later hardening step could check undici's `bytesWritten` socket info, when it is present, before trusting the code. |
| F3 | P2 | `runtime/lib/channel-whatsapp.ts:1022-1034` | The decision table in implementation-summary.md says a WhatsApp throttle code wins over the HTTP status, "a 5xx included". No test sends a throttle code with a 5xx status. The cases cover 400 and 429 only. | A refactor that moved the `status >= 500` branch above the code check would turn a throttled 5xx back into `server-error`/`unknown`, and no test would fail. | Add one case to the `130429` test: `{ status: 500, body: fixture('whatsapp-rate-limited.json') }` expecting `rate-limited` and `retryable: true`. |
| F4 | P2 | `tasks.md:60`, `spec.md:32`, `implementation-summary.md:3,26`, `goal.md:21` | The completion metadata disagrees. T011 is ticked `[x]`, but its Verify command requires the whole suite to exit 0, and the recorded run exited 1. Three files hit load timeouts, and none of them is touched by this change. spec.md's Handoff Criteria includes "the runtime suite passes" while Status reads Complete. goal.md gives `completion_pct: 95` and leaves that criterion unticked, while implementation-summary.md gives 100. The summary's description says "every send and edit ends within 30 seconds". The timeout actually applies per provider call, so a long Telegram or Slack message can take 30 seconds per chunk. | The docs disagree about whether the child is complete. A reader of tasks.md would think the full suite went green. | Do one of two things. Rerun the full suite on a quieter host and record exit 0. Or untick T011 or mark it with the load-timeout deviation, and make `completion_pct` the same in both files. Change "within 30 seconds" to "within 30 seconds per call". |

## Fix status

| ID | Status | What changed |
|----|--------|--------------|
| F1 | Fixed | The `CHANNEL_OFFLINE` comment in `channel-errors.ts`, the `DRAIN_REFUSALS` comment and the refusal branch comment in `channel-queue.ts` now say the whole pass stops, every channel's later entries included, and that a listener drains only its own channel. No behaviour change. |
| F2 | Recorded | Kept the allowlist. The assumption is in the `PRE_CONNECT_CODES` comment and under Known limitations in implementation-summary.md. No code change. |
| F3 | Fixed | The `130429` test now sends the recorded throttle body with status 500 and expects `rate-limited`, retryable. |
| F4 | Fixed | T011's evidence states the full-suite result: exit 1 on three load timeouts in untouched files, which also fail on the base and pass alone. goal.md and implementation-summary.md both read `completion_pct: 95` with that criterion open, and spec.md's Status reads In Review. "Within 30 seconds" now says per call in the summary and the channel reference. |

## What I verified and how

- **REQ-001 (offline stays queued, attempts unchanged, pass stops).**
  - Read: each of the three transports' `sendError`/`chunkError`, and the drain loop at `channel-queue.ts:816-893`.
  - The refusal returns `sentBeforeError: false`, and the drain checks `sentBeforeError` before `DRAIN_REFUSALS`.
  - The refusal branch puts `attempts` back to its value before the send and sets `nextAttemptAt` to now.
  - The queue tests `an offline send stays queued` cover `ECONNREFUSED` and `ENOTFOUND` for each transport. Each asserts `attempts` stays 0, that only one call was made, and that both entries are delivered on the next pass. A seventh case checks that a landed chunk followed by `ECONNREFUSED` ends `unknown`.
- **REQ-002 (timeout).**
  - Telegram passes `AbortSignal.timeout(sendTimeoutMs)` to both `sendMessage` and `editMessageText`, Slack to both `chat.postMessage` and `chat.update`, and WhatsApp to `postChunk`.
  - A timeout rejects with a `DOMException` whose `code` is numeric, so `errorCodeOf` returns null and the send stays `transport-error`/`unknown`.
  - The silent-server test runs a real local server with a 150 ms timeout. It covers sends and edits, and a drain that ends `unknown`. Without the signal the test would hang until vitest's 120 second limit and fail.
- **REQ-003 (codes outside the allowlist stay unknown).** The test covers a thrown `socket hang up` with and without `ECONNRESET`, `UND_ERR_SOCKET`, `DEPTH_ZERO_SELF_SIGNED_CERT`, `TimeoutError`, and a real server that drops the socket after reading the body. All of them assert `transport-error` with `sentBeforeError: true`. The older `socket hang up` wire rows still pass in the full file run.
- **REQ-004 (WhatsApp codes).**
  - `130429`, `80007` and `4` map to `rate-limited`, and `131056` to `pair-rate-limited`. All are retryable, and `sentBeforeError` follows `landed`.
  - A numeric string code is parsed. A code outside the set falls through to the old classification.
  - The drain case shows the entry `queued` with `attempts` 1 and a future `nextAttemptAt`.
  - Nothing in `lib/` or `bin/bots.cjs` switches on the string `rate-limited`. `isSendError` accepts any string kind, so the new kinds are compatible with entries already on disk.
- **REQ-005.** `function errorCodeOf` is defined only in `channel-errors.ts`. Signal imports it, and its own `ECONNREFUSED`-only rule is unchanged.
- **Security.**
  - Every offline message goes through `redactToken`, and the tests assert the token is absent.
  - `result.code` is a string read from the error object, never from a provider body.
  - The probe in `scratch/tls-probe.mjs` reads a key and certificate from paths given on its command line and holds no secret.
  - No bypass mode is added.
- **CLI and file compatibility.** `bots channel drain` and `bots channel send` already print `bots: <reason>: <detail>` and return `EXIT_CODES.refused` (4, `run-context.ts:44`) for any drain refusal. The new row in `messaging-channels.md` matches that output.
- **Comment hygiene.** I ran `git diff -U0 0b276ed2397..HEAD -- .skilled | grep -nE '^\+.*(021-|[Pp]hase [0-9]|T0[0-9]{2}|REQ-0|specs/)'`. It printed no matches, exit 1.
- **Tests run (read-only, in the build worktree):**
  - `npx vitest run tests/channel-queue.vitest.ts tests/channel-transports.vitest.ts --no-coverage`: 2 files passed, 116 tests passed, exit 0, 70.9 s, load average about 16.
  - `npm run typecheck`: exit 0.
- **Revert check.** I did not revert the library. This review was read-only and forbids editing code. Instead I reasoned about each new assertion against the base code: the base returns `transport-error` where the tests expect `channel-offline`, and `rejected` where they expect `rate-limited`, and it passes no abort signal, so the hung send never ends. Each of these would fail on the base. This agrees with the builder's report that 10 of the 13 new tests fail on the reverted library.

## Next Steps

1. F4: reconcile the completion metadata before the merge.
2. F1: correct the `CHANNEL_OFFLINE` comment now. Decide in the per-chat pacing phase whether the refusal should stop only its own channel.
3. F3: add the 5xx throttle case.

Not checked: the full runtime suite was not rerun, because the brief limits runs to the child's own test files. A real `ENOTFOUND` from a live resolver and the keep-alive socket path in F2 were not probed. The library was not reverted to confirm the tests fail without the change, because the review is read-only.

Review status: APPROVED

COUNTS p0=0 p1=0
