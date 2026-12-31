---
title: "Queue drain"
description: "Claims every queued request once, runs it and routes the outcome to done, retry or quarantine."
trigger_phrases:
  - "queue drain"
  - "bots drain"
  - "drain the bot queue"
  - "bot request quarantine"
version: 1.0.14.0
---

# Queue drain (bots drain)

## 1. OVERVIEW

Claims every queued request once, runs it and routes the outcome to done, retry or quarantine.

`bots drain` is one pass over the watched inbox, and every request leaves it. The installed drain job runs the same pass whenever the inbox holds something, so a request queued by a commit or an answer runs without the operator starting it.

---

## 2. HOW IT WORKS

### Routing

Each request is claimed by rename and handed to the bot runner. A completed run or a run parked on a question is done. A refusal is quarantined with its cause, because running it again would be refused the same way. The exceptions are `lease-held`, `awaiting-resume-hold` and `disk-low`, "not now" refusals that cost no attempt. Each one goes back to the inbox with one more deferral and a `notBefore` 30 seconds out, doubling with each deferral up to 15 minutes, and a chat request waits the same way. The second means an answered question of the same bot still waits for its resume, and it lifts once that resume runs. The third means too little disk space is free, and it lifts once space is there. A request still busy 6 hours after it was enqueued is quarantined as `wait-bound`, and its reason file names the cause and the deferral count, as in `lease-held after 4 deferrals`. A request for a bot whose definition nobody approved, or whose `BOT.md` or `bots/config.json` changed since approval, is quarantined as `definition-unapproved` or `definition-drifted`. A request for a paused bot or for a bot held by an open question is quarantined too, with the reason `held-needs-you` for the hold, and it is not replayed when the pause lifts or the question is answered. A request whose target repository does not match the drain's is quarantined as `target-mismatch`. A request already in `claimed/` when a pass begins is checked against its owner record. The owner record names the drain's pid and when that process started, so a pid a later process reuses does not read as alive. A record with no start time keeps the pid-only rule, and one whose start time cannot be read counts as alive. When the drain that claimed it is gone, when its pid now belongs to a later process or when the claim is older than its five-minute grace, the drain looks for evidence that a run of it started. With none it goes back to the inbox with one more attempt. With some it is quarantined as `claim-orphaned`, unless the bot's `BOT.md` sets `recovery: true`, which runs it again as a recovery at most twice in 24 hours. A dead run's executor child still working in its own group keeps the claim in place until it ends. The CLI prints `bots: <name> was already claimed when this pass began; it is not redispatched`.

### Retry Bound

A run failure counts an attempt and goes back to the inbox until the retry bound, then to quarantine with the reason `retry-bound` and a reason file. Each retry waits first: 30 seconds after the first failure and 60 after the second. Two failures never count an attempt. A run the model provider refused, `provider-unavailable`, goes back to the inbox under that cause and waits at least 10 minutes, or the reset time the provider stated when that time is further out and within 7 days. A run whose gateway did not answer, `gateway-unavailable`, also counts no attempt and waits the ordinary deferral. Neither is quarantined at once. A request that came from a chat is never retried, because a second dispatch would answer the conversation twice, so one that would retry is quarantined at once under its own cause and never reaches `retry-bound`. Fourteen failure reasons skip the retry as well. Each one is quarantined at once under its own reason. `postcheck-failed` means the run's work already ran and its check failed, and `stopped-by-operator` means the operator ended the run on purpose. `result-event-unrecorded` means the run already ran and its work is on disk, so a second dispatch would do the work twice. `decision-marker-empty` is the definition's own error and repeats on every attempt, and `args-invalid` is the definition's error too. `runner-killed` means the run's own process was told to end by a reinstall, a bootout, a logout or a service stop, and that signal may come again. `lease-fenced` means another host holds the lease and the run may have done part of its work before it was fenced. `cost-capped` means the request reached the spend cap its bot declared, and every attempt would draw on that same cap. `stuck-repeating-error` means the run kept reporting one tool error, and it would loop on it again. `output-capped` means its output log reached the ceiling its bot set, and a second run would write that output again. `seatbelt-nested` and `seatbelt-unavailable` mean the host cannot confine the run. Every attempt fails the same way there. `action-too-long` means the question shows an action too long to hand to the run after the answer. `answer-unreadable` means the run finished cleanly but its final answer could not be read. Two further branches quarantine at once as well. `maxDurationReached` means the run used its whole time budget, often after it edited files, so it is never run again. `timeout` means the executor timed out before the budget ran out, and it is quarantined too, unless the bot sets `retry_timeout: true`, which retries it within the bound. A pass handles only what was in the inbox when it started, so a request retried in this pass waits for the next one. It also peeks at each inbox entry before claiming one, so a request whose `notBefore` has not come is skipped with no line and waits for a later pass. A malformed request is quarantined as `malformed-request`.

### Declared Chain

After a run it dispatched completes, the drain follows a declared workflow. A plain queued run of a workflow's first step starts a chain run named by that run's id, and the drain queues each step whose needs are all complete as a request with source `chain`, while the workflow file still hashes to the digest an operator approved with `bots workflow approve <workflow-id>`. One chain run starts at most 8 steps, the first step included, each step once. A failed or parked run moves nothing on, an edit to the file stops the chain until the operator approves it again, and the drain sets the run record's `workflow` group on every run it queued for a chain. The bot child never queues a step.

### Priority Order

A bot with `maxWindowCostUsd` runs its waiting requests in priority order when at least one of them carries a priority of `high` or `low` and the spend left in its window is less than the guessed total cost of all its waiting requests. The guess is the highest metered or gateway cost of one finished run of that bot inside the current window, read from run records. When the window holds no such run the cost is unknown and counts as not covered. The requests are ordered `high`, then `normal`, then `low` inside the same inbox slots the bot already holds, with ties in send order. A `low` request older than 6 hours counts as `normal`. The waiting requests of one conversation keep their mutual send order and rank as one block by the highest priority in the block. Another bot keeps its places. When the window spend cannot be read or the spend-window state record is damaged, the drain keeps the order of before and does not fail the pass. A pass over requests that all carry `normal` or no priority reads no spend, no run record and no definition it did not read before.

### Setup Failures And Backoff

Only a fault that would hit every request alike stops the pass: no identity, no usable run folder or `executor-unavailable`, an executor that is not on the PATH the runs get. A refusal that started no run stops it the same way when its cause is `process-stopping`, and so does a run refused with `host-not-active` or `host-file-invalid`. A standby host never reaches a request, because the pass itself is refused `host-not-active` before it claims anything, and an invalid host file is refused `host-file-invalid` the same way. The claimed request is put back and no attempt is counted, so a broken setup never burns the queue. `bots drain` then exits 1. The installed drain job throttles its fires and backs off with a growing delay after repeated failed passes.

### Output

The pass prints one line per request with its id and outcome (`ran`, `retry`, `deferred`, `quarantined` or `lost-claim`), plus one more after a `ran` line when a chain step could not be queued or waits for work a run handed off to a vendor cloud: `chain step lost: <reason>`, which names no request id. A request skipped for its `notBefore` prints no line. When requests are left in the watched folder for a later pass, `bots drain` reports the count and exits 1.

---

## 3. SOURCE FILES

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/lib/request-drain.ts` | Shared | The drain pass and outcome routing |
| `.skilled/skills/system-skilled-bots/backend/lib/request-queue.ts` | Shared | Claim, finish, retry, release and quarantine with reason files |
| `.skilled/skills/system-skilled-bots/backend/lib/chain.ts` | Shared | The workflow reader with its sha256, the chain progress file and its lock, and the step planner |
| `.skilled/skills/system-skilled-bots/backend/lib/installer.ts` | Shared | The scheduled drain job with throttle and backoff, and the workflow approval |
| `.skilled/bin/bots.cjs` | Handler | The `drain` verb |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/tests/queued-run.vitest.ts` | Vitest | A queued request runs through the drain |
| `.skilled/skills/system-skilled-bots/backend/tests/quarantine.vitest.ts` | Vitest | Refusals and holds go to quarantine with a reason |
| `.skilled/skills/system-skilled-bots/backend/tests/retry.vitest.ts` | Vitest | Failures retry until the bound, a run that already ran or an author error quarantines at once and a missing executor stops the pass without an attempt |
| `.skilled/skills/system-skilled-bots/backend/tests/busy-wait.vitest.ts` | Vitest | A busy bot defers a request with a growing wait and no attempt, the age bound quarantines it and a failed run still waits and still counts its attempt |
| `.skilled/skills/system-skilled-bots/backend/tests/resume.vitest.ts` | Vitest | A request queued behind an answer waits for the resume, then runs |
| `.skilled/skills/system-skilled-bots/backend/tests/approval.vitest.ts` | Vitest | Unapproved and drifted queued runs are refused |
| `.skilled/skills/system-skilled-bots/backend/tests/race.vitest.ts` | Vitest | Concurrent drains leave exactly one run record joined to each request |
| `.skilled/skills/system-skilled-bots/backend/tests/pid-reuse.vitest.ts` | Vitest | A claim whose owner pid belongs to a later process reads as orphaned, a sidecar with no start token keeps the pid rule and a fresh claim reads as live |
| `.skilled/skills/system-skilled-bots/backend/tests/chain.vitest.ts` | Vitest | A chain follows an approved workflow step by step, stops on drift, a failed or parked step and the step cap, and survives two drains racing |
| `.skilled/skills/system-skilled-bots/backend/tests/queue-property.vitest.ts` | Vitest | The queue laws hold over random sequences of enqueue, claim, crash, retry and drain |
| `.skilled/skills/system-skilled-bots/backend/tests/queue-priority.vitest.ts` | Vitest | The priority order rule, the cost guess and the damaged-state fallback |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/request-queue/drain-quarantines-paused-bot.md` | Manual playbook | BOT-019 A request for a paused bot is quarantined, not run |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/request-queue/busy-bot-request-waits.md` | Manual playbook | BOT-091 A request for a busy bot waits for the bot instead of going to quarantine |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/request-queue/reused-pid-claim-and-lease.md` | Manual playbook | BOT-093 A reused pid leaves an orphaned claim and a stale lease recoverable |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/run-control/workflow-approve.md` | Manual playbook | BOT-222 bots workflow approve approves one workflow file by its hash |

---

## 4. SOURCE METADATA

- Group: Requests
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `requests/queue-drain.md`

Related references:
- [request-queue.md](request-queue.md) - the folders and renames the drain moves requests through
- [commit-triggered-requests.md](commit-triggered-requests.md) - a producer whose requests the drain runs
