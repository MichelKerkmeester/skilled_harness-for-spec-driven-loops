# Iteration 2: Q2 (part A) - Runtime execution and scheduling

## Focus
How a run executes and how scheduled fires reach it: the runner's lease, heartbeat and orphan-child handling, timeout and retry routing in the drain, slot accounting for late and missed fires, and the launchd and systemd job shapes. Interpretation chosen: run path plus scheduling reliability. The approval ladder, standing grants, inbox and listeners, tunnel and intake jobs are deferred to Q2 part B.

## Actions Taken
1. Grepped `runtime/lib/runner.ts` for lease, heartbeat, timeout, kill and retry primitives, then read the lease acquire block and `closeKilledRun`.
2. Read `slot-accounting.ts` (fire accounting and lateness classes) and the systemd renderer's header on missed-fire parity.
3. Read the drain's outcome routing in `request-drain.ts` and the retry bound in `request-queue.ts`, then the timeout mapping in `dispatch.ts`.
4. Searched the runtime and scripts for signal handlers and read `settleRunChild` in `run-control.ts`.
5. Searched reference repos for misfire, overlap and in-flight delivery policies and read the persisted alarm scheduler in background-agents.

## Findings

1. **P1: The runner has no signal handler, so a stopped job leaves its executor working with nobody to record or deliver its result.** A search of `runtime/lib/*.ts` and `scripts/*.cjs` for `process.on(` and `process.once(` returns no hits, and the files that name `SIGTERM` only send it [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/run-control.ts:304-313]. The executor child runs in a process group of its own and, when its run dies, "keeps working until the deadline that run would have enforced" [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/run-control.ts:280-299] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:1403-1408]. So `launchctl bootout`, logout or `systemctl --user stop` ends the node runner while the agent keeps editing. Its output is never collected into a run record or a delivery, and the next run only learns about it through lease reclaim. [INFERENCE: no handler forwards the signal, and the side-file design assumes the runner can die abruptly.] Recommendation: add a SIGTERM and SIGHUP handler that signals the child group, writes a terminal record with a named cause, and releases the lease. Effort M, risk med (signal paths are hard to test, and there is already a race suite at runtime/tests/race.vitest.ts).

2. **P2: A killed run is recorded with the reason `unknown`.** When a reclaimed lease shows its owner is gone, `closeKilledRun` writes the terminal record as `{ reason: 'unknown', class: 'environment' }` [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:547-571]. It does keep the worktree and records why [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:556-566], but status and doctor cannot tell a crash or kill apart from any other unknown failure. Recommendation: add a distinct reason, `runner-killed`, to the cause table. Effort S, risk low.

3. **P1: The drain retries timeouts and budget exhaustion, so a queued run can spend up to three times its budget.** `routeOutcome` retries every `failed` reason except the four in `NO_RETRY_FAILURES` [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/request-drain.ts:195] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/request-drain.ts:221-231]. Dispatch maps a timeout to `maxDurationReached` (class `budget`) or `timeout` [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts:1051-1054], and neither is in that set. The bound is three attempts in total [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/request-queue.ts:48-49]. The drain's own rationale for `NO_RETRY_FAILURES` is that redoing a run that already did its work is wrong [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/request-drain.ts:187-194], and a run that timed out after making edits fits that rationale too. How the per-bot `recovery` flag [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/request-drain.ts:170-174] changes this path is UNKNOWN in this iteration. Recommendation: send `maxDurationReached` straight to quarantine, and retry `timeout` only when the run was read-only or the bot opts in. Effort S, risk low.

4. **P2: There is no misfire policy. Lateness is measured and recorded but never acted on.** `accountFire` classes a fire as `catch-up`, `on-time` or `late` [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/slot-accounting.ts:176-180]. The runner only copies that class into the record [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:1298-1299], and the status index only displays it [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/status-index.ts:304]. The template and parser have no catch-up or max-lateness key (a grep for `catch.up|maxLateness|misfire` over definition.ts, routine.ts and bot-template.txt finds nothing). So a "09:00 standup digest" bot that fires after a wake at 17:00 still runs, with stale framing. Recommendation: add an optional `catch_up: run | skip | <max lateness>` key that refuses with a new cause such as `slot-too-late`. The slot is already counted before refusal [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:1279-1280]. Effort M, risk low.

5. **P3: The same bot catches up differently on macOS and on Linux.** Systemd calendar timers carry `Persistent=true` and catch up fires missed while the machine was off, while launchd catches up only fires missed during sleep. The renderer documents this as "a deliberate difference, not parity" [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/systemd-render.ts:10-14] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/systemd-render.ts:266]. With the policy from finding 4, behavior could be normalized at fire time instead of depending on the OS. Recommendation: document the difference in the scheduling mode packet and let the `catch_up` policy decide uniformly. Effort S, risk low.

6. **P2: Scheduled fires bypass the queue, so they get none of the drain's provider-outage deferral.** A bot job's argv is `run` directly [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/plist-render.ts:184-188], while only the drain defers `PROVIDER_UNAVAILABLE` with a long wait and no attempt counted [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/request-drain.ts:227-228]. [INFERENCE: a scheduled run that hits a rate limit or quota simply fails, and the work waits for the next slot. Not verified against runner tests.] Recommendation: on `provider-unavailable`, have a scheduled run enqueue one deferred request with a dedupe key tied to the slot. Effort M, risk low.

7. **Confirmed strengths (no gap): overlap, lease liveness, precheck timeouts and DST.** Overlap is prevented by a per-(bot, repo, spec) lease with a 15 s heartbeat and a 10 min TTL [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:170-172] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:1396-1431]. `lease-held` is a transient deferral in the drain [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/request-drain.ts:185]. Prechecks run in their own process group with SIGTERM then SIGKILL [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:632-667]. Daylight-saving changes are tested under Europe/Amsterdam [SOURCE: .skilled/skills/system-skilled-bots/runtime/tests/slot-lister.vitest.ts:5-10]. These directions need no recommendation.

8. **Reference idea: a two-phase in-flight marker for delivery.** background-agents persists a `pending_deadline` and an `in_flight_deadline`, with `beginDelivery` and `completeDelivery`, so a crash mid-delivery is redelivered rather than lost [SOURCE: /Users/michelkerkmeester/MEGA/Development/Skilled/specs/system-skilled-bots/context/repositories/background-agents-main/packages/control-plane/src/session/alarm/scheduler.ts:84-99]. Bots already do this for runs through the lease side file [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:1441]. Whether delivery (`delivery.ts`) has a matching in-flight marker or is idempotent is UNKNOWN and is the next thing to check. Effort and risk depend on that answer.

## Ruled Out
- DST and time-zone slot errors: already covered by the slot-lister DST test suite (finding 7).
- Overlapping runs of the same bot: prevented by the lease, and orphaned children hold the bot until they end.
- Searching reference repos for misfire, overlap or coalesce policies: trueforge, ironclaw and hermes-muse had no scheduler misfire policy. Only background-agents had a relevant pattern.

## Dead Ends
- `rg misfire|catch_up|overlap_policy` across four reference repos gave no cron misfire precedent. Do not repeat it for scheduling.

## Edge Cases
- Ambiguous input: Q2 is broad, so it was split. Part A (run and scheduling) is done here, and part B (approvals, standing grants, inbox, listeners, daemon, tunnel, intake) is deferred.
- Contradictory evidence: none.
- Missing dependencies: the effect of the `recovery` flag on retries was not read (UNKNOWN in finding 3).
- Partial success: none.

## Sources Consulted
- .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:160-172, 536-575, 632-667, 1270-1300, 1395-1460
- .skilled/skills/system-skilled-bots/runtime/lib/slot-accounting.ts:38-240
- .skilled/skills/system-skilled-bots/runtime/lib/request-drain.ts:170-242
- .skilled/skills/system-skilled-bots/runtime/lib/request-queue.ts:48-58, 644-750
- .skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts:1040-1060
- .skilled/skills/system-skilled-bots/runtime/lib/run-control.ts:260-330
- .skilled/skills/system-skilled-bots/runtime/lib/run-context.ts:55-95
- .skilled/skills/system-skilled-bots/runtime/lib/systemd-render.ts:1-30
- .skilled/skills/system-skilled-bots/runtime/lib/plist-render.ts:184-270, 388-474
- .skilled/skills/system-skilled-bots/runtime/tests/slot-lister.vitest.ts:5-10
- background-agents-main/packages/control-plane/src/session/alarm/scheduler.ts:1-110 (reference, untrusted)

## Assessment
- New information ratio: 0.88
- Questions addressed: Q2
- Questions answered: none (Q2 part B remains)

## Questions Answered
None fully. Q2 is half covered.

## Questions Remaining
- Q2 part B: approvals, the approval ladder, standing grants, inbox and needs-you, listeners, the daemon, the tunnel and intake jobs.
- Q3, Q4 and Q5 are untouched.

## Reflection
- What worked and why: grepping the large runner for reliability vocabulary first (lease, heartbeat, kill, retry) went straight to the mechanisms and their doc comments, and those comments state the design intent that the gaps can be measured against.
- What did not work and why: the reference-repo keyword sweep for misfire policies found nothing, because those repos schedule by alarm or session rather than cron.
- What I would do differently: read `delivery.ts` in this pass, since delivery idempotency is where the crash and retry findings land.

## Recommended Next Focus
Q2 part B: `approval.ts`, `approval-ladder.ts`, standing grants, needs-you and inbox, `delivery.ts` idempotency (an in-flight marker or a dedupe on retry), and the listener, daemon, tunnel and intake kept-alive jobs (KeepAlive and ThrottleInterval crash loops, plist-render.ts:441-510).
