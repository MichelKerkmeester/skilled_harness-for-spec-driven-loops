---
title: Run guards
description: "Keeps a run inside its bounds: the child bar that refuses a write from inside a bot run, the stuck judge that ends a run looping on one error, the output cap, the retry timeout and the cursor handoff."
trigger_phrases:
  - 'Run guards'
  - 'stuck judge'
  - 'output cap'
  - 'child-write-refused'
  - 'retry timeout'
  - 'bot cursor'
version: 1.0.0.0
---

# Run guards

## 1. OVERVIEW

Keeps a run inside its bounds: the child bar that refuses a write from inside a bot run, the stuck judge that ends a run looping on one error, the output cap, the retry timeout and the cursor handoff.

Five guards sit around the runner. The child bar stops a bot's own child from writing through the CLI. The stuck judge ends a run whose tool error repeats. The output cap ends a run whose log passes its ceiling. The retry timeout decides whether a timed-out request gets another pass. The cursor hands a cron routine the place its last completed run stopped.

---

## 2. HOW IT WORKS

### The child bar

Every verb whose every form writes is refused when the process is a bot's own child: `answer`, `enable`, `skill`, `fixture`, `run`, `disable`, `pause`, `resume`, `stop`, `steer`, `enqueue`, `drain`, `schedule`, `intake`, `gateway`, `host`, `bridge` and `cloud`. A process reads as a child when `SKILLED_BOT_RUN_ID` is set to a run id or `AI_SESSION_CHILD` is `1`, and the refusal is `bots: child-write-refused` with exit 2. The reads stay open, so a child may still list, show and read the inbox. The bar is a marker and not an authentication: a child that clears the marker is not stopped by it.

### The stuck judge

A bot that declares `stuck_repeats` has its child's output read line by line on the control timer, which polls every second. A plain line holding the word `error` counts as a tool error, any other non-blank plain line counts as a success and resets the count, and a JSON event is read by its fields. When the same error comes as many times in a row as the key allows, from 3 to 50, the run is ended with reason `stuck-repeating-error` and class `author`. The record's detail names the count only, `the same tool error came <n> times in a row`, and never the error text. The key is refused for the kinds whose failed tools the judge cannot read on stdout: `native`, `cli-pi` and `cli-mistral-vibe`.

### The output cap

A bot that declares `max_output_mib`, from 1 to 1024 MiB, gets a byte ceiling on what its child may write to the run log. The runner adds up the bytes written while the child works, and when the sum passes the ceiling the run is ended with reason `output-capped` and class `budget`. The record's detail names the bytes written and the ceiling, `<n> bytes written of a <ceiling> byte ceiling`. The key is refused for the kinds whose stdout log stays empty until they end, `native` and `cli-pi`, because the cap would come too late for them.

### The retry timeout

A request whose run hit its time budget ends as a timeout, and the drain quarantines it with that reason unless the bot declares `retry_timeout: true`. A bot that declares it gets another pass: the drain puts the request back in the inbox with its attempt count raised and a not-before time one retry delay out. The delay starts at 30 seconds, doubles with each attempt already counted, caps at 15 minutes, and a request that passes the bound of 3 retries is quarantined as `retry-bound`. The full routing sits in [queue-drain](../requests/queue-drain.md).

### The cursor handoff

A bot that declares `cursor: true` on a cron trigger is handed the place its last completed run stopped, as the environment key `SKILLED_BOT_CURSOR`. The cursor is read from the file `cursors/<botId>.json` under the identity's state folder before dispatch, and a file that cannot be read refuses the run before dispatch as `cursor-unreadable` with exit 4. Only a completed run that produced an answer moves the cursor, and the value is the last `[CURSOR] <value>` line of that answer. A failed or parked run leaves the cursor where the last completed one stopped. A cursor on any trigger but cron is refused `cursor-needs-cron`.

---

## 3. SOURCE FILES

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/bin/bots.cjs` | CLI | The child bar: `CHILD_REFUSED_VERBS` and `isBotChild` refuse the writing verbs inside a bot run |
| `.skilled/skills/system-skilled-bots/backend/lib/stuck-judge.ts` | Library | The line outcomes, the repeat count and the verdict detail |
| `.skilled/skills/system-skilled-bots/backend/lib/runner.ts` | Library | The control timer, the byte count against the ceiling, the cursor environment and the cursor write |
| `.skilled/skills/system-skilled-bots/backend/lib/definition.ts` | Library | The `stuck_repeats`, `max_output_mib` and `cursor` keys, their bounds and their refused kinds |
| `.skilled/skills/system-skilled-bots/backend/lib/request-drain.ts` | Library | The timeout outcome and the retry decision |
| `.skilled/skills/system-skilled-bots/backend/lib/request-queue.ts` | Library | The retry delay, the attempt count and the retry bound |
| `.skilled/skills/system-skilled-bots/backend/lib/state-root.ts` | Library | The cursor file, `readBotCursor` and `lastCursorLine` |
| `.skilled/skills/system-skilled-bots/backend/lib/run-record.ts` | Library | The reason and class constants |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/tests/cli-run.vitest.ts` | Vitest | The child refusal through the CLI |
| `.skilled/skills/system-skilled-bots/backend/tests/take-back.vitest.ts` | Vitest | The child refusal on the answer verb |
| `.skilled/skills/system-skilled-bots/backend/tests/runner-hardening.vitest.ts` | Vitest | The stuck judge verdict |
| `.skilled/skills/system-skilled-bots/backend/tests/run-control.vitest.ts` | Vitest | The output ceiling |
| `.skilled/skills/system-skilled-bots/backend/tests/request-queue.vitest.ts` | Vitest | The capped, stuck and retried run records |
| `.skilled/skills/system-skilled-bots/backend/tests/state-root.vitest.ts` | Vitest | `lastCursorLine` and the cursor file |
| `.skilled/skills/system-skilled-bots/backend/tests/runner.vitest.ts` | Vitest | The cursor environment |
| `.skilled/skills/system-skilled-bots/backend/tests/definition.vitest.ts` | Vitest | The keys' bounds and refusals |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/run-control/run-inside-bot-run-refused.md` | Manual playbook | BOT-353 the writing verbs refused inside a bot run |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/run-control/cursor-moves-on-completed-runs.md` | Manual playbook | BOT-354 the cursor moves only on completed runs |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/run-control/stuck-judge-ends-run.md` | Manual playbook | BOT-355 the stuck judge ends a repeating error |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/run-control/output-cap-cuts-long-output.md` | Manual playbook | BOT-356 the output cap cuts a long output |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/run-control/retry-timeout-opt-in.md` | Manual playbook | BOT-357 the retry timeout gives a timed-out request another pass |

---

## 4. SOURCE METADATA

- Group: Runs
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `runs/run-guards.md`

Related references:
- [run-control-and-recovery.md](run-control-and-recovery.md) - the stop verb, the stall watchdog and the other run endings
- [../requests/queue-drain.md](../requests/queue-drain.md) - the drain, its retry bound and the retry timeout in full
- [bot-runner.md](bot-runner.md) - the run path the guards sit on
