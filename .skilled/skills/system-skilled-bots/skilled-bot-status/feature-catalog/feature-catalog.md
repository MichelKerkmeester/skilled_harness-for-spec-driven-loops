---
title: "skilled-bot-status: Feature Catalog"
description: "Current-state inventory of the skilled-bot-status mode: reading what the bots did and need: the list, one bot's timeline, status, inbox, activity and the index behind them."
trigger_phrases:
  - "skilled-bot-status feature catalog"
  - "bot status features"
  - "bot status inventory"
version: 1.0.1.0
---

# skilled-bot-status: Feature Catalog

This document is the current feature inventory for reading what the bots did and need: the list, one bot's timeline, status, inbox, activity and the index behind them. Each entry summarizes one shipped capability and links to a per-feature reference that carries its source files and tests. The shared foundations, the hub routing, the terminal screen and the software factory stand in the [hub catalog](../../feature-catalog/feature-catalog.md).

---

## 1. OVERVIEW

This mode only reads. Every report comes from the run records and needs-you items under the state root, through one derived index that a rebuild can always restore. The terminal screen `bots ui` serves several modes, so its entry stands in the hub catalog.

---

## 2. STATUS

### Status index

#### Description

Keeps a derived SQLite index of run records and needs-you items under the user-level state root that a rebuild can always restore.

#### Current Reality

The index is one SQLite file under the user-level state root. Run rows are written once and delivery and item changes live in their own tables. The generation stamp tells status when to suggest `bots status --rebuild`. Retention bounds rows, run folders and closed items per identity and bot, and a failed build deletes nothing. `bots status --unregister <owner/name>` hides an identity's rows and reports how many it hid, read from the same rows a status read draws, and it deletes nothing.

#### Source Files

See [`status/status-index.md`](status/status-index.md) for rows, retention and the rebuild, with full implementation and test file listings.

---

### Status and inbox report

#### Description

Joins the status index, the install records and launchctl print into one bots status report and the needs-you inbox.

#### Current Reality

`bots status` shows every installed bot with its last run, delivery and one row state such as `ok`, `never-run`, `held`, `completed`, `needs-reinstall` or `run-folder-gone`. A row ends with `branch <name>` when the last run recorded a branch and `worktree <path>` when it ran in a worktree, and it ends with `duration <n>m` after those parts when the last run measured its elapsed minutes, at most one decimal. `bots status --json` carries both as `lastRun.branch` and `lastRun.worktreePath` and the measured minutes as `lastRun.durationMinutes`. `bots status` also prints one line per configured channel as `listener <identity> <channel> <state>`, where the state is `up`, `degraded`, `credential-rejected`, `halted` or `down`, and one tab-separated `quarantined <identity> <reason> <count> <id,id,...>` line per identity and quarantine reason, while `--json` carries them as a top-level key `listeners` and a top-level key `quarantined`, and a listener job never draws a bot row. Status reads three fields from `launchctl print` and answers `unknown` otherwise. `bots inbox` lists open and expired needs-you items. Neither opens a run folder. `bots runs` is the read over every run record, newest first, one line per run with its exit reason, `duration <n>m` or `duration -` and `cost $<n>` or `cost -`, and it writes nothing. The status mode's other read, `bots activity`, groups what every bot is doing and has its own entry.

#### Source Files

See [`status/status-and-inbox-report.md`](status/status-and-inbox-report.md) for row states, launchctl reading and the inbox, with full implementation and test file listings.

---

### Bot list and timeline

#### Description

Bots list shows every bot of the checkout once in its most urgent group. Bots show prints one timeline in text or JSON and can follow a run as its steps land.

#### Current Reality

`bots list` folds the inbox and status and activity and routines reads into one row per bot of this checkout. Groups run from `needs_you` to `failed` to `working` to `scheduled` to `done` to `idle` and the first group that applies wins. `--state <group>` filters the rows and `--json` prints the same payload as one document. `bots show <bot>` joins its schedule with its messages and runs and questions into one oldest-first timeline. `--answered` adds answered items and `--follow` prints a run cleaned steps as they are written.

#### Source Files

See [`status/bot-list-and-timeline.md`](status/bot-list-and-timeline.md) for the group precedence and the timeline join and the follow forms, with implementation and test file listings.

---

### Inbox joined read

#### Description

One `bots inbox --json --with` call answers the inbox and several other reads in one process. Each part carries the bytes its own verb prints.

#### Current Reality

`bots inbox --json --with <names>` runs the inbox read and each named read in one process and prints one document with `version` and a `parts` object. `inbox` stands first and the named parts follow. The names are a comma list of `status`, `activity`, `routines`, `list`, `show` and `chat`, each at most once. `show` and `chat` read the bot that `--bot` names, and `--conversation <name>` picks a named conversation for `chat`. Each part carries the `code`, `stdout` and `stderr` that verb's own `--json` call prints, so a part that fails keeps its own code and the whole call still exits 0. The `show` part carries the answered questions too. `--all` adds answered items to the `inbox` part alone. The terminal screen answers one refresh with this call. A mistyped form is refused at exit 2 before any read runs.

#### Source Files

See [`status/inbox-joined-read.md`](status/inbox-joined-read.md) for the parts, the refusals and the bot-run read, with full implementation and test file listings.

---

## 3. ACTIVITY

### Activity report

#### Description

Shows what every bot is doing, grouped into needs you, working, scheduled, done, stopped, failed and recurring, with the actor and the run on every row.

#### Current Reality

`bots activity` prints its rows under seven group ids in one fixed order: `needs_you`, `working`, `scheduled`, `done`, `stopped`, `failed` and `recurring`. Each group is fed by one source, and a group with no rows is left out, so an empty read prints `bots: no activity`. Every row carries the same ten fields: `botId`, `identity`, `state`, `at`, `actor`, `runId`, `schedule`, `reason`, `detail` and `progress`. `actor` names the person a run belongs to, resolved from an explicit `--as`, then the operator pinned into a scheduled job's environment, then the OS user. The read refreshes the status index on the way, and the only deletion it can cause is the first read on a state root with no index, which builds the index and applies retention the way `bots status --rebuild` does; `bots activity --json` prints the same read as one document.

#### Source Files

See [`activity/activity-report.md`](activity/activity-report.md) for the seven groups, the row fields and the actor, with full implementation and test file listings.

