---
title: "Inbox joined read"
description: "One `bots inbox --json --with` call answers the inbox and several other reads in one process. Each part carries the bytes its own verb prints."
trigger_phrases:
  - "Inbox joined read"
  - "bots inbox --json --with"
  - "one call answers several reads"
  - "inbox with status activity routines list show chat"
version: 1.0.0.0
---

# Inbox joined read (bots inbox --json --with)

## 1. OVERVIEW

One `bots inbox --json --with` call answers the inbox and several other reads in one process. Each part carries the bytes its own verb prints.

The terminal screen draws its panes from one spawn instead of one per pane. A script that wants the inbox beside the status and the board reads one document instead of running five verbs. Every part is a read of the checkout and the records. The `status` and `activity` parts build the index file under the state root when it is missing, as their own verbs do. The call stays open inside a bot run.

---

## 2. HOW IT WORKS

### The document

The call prints one JSON document. It holds `version` and a `parts` object. The `inbox` part stands first. The named parts follow in the order the names were given. The `show` and `list` parts come after the rest, because they fold the reads beside them. Each part carries `code`, `stdout` and `stderr`. They are the exit code and the exact bytes that verb's own `--json` call prints. A part that fails keeps its own code and its stderr line. The whole call still exits 0.

### What each part runs

The names are a comma list of `status`, `activity`, `routines`, `list`, `show` and `chat`. Each name may appear at most once. The `status`, `activity` and `routines` parts run that verb's own `--json` read. The `show` part reads the timeline of the bot that `--bot` names. It carries the answered questions too. The `chat` part reads that bot's transcript. `--conversation <name>` picks a named conversation for it. The `list` part reads the board. It reuses the parts this process already made, so one process does not make the same read twice. With `--all` it reads the open items once more, because the board shows no answered item. `--all` adds the answered items to the `inbox` part alone. No other part sees them.

### The refusals

A mistyped form is refused at exit 2 before any read runs. A call without `--json` reads `--with needs --json`. An empty name list reads `--with needs at least one name`. A name outside the six reads `--with names status, activity, routines, list, show or chat: <name>`. A name twice reads `--with names each part once: <name>`. `show` without `--bot` reads `--with show needs --bot`, and `chat` reads `--with chat needs --bot`. `--bot` without `show` or `chat` reads `--bot needs --with show or chat`. `--conversation` without `chat` reads `--conversation needs --with chat`. A plain inbox call that gives `--bot` or `--conversation` reads `--bot needs --with`.

Under `--json` the refusal is one JSON object on stdout. It carries `version`, `ok` false, `refusal` usage and a `detail`. A typed value the help never names reads `<value>` in the detail. Nothing prints on stderr. Without `--json` the prose line and the short help print on stderr. Nothing prints on stdout.

### Inside a bot run

The joined read changes no bot, no item and no run record. It stays open inside a bot run, so a bot child may run it.

---

## 3. SOURCE FILES

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/bin/bots.cjs` | Handler | `checkWith` refuses a mistyped form before any read. `refreshVerb` runs the inbox and each named part into its own capture and prints one document. `captureRead` keeps a part's bytes and code. `jsonPart` strips a part to its machine options |
| `.skilled/skills/system-skilled-bots/backend/lib/board.ts` | Shared | The `list` part folds the inbox, status, activity and routines reads into one row per bot |
| `.skilled/skills/system-skilled-bots/backend/lib/timeline.ts` | Shared | The `show` part joins one bot's schedule, messages, runs and items |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/tests/cli-run.vitest.ts` | Vitest | One process answers the inbox and each named read. Each part matches its own verb's `--json` call byte for byte. The refusals, the unknown bot kept inside its parts and the read inside a bot run |
| `.skilled/skills/system-skilled-bots/backend/tests/cli-json-error.vitest.ts` | Vitest | A typed value never echoes into the refusal object. A word the help names stays readable |
| `.skilled/skills/system-skilled-bots/backend/tests/cli-verb-aliases.vitest.ts` | Vitest | No old-name notice prints under `--with` |
| `.skilled/skills/system-skilled-bots/skilled-bot-status/manual-testing-playbook/status-and-inbox/inbox-with-joins-reads.md` | Manual playbook | BOT-330 the joined read and its refusals |
| `.skilled/skills/system-skilled-bots/skilled-bot-status/references/status-and-inbox.md` | Reference | The operator reference for the verb and its flags |

---

## 4. SOURCE METADATA

- Group: Status
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `status/inbox-joined-read.md`

Related references:
- [status-and-inbox-report.md](status-and-inbox-report.md) - the status and inbox reads the parts run
- [bot-list-and-timeline.md](bot-list-and-timeline.md) - the board and the timeline the list and show parts fold
