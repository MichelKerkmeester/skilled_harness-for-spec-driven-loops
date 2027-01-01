---
title: "skilled-bot-scheduling: Routines"
description: "What each feature of skilled-bot-scheduling does and which files hold it."
trigger_phrases:
  - "routine layer"
importance_tier: "normal"
contextType: "general"
version: 1.0.5.0
---

# skilled-bot-scheduling: Routines

[All features](feature-catalog.md) · [Routine layer](#routine-layer)

---

## Routine layer

Use this to write a bot's schedule and its definition of done in one block of BOT.md instead of two places. The operator reads every routine in the checkout with one verb.

**Example:** `bots routines`

### How it works

#### The block

- A `routine` block carries six keys: `what`, `starts`, `does`, `until`, `until_check` and `continue`.
- `what` is one non-empty sentence that names the job.
- `starts` holds one start, several cron starts or one cron start beside one event start. Each start is parsed by the same trigger parser a `trigger` key uses.
- Several cron starts merge into the one job the installer writes. The first one is the trigger. The 15-minute floor is read over their merged slots.
- Two or more cron starts beside any other start are refused `routine-starts-multiple-cron`.
- A cron start beside an event start is the poll start. The event start stays the trigger. The cron start is when the ClickUp intake polls for a status move it missed, with `bots intake listen clickup --team <id>`.
- A bot that expects a very large backlog names `poll_catch_up` with `max_age_days` and `max_tasks`. The poll keeps the newest moves within those limits and drains the backlog over several passes, where it would otherwise refuse `intake-poll-backlog`.
- `continue` is the number of runs, from 1 to 10, queued in a row while the `until_check` still fails.
- `does` is `act` or `tell`. `until` is the outcome in the author's words. `until_check` is the one command that measures it.
- One source decides when a bot runs, so a routine beside a `trigger` key is refused `routine-trigger-conflict`.
- The start that renders the trigger is the one the installer, slot accounting and status read.
- Every other defect comes back as a named refusal rather than a throw, so the checker reports every bad file instead of stopping at the first.
- The named refusals cover an unknown key, an empty `starts` list, a second start that is neither one more cron start nor the one event start beside a single cron start, a cron that is not the first start and a `does` value outside the two allowed ones.

#### Act or tell

- `does: act` keeps the delivery the file declares.
- `does: tell` sends nothing anywhere, so it maps to local-only delivery. A `delivery` key beside it has nothing to name and is refused `routine-tell-with-targets`.

#### The outcome

- `until` is prose. It is printed and never reaches a shell, so a shell metacharacter in it is refused `routine-until-shell-metacharacters` rather than escaped.
- `until_check` needs the `until` it measures, so a check with no outcome is refused `routine-until-check-without-outcome`.
- After a completed run the runner runs `until_check` in the bound checkout, or in the identity's state folder when the checkout is gone, with the precheck's own environment and timeout.
- Exit 0 means the outcome is reached. The run record carries `until.met` true. `untilMetAt` is stamped in the bot's routine state file and the `completed` switch is set.
- A check that exits non-zero, times out or cannot spawn records `met` false and writes nothing.
- A later run of a completed bot is refused `routine-completed` with exit 4.
- A run with a terminal record also writes its `lastRunId`, `lastRunAt` and `lastRunOutcome` to the routine state file. A refusal with no failure class never becomes the last run.

#### The fifteen-minute floor

- A cron start may not fire more often than every 900 seconds.
- The checker refuses a shorter period as `routine-floor-15-minutes` and names the expression. The installer runs the same checker in its preflight, so a sub-floor cron is refused before a job is written.
- The floor binds every cron trigger, with or without a routine block.

#### Fatigue at the threshold

- The repository's `fatigueThreshold` in `bots/config.json` sets how many failed runs in a row switch a bot off, ten by default.
- The setting must be a positive integer. Any other value is refused `fatigueThreshold-invalid`.
- The streak is derived from the run records, newest first, on every read and never stored. A stored count would be a second truth beside the records.
- A parked run and a run refused before dispatch are not failures. A refusal that carries no failure class is skipped, so a stop between two failures leaves both counted.
- A run dispatched at or before the instant the operator last enabled the bot does not count.
- The failure that reaches the threshold writes one needs-you item asking `This bot failed <n> runs in a row, most often <reason>. Enable it again?`. It records `fatiguedAt` and the item id in the routine state file and sets the `disabled` switch.
- The notice lands first, so a stop between the writes leaves something the operator can see.
- A later run is refused `routine-fatigued` rather than `disabled`, because the disabled check reads the record to tell the two apart.
- `bots enable` answers the item with the fixed text `enabled` and writes `enabledAt`. It clears the fatigue record and the switch. Only runs dispatched after that instant count toward the next streak.
- A bot that fails every run stops itself and asks one question instead of filling the state root with records nobody reads.

#### The routines verb

- `bots routines` lists every bot in the checkout that carries a routine block, one tab-separated row each: the bot id, the routine's `what`, the first start phrased for a person, `does`, the outcome, when the outcome was reached, the switch it reads as and `streak <n>`.
- `bots routines --json` prints the same rows as one document carrying `botId`, `what`, `starts` with their summaries, `does`, `until`, `untilMetAt`, `failureStreak`, `nextFireAt`, `lastRun`, `lastFire`, `missed` and `switch`. The payload contract is 2.
- Each of the four clock keys may be null.
- `nextFireAt` is the ISO instant of the next fire of the installed, unheld schedule. It is null for a start that is not cron, an `event` start among them, or a schedule that is not installed or held.
- `lastRun` is `{runId, at, outcome}` with an outcome of `completed`, `failed`, `refused` or `awaiting-decision`.
- `lastFire` is `{scheduledAt, firedAt, latenessSeconds, latenessClass}`.
- `missed` is `{count, first, last}`, the slots the last fire stood in for and never ran.
- A start is phrased as `by hand`, `on commit`, `on queue <name>` or `on <source> <events>` for an event start, such as `on clickup taskStatusUpdated`, `every 6h`, `every 15m`, `daily 09:00` or `weekdays 09:00`.
- The switch reads `fatigued`, `disabled`, `completed`, `paused` or `enabled`, the first that applies.
- A bot with no routine block is not a row. An empty checkout prints `bots: no routines` with one teaching line under it and exits 0.
- A routine state file that does not read prints `bots: read failed: routine state <id>` on stderr while its row still prints, with `unknown` where the time the outcome was met would be. When a read failed and no row prints, no empty line prints.

### Limits

- The poll start never runs the bot by itself.
- A run handed off to a vendor cloud skips the `until_check`, because its work is not there yet.
- A failed `until_check` never stops a bot and never clears an outcome already recorded.
- A cron the phrase table cannot phrase prints a dash rather than a guess.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/bin/bots.cjs` | Code | The `routines` verb and the `enable` path that answers the fatigue notice and restarts the streak |
| `.skilled/skills/system-skilled-bots/backend/lib/routine.ts` | Code | The six keys, the parse refusals, the trigger render, the start phrase, the delivery mapping and the 900-second floor |
| `.skilled/skills/system-skilled-bots/backend/lib/routine-state.ts` | Code | The routine state file, the last run, the until outcome, the derived failure streak, the fatigue stop and the local-only failure notice |
| `.skilled/skills/system-skilled-bots/backend/lib/definition.ts` | Code | Refuses a routine beside a trigger and derives the trigger from the first start |
| `.skilled/skills/system-skilled-bots/backend/lib/runner.ts` | Code | Runs the until check after a completed run, refuses a completed or fatigued bot and evaluates fatigue after a failure |
| `.skilled/skills/system-skilled-bots/backend/lib/installer.ts` | Code | Runs the checker in its preflight, so a sub-floor cron is refused before the job is written |
| `.skilled/skills/system-skilled-bots/scripts/bot-check.cjs` | Code | The checker invariant that refuses a sub-floor cron and passes a fifteen-minute one |
| `.skilled/skills/system-skilled-bots/backend/tests/routine.vitest.ts` | Test | The trigger render, the floor, the tell mapping and every parse refusal by name |
| `.skilled/skills/system-skilled-bots/backend/tests/routine-state.vitest.ts` | Test | The state file at 0600, the last run, the until outcome, the streak, the fatigue item, the failure notice and the enable |
| `.skilled/skills/system-skilled-bots/backend/tests/runner.vitest.ts` | Test | The until check after a completed run, the completed and fatigued refusals and the fatigue evaluation |
| `.skilled/skills/system-skilled-bots/backend/tests/definition.vitest.ts` | Test | The routine block carried on the definition and the trigger conflict |
| `.skilled/skills/system-skilled-bots/backend/tests/cli-run.vitest.ts` | Test | The routines verb in both forms, the damaged state file and the usage refusal |
| `.skilled/skills/system-skilled-bots/backend/tests/bot-check.vitest.ts` | Test | The floor invariant through the checker |
| `.skilled/skills/system-skilled-bots/backend/tests/installer.vitest.ts` | Test | The install refused `routine-floor-15-minutes` before a job is written |
| `.skilled/skills/system-skilled-bots/skilled-bot-scheduling/manual-testing-playbook/routines/routine-block-renders.md` | Playbook | The block rendered on the verb and the two conflicts refused by name |
| `.skilled/skills/system-skilled-bots/skilled-bot-scheduling/manual-testing-playbook/routines/cron-start-fires-at-computed-slot.md` | Playbook | A computed cron slot that parses, installs, fires and writes a record |
| `.skilled/skills/system-skilled-bots/skilled-bot-scheduling/manual-testing-playbook/routines/until-outcome-completes.md` | Playbook | The until check that decides the completed switch |
| `.skilled/skills/system-skilled-bots/skilled-bot-scheduling/manual-testing-playbook/routines/floor-fifteen-minutes.md` | Playbook | The floor enforced at the same boundary by the checker and the install |
| `.skilled/skills/system-skilled-bots/skilled-bot-scheduling/manual-testing-playbook/routines/fatigue-after-ten-failures.md` | Playbook | Ten failures, the notice, the refusal and the enable that clears all three |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/request-queue/clickup-catch-up.md` | Playbook | The catch-up key, its refusals and the status note |

### Related

- [Cron translation](features--schedules.md#cron-translation) - the cron expression a start carries
- [Stop switches](features--schedules.md#stop-switches) - the switches a routine reads as
- [Needs-you items](../../../skilled-bot-execution/references/feature-catalog/features--needs-you-and-vault.md#needs-you-items) - the fatigue notice the operator answers
