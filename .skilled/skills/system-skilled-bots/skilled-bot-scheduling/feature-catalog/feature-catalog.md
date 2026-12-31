---
title: "skilled-bot-scheduling: Feature Catalog"
description: "Current-state inventory of the skilled-bot-scheduling mode: starting a bot on its own: cron and routines, the launchd and systemd jobs, missed slots and the switches that stop a bot."
trigger_phrases:
  - "skilled-bot-scheduling feature catalog"
  - "bot scheduling features"
  - "bot scheduling inventory"
version: 1.0.3.0
---

# skilled-bot-scheduling: Feature Catalog

This document is the current feature inventory for starting a bot on its own: cron and routines, the launchd and systemd jobs, missed slots and the switches that stop a bot. Each entry summarizes one shipped capability and links to a per-feature reference that carries its source files and tests. The shared foundations, the hub routing, the terminal screen and the software factory stand in the [hub catalog](../../feature-catalog/feature-catalog.md).

---

## 1. OVERVIEW

A schedule stands in the bot's `BOT.md`. This mode turns it into a launchd job on macOS or a systemd timer on Linux, holds a new job disabled until the operator enables it and accounts for each slot that passed.

---

## 2. SCHEDULING

### Cron translation

#### Description

Turns a cron expression into launchd calendar dictionaries that fire exactly as cron would, or refuses it with a named invariant id.

#### Current Reality

Every-minute cron becomes `StartInterval 60`, and other expressions expand to a capped, ordered list of `StartCalendarInterval` dictionaries. `@reboot`, power macros, malformed fields and day-field combinations launchd would read differently are refused by id. A schedule that restricts only one day field, such as weekdays, is emitted with that key alone, as a live fire log confirmed launchd fires it only on matching days.

#### Source Files

See [`scheduling/cron-translation.md`](scheduling/cron-translation.md) for the expansion rules and every refusal id, with full implementation and test file listings.

---

### launchd installer

#### Description

Installs a cron bot, the queue-drain job, a channel's kept-alive listener, one provider's event intake, the Signal daemon, the WhatsApp and event intake tunnels, the credential gateway, the shared state service's bridge or the software factory as a launchd agent through one preflighted transaction, held disabled on first install.

#### Current Reality

Every install reruns its preflight, then renders, lints, boots out, moves, bootstraps and reads back the job in one transaction. Every job pins the state root and identity, and a bot job carries the scheduled-fire marker. The install record pins the bot's executor path, which a scheduled fire puts first on its otherwise bare PATH. The drain job pins every executor the shell resolves for the queued runs it starts. Install and enable approve the bot's definition. A first install stays disabled until `bots enable`. Labels carry the identity, bot id and schedule index. The id `drain` is the per-identity queue-drain job. The id `listen:<channel>` is one channel's kept-alive listener job, which runs `bots channel listen <channel>` under the label `com.skilled.bots.<identity key>.listen-<channel>` with `RunAtLoad` true and `KeepAlive` set to `{ SuccessfulExit: false }` and a 60-second restart throttle. A channel no listener job runs is refused `listen-channel-invalid`. The id `intake:<provider>` is one provider's kept-alive webhook listener job. It runs `bots intake listen <provider>` under the label `com.skilled.bots.<identity key>.intake-<provider>` with `RunAtLoad` true and `KeepAlive` true and a 60-second restart throttle. It holds no secret value. Its job passes `--port`, else 47800, and a port another installed intake job holds, or one of the hub's own service jobs binds, such as the Signal daemon's, is refused `intake-port-taken`. A provider the intake does not serve is refused `intake-provider-invalid`. The id `daemon:signal` is the Signal daemon job, which runs `signal-cli daemon --http 127.0.0.1:8080` with no account flag, and the id `tunnel:whatsapp` is the WhatsApp tunnel job, the named `skilled-bots` tunnel by default and a quick tunnel on request. Both pin their host tool's path at install, so an install with no tool is refused `tool-path-invalid` and a tunnel with no recorded kind is refused `tunnel-kind-invalid`. Install records let status name a stale install that needs a reinstall. On Linux the same transaction writes systemd user units through `systemctl --user`: a timer with `Persistent=true` for a schedule, a path unit for the drain and a restarting service for a kept-alive job, and a held label writes no unit. `bots schedule preview <id>` is a pure read that prints the phrase, the cron, the local zone and the next five fire times, and it refuses `schedule-not-cron` for a start that is not cron or for `drain`. Before an install writes, it reads the environment the job would start with, `systemctl --user show-environment` on Linux and `launchctl getenv` one metered name at a time on macOS, and it refuses `metered-key-in-unit` with exit 4 when that environment names one of the six metered provider keys, unless the install passes `--metered`. An environment that cannot be read is refused `scheduler-env-unreadable`. A daemon, tunnel or gateway job runs no executor, so its install is not read.

#### Source Files

See [`scheduling/launchd-installer.md`](scheduling/launchd-installer.md) for the transaction, the hold, labels and install records, with full implementation and test file listings.

---

### Missed-slot accounting

#### Description

Names the slot each scheduled fire stands for, classifies how late it ran and summarizes missed slots without running them.

#### Current Reality

A scheduled fire records the slot it stands for and classes itself `on-time`, `late` or `catch-up` against a grace window. Slots missed while the host slept are summarized and never backfilled. The per-schedule fire record is written before dispatch, so a held or refused fire is still counted once.

#### Source Files

See [`scheduling/missed-slot-accounting.md`](scheduling/missed-slot-accounting.md) for slot listing, lateness classes and the fire record, with full implementation and test file listings.

---

### Self-undoing update

#### Description

Runs a server update to a proof and puts the old image and the old checkout back by itself when the window of watch ends without the proofs.

#### Current Reality

`server-update.sh apply` prints its commands, waits for one typed yes and arms a systemd timer before it changes a container. The timer checks that the new version runs, the host is healthy and the heartbeat moves. When 600 seconds of watch end without all three, it puts the old image and the old checkout back and writes a report. State data is never put back by itself.

#### Source Files

See [`scheduling/self-undoing-update.md`](scheduling/self-undoing-update.md) for the proofs, the pauses and the order of the way back.

---

## 3. OPERATOR LOOP

### Stop switches

#### Description

Disables or pauses a bot through switch files under the user-level state root that no run can reach.

#### Current Reality

`bots disable` and `bots enable` set and clear the disable switch, which the runner reads before the lease. They also hold or release an installed schedule. `bots pause` and `bots resume` set and clear the pause switch, read after the lease. A damaged switch reads as set.

#### Source Files

See [`operator-loop/stop-switches.md`](operator-loop/stop-switches.md) for disable, pause and their effects, with full implementation and test file listings.

---

## 4. ROUTINES

### Routine layer

#### Description

Lets one block in a BOT.md say what the bot is for, when it starts, whether it acts or only tells and when it is done, with a fifteen-minute cron floor, an until check that decides completion and a stop at the repository's fatigue threshold, ten failed runs by default.

#### Current Reality

A `routine` block carries six keys: `what`, `starts`, `does`, `until`, `until_check` and `continue`, the number of runs, from 1 to 10, queued in a row while the `until_check` still fails. `starts` holds one start, several cron starts or one cron start beside one event start, and several cron starts merge into the one job the installer writes, with the first one the trigger and the 15-minute floor read over their merged slots, while two or more cron starts beside any other start are refused `routine-starts-multiple-cron`. A cron start beside an event start is the poll start, where the event start stays the trigger and the cron start is when the ClickUp intake polls for a status move it missed with `bots intake listen clickup --team <id>` and never runs the bot by itself, and the start that renders the trigger is the one the installer, slot accounting and status read, so a routine beside a `trigger` key is refused `routine-trigger-conflict`. `does: tell` sends nothing and maps to local-only delivery, so a `delivery` key beside it is refused `routine-tell-with-targets`. After a completed run the runner runs `until_check`, and exit 0 records `until.met` true, stamps `untilMetAt` and sets the `completed` switch, while a later run of a completed bot is refused `routine-completed` and the state file also records the last run's id, instant and outcome. A cron start may not fire more often than every 900 seconds, and the repository's `fatigueThreshold` failed runs in a row, ten by default, write one needs-you item asking `This bot failed <n> runs in a row, most often <reason>. Enable it again?`, set the `disabled` switch and refuse later runs `routine-fatigued`. `bots routines` lists every bot with a routine block, one tab-separated row each from the bot id and `what` to `streak <n>`, and `--json` prints the same rows as one document with `nextFireAt`, `lastRun`, `lastFire` and `missed` beside the row fields.

#### Source Files

See [`routines/routine-layer.md`](routines/routine-layer.md) for the six keys, the floor, the until outcome and the fatigue stop, with full implementation and test file listings.

