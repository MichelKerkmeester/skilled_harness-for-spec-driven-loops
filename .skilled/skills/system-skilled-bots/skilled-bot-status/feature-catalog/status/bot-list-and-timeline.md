---
title: Bot list and timeline
description: Bots list shows every bot of the checkout once in its most urgent group. Bots show prints one timeline in text or JSON and can follow a run as its steps land.
trigger_phrases:
  - 'Bot list and timeline'
  - 'bots list'
  - 'bots show'
  - 'most urgent group'
version: 1.0.1.0
---

# Bot list and timeline (bots list, bots show)

## 1. OVERVIEW

Bots list shows every bot of the checkout once in its most urgent group. Bots show prints one timeline in text or JSON and can follow a run as its steps land.

The list is the board an operator opens to see what needs attention first. The timeline is the story of one bot in time order. The follow form reads the cleaned steps file of one run and prints its steps while the run writes them.

---

## 2. HOW IT WORKS

### Bots list and its groups

`bots list` folds four reads into one row per bot. It runs the inbox read and the status read and the activity read and the routines read in their read-only machine form. A failed source fails the whole board with that read exit code. The read writes nothing. It stays open inside a bot run.

The groups run most urgent first in this order. `needs_you` comes first and then `failed` and then `working` and then `scheduled` and then `done` and then `idle`. A bot lands in the first group that applies. Open inbox items count for the bot that holds them. Expired items and answered items count for nothing. Only the newest finished run decides between `failed` and `done`. A stopped run counts as a finished run with state `stopped` and lands in `done` when nothing more urgent applies. A bot with no open item and no finished run and no live run and no queued fire is `idle`.

Rows sort by group and then by bot id. One text line per bot joins its group and its id and `open <n>` with tabs. A `schedule <text>` part follows when the bot has one. The schedule text comes from the first routine start summary first and from a recurring fire row second. A `next <time>` part follows when a next fire is known. A `last <state> <time>` part follows for the newest finished run. A run a vendor took over prints `handed-off` in place of its state. An empty board prints `bots: no bots` with one teaching line. With `--state` an empty result prints `bots: no bots in <group>` with no teaching line.

`--state <group>` filters the rows to one group. It takes only `needs_you`, `failed`, `working`, `scheduled`, `done` and `idle`. Any other value exits 2 with `bots: --state takes needs_you, failed, working, scheduled, done, idle`. `--json` prints one document with `version` and `identity` and `rows`. Each row holds `id` and `group` and `openItems` and `schedule` and `nextFireAt` and `lastRun`.

### Bots show and its timeline

`bots show <bot>` resolves the bot by id or alias. An unknown bot exits 2 with `bots: no bot named <name>`. Under `--json` that refusal is the one usage object on stdout with the typed name masked. The timeline joins four sources. The schedule line comes first when the bot has a routine or a recurring fire. Messages and runs and items follow oldest first. Entries that share one instant sort by kind in the order schedule and message and run and item.

A message line prints its time and the human name or the bot id and the first line of its text. A bot message that reads `needs you: <question> (item <id>)` is the parked form of an item. It draws once as the item when that item is shown. It stays as a message when the item is hidden. A run line prints its time and `run <state>` and its run id or `-` and a `reason <reason>` part when the run carries one. Activity rows in state `needs_you` draw no run entry. A recurring fire folds into the schedule line. A queued request with no fire at the same time draws as a run in state `queued`. The newest 200 runs are kept. Older runs draw one line that says so and the JSON payload sets `truncated` to true.

An item line prints its time and `item <state>` and its id and its question. Open items and expired items always show. Answered items show only with `--answered`. An answered item that a standing grant answered always shows because nobody saw that question. The JSON payload holds `version` and `botId` and one source state per source and `truncated` and `entries`. A source that did not read prints `<source> unavailable` in text and `error` in JSON and leaves the other sources on the page. Conversation lines that do not parse warn on stderr and are skipped. A bot with no entry at all prints `bots: nothing yet for <bot>`.

### Bots show --follow

`--follow` prints the steps of one run as they are written. It takes no `--json` and no `--answered`. The switches `--run` and `--after` and `--jsonl` need `--follow`. A mistyped form exits 2 as a usage error. Inside a bot run the follow exits 2 with `bots: child-read-refused: show --follow prints the steps of a run and runs no form inside a bot run`.

The run is chosen once. It is the run named by `--run` when that run is live. It is else the newest live run. It is else the newest recorded run of the bot in this identity. A bot with no run exits 4 with `bots: no-runs: <bot>`. A run of another bot exits 4 with `bots: run-unknown: <id>`. A run with no steps file exits 4 with `bots: steps-not-kept: No steps were kept for this run.`

The follow reads only the cleaned `events.jsonl` file in the run folder. It opens no secret store. The first record prints one heading `run <run id> of <bot>: <runtime>` with the model after a comma when the run holds one. Task records and thinking records and say records and tool records and plan records and usage records and note records and gap records print as readable blocks in file order and each record prints once. `--after <n>` prints only records with a higher sequence number. `--jsonl` prints the file lines byte for byte with no heading and no readable blocks. The follow ends with exit 0 at the end record of the run. It also ends with exit 0 on SIGINT and on SIGTERM and when its reader goes away. A runner that is gone with no end record exits 1 with `bots: follow-incomplete: run <run id> has no end and its runner is gone`.

---

## 3. SOURCE FILES

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/bin/bots.cjs` | CLI | Parses both verbs and runs `boardVerb` and `timelineVerb` and `followVerb` |
| `.skilled/skills/system-skilled-bots/backend/lib/board.ts` | Library | `buildBoard` folds the sources into one row per bot and `formatBoard` prints the lines |
| `.skilled/skills/system-skilled-bots/backend/lib/timeline.ts` | Library | `buildTimeline` joins one bot sources and `formatTimeline` prints one line per entry |
| `.skilled/skills/system-skilled-bots/backend/lib/run-follow.ts` | Library | `followRun` prints the cleaned steps file as the run writes it |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/tests/board.vitest.ts` | Vitest | Group precedence in the pure fold and each bot once through the CLI |
| `.skilled/skills/system-skilled-bots/backend/tests/timeline.vitest.ts` | Vitest | The timeline join and the answered read and the unknown bot refusal |
| `.skilled/skills/system-skilled-bots/backend/tests/cli-follow.vitest.ts` | Vitest | The follow over hand made run folders and its refusals and its exit codes |
| `.skilled/skills/system-skilled-bots/skilled-bot-status/manual-testing-playbook/status-and-inbox/bots-list-groups.md` | Manual playbook | BOT-219 five bots appear once each in their most urgent group |
| `.skilled/skills/system-skilled-bots/skilled-bot-status/manual-testing-playbook/status-and-inbox/bots-show-timeline.md` | Manual playbook | BOT-220 one timeline with its answered items and a live follow of a sleeping run |

---

## 4. SOURCE METADATA

- Group: Status
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `status/bot-list-and-timeline.md`

Related references:
- [status-and-inbox-report.md](status-and-inbox-report.md) - the status and inbox reads the board folds together
- [../../../skilled-bot-execution/feature-catalog/runs/run-control-and-recovery.md](../../../skilled-bot-execution/feature-catalog/runs/run-control-and-recovery.md) - the run reads that explain each timeline run row
