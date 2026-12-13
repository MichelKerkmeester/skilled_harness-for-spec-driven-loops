---
title: "Review: 002-listener-credentials"
description: "Independent review of the built child before merge."
trigger_phrases:
  - "002-listener-credentials review"
importance_tier: "normal"
contextType: "general"
---
# Review: 002-listener-credentials

Reviewed `git diff 0b276ed2397..HEAD` (one commit, `44986623f63`) in the build worktree `690-r020-002`, against `spec.md`, `acceptance-criteria.md`, research rank 3 and the wave 2 note in `016-skilled-integration-research/research/research.md`. Review lenses: `sk-code-review` `review-core.md` severity, reach and documentation-drift rules.

## Findings

| Id | Severity | File:line | What is wrong | Why it matters | Suggested fix | Status |
|----|----------|-----------|---------------|----------------|---------------|--------|
| R-01 | P1 | `.skilled/skills/system-skilled-bots/runtime/lib/needs-you.ts:962` | `raiseListenerRejection` writes the notice with `writeNeedsYouItem` but never calls `writeGenerationStamp`. Every other item writer stamps (`routine-state` via `runner.ts:2180`, `answer.ts:524`, `skill-proposal.ts:476`), and `state-root.ts:680-685` states "Every writer that changes a record or an item calls this, so a status index keyed on the stamp never misses a change". | `bots status` and the screen read needs-you rows from the status index, which refreshes an identity only when its stamp moves (`status.ts:439-475`). Reproduced: with a built index, a raised listener notice gave `needs-you rows []` and `staleIdentities []`, and the row appeared only after a manual `writeGenerationStamp`. The phase's purpose is that the operator sees one item; only `bots inbox`, which lists files directly, shows it today. Reach: every rejection, mid-loop and on the probe. | Call `writeGenerationStamp(stateRoot, identity, now)` after a successful write when `raised` is true (`state-root.js` is already imported into `needs-you.ts`). Add one assertion that the stamp advanced, or that `statusReport` lists the notice, to `listener-credentials.vitest.ts`. | Fixed in `8ad09c5480c` |
| R-02 | P1 | `specs/system-skilled-bots/003-openbot-parity-build/contracts/refusals.md:221` and `:235` | The `bots: <channel> rejected the credential` row still gives exit 1 and the start-probe-only trigger. The paragraph at line 235 explains why the exit is 1. The code now exits 0 on both the probe and the mid-loop path, prints `; needs-you item <id>`, and exits 1 only when the notice cannot be written (`.skilled/bin/bots.cjs:2129-2137`, `:2243-2247`). | `contracts/README.md:19` says "A phase that changes a shape edits the contract file in the same change", and that a phase document disagreeing with a contract "is wrong until the contract is changed". An exit code is an accepted contract that a reviewer, phase 005 and a job renderer act on, so the drift is P1 under the documentation-drift rule. The builder records it as known limitation 2 but leaves it open. | In the same merge, change the row's Exit to 0 and add the item-id suffix, the mid-loop trigger and the exit-1 case (notice not written). Rewrite the line 235 paragraph to say the stop is deliberate, so it exits 0 and a kept-alive job can tell it from a crash. Either record the supersession in a new section `3.23 The listener credentials phase of the logic build` that names the reclass, or update the 3.10 row in place and bump the version. The closed 011 spec (`005-polling-transports/spec.md` REQ-024, line 238) can stay as history once the contract records the change. | Fixed in `8ad09c5480c` |
| R-03 | P2 | `.skilled/skills/system-skilled-bots/runtime/lib/channel-signal.ts:858` and `:865` | Signal closes a fault row only when `streamOnce` returns ok, which happens when a stream ends normally. A stream that connects and later errors mid-read returns `ok: false` (`channel-signal.ts:683-685`). So after one startup failure, a daemon that comes up, streams for hours and then drops is still counted inside the first row. That drop logs nothing, and no recovery line is written. Before this change every Signal failure logged. | The operator loses the log line for a later, separate Signal outage. Only logs are affected, and the waits and cap are unchanged, which is why AC-006 holds. The spec said Signal moves onto the backoff "unchanged", while its logging did change. That is disclosed in implementation-summary, but this edge is not. | Close the row once the events request answers 200 (for example, a `connected` flag on the stream result or a callback), and log the recovery there. Alternatively, keep Signal's per-failure log line and change only its wait source. | Fixed in `8ad09c5480c` |
| R-04 | P2 | `.skilled/bin/bots.cjs:2131-2134` | No test covers the path where the notice cannot be written, which prints `no needs-you item was written` and exits 1. | This is the one exit-1 case the new contract will name, so it should be pinned. | Add one case with an unwritable needs-you folder, or an identity whose items folder is a file, and assert exit 1 and the line. | Fixed in `8ad09c5480c` |

## Judgements requested by the coordinator

**(1) Exit 0 on a rejected token at the start probe.** The behaviour is right. Research rank 3 and its wave 2 note ("Once listeners exit 0 on a rejected credential, the job can render `KeepAlive: {SuccessfulExit: false}`") and the parent spec's handoff row to phase 005 both require exit 0. Child decision D1 (goal.md) says the same. The probe path has to match the loop path. A kept-alive job restarted with a still-revoked token meets the rejection at the probe, and exit 1 there would keep phase 005's on-failure rule restarting it forever. Until phase 005 lands, the current job (`KeepAlive` true, 60 s throttle) restarts it about once a minute whatever the exit code, as it did before. Each restart now reuses the open notice and adds one stderr line, so nothing regresses. The contract row must change with the code (R-02, P1). Without that change the contract contradicts the code, and its own README rule makes the contract authoritative until it is edited. No other skill doc (SKILL.md, USER-GUIDE, references, feature catalog) states the rejected-credential exit, and no script parses the line.

**(2) Module resolution inside the worktree.** Confirmed. The bots `runtime/node_modules` is a real directory in the worktree. Its only symlinks are the usual `.bin` entries. The symlinked folders (spec-kit runtime, two hooks, doctor scripts) are not imported by the bots runtime. Every first-party import in the new and changed tests is relative (`../lib/*.js`, `./channel-support.js`), and the runtime's cross-skill imports are relative paths into `system-deep-loop/runtime/lib`. `CHANNEL_BOTS_CLI` resolves from the test file's own folder to the worktree's `.skilled/bin/bots.cjs`, and that CLI loads `lib/*.ts` from `path.resolve(__dirname, '..', 'skills', ...)`. There is also empirical proof. `lib/listener-backoff.ts` does not exist in the primary checkout, and the primary `bots.cjs` holds no `raiseListenerRejection` (grep count 0). Yet the listener-credentials file and the cli-channel `rejected` case pass. They could only pass against the worktree's code. Vitest printed its root as `/Users/michelkerkmeester/worktrees/public/690-r020-002/.skilled/skills/system-skilled-bots/runtime`.

## What I verified and how

- **Tests run** in `$R` of the worktree (load average about 19):
  - `npx vitest run --no-coverage tests/listener-credentials.vitest.ts` printed `Tests 6 passed (6)`, exit 0.
  - `npx vitest run --no-coverage tests/cli-channel.vitest.ts -t rejected` printed `Tests 1 passed | 24 skipped (25)`, exit 0.
  - `npx vitest run --no-coverage tests/channel-transports.vitest.ts` printed `Tests 84 passed (84)`, exit 0.
  - The whole suite and `npm run typecheck` were not run, per the coordinator's load instruction.
- **R-01 reproduction**: a `tsx` script in the session scratchpad, run read-only against the worktree modules and a temporary state root. Before the raise, status showed 0 needs-you rows. After `raiseListenerRejection` it printed `stamp moved false`, `needs-you rows []` and `stale []`. After a manual stamp it printed `[ 'listen-telegram-…' ]`.
- **AC-001 to AC-006**: each is met as written. The telegram and slack cases assert one call, no wait, one open `failure-notice` and the `rejection()` value. The restart case covers reuse while open and a fresh notice after `dismiss`. The backoff case asserts waits `5000…60000` with two log lines. The Slack case asserts `2000, 4000, 8000` before a rejection. The Signal tests are unmodified and pass.
- **Tests that fail on revert**: with the base loops, the telegram, slack, restart, ten-failure and CLI `rejected` cases poll or reconnect forever and hit the test timeout. Both probe-rejection cases in channel-transports pin exit 0 and the item id, which the base does not produce.
- **Security**: the token is redacted from both detail lines (Telegram `shownUrl` plus `redactToken`, Slack `redactToken` with the app token, which is the only token `apps.connections.open` carries). The tests assert that the token is absent from the notice file and the logs. The provider's text goes into `evidence`, never into the classified `question`. The notice holds no bot, queues no resume and answers only `dismiss` (checked with `answerItem`). The bot id `listen:<channel>` passes `validateNeedsYouItem`, and `openPrompts` copes with a `runId` that has no run record.
- **Concurrency**: the check for an open notice followed by the write runs only inside the per-channel listen lease, which the CLI takes before the probe. Item ids carry the channel and the millisecond, so two channels cannot collide.
- **Compatibility**: `PollResult` gained `poll-rejected`, and nothing outside `channel-telegram.ts` reads its reasons. The changed stderr line has no parser in `.skilled` or `.opencode`.
- **Comment hygiene**: the added lines in `.skilled/` contain no spec path, phase number, REQ, task, AC or ADR id.

## Re-check after `8ad09c5480c`

Re-read `git diff 44986623f63..HEAD` (one commit, `8ad09c5480c`) and re-ran the three affected test files in the worktree.

| Id | Status | Evidence |
|----|--------|----------|
| R-01 | Fixed | `needs-you.ts` now calls `writeGenerationStamp(stateRoot, identity, now)` after a successful write. The telegram case builds the status index before the rejection and then asserts that `statusReport` lists exactly the notice. My first-pass probe showed `[]` without the stamp, so this assertion fails if the fix is reverted. |
| R-02 | Fixed | `refusals.md` section 3.10 now has two rows: exit 0 with `; needs-you item <id>` on the probe or in the loop, and exit 1 when no notice was written. The exit-1 rationale paragraph is rewritten, the new section 3.23 records the reclass, and the version moves to 1.1.2.0. The cited lines `bots.cjs:2132`, `:2135`, `:2242-2247` and `:2305` match the code. |
| R-03 | Fixed | `channel-signal.ts` calls `onConnected()` once the events response is 200 with a body, which closes the fault row and logs the recovery. The new signal case asserts waits `[2000, 2000, 4000]` and three log lines (fault, recovery, the drop). Without the fix the drop is not logged and the waits grow, so the case fails on revert. The Signal tests in channel-transports pass unchanged. |
| R-04 | Fixed | A new cli-channel case puts a file where the needs-you folder belongs and asserts exit 1, one stderr line `...; no needs-you item was written: ...` and no lease left. This exposed a real defect: a write that throws used to reach the CLI catch as `bots: EEXIST`. `raiseListenerRejection` now turns that throw into a `notice-write-failed` refusal, so the line and exit 1 come out as the contract says. |

No new findings. One residual note, not counted: `writeGenerationStamp` sits outside the new try. Because the item write into the same identity folder succeeded just before it, a throw there is not on a plausible path.

Tests run in `.skilled/skills/system-skilled-bots/runtime`:

| Command | Result | Exit |
|---------|--------|------|
| `npx vitest run --no-coverage tests/listener-credentials.vitest.ts` | `Tests 7 passed (7)` | 0 |
| `npx vitest run --no-coverage tests/cli-channel.vitest.ts -t rejected` | `Tests 2 passed \| 24 skipped (26)` | 0 |
| `npx vitest run --no-coverage tests/channel-transports.vitest.ts` | `Tests 84 passed (84)` | 0 |

I did not run the whole suite or `npm run typecheck`. Comment hygiene holds: the added code comments carry no spec path, phase, REQ, AC or finding id. The spec path in `refusals.md` section 3.23 is in a spec document, not in code.

COUNTS p0=0 p1=0
