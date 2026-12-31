---
title: "skilled-bot-scheduling: Feature Catalog"
description: "Current-state inventory of the skilled-bot-scheduling mode: starting a bot on its own: cron and routines, the launchd and systemd jobs, missed slots and the switches that stop a bot."
version: 1.0.3.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "skilled-bot-scheduling feature catalog"
  - "bot scheduling features"
  - "bot scheduling inventory"
  - "stop switches"
  - "pause the bot"
  - "disable a bot"
  - "bots enable"
  - "routine layer"
  - "bots routines"
  - "routine block"
  - "until outcome"
---

# skilled-bot-scheduling: Feature Catalog

This document is the current feature inventory for starting a bot on its own: cron and routines, the launchd and systemd jobs, missed slots and the switches that stop a bot. Each entry summarizes one shipped capability and links to the heading that carries its source files and tests. The shared foundations, the hub routing, the terminal screen and the software factory stand in the [hub catalog](../../references/feature-catalog.md).

## OVERVIEW

A schedule stands in the bot's `BOT.md`. This mode turns it into a launchd job on macOS or a systemd timer on Linux, holds a new job disabled until the operator enables it and accounts for each slot that passed.

## SCHEDULING

### Cron translation

Turns a cron expression into launchd calendar dictionaries that fire exactly as cron would, or refuses it with a named invariant id.
Every-minute cron becomes `StartInterval 60`, and other expressions expand to a capped, ordered list of `StartCalendarInterval` dictionaries. `@reboot`, power macros, malformed fields and day-field combinations launchd would read differently are refused by id. A schedule that restricts only one day field, such as weekdays, is emitted with that key alone, as a live fire log confirmed launchd fires it only on matching days.

See [feature-catalog-scheduling.md](feature-catalog-scheduling.md#cron-translation)

### launchd installer

Installs a cron bot, the queue-drain job, a channel's kept-alive listener, one provider's event intake, the Signal daemon, the WhatsApp and event intake tunnels, the credential gateway, the shared state service's bridge or the software factory as a launchd agent through one preflighted transaction, held disabled on first install.
Every install reruns its preflight, then renders, lints, boots out, moves, bootstraps and reads back the job in one transaction. Every job pins the state root and identity, and a bot job carries the scheduled-fire marker. The install record pins the bot's executor path, which a scheduled fire puts first on its otherwise bare PATH. The drain job pins every executor the shell resolves for the queued runs it starts. Install and enable approve the bot's definition. A first install stays disabled until `bots enable`. Labels carry the identity, bot id and schedule index. The id `drain` is the per-identity queue-drain job. The id `listen:<channel>` is one channel's kept-alive listener job, which runs `bots channel listen <channel>` under the label `com.skilled.bots.<identity key>.listen-<channel>` with `RunAtLoad` true and `KeepAlive` set to `{ SuccessfulExit: false }` and a 60-second restart throttle. A channel no listener job runs is refused `listen-channel-invalid`. The id `intake:<provider>` is one provider's kept-alive webhook listener job. It runs `bots intake listen <provider>` under the label `com.skilled.bots.<identity key>.intake-<provider>` with `RunAtLoad` true and `KeepAlive` true and a 60-second restart throttle. It holds no secret value. Its job passes `--port`, else 47800, and a port another installed intake job holds, or one of the hub's own service jobs binds, such as the Signal daemon's, is refused `intake-port-taken`. A provider the intake does not serve is refused `intake-provider-invalid`. The id `daemon:signal` is the Signal daemon job, which runs `signal-cli daemon --http 127.0.0.1:8080` with no account flag, and the id `tunnel:whatsapp` is the WhatsApp tunnel job, the named `skilled-bots` tunnel by default and a quick tunnel on request. Both pin their host tool's path at install, so an install with no tool is refused `tool-path-invalid` and a tunnel with no recorded kind is refused `tunnel-kind-invalid`. Install records let status name a stale install that needs a reinstall. On Linux the same transaction writes systemd user units through `systemctl --user`: a timer with `Persistent=true` for a schedule, a path unit for the drain and a restarting service for a kept-alive job, and a held label writes no unit. `bots schedule preview <id>` is a pure read that prints the phrase, the cron, the local zone and the next five fire times, and it refuses `schedule-not-cron` for a start that is not cron or for `drain`. Before an install writes, it reads the environment the job would start with, `systemctl --user show-environment` on Linux and `launchctl getenv` one metered name at a time on macOS, and it refuses `metered-key-in-unit` with exit 4 when that environment names one of the six metered provider keys, unless the install passes `--metered`. An environment that cannot be read is refused `scheduler-env-unreadable`. A daemon, tunnel or gateway job runs no executor, so its install is not read.

See [feature-catalog-scheduling.md](feature-catalog-scheduling.md#launchd-installer)

### Missed-slot accounting

Names the slot each scheduled fire stands for, classifies how late it ran and summarizes missed slots without running them.
A scheduled fire records the slot it stands for and classes itself `on-time`, `late` or `catch-up` against a grace window. Slots missed while the host slept are summarized and never backfilled. The per-schedule fire record is written before dispatch, so a held or refused fire is still counted once.

See [feature-catalog-scheduling.md](feature-catalog-scheduling.md#missed-slot-accounting)

### Self-undoing update

Runs a server update to a proof and puts the old image and the old checkout back by itself when the window of watch ends without the proofs.
`server-update.sh apply` prints its commands, waits for one typed yes and arms a systemd timer before it changes a container. The timer checks that the new version runs, the host is healthy and the heartbeat moves. When 600 seconds of watch end without all three, it puts the old image and the old checkout back and writes a report. State data is never put back by itself.

See [feature-catalog-scheduling.md](feature-catalog-scheduling.md#self-undoing-update)

## OPERATOR LOOP

### Stop switches

Disables or pauses a bot through switch files under the user-level state root that no run can reach.
`bots disable` and `bots enable` set and clear the disable switch, which the runner reads before the lease. They also hold or release an installed schedule. `bots pause` and `bots resume` set and clear the pause switch, read after the lease. A damaged switch reads as set.

**Stop switches (bots disable, bots pause)**

Disables or pauses a bot through switch files under the user-level state root that no run can reach.

A bot run may write its checkout, so a stop kept there could be cleared by the run it is meant to stop. The switches live outside every checkout, one file per bot and kind, and the schedule mode sets and clears them.

#### How It Works

`bots disable <id>` stops every run of a bot until `bots enable <id>`, and for an installed schedule it also holds the launchd job. The runner reads the disable switch before the lease. `bots pause <id>` is read after the lease, so a paused run still shows who asked, and `bots resume <id>` lifts it. That resume is a switch verb and not the continuation of a parked run, which `bots answer` queues.

A disabled or paused run is refused before dispatch with a record and no notice. A queued request for a paused bot is quarantined and is not replayed when the pause lifts. A switch file records when it was set, so status can report it. A damaged switch file reads as set, the same fail-closed rule the needs-you hold uses, and an unreadable switch stops an install. A child that tampers with everything under its checkout still cannot reach a switch.

#### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/lib/switches.ts` | Shared | Switch paths, set, clear and read for disable, pause and completed |
| `.skilled/skills/system-skilled-bots/backend/lib/installer.ts` | Shared | Enable and disable of an installed schedule |
| `.skilled/bin/bots.cjs` | Handler | The `enable`, `disable`, `pause` and `resume` verbs |

#### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/tests/switches.vitest.ts` | Vitest | Setting, clearing and reading switches, a damaged file read as set |
| `.skilled/skills/system-skilled-bots/backend/tests/runner.vitest.ts` | Vitest | Disabled and paused refusals and switches out of a tampering child's reach |
| `.skilled/skills/system-skilled-bots/backend/tests/installer.vitest.ts` | Vitest | A reinstall stops at a kill switch and unreadable switches are refused |
| `.skilled/skills/system-skilled-bots/skilled-bot-scheduling/manual-testing-playbook/schedule-lifecycle/pause-and-disable-switches.md` | Manual playbook | BOT-020 Pause and disable stop a bot's runs until lifted |

#### Related

- [Run delivery](../../skilled-bot-execution/references/feature-catalog-operator-loop-messages-and-tickets.md#run-delivery) - why a switched-off run sends no notice
- [launchd installer](feature-catalog-scheduling.md#launchd-installer) - the job a disable also holds

## ROUTINES

### Routine layer

Lets one block in a BOT.md say what the bot is for, when it starts, whether it acts or only tells and when it is done, with a fifteen-minute cron floor, an until check that decides completion and a stop at the repository's fatigue threshold, ten failed runs by default.
A `routine` block carries six keys: `what`, `starts`, `does`, `until`, `until_check` and `continue`, the number of runs, from 1 to 10, queued in a row while the `until_check` still fails. `starts` holds one start, several cron starts or one cron start beside one event start, and several cron starts merge into the one job the installer writes, with the first one the trigger and the 15-minute floor read over their merged slots, while two or more cron starts beside any other start are refused `routine-starts-multiple-cron`. A cron start beside an event start is the poll start, where the event start stays the trigger and the cron start is when the ClickUp intake polls for a status move it missed with `bots intake listen clickup --team <id>` and never runs the bot by itself, and the start that renders the trigger is the one the installer, slot accounting and status read, so a routine beside a `trigger` key is refused `routine-trigger-conflict`. `does: tell` sends nothing and maps to local-only delivery, so a `delivery` key beside it is refused `routine-tell-with-targets`. After a completed run the runner runs `until_check`, and exit 0 records `until.met` true, stamps `untilMetAt` and sets the `completed` switch, while a later run of a completed bot is refused `routine-completed` and the state file also records the last run's id, instant and outcome. A cron start may not fire more often than every 900 seconds, and the repository's `fatigueThreshold` failed runs in a row, ten by default, write one needs-you item asking `This bot failed <n> runs in a row, most often <reason>. Enable it again?`, set the `disabled` switch and refuse later runs `routine-fatigued`. `bots routines` lists every bot with a routine block, one tab-separated row each from the bot id and `what` to `streak <n>`, and `--json` prints the same rows as one document with `nextFireAt`, `lastRun`, `lastFire` and `missed` beside the row fields.

Lets one block in a BOT.md say what the bot is for, when it starts, whether it acts or only tells and when it is done, with a fifteen-minute cron floor, an until check that decides completion and a stop at the repository's fatigue threshold, ten failed runs by default.

An author writes the schedule and the definition of done in one place instead of two, and the operator reads every routine in the checkout from one verb. A routine that fires too often is refused before a job is written, and a bot that fails every run stops itself and asks one question instead of filling the state root with records nobody reads.

#### How It Works

##### The block

A `routine` block carries six keys: `what`, `starts`, `does`, `until`, `until_check` and `continue`, the number of runs, from 1 to 10, queued in a row while the `until_check` still fails. `what` is one non-empty sentence naming the job. `starts` holds one start, several cron starts or one cron start beside one event start, each parsed by the same trigger parser a `trigger` key uses. Several cron starts merge into the one job the installer writes, the first one is the trigger, and the 15-minute floor is read over their merged slots, while two or more cron starts beside any other start are refused `routine-starts-multiple-cron`. A cron start beside an event start is the poll start: the event start stays the trigger and the cron start is when the ClickUp intake polls for a status move it missed, with `bots intake listen clickup --team <id>`, and it never runs the bot by itself. A bot that expects a very large backlog names `poll_catch_up` with `max_age_days` and `max_tasks`. The poll then keeps the newest moves within those limits and drains the backlog over several passes, where it would otherwise refuse `intake-poll-backlog`. `does` is `act` or `tell`. `until` is the outcome in the author's words and `until_check` is the one command that measures it.

One source decides when a bot runs, so a routine beside a `trigger` key is refused `routine-trigger-conflict`. Every other defect comes back as a named refusal rather than a throw, so the checker reports every bad file instead of stopping at the first: an unknown key, an empty `starts` list, a second start that is neither one more cron start nor the one event start beside a single cron start, a cron that is not the first start and a `does` value outside the two allowed ones.

##### Act or tell

`does: act` keeps the delivery the file declares. `does: tell` sends nothing anywhere, so it maps to local-only delivery, and a `delivery` key beside it has nothing to name and is refused `routine-tell-with-targets`.

##### The outcome

`until` is prose. It is printed and never reaches a shell, so a shell metacharacter in it is refused `routine-until-shell-metacharacters` rather than escaped. `until_check` needs the `until` it measures, so a check with no outcome is refused `routine-until-check-without-outcome`.

After a completed run the runner runs `until_check` in the bound checkout, or in the identity's state folder when the checkout is gone, with the precheck's own environment and timeout. A run handed off to a vendor cloud skips it, because its work is not there yet. Exit 0 is the outcome reached: the run record carries `until.met` true, `untilMetAt` is stamped in the bot's routine state file and the `completed` switch is set. A check that exits non-zero, times out or cannot spawn records `met` false and writes nothing, so a failed check never stops a bot and never clears an outcome already recorded. A later run of a completed bot is refused `routine-completed` with exit 4. A run with a terminal record also writes its `lastRunId`, `lastRunAt` and `lastRunOutcome` to the routine state file, and a refusal with no failure class never becomes the last run.

##### The fifteen-minute floor

A cron start may not fire more often than every 900 seconds. The checker refuses a shorter period as `routine-floor-15-minutes` and names the expression, and the installer runs the same checker in its preflight, so a sub-floor cron is refused before a job is written. The floor binds every cron trigger, with or without a routine block.

##### Fatigue at the threshold

The repository's `fatigueThreshold` in `bots/config.json` failed runs in a row switch a bot off, ten by default. The setting must be a positive integer and any other value is refused `fatigueThreshold-invalid`. The streak is derived from the run records newest first on every read and never stored, because a stored count would be a second truth beside the records. A parked run and a run refused before dispatch are not failures, and a refusal that carries no failure class is skipped so a stop between two failures leaves both counted. A run dispatched at or before the instant the operator last enabled the bot does not count.

The failure that reaches the threshold writes one needs-you item asking `This bot failed <n> runs in a row, most often <reason>. Enable it again?`, records `fatiguedAt` and the item id in the routine state file and sets the `disabled` switch. The notice lands first, so a stop between the writes leaves something the operator can see. A later run is refused `routine-fatigued` rather than `disabled`, because the disabled check reads the record to tell the two apart. `bots enable` answers the item with the fixed text `enabled`, writes `enabledAt`, clears the fatigue record and the switch, and only runs dispatched after that instant count toward the next streak.

##### The routines verb

`bots routines` lists every bot in the checkout that carries a routine block, one tab-separated row each: the bot id, the routine's `what`, the first start phrased for a person, `does`, the outcome, when the outcome was reached, the switch it reads as and `streak <n>`. `bots routines --json` prints the same rows as one document carrying `botId`, `what`, `starts` with their summaries, `does`, `until`, `untilMetAt`, `failureStreak`, `nextFireAt`, `lastRun`, `lastFire`, `missed` and `switch`, and the payload contract is 2. Each of the four clock keys may be null. `nextFireAt` is the ISO instant of the next fire of the installed, unheld schedule, and null for a start that is not cron, an `event` start among them, or a schedule that is not installed or held. `lastRun` is `{runId, at, outcome}` with an outcome of `completed`, `failed`, `refused` or `awaiting-decision`. `lastFire` is `{scheduledAt, firedAt, latenessSeconds, latenessClass}`. `missed` is `{count, first, last}`, the slots the last fire stood in for and never ran.

A start is phrased as `by hand`, `on commit`, `on queue <name>`, `on <source> <events>` for an event start, such as `on clickup taskStatusUpdated`, `every 6h`, `every 15m`, `daily 09:00` or `weekdays 09:00`, and a cron the table cannot phrase prints a dash rather than a guess. The switch reads `fatigued`, `disabled`, `completed`, `paused` or `enabled`, the first that applies. A bot with no routine block is not a row, and an empty checkout prints `bots: no routines` with one teaching line under it and exits 0. A routine state file that does not read prints `bots: read failed: routine state <id>` on stderr while its row still prints, with `unknown` where the time the outcome was met would be. When a read failed and no row prints, no empty line prints.

#### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/bin/bots.cjs` | Script | The `routines` verb and the `enable` path that answers the fatigue notice and restarts the streak |
| `.skilled/skills/system-skilled-bots/backend/lib/routine.ts` | Shared | The six keys, the parse refusals, the trigger render, the start phrase, the delivery mapping and the 900-second floor |
| `.skilled/skills/system-skilled-bots/backend/lib/routine-state.ts` | Shared | The routine state file, the last run, the until outcome, the derived failure streak, the fatigue stop and the local-only failure notice |
| `.skilled/skills/system-skilled-bots/backend/lib/definition.ts` | Shared | Refuses a routine beside a trigger and derives the trigger from the first start |
| `.skilled/skills/system-skilled-bots/backend/lib/runner.ts` | Shared | Runs the until check after a completed run, refuses a completed or fatigued bot and evaluates fatigue after a failure |
| `.skilled/skills/system-skilled-bots/backend/lib/installer.ts` | Shared | Runs the checker in its preflight, so a sub-floor cron is refused before the job is written |
| `.skilled/skills/system-skilled-bots/scripts/bot-check.cjs` | Script | The checker invariant that refuses a sub-floor cron and passes a fifteen-minute one |

#### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/tests/routine.vitest.ts` | Vitest | The trigger render, the floor, the tell mapping and every parse refusal by name |
| `.skilled/skills/system-skilled-bots/backend/tests/routine-state.vitest.ts` | Vitest | The state file at 0600, the last run, the until outcome, the streak, the fatigue item, the failure notice and the enable |
| `.skilled/skills/system-skilled-bots/backend/tests/runner.vitest.ts` | Vitest | The until check after a completed run, the completed and fatigued refusals and the fatigue evaluation |
| `.skilled/skills/system-skilled-bots/backend/tests/definition.vitest.ts` | Vitest | The routine block carried on the definition and the trigger conflict |
| `.skilled/skills/system-skilled-bots/backend/tests/cli-run.vitest.ts` | Vitest | The routines verb in both forms, the damaged state file and the usage refusal |
| `.skilled/skills/system-skilled-bots/backend/tests/bot-check.vitest.ts` | Vitest | The floor invariant through the checker |
| `.skilled/skills/system-skilled-bots/backend/tests/installer.vitest.ts` | Vitest | The install refused `routine-floor-15-minutes` before a job is written |
| `.skilled/skills/system-skilled-bots/skilled-bot-scheduling/manual-testing-playbook/routines/routine-block-renders.md` | Manual playbook | The block rendered on the verb and the two conflicts refused by name |
| `.skilled/skills/system-skilled-bots/skilled-bot-scheduling/manual-testing-playbook/routines/cron-start-fires-at-computed-slot.md` | Manual playbook | A computed cron slot that parses, installs, fires and writes a record |
| `.skilled/skills/system-skilled-bots/skilled-bot-scheduling/manual-testing-playbook/routines/until-outcome-completes.md` | Manual playbook | The until check that decides the completed switch |
| `.skilled/skills/system-skilled-bots/skilled-bot-scheduling/manual-testing-playbook/routines/floor-fifteen-minutes.md` | Manual playbook | The floor enforced at the same boundary by the checker and the install |
| `.skilled/skills/system-skilled-bots/skilled-bot-scheduling/manual-testing-playbook/routines/fatigue-after-ten-failures.md` | Manual playbook | Ten failures, the notice, the refusal and the enable that clears all three |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/request-queue/clickup-catch-up.md` | Manual playbook | The catch-up key, its refusals and the status note |

#### Related

- [Cron translation](feature-catalog-scheduling.md#cron-translation) - the cron expression a start carries
- [Stop switches](#stop-switches) - the switches a routine reads as
- [Needs-you items](../../skilled-bot-execution/references/feature-catalog-operator-loop-needs-you.md#needs-you-items) - the fatigue notice the operator answers
