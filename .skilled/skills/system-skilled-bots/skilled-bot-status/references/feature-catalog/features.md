---
title: "skilled-bot-status: Status"
description: "Feature catalog for the status category of the skilled-bot-status skill."
version: 1.0.12.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "status index"
  - "bots status rebuild"
  - "bot run retention"
  - "status index sqlite"
  - "status and inbox report"
  - "bots status"
  - "bots inbox"
  - "/bots:status"
  - "which bots are installed"
  - "Bot list and timeline"
  - "bots list"
  - "bots show"
  - "most urgent group"
  - "Inbox joined read"
  - "bots inbox --json --with"
  - "one call answers several reads"
  - "inbox with status activity routines list show chat"
---

# skilled-bot-status: Status

[All features](feature-catalog.md) · [Status index](#status-index) · [Status and inbox report](#status-and-inbox-report) · [Bot list and timeline](#bot-list-and-timeline) · [Inbox joined read](#inbox-joined-read) · [Activity report](#activity-report)

---

## Status index

Use this to keep the status reads fast and current. It holds a derived SQLite index of the run records and needs-you items under the user-level state root. A rebuild can always restore it.

**Example:** `bots status --rebuild`

### How it works

#### The index

- `bots status` must answer without opening a run folder and must say when its answer is old.
- The index is built only from the run records, the needs-you items and the retired identities in the registered-roots file, so it holds nothing a rebuild cannot restore.
- A run row is written once and never updated, because a summary that can change after the run ended cannot be trusted as history.
- What changes after a run, its delivery outcome and an item's answer, lives in tables of its own.
- The index records the generation stamp it last read per identity, so status can tell when records changed since the last build and point to `bots status --rebuild`.
- The file is owner-only and opened with a busy timeout.

#### Retention

- Retention is a count bound per identity and per bot, read from the repository config.
- It applies the same way on every write and every rebuild, so a rebuild lands on the same rows.
- Applying it deletes run folders, closed needs-you item files and done request files past their bounds.
- The same pass cuts each job log under `agent-logs` over 1 MiB down to its newest whole lines, in place so the job keeps appending to it.
- It removes every conversation older than `channels.conversationDays`, 30 by default and 0 keeps all.
- A running channel listener applies those two bounds from its tick too, at most every 5 minutes, so they hold where nobody rebuilds.
- `doneRequestsPerIdentity` defaults to 200.
- The done folder keeps the newest valid requests by `enqueuedAt`, using the filename to break a tie. Unreadable files are excluded.
- A build plans its deletions and carries them out only after the new file is in place, so a build that fails deletes nothing.

#### Rebuild and unregister

- `bots status --rebuild` rebuilds the index from the run records first.
- `bots status --unregister <owner/name>` writes a retired identity into the registered-roots file, and `--all` shows the rows again.
- It prints `bots: <owner/name> unregistered: <n> row(s) hidden from status; nothing was deleted`, and the count comes from the same rows a status read draws, so an installed bot that never ran counts too.
- With no status index yet it prints `bots: <owner/name> unregistered: its rows are hidden from status; no status index exists yet, so none were counted; nothing was deleted`.

### Limits

- The claimed, seen and quarantine folders are left alone.
- Unregister hides the rows and deletes nothing.
- Rebuild and unregister both write, so the status mode names them for the operator instead of running them.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/lib/status-index.ts` | Code | Index open, run and item rows, generation tracking, retention planning and pruning |
| `.skilled/skills/system-skilled-bots/backend/lib/status.ts` | Code | The rebuild and unregister entry points |
| `.skilled/skills/system-skilled-bots/backend/tests/status-index.vitest.ts` | Test | Index rebuilds and the bounded retention of done requests |
| `.skilled/skills/system-skilled-bots/skilled-bot-status/manual-testing-playbook/status-and-inbox/done-request-retention.md` | Playbook | Rebuild keeps the newest done requests and leaves other request folders alone |
| `.skilled/skills/system-skilled-bots/skilled-bot-status/references/status-and-inbox.md` | Document | Which status flags write and are left to the operator |
| `.skilled/skills/system-skilled-bots/skilled-bot-status/manual-testing-playbook/status-and-inbox/status-stale-and-rebuild.md` | Playbook | Scenario that names this feature |

### Related

- [Status and inbox report](#status-and-inbox-report) - the report read from this index
- [Run record and result ledger](../../../skilled-bot-execution/references/feature-catalog/features--run-control-and-results.md#run-record-and-result-ledger) - the records the index is built from

---

## Status and inbox report

Use this to see every installed bot, its last run and what needs you. The report joins the status index with the install records and launchctl print, because run records alone miss a bot that is installed and never ran and launchd alone says nothing about what ran or whether it was delivered.

**Example:** `bots status`

### How it works

- The status mode runs `bots status`, `bots status --json`, `bots activity`, `bots inbox` and `bots routines`, all read-only for the consumer checkout.
- `bots activity` sorts what every bot is doing into seven groups: needs you, working, scheduled, done, stopped, failed and recurring.
- `bots routines` lists each routine with its switch and failure streak, its next fire, its last fire and its last run. `--json` carries `nextFireAt`, `lastRun`, `lastFire` and `missed` beside the row fields.

#### Bot Rows

- Each installed bot gets a row with its last run and delivery and one state: `ok`, `never-run`, `spend-paused`, `paused`, `held`, `completed`, `launchd-failed`, `needs-reinstall`, `run-folder-gone`, `missing`, `unreadable`, `retired` or `unknown`.
- `needs-reinstall` comes from the installer's own install-record check.
- `completed` comes from the bot's completed switch, which a routine sets when its until check exits 0.
- A row ends with `branch <name>` when the last run recorded a branch and `worktree <path>` when it ran in a worktree, after every part the row already shows.
- It carries `duration <n>m` after those parts when the last run measured its elapsed minutes, at most one decimal, such as `duration 2.5m`.
- When a needs-you row has delivery entries, it carries `delivery <channel>:<state>` for each entry in recorded order. A row without delivery entries has no delivery part.
- `bots status --json` carries the same facts as `lastRun.branch`, `lastRun.worktreePath` and `lastRun.durationMinutes`, the first two a string or null and the last a number or null.

#### Listeners

- `bots status` prints one line per configured channel after the bot and item rows, as `listener <identity> <channel> <state>`.
- The line reads `listener <identity> <channel> up since <instant>` while that channel's listen lease names a process that is alive and started since boot, or `listener <identity> <channel> down`.
- The health file each listener writes beside its lease refines the up line, so a listener reads as one of five states: `up`, `degraded`, `credential-rejected`, `halted` or `down`.
- A live listener whose consecutive failures reach three prints `degraded since <instant> (<n> failed polls in a row)`.
- One waiting out a provider limit prints `degraded since <instant> (waiting out a provider limit, resumes at <instant>)`.
- A live listener whose health file is missing, unreadable or another process's keeps the `up` word and adds `(no current health file)` after the instant, so a missing heartbeat never reads as a healthy one.
- A listener that stopped on a refused credential prints `credential-rejected at <instant>`.
- One the provider stopped for another reason a relaunch cannot fix prints `halted at <instant> (<reason>)`.
- Both are read from the health file, so each still names its listener once the lease is gone.
- A lease whose process is gone and whose health file records no stop reads as down and is left in place, because the next listener reclaims it.
- `bots status --json` carries the same facts as a top-level key `listeners`, an array of `{identity, channel, state, since, failures, lastPollAt, healthStale, reason, resumesAt}`.

#### Quarantined Requests

- After the listener lines and before the notes, `bots status` prints one tab-separated line per identity and quarantine reason: `quarantined <identity> <reason> <count> <id,id,...>`.
- A reason file that does not read groups under `reason-unreadable`.
- `bots status --json` carries the same facts as a top-level key `quarantined`, an array of `{identity, reason, count, requestIds}`.

#### launchctl print

- For each installed label, status reads `launchctl print` through the installer's seam.
- Its man page says the output is not API, so the reader takes only the state, the run count and the last exit code.
- It skips every line it does not know and answers `unknown` for a field it cannot read.
- An installed intake whose last exit code is non-zero adds `note: intake:<provider> is loaded and its last run exited with code <n>` after the listener rows.
- An installed ClickUp intake whose last poll was refused adds `note: intake:clickup last poll refused <reason> at <time>` until a poll succeeds.
- When the install record names a team and that team's catch-up report reads, one more note gives the last pass: `note: intake:clickup last catch-up kept <n> skipped <n> at <time>`.
- When the read stopped at the page cap the note ends with the summary row that says the read stopped at the page cap, up to which date it read and that the next pass goes on from there.

#### Checkout Paths

- A checkout path is judged present, missing or unreadable.
- A missing path is relinked only when exactly one other registered checkout of the same identity is present, so one clone's history is never moved onto another.

#### Inbox

- `bots inbox` lists open, expired and withdrawn needs-you items with their item ids, which `bots answer` takes.
- A `failure-notice` item tells the operator a local-only bot's run failed, and `bots answer <item> dismiss` closes it.

#### Run History

- `bots runs` lists every run record under the state root, newest first, one tab-separated line per run.
- The line carries the dispatch instant, identity, bot, run id, exit reason, a `duration <n>m` or `duration -` column and a `cost $<n>` or `cost -` column.
- An unknown cost reads `cost -` and never `$0`.
- A record that does not read is named on stderr as `bots: <path> did not read and was left out`, so a short list never reads as the whole history.
- `bots runs --json` prints `{version, runs, skipped}`.
- With no run it prints `bots: no runs recorded` and `A run appears here once a bot has run.`

### Limits

- `bots status` never opens a run folder. It only asks whether the folder's path still exists, so a folder lost to a re-pin shows as gone instead of crashing.
- A run on a detached HEAD records no branch, so its row shows neither part.
- The launchctl reader never guesses a healthy or failed job from output it does not understand.
- An unreadable checkout path judges nothing, so it is never reported as missing and never relinked.
- A successful intake run adds no note. A catch-up report that does not read adds no note.
- A reason file whose quarantined request is gone is not listed.
- A listener job is a channel's, not a bot's, so it never draws a bot row.
- `bots runs` writes nothing and stays open inside a bot run.
- Answering an item is a run action and belongs to the run mode.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/lib/status.ts` | Code | Row states, path judgment, relink rule, report build and formatting, with the listener lines from each channel's listen lease |
| `.skilled/skills/system-skilled-bots/backend/lib/launchctl-print.ts` | Code | Reads three fields from `launchctl print` and answers unknown otherwise |
| `.skilled/skills/system-skilled-bots/backend/lib/run-history.ts` | Code | Lists every run record under the state root, newest first, and formats one line per run with its duration and cost |
| `.skilled/bin/bots.cjs` | Code | The `status`, `activity`, `inbox`, `routines` and `runs` verbs |
| `.skilled/commands/bots/status.md` | Document | The `/bots:status` command router |
| `.skilled/skills/system-skilled-bots/backend/tests/status.vitest.ts` | Test | Needs-you delivery suffixes, failed intake notes, launchctl rows and listener rows |
| `.skilled/skills/system-skilled-bots/backend/tests/run-history.vitest.ts` | Test | Listing the run history, the line format and the skipped record names |
| `.skilled/skills/system-skilled-bots/skilled-bot-status/manual-testing-playbook/status-and-inbox/intake-failure-note.md` | Playbook | Status names the loaded intake and its last non-zero exit code |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/hub-routing/status-last-run.md` | Playbook | Routes a last-run question to the status mode |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/hub-routing/status-bot-inbox.md` | Playbook | Routes an inbox question to the status mode |
| `.skilled/skills/system-skilled-bots/skilled-bot-status/manual-testing-playbook/status-and-inbox/status-json-open-item.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/skilled-bot-status/manual-testing-playbook/status-and-inbox/runs-lists-history.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/skilled-bot-status/manual-testing-playbook/status-and-inbox/ask-what-bots-need.md` | Playbook | Scenario that names this feature |

### Related

- [Status index](#status-index) - the index the report reads
- [launchd installer](../../../skilled-bot-scheduling/references/feature-catalog/features--schedules.md#launchd-installer) - the install records behind `needs-reinstall`

---

## Bot list and timeline

Use this to see what needs attention first and to read the story of one bot. `bots list` is the board an operator opens. `bots show <bot>` prints one timeline in text or JSON. The follow form prints a run's steps while the run writes them.

**Example:**

```
bots list
bots show <bot>
```

### How it works

#### Bots list and its groups

- `bots list` folds four reads into one row per bot of this checkout: the inbox read, the status read, the activity read and the routines read, each in its read-only machine form.
- A failed source fails the whole board with that read exit code.
- The groups run most urgent first: `needs_you`, `failed`, `working`, `scheduled`, `done` and `idle`. A bot lands in the first group that applies.
- Open inbox items count for the bot that holds them. Expired items and answered items count for nothing.
- Only the newest finished run decides between `failed` and `done`.
- A stopped run counts as a finished run with state `stopped` and lands in `done` when nothing more urgent applies.
- A bot with no open item and no finished run and no live run and no queued fire is `idle`.
- Rows sort by group and then by bot id.
- One text line per bot joins its group and its id and `open <n>` with tabs.
- A `schedule <text>` part follows when the bot has one. The schedule text comes from the first routine start summary first and from a recurring fire row second.
- A `next <time>` part follows when a next fire is known.
- A `last <state> <time>` part follows for the newest finished run.
- A run a vendor took over prints `handed-off` in place of its state.
- An empty board prints `bots: no bots` with one teaching line. With `--state` an empty result prints `bots: no bots in <group>` with no teaching line.
- `--state <group>` filters the rows to one group.
- `--json` prints one document with `version` and `identity` and `rows`. Each row holds `id` and `group` and `openItems` and `schedule` and `nextFireAt` and `lastRun`.

#### Bots show and its timeline

- `bots show <bot>` resolves the bot by id or alias.
- The timeline joins four sources. The schedule line comes first when the bot has a routine or a recurring fire. Messages and runs and items follow oldest first. Entries that share one instant sort by kind in the order schedule and message and run and item.
- A message line prints its time and the human name or the bot id and the first line of its text.
- A bot message that reads `needs you: <question> (item <id>)` is the parked form of an item. It draws once as the item when that item is shown. It stays as a message when the item is hidden.
- A run line prints its time and `run <state>` and its run id or `-` and a `reason <reason>` part when the run carries one.
- Activity rows in state `needs_you` draw no run entry.
- A recurring fire folds into the schedule line.
- A queued request with no fire at the same time draws as a run in state `queued`.
- The newest 200 runs are kept. Older runs draw one line that says so and the JSON payload sets `truncated` to true.
- An item line prints its time and `item <state>` and its id and its question.
- Open items and expired items always show. Answered items show only with `--answered`. An answered item that a standing grant answered always shows because nobody saw that question.
- The JSON payload holds `version` and `botId` and one source state per source and `truncated` and `entries`.
- A source that did not read prints `<source> unavailable` in text and `error` in JSON and leaves the other sources on the page.
- A bot with no entry at all prints `bots: nothing yet for <bot>`.

#### Bots show --follow

- `--follow` prints the steps of one run as they are written.
- The run is chosen once, in this order:
  1. The run named by `--run`, when that run is live.
  2. Else the newest live run.
  3. Else the newest recorded run of the bot in this identity.
- The follow reads only the cleaned `events.jsonl` file in the run folder.
- The first record prints one heading `run <run id> of <bot>: <runtime>` with the model after a comma when the run holds one.
- Task records and thinking records and say records and tool records and plan records and usage records and note records and gap records print as readable blocks in file order and each record prints once.
- `--after <n>` prints only records with a higher sequence number.
- `--jsonl` prints the file lines byte for byte with no heading and no readable blocks.
- The follow ends with exit 0 at the end record of the run. It also ends with exit 0 on SIGINT and on SIGTERM and when its reader goes away.

### Limits

- The list read writes nothing and stays open inside a bot run.
- `--state <group>` takes only `needs_you`, `failed`, `working`, `scheduled`, `done` and `idle`. Any other value exits 2 with `bots: --state takes needs_you, failed, working, scheduled, done, idle`.
- An unknown bot exits 2 with `bots: no bot named <name>`. Under `--json` that refusal is the one usage object on stdout with the typed name masked.
- `--follow` takes no `--json` and no `--answered`.
- The switches `--run` and `--after` and `--jsonl` need `--follow`. A mistyped form exits 2 as a usage error.
- Inside a bot run the follow exits 2 with `bots: child-read-refused: show --follow prints the steps of a run and runs no form inside a bot run`.
- A bot with no run exits 4 with `bots: no-runs: <bot>`.
- A run of another bot exits 4 with `bots: run-unknown: <id>`.
- A run with no steps file exits 4 with `bots: steps-not-kept: No steps were kept for this run.`
- The follow opens no secret store.
- A runner that is gone with no end record exits 1 with `bots: follow-incomplete: run <run id> has no end and its runner is gone`.
- Conversation lines that do not parse warn on stderr and are skipped.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/bin/bots.cjs` | Code | Parses both verbs and runs `boardVerb` and `timelineVerb` and `followVerb` |
| `.skilled/skills/system-skilled-bots/backend/lib/board.ts` | Code | `buildBoard` folds the sources into one row per bot and `formatBoard` prints the lines |
| `.skilled/skills/system-skilled-bots/backend/lib/timeline.ts` | Code | `buildTimeline` joins one bot sources and `formatTimeline` prints one line per entry |
| `.skilled/skills/system-skilled-bots/backend/lib/run-follow.ts` | Code | `followRun` prints the cleaned steps file as the run writes it |
| `.skilled/skills/system-skilled-bots/backend/tests/board.vitest.ts` | Test | Group precedence in the pure fold and each bot once through the CLI |
| `.skilled/skills/system-skilled-bots/backend/tests/timeline.vitest.ts` | Test | The timeline join and the answered read and the unknown bot refusal |
| `.skilled/skills/system-skilled-bots/backend/tests/cli-follow.vitest.ts` | Test | The follow over hand made run folders and its refusals and its exit codes |
| `.skilled/skills/system-skilled-bots/skilled-bot-status/manual-testing-playbook/status-and-inbox/bots-list-groups.md` | Playbook | BOT-219 five bots appear once each in their most urgent group |
| `.skilled/skills/system-skilled-bots/skilled-bot-status/manual-testing-playbook/status-and-inbox/bots-show-timeline.md` | Playbook | BOT-220 one timeline with its answered items and a live follow of a sleeping run |
| `.skilled/skills/system-skilled-bots/skilled-bot-status/manual-testing-playbook/status-and-inbox/follow-refused-in-bot-run.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/skilled-bot-status/manual-testing-playbook/status-and-inbox/ask-what-bots-need.md` | Playbook | Scenario that names this feature |

### Related

- [Status and inbox report](#status-and-inbox-report) - the status and inbox reads the board folds together
- [Run control and recovery](../../../skilled-bot-execution/references/feature-catalog/features--run-control-and-results.md#run-control-and-recovery) - the run reads that explain each timeline run row

---

## Inbox joined read

Use this when you want the inbox beside the status and the board without running five verbs. One call answers the inbox and each named read in one process. Every part keeps the bytes its own verb prints. The terminal screen draws its panes from one spawn instead of one per pane.

**Example:** `bots inbox --json --with status,activity,routines`

### How it works

#### The document

- The call prints one JSON document. It holds `version` and a `parts` object.
- The `inbox` part stands first. The named parts follow in the order the names were given.
- The `show` and `list` parts come after the rest, because they fold the reads beside them.
- Each part carries `code`, `stdout` and `stderr`. They are the exit code and the exact bytes that verb's own `--json` call prints.
- A part that fails keeps its own code and its stderr line. The whole call still exits 0.

#### What each part runs

- The full form is `bots inbox --json --with <names>`.
- The names are a comma list of `status`, `activity`, `routines`, `list`, `show` and `chat`. Each name may appear at most once.
- The `status`, `activity` and `routines` parts run that verb's own `--json` read.
- The `show` part reads the timeline of the bot that `--bot` names. It carries the answered questions too.
- The `chat` part reads that bot's transcript. `--conversation <name>` picks a named conversation for it.
- The `list` part reads the board. It reuses the parts this process already made, so one process does not make the same read twice.
- With `--all` it reads the open items once more, because the board shows no answered item. `--all` adds the answered items to the `inbox` part alone. No other part sees them.
- The `status` and `activity` parts build the index file under the state root when it is missing, as their own verbs do.
- Every part is a read of the checkout and the records.
- The joined read changes no bot, no item and no run record. It stays open inside a bot run, so a bot child may run it.

### Limits

- A mistyped form is refused at exit 2 before any read runs.
- A call without `--json` reads `--with needs --json`.
- An empty name list reads `--with needs at least one name`.
- A name outside the six reads `--with names status, activity, routines, list, show or chat: <name>`.
- A name twice reads `--with names each part once: <name>`.
- `show` without `--bot` reads `--with show needs --bot`. `chat` without `--bot` reads `--with chat needs --bot`.
- `--bot` without `show` or `chat` reads `--bot needs --with show or chat`.
- `--conversation` without `chat` reads `--conversation needs --with chat`.
- A plain inbox call that gives `--bot` or `--conversation` reads `--bot needs --with`.
- Under `--json` the refusal is one JSON object on stdout. It carries `version`, `ok` false, `refusal` usage and a `detail`. A typed value the help never names reads `<value>` in the detail. Nothing prints on stderr.
- Without `--json` the prose line and the short help print on stderr. Nothing prints on stdout.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/bin/bots.cjs` | Code | `checkWith` refuses a mistyped form before any read. `refreshVerb` runs the inbox and each named part into its own capture and prints one document. `captureRead` keeps a part's bytes and code. `jsonPart` strips a part to its machine options |
| `.skilled/skills/system-skilled-bots/backend/lib/board.ts` | Code | The `list` part folds the inbox, status, activity and routines reads into one row per bot |
| `.skilled/skills/system-skilled-bots/backend/lib/timeline.ts` | Code | The `show` part joins one bot's schedule, messages, runs and items |
| `.skilled/skills/system-skilled-bots/backend/tests/cli-run.vitest.ts` | Test | One process answers the inbox and each named read. Each part matches its own verb's `--json` call byte for byte. The refusals, the unknown bot kept inside its parts and the read inside a bot run |
| `.skilled/skills/system-skilled-bots/backend/tests/cli-json-error.vitest.ts` | Test | A typed value never echoes into the refusal object. A word the help names stays readable |
| `.skilled/skills/system-skilled-bots/backend/tests/cli-verb-aliases.vitest.ts` | Test | No old-name notice prints under `--with` |
| `.skilled/skills/system-skilled-bots/skilled-bot-status/manual-testing-playbook/status-and-inbox/inbox-with-joins-reads.md` | Playbook | BOT-330 the joined read and its refusals |
| `.skilled/skills/system-skilled-bots/skilled-bot-status/references/status-and-inbox.md` | Document | The operator reference for the verb and its flags |

### Related

- [Status and inbox report](#status-and-inbox-report) - the status and inbox reads the parts run
- [Bot list and timeline](#bot-list-and-timeline) - the board and the timeline the list and show parts fold

---

## Activity report

Use this to see what every bot is doing on one screen. A roster member reads one screen instead of opening a run folder per bot. Every row carries the actor and the run.

**Example:** `bots activity`

### How it works

#### The seven groups

- `bots activity` prints its rows under seven group ids in one fixed order: `needs_you`, `working`, `scheduled`, `done`, `stopped`, `failed` and `recurring`.
- The ids and their titles come from one list, so the text form and the JSON form cannot disagree about what a group holds or where a row belongs.
- A group with no rows is left out, so an empty read prints `bots: no activity` rather than seven headings with nothing under them.
- The terminal screen draws its own six groups: `needs_you`, `failed`, `working`, `scheduled`, `done` and `idle`, with a stopped run folded into `done` and a recurring fire into `scheduled`.

#### Where a row comes from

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

- A parked run draws no row of its own, because its open item draws the `needs_you` row.
- An answered or expired item draws none.
- A lease whose owner is gone draws none. A lease whose run already has a record draws none too.
- A schedule that is held draws neither a `scheduled` nor a `recurring` row. One unheld schedule draws both, at the same instant.

#### The row

- Every row carries the same ten fields whatever its group: `botId`, `identity`, `state`, `at`, `actor`, `runId`, `schedule`, `reason`, `detail` and `progress`.
- A recorded run's row also carries `trigger` and `durationMs`.
- The row of a run delegated to a vendor cloud adds `vendor`, one line with the vendor state, the pull request and the vendor's page.
- `state` always equals the id of the group the row sits in.
- `at` is the instant the row is about, which is the dispatch time of a run, the creation time of an item, the enqueue time of a request or the next fire of a schedule.
- `schedule` is set only on a schedule row and holds the phrase for its start, such as `every 6h`, `daily 09:00` or `weekdays 09:00`. It is null when the expression cannot be phrased.
- `reason` says why the row is where it is in the runtime's own words, such as a failed run's refusal cause, `no-update` for a quiet completed run or `handed-off` for one whose vendor still holds the work.
- `detail` adds what the reason alone does not say.
- `progress` holds a live run's output size, last output time and last event, read from its log and never its text.
- Each is null where it does not apply.
- Rows inside a group are ordered by `at` first, then by identity, bot id and run id, so the order never depends on the order the sources were gathered in.
- `scheduled` and `recurring` read oldest first, because the next fire is what a reader acts on. The other five read newest first.

#### The actor

- `actor` names the person a run belongs to. It is a name and nothing else, never a path and never a credential.
- Resolution takes the first source that gives a name:
  1. An explicit `--as`.
  2. The operator pinned into a scheduled job's environment.
  3. The OS user.
- The pinned name counts only on a scheduled fire, so a shell that exports the same variable cannot claim the operator's name.
- A name is one leading letter or digit, then up to 63 more of letters, digits, dot, underscore and hyphen.
- Case is significant, so `Ada` and `ada` are two different actors.
- A run record written before records named anyone reads back as null rather than as a guess.
- A `needs_you` row takes the actor of the run that parked on its item.

#### The two forms

- The text form prints one heading line per group, then one tab-separated line per row.
- A null actor or run id prints `-`. `schedule`, `reason` and `detail` print only when they are set.
- `bots activity --explain <bot>` prints that bot's rows as sentences that say why each is where it is. It prints `bots: no activity for <bot>` when it has none.
- `bots activity --json` prints the same read as one document, so a script and a person see one payload. It holds a `version` of `1` and a `groups` array, each group carrying its `id`, its `title` and its `rows`.
- The read refreshes the status index on the way, so a run that ended after the last build shows at once and no rebuild is needed.

### Limits

- `bots activity` takes no id and no `--all`. Either one is refused at exit 2.
- A retired identity draws nothing at all, because activity has no `--all` flag.
- An index refusal exits 1 and names the rebuild. A repository config refusal exits 4.
- An explicit name that fails the pattern is refused rather than quietly replaced, because a caller who typed a name must learn that it was rejected.
- A read deletes nothing of its own. The one exception is the first read on a state root with no index, which builds the index and applies retention the way `bots status --rebuild` does.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/bin/bots.cjs` | Code | The `activity` verb, its `--json` and `--explain <bot>` options and the empty read |
| `.skilled/skills/system-skilled-bots/backend/lib/activity.ts` | Code | The seven groups, the row shape, the grouping rules and the text form |
| `.skilled/skills/system-skilled-bots/backend/lib/status.ts` | Code | Gathers the index snapshot, the live leases, the queued requests and the next fires |
| `.skilled/skills/system-skilled-bots/backend/lib/actor.ts` | Code | The name pattern and the three sources a name resolves from |
| `.skilled/skills/system-skilled-bots/backend/lib/status-index.ts` | Code | The run rows and item rows the read groups |
| `.skilled/skills/system-skilled-bots/backend/lib/routine.ts` | Code | The phrase a schedule row prints for its start |
| `.skilled/skills/system-skilled-bots/backend/tests/activity.vitest.ts` | Test | The group order, the empty read, the one data set, the refresh on read and every row source |
| `.skilled/skills/system-skilled-bots/backend/tests/live-run-token.vitest.ts` | Test | A lease whose pid is alive under another start time draws no working row, and a tokenless lease keeps the pid rule |
| `.skilled/skills/system-skilled-bots/backend/tests/actor.vitest.ts` | Test | The three sources, the pinned name on an unscheduled run and the refused names |
| `.skilled/skills/system-skilled-bots/backend/tests/cli-run.vitest.ts` | Test | The verb through the CLI, the two refusals and the payload keys |
| `.skilled/skills/system-skilled-bots/skilled-bot-status/manual-testing-playbook/activity/activity-groups-seven-ids.md` | Playbook | The seven ids in one fixed order and the ten row fields |
| `.skilled/skills/system-skilled-bots/skilled-bot-status/manual-testing-playbook/activity/actor-on-answer-and-record.md` | Playbook | The actor on the record and on the activity row |
| `.skilled/skills/system-skilled-bots/skilled-bot-status/manual-testing-playbook/activity/inbox-json-item-fields.md` | Playbook | Scenario that names this feature |

### Related

- [Status and inbox report](#status-and-inbox-report) - the status report and the inbox the read shares
- [Status index](#status-index) - the index the read groups
- [Run record and result ledger](../../../skilled-bot-execution/references/feature-catalog/features--run-control-and-results.md#run-record-and-result-ledger) - the record that carries the actor
