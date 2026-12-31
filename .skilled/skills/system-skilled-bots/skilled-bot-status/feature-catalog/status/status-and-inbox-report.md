---
title: "Status and inbox report"
description: "Joins the status index, the install records and launchctl print into one bots status report and the needs-you inbox."
trigger_phrases:
  - "status and inbox report"
  - "bots status"
  - "bots inbox"
  - "/bots:status"
  - "which bots are installed"
version: 1.0.12.0
---

# Status and inbox report (bots status, bots inbox)

## 1. OVERVIEW

Joins the status index, the install records and launchctl print into one bots status report and the needs-you inbox.

Run records alone miss a bot that is installed and never ran, and launchd alone says nothing about what ran or whether it was delivered. Status joins the two. The status mode runs `bots status`, `bots status --json`, `bots activity`, `bots inbox` and `bots routines`, all read-only for the consumer checkout. `bots status` also says whether each configured channel's listener is up, read from that channel's listen lease, and `--json` carries the same rows under `listeners`. `bots activity` sorts what every bot is doing into seven groups: needs you, working, scheduled, done, stopped, failed and recurring. `bots routines` lists each routine with its switch and failure streak, its next fire, its last fire and its last run, and `--json` carries `nextFireAt`, `lastRun`, `lastFire` and `missed` beside the row fields.

---

## 2. HOW IT WORKS

### Bot Rows

Each installed bot gets a row with its last run and delivery and one state: `ok`, `never-run`, `spend-paused`, `paused`, `held`, `completed`, `launchd-failed`, `needs-reinstall`, `run-folder-gone`, `missing`, `unreadable`, `retired` or `unknown`. `needs-reinstall` comes from the installer's own install-record check. `completed` comes from the bot's completed switch, which a routine sets when its until check exits 0. Status never opens a run folder. It only asks whether the folder's path still exists, so a folder lost to a re-pin shows as gone instead of crashing.

A row ends with `branch <name>` when the last run recorded a branch and `worktree <path>` when it ran in a worktree, after every part the row already shows. It carries `duration <n>m` after those parts when the last run measured its elapsed minutes, at most one decimal, such as `duration 2.5m`. A run on a detached HEAD records no branch, so its row shows neither part. When a needs-you row has delivery entries, it carries `delivery <channel>:<state>` for each entry in recorded order. A row without delivery entries has no delivery part. `bots status --json` carries the same facts as `lastRun.branch`, `lastRun.worktreePath` and `lastRun.durationMinutes`, the first two a string or null and the last a number or null.

### Listeners

`bots status` prints one line per configured channel after the bot and item rows: `listener <identity> <channel> up since <instant>` while that channel's listen lease names a process that is alive and started since boot, or `listener <identity> <channel> down`. The health file each listener writes beside its lease refines the up line, so a listener reads as one of five states: `up`, `degraded`, `credential-rejected`, `halted` or `down`. A live listener whose consecutive failures reach three prints `degraded since <instant> (<n> failed polls in a row)`, and one waiting out a provider limit prints `degraded since <instant> (waiting out a provider limit, resumes at <instant>)`. A live listener whose health file is missing, unreadable or another process's keeps the `up` word and adds `(no current health file)` after the instant, so a missing heartbeat never reads as a healthy one. A listener that stopped on a refused credential prints `credential-rejected at <instant>`, and one the provider stopped for another reason a relaunch cannot fix prints `halted at <instant> (<reason>)`, both read from the health file so each still names its listener once the lease is gone. A lease whose process is gone and whose health file records no stop reads as down and is left in place, because the next listener reclaims it. `bots status --json` carries the same facts as a top-level key `listeners`, an array of `{identity, channel, state, since, failures, lastPollAt, healthStale, reason, resumesAt}`. A listener job is a channel's, not a bot's, so it never draws a bot row.

### Quarantined Requests

After the listener lines and before the notes, `bots status` prints one tab-separated line per identity and quarantine reason: `quarantined <identity> <reason> <count> <id,id,...>`. A reason file that does not read groups under `reason-unreadable`, and a reason file whose quarantined request is gone is not listed. `bots status --json` carries the same facts as a top-level key `quarantined`, an array of `{identity, reason, count, requestIds}`.

### launchctl print

For each installed label, status reads `launchctl print` through the installer's seam. Its man page says the output is not API, so the reader takes only the state, the run count and the last exit code, skips every line it does not know and answers `unknown` for a field it cannot read. It never guesses a healthy or failed job from output it does not understand. An installed intake whose last exit code is non-zero adds `note: intake:<provider> is loaded and its last run exited with code <n>` after the listener rows. A successful intake run adds no note. An installed ClickUp intake whose last poll was refused adds `note: intake:clickup last poll refused <reason> at <time>` until a poll succeeds. When the install record names a team and that team's catch-up report reads, one more note gives the last pass: `note: intake:clickup last catch-up kept <n> skipped <n> at <time>`. When the read stopped at the page cap the note ends with the summary row that says the read stopped at the page cap, up to which date it read and that the next pass goes on from there. A report that does not read adds no note.

### Checkout Paths

A checkout path is judged present, missing or unreadable. An unreadable path judges nothing, so it is never reported as missing and never relinked. A missing path is relinked only when exactly one other registered checkout of the same identity is present, so one clone's history is never moved onto another.

### Inbox

`bots inbox` lists open, expired and withdrawn needs-you items with their item ids, which `bots answer` takes. A `failure-notice` item tells the operator a local-only bot's run failed, and `bots answer <item> dismiss` closes it. Answering is a run action and belongs to the run mode.

### Run History

`bots runs` lists every run record under the state root, newest first, one tab-separated line per run: the dispatch instant, identity, bot, run id, exit reason, a `duration <n>m` or `duration -` column and a `cost $<n>` or `cost -` column. An unknown cost reads `cost -` and never `$0`. A record that does not read is named on stderr as `bots: <path> did not read and was left out`, so a short list never reads as the whole history. `bots runs --json` prints `{version, runs, skipped}`. The verb writes nothing and stays open inside a bot run. With no run it prints `bots: no runs recorded` and `A run appears here once a bot has run.`

---

## 3. SOURCE FILES

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/lib/status.ts` | Shared | Row states, path judgment, relink rule, report build and formatting, with the listener lines from each channel's listen lease |
| `.skilled/skills/system-skilled-bots/backend/lib/launchctl-print.ts` | Shared | Reads three fields from `launchctl print` and answers unknown otherwise |
| `.skilled/skills/system-skilled-bots/backend/lib/run-history.ts` | Shared | Lists every run record under the state root, newest first, and formats one line per run with its duration and cost |
| `.skilled/bin/bots.cjs` | Handler | The `status`, `activity`, `inbox`, `routines` and `runs` verbs |
| `.skilled/commands/bots/status.md` | Handler | The `/bots:status` command router |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/tests/status.vitest.ts` | Vitest | Needs-you delivery suffixes, failed intake notes, launchctl rows and listener rows |
| `.skilled/skills/system-skilled-bots/backend/tests/run-history.vitest.ts` | Vitest | Listing the run history, the line format and the skipped record names |
| `.skilled/skills/system-skilled-bots/skilled-bot-status/manual-testing-playbook/status-and-inbox/intake-failure-note.md` | Manual playbook | Status names the loaded intake and its last non-zero exit code |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/hub-routing/status-last-run.md` | Manual playbook | Routes a last-run question to the status mode |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/hub-routing/status-bot-inbox.md` | Manual playbook | Routes an inbox question to the status mode |

---

## 4. SOURCE METADATA

- Group: Status
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `status/status-and-inbox-report.md`

Related references:
- [status-index.md](status-index.md) - the index the report reads
- [../../../skilled-bot-scheduling/feature-catalog/scheduling/launchd-installer.md](../../../skilled-bot-scheduling/feature-catalog/scheduling/launchd-installer.md) - the install records behind `needs-reinstall`
