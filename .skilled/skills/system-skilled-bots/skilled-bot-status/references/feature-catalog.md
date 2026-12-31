---
title: "skilled-bot-status: Feature Catalog"
description: "Current-state inventory of the skilled-bot-status mode: reading what the bots did and need: the list, one bot's timeline, status, inbox, activity and the index behind them."
version: 1.0.10.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "skilled-bot-status feature catalog"
  - "bot status features"
  - "bot status inventory"
  - "activity report"
  - "bots activity"
  - "what every bot is doing"
  - "activity groups"
---

# skilled-bot-status: Feature Catalog

This document is the current feature inventory for reading what the bots did and need: the list, one bot's timeline, status, inbox, activity and the index behind them. Each entry summarizes one shipped capability and links to the heading that carries its source files and tests. The shared foundations, the hub routing, the terminal screen and the software factory stand in the [hub catalog](../../references/feature-catalog.md).

## OVERVIEW

This mode only reads. Every report comes from the run records and needs-you items under the state root, through one derived index that a rebuild can always restore. The terminal screen `bots ui` serves several modes, so its entry stands in the hub catalog.

## STATUS

### Status index

Keeps a derived SQLite index of run records and needs-you items under the user-level state root that a rebuild can always restore.
The index is one SQLite file under the user-level state root. Run rows are written once and delivery and item changes live in their own tables. The generation stamp tells status when to suggest `bots status --rebuild`. Retention bounds rows, run folders and closed items per identity and bot, and a failed build deletes nothing. `bots status --unregister <owner/name>` hides an identity's rows and reports how many it hid, read from the same rows a status read draws, and it deletes nothing.

See [feature-catalog-status.md](feature-catalog-status.md#status-index)

### Status and inbox report

Joins the status index, the install records and launchctl print into one bots status report and the needs-you inbox.
`bots status` shows every installed bot with its last run, delivery and one row state such as `ok`, `never-run`, `held`, `completed`, `needs-reinstall` or `run-folder-gone`. A row ends with `branch <name>` when the last run recorded a branch and `worktree <path>` when it ran in a worktree, and it ends with `duration <n>m` after those parts when the last run measured its elapsed minutes, at most one decimal. `bots status --json` carries both as `lastRun.branch` and `lastRun.worktreePath` and the measured minutes as `lastRun.durationMinutes`. `bots status` also prints one line per configured channel as `listener <identity> <channel> <state>`, where the state is `up`, `degraded`, `credential-rejected`, `halted` or `down`, and one tab-separated `quarantined <identity> <reason> <count> <id,id,...>` line per identity and quarantine reason, while `--json` carries them as a top-level key `listeners` and a top-level key `quarantined`, and a listener job never draws a bot row. Status reads three fields from `launchctl print` and answers `unknown` otherwise. `bots inbox` lists open and expired needs-you items. Neither opens a run folder. `bots runs` is the read over every run record, newest first, one line per run with its exit reason, `duration <n>m` or `duration -` and `cost $<n>` or `cost -`, and it writes nothing. The status mode's other read, `bots activity`, groups what every bot is doing and has its own entry.

See [feature-catalog-status.md](feature-catalog-status.md#status-and-inbox-report)

### Bot list and timeline

Bots list shows every bot of the checkout once in its most urgent group. Bots show prints one timeline in text or JSON and can follow a run as its steps land.
`bots list` folds the inbox and status and activity and routines reads into one row per bot of this checkout. Groups run from `needs_you` to `failed` to `working` to `scheduled` to `done` to `idle` and the first group that applies wins. `--state <group>` filters the rows and `--json` prints the same payload as one document. `bots show <bot>` joins its schedule with its messages and runs and questions into one oldest-first timeline. `--answered` adds answered items and `--follow` prints a run cleaned steps as they are written.

See [feature-catalog-status.md](feature-catalog-status.md#bot-list-and-timeline)

### Inbox joined read

One `bots inbox --json --with` call answers the inbox and several other reads in one process. Each part carries the bytes its own verb prints.
`bots inbox --json --with <names>` runs the inbox read and each named read in one process and prints one document with `version` and a `parts` object. `inbox` stands first and the named parts follow. The names are a comma list of `status`, `activity`, `routines`, `list`, `show` and `chat`, each at most once. `show` and `chat` read the bot that `--bot` names, and `--conversation <name>` picks a named conversation for `chat`. Each part carries the `code`, `stdout` and `stderr` that verb's own `--json` call prints, so a part that fails keeps its own code and the whole call still exits 0. The `show` part carries the answered questions too. `--all` adds answered items to the `inbox` part alone. The terminal screen answers one refresh with this call. A mistyped form is refused at exit 2 before any read runs.

See [feature-catalog-status.md](feature-catalog-status.md#inbox-joined-read)

## ACTIVITY

### Activity report

Shows what every bot is doing, grouped into needs you, working, scheduled, done, stopped, failed and recurring, with the actor and the run on every row.
`bots activity` prints its rows under seven group ids in one fixed order: `needs_you`, `working`, `scheduled`, `done`, `stopped`, `failed` and `recurring`. Each group is fed by one source, and a group with no rows is left out, so an empty read prints `bots: no activity`. Every row carries the same ten fields: `botId`, `identity`, `state`, `at`, `actor`, `runId`, `schedule`, `reason`, `detail` and `progress`. `actor` names the person a run belongs to, resolved from an explicit `--as`, then the operator pinned into a scheduled job's environment, then the OS user. The read refreshes the status index on the way, and the only deletion it can cause is the first read on a state root with no index, which builds the index and applies retention the way `bots status --rebuild` does; `bots activity --json` prints the same read as one document.

**Activity report (bots activity)**

Shows what every bot is doing, grouped into needs you, working, scheduled, done, stopped, failed and recurring, with the actor and the run on every row.

A roster member reads one screen instead of opening a run folder per bot. The terminal screen draws its own six groups: `needs_you`, `failed`, `working`, `scheduled`, `done` and `idle`, with a stopped run folded into `done` and a recurring fire into `scheduled`. `bots activity --json` prints the same read as one document, so a script and a person see one payload.

#### How It Works

##### The seven groups

`bots activity` prints its rows under seven group ids in one fixed order: `needs_you`, `working`, `scheduled`, `done`, `stopped`, `failed` and `recurring`. The ids and their titles come from one list, so the text form and the JSON form cannot disagree about what a group holds or where a row belongs. A group with no rows is left out, so an empty read prints `bots: no activity` rather than seven headings with nothing under them.

A retired identity draws nothing at all, because activity has no `--all` flag.

##### Where a row comes from

Each group is fed by one source.

| Group | Source |
|---|---|
| `needs_you` | An open needs-you item whose expiry has not passed |
| `working` | A lease side file whose owner process is alive and whose run has no record yet. A lease that records its owner's start token counts only while the process under that pid started at that time |
| `scheduled` | A queued request not yet claimed, and the next fire of each installed, unheld cron schedule |
| `done` | A run record with no refusal and no exit class |
| `stopped` | A run record whose refusal carries no exit class |
| `failed` | A run record that carries an exit class |
| `recurring` | The same next fire a `scheduled` row names |

A parked run draws no row of its own, because its open item draws the `needs_you` row. An answered or expired item draws none. A lease whose owner is gone draws none, and neither does a lease whose run already has a record. A schedule that is held draws neither a `scheduled` nor a `recurring` row. One unheld schedule draws both, at the same instant.

##### The row

Every row carries the same fields whatever its group: `botId`, `identity`, `state`, `at`, `actor`, `runId`, `schedule`, `reason`, `detail` and `progress`, and a recorded run's row also carries `trigger` and `durationMs`. The row of a run delegated to a vendor cloud adds `vendor`, one line with the vendor state, the pull request and the vendor's page. `state` always equals the id of the group the row sits in. `at` is the instant the row is about, which is the dispatch time of a run, the creation time of an item, the enqueue time of a request or the next fire of a schedule. `schedule` is set only on a schedule row and holds the phrase for its start, such as `every 6h`, `daily 09:00` or `weekdays 09:00`, and is null when the expression cannot be phrased. `reason` says why the row is where it is in the runtime's own words, such as a failed run's refusal cause, `no-update` for a quiet completed run or `handed-off` for one whose vendor still holds the work, `detail` adds what the reason alone does not say, and `progress` holds a live run's output size, last output time and last event, read from its log and never its text. Each is null where it does not apply.

Rows inside a group are ordered by `at` first, then by identity, bot id and run id, so the order never depends on the order the sources were gathered in. `scheduled` and `recurring` read oldest first, because the next fire is what a reader acts on. The other five read newest first.

##### The actor

`actor` names the person a run belongs to, and it is a name and nothing else, never a path and never a credential. Resolution takes the first source that gives a name: an explicit `--as`, then the operator pinned into a scheduled job's environment, then the OS user. The pinned name counts only on a scheduled fire, so a shell that exports the same variable cannot claim the operator's name. An explicit name that fails the pattern is refused rather than quietly replaced, because a caller who typed a name must learn that it was rejected.

A name is one leading letter or digit, then up to 63 more of letters, digits, dot, underscore and hyphen. Case is significant, so `Ada` and `ada` are two different actors. A run record written before records named anyone reads back as null rather than as a guess, and a `needs_you` row takes the actor of the run that parked on its item.

##### The two forms

The text form prints one heading line per group, then one tab-separated line per row. A null actor or run id prints `-`, and `schedule`, `reason` and `detail` print only when they are set. `bots activity --explain <bot>` prints that bot's rows as sentences that say why each is where it is, and `bots: no activity for <bot>` when it has none. `bots activity --json` prints one document with a `version` of `1` and a `groups` array, each group carrying its `id`, its `title` and its `rows`.

The read refreshes the status index on the way, so a run that ended after the last build shows at once and no rebuild is needed. A read deletes nothing of its own; the one exception is the first read on a state root with no index, which builds the index and applies retention the way `bots status --rebuild` does.

`bots activity` takes no id and no `--all`, and either one is refused at exit 2. An index refusal exits 1 and names the rebuild. A repository config refusal exits 4.

#### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/bin/bots.cjs` | Script | The `activity` verb, its `--json` and `--explain <bot>` options and the empty read |
| `.skilled/skills/system-skilled-bots/backend/lib/activity.ts` | Shared | The seven groups, the row shape, the grouping rules and the text form |
| `.skilled/skills/system-skilled-bots/backend/lib/status.ts` | Shared | Gathers the index snapshot, the live leases, the queued requests and the next fires |
| `.skilled/skills/system-skilled-bots/backend/lib/actor.ts` | Shared | The name pattern and the three sources a name resolves from |
| `.skilled/skills/system-skilled-bots/backend/lib/status-index.ts` | Shared | The run rows and item rows the read groups |
| `.skilled/skills/system-skilled-bots/backend/lib/routine.ts` | Shared | The phrase a schedule row prints for its start |

#### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/tests/activity.vitest.ts` | Vitest | The group order, the empty read, the one data set, the refresh on read and every row source |
| `.skilled/skills/system-skilled-bots/backend/tests/live-run-token.vitest.ts` | Vitest | A lease whose pid is alive under another start time draws no working row, and a tokenless lease keeps the pid rule |
| `.skilled/skills/system-skilled-bots/backend/tests/actor.vitest.ts` | Vitest | The three sources, the pinned name on an unscheduled run and the refused names |
| `.skilled/skills/system-skilled-bots/backend/tests/cli-run.vitest.ts` | Vitest | The verb through the CLI, the two refusals and the payload keys |
| `.skilled/skills/system-skilled-bots/skilled-bot-status/manual-testing-playbook/activity/activity-groups-seven-ids.md` | Manual playbook | The seven ids in one fixed order and the ten row fields |
| `.skilled/skills/system-skilled-bots/skilled-bot-status/manual-testing-playbook/activity/actor-on-answer-and-record.md` | Manual playbook | The actor on the record and on the activity row |

#### Related

- [Status and inbox report](feature-catalog-status.md#status-and-inbox-report) - the status report and the inbox the read shares
- [Status index](feature-catalog-status.md#status-index) - the index the read groups
- [Run record and result ledger](../../skilled-bot-execution/references/feature-catalog-runs-control-and-results.md#run-record-and-result-ledger) - the record that carries the actor
