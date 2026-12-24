---
title: "Architecture: system-skilled-bots"
description: "Current architecture of system-skilled-bots, with a tag on what later changes added: the bots CLI, the runtime library beneath it, the state root, the launchd jobs, the channels, the terminal app and the hub that routes to them."
trigger_phrases:
  - "system-skilled-bots architecture"
  - "bots runtime architecture"
  - "bots state root layout"
  - "child-write bar"
  - "bots request queue and drain"
importance_tier: "important"
version: 1.0.135.0
---

# Architecture: system-skilled-bots

> **Work in progress.** Skilled Bots is still under development. Commands, file formats and the terminal screen can change between releases, and some features are unfinished, so expect rough edges and do not rely on it for anything critical yet. See [WORK-IN-PROGRESS.md](./WORK-IN-PROGRESS.md).

> Current-reality architecture for the `system-skilled-bots` package, with a tag on each connection a later change added. The package runs file-defined headless bots, reached through the `bots` CLI at `.skilled/bin/bots.cjs`.

The drawn form of this document is [assets/architecture-map.html](./assets/architecture-map.html). It shows the same parts and the same tags.

---

## 1. OVERVIEW

A bot is a folder in a repository: `bots/<id>/BOT.md` holds its instructions and `bots/config.json` holds the settings every bot of that repository shares. Nothing runs inside a chat session. An operator, a launchd job, a git hook or a chat message asks the `bots` CLI for a run, and the runtime starts one headless executor as a child process, writes one record and stops.

The CLI is thin. It parses one verb, refuses what a bot's own child may not do, loads the TypeScript runtime through `tsx` with no build step and hands the verb to a library module (`.skilled/bin/bots.cjs:9`, `.skilled/bin/bots.cjs:1222`).

The package owns five main zones:

- The hub root (`SKILL.md`, `ROUTER.md`, `mode-registry.json`, `hub-router.json`, `graph-metadata.json`) routes a request to one of four modes and holds no bot logic.
- The four mode folders `skilled-bot-creation/`, `skilled-bot-execution/`, `skilled-bot-scheduling/` and `skilled-bot-status/` carry each mode's contract and its references.
- `runtime/` carries the library of 103 flat modules, its tests and its own `node_modules`, plus the terminal app's Rust crate in `runtime/bots-tui/`.
- `scripts/` carries the definition checker `bot-check.cjs` and its fixtures, the release manifest helper `bots-ui-release.cjs` and the capability report `capability-report.cjs`.
- `assets/` carries the bot template and the architecture map.

The remaining folders carry the two guides, the feature catalog, the manual testing playbook, benchmarks and changelogs.

**Where it sits among agent harnesses.** Skilled bots is an orchestrator, not a harness: it starts an executor CLI that owns its own loop, sandbox and model calls, and keeps only what lies around one run. Placed on the five axes harness comparisons use (session container, memory substrate, work representation, evaluation loop, deployment surface), it reads as one row `[built: other-recommendations]`:

| Session container | Memory substrate | Work representation | Evaluation loop | Deployment surface |
|---|---|---|---|---|
| One run, one child process and one run record (`runtime/lib/run-record.ts:430`) | A bounded memory file per bot, at most 60 entries and 3,600 bytes, and the conversation file of a chat (`runtime/lib/memory.ts:25`) | `BOT.md`, queued requests and needs-you items (`runtime/lib/request-record.ts:56`) | The precheck, the routine's `until_check` and the operator's answer (`runtime/lib/runner.ts:3465`) | The `bots` CLI with launchd or systemd jobs, chat channels and the terminal app (`.skilled/bin/bots.cjs:276`) |

One part lives outside the skill folder: the CLI at `.skilled/bin/bots.cjs`. The terminal app, a Rust crate, sits inside it at `runtime/bots-tui/`.

**How to read a citation.** Every statement about the code as it is cites `path:line`. A path that starts with `runtime/`, `scripts/` or a file name is relative to this skill folder. A path that starts with `.skilled/` is relative to the repository root. A line number points at the line that holds the named function, constant or sentence.

**How to read a tag.** A connection a later change added carries `[built: <name>]`, where the name is that change. The tag means the change has landed, so the connection is in the code today. A statement with a citation and no tag also describes the code today.

### Architecture diagram

```text
┌─────────────────────────────────────────────────────────────────────────────┐
│                         SYSTEM-SKILLED-BOTS PACKAGE                         │
├─────────────────────────────────────────────────────────────────────────────┤
│ ┌──────────────┐ ┌──────────────────┐ ┌──────────────┐ ┌──────────────────┐ │
│ │ Operator     │ │ Skill hub        │ │ Terminal app │ │ launchd jobs     │ │
│ │ shell        │ │ /bots:* commands │ │ bots-ui      │ │ schedule, drain  │ │
│ └──────┬───────┘ └────────┬─────────┘ └──────┬───────┘ └────────┬─────────┘ │
│        └──────────────────┴────────┬─────────┴──────────────────┘           │
│                                    ▼                                        │
│                      ┌───────────────────────────┐  write verb refused      │
│                      │ bots CLI                  │◀──────────────┐          │
│                      │ .skilled/bin/bots.cjs     │               │          │
│                      └─────────────┬─────────────┘               │          │
│                                    ▼ tsx import                  │          │
│                      ┌───────────────────────────┐      ┌────────┴────────┐ │
│                      │ Runtime library           │─────▶│ Bot run         │ │
│                      │ runtime/lib, 103 modules  │      │ one headless    │ │
│                      └──────┬─────────────┬──────┘      │ executor child  │ │
│                             ▼             ▼             └─────────────────┘ │
│           ┌──────────────────────┐ ┌──────────────────────┐                 │
│           │ State root           │ │ Chat providers       │                 │
│           │ outside every        │ │ Telegram, Slack,     │                 │
│           │ checkout             │ │ Signal, WhatsApp     │                 │
│           └──────────────────────┘ └──────────────────────┘                 │
└─────────────────────────────────────────────────────────────────────────────┘
```

### The CLI and its verbs

The CLI has 30 verbs (`.skilled/bin/bots.cjs`, `VERB_SPECS`). `main` runs four bars, parses the arguments, hands the verbs that leave early to their own function, runs the child refusals, loads the runtime and dispatches (`.skilled/bin/bots.cjs:5559`). `bots ui`, `bots setup`, `bots git-credential`, `bots workflow check`, `bots channel`, `bots intake` and `bots gateway` leave `main` after the four bars and before the other child refusals (`.skilled/bin/bots.cjs:5625`, `.skilled/bin/bots.cjs:5627`, `.skilled/bin/bots.cjs:5630`, `.skilled/bin/bots.cjs:5632`, `.skilled/bin/bots.cjs:5633`, `.skilled/bin/bots.cjs:5634`, `.skilled/bin/bots.cjs:5635`), and the first of those refusals sits at `.skilled/bin/bots.cjs:5642`. The `uiVerb` handler never loads the runtime (`.skilled/bin/bots.cjs:5159`, `.skilled/bin/bots.cjs:5625`), and the channel group carries its own refusal (`.skilled/bin/bots.cjs:3535`, `.skilled/bin/bots.cjs:3549`). The setup, intake, workflow and grants bars are the four checks that run before the arguments are parsed (`.skilled/bin/bots.cjs:5562`, `.skilled/bin/bots.cjs:5568`, `.skilled/bin/bots.cjs:5574`, `.skilled/bin/bots.cjs:5580`, `.skilled/bin/bots.cjs:5604`). `setupBarRefusal` scans the words ahead of the parser and refuses every form of `bots setup` and `bots setup channel` inside a bot run, the check form and a malformed form included. `main` calls it first, and `runChannelVerb` and `runSetupVerb` call it again before their own parse (`.skilled/bin/bots.cjs:3219`, `.skilled/bin/bots.cjs:5562`, `.skilled/bin/bots.cjs:3540`, `.skilled/bin/bots.cjs:3606`).

| Verb | What it does | Inside a bot run | Handler |
|---|---|---|---|
| `bots run` | Runs one bot now through the runner | Refused | `.skilled/bin/bots.cjs:5752` |
| `bots disable`, `bots enable`, `bots pause`, `bots resume` | Set or clear a stop switch. `bots enable` also rechecks an installed schedule. `bots enable` and `bots disable` on a listener id `listen:<channel>`, a service id `daemon:signal` or `tunnel:whatsapp` or an intake id `intake:<provider>` act on that job alone, because the job has no bot definition to switch (`.skilled/bin/bots.cjs:5814`) | Refused | `.skilled/bin/bots.cjs:5669`, `.skilled/bin/bots.cjs:5840` |
| `bots enqueue` | Queues one run request, or one per bot with a git-hook trigger | Refused | `.skilled/bin/bots.cjs:1394` |
| `bots drain` | Claims every queued request once, runs it and routes the outcome | Refused | `.skilled/bin/bots.cjs:1441` |
| `bots schedule` | Installs or removes a launchd job, or previews a cron bot's fire times in the local zone `[built: routine-clock]`. An id of `listen:<channel>` installs that channel's kept-alive listener job, held disabled until `bots enable listen:<channel>` `[built: channel-health]` | Refused | `.skilled/bin/bots.cjs:4106`, `.skilled/bin/bots.cjs:4166` |
| `bots answer` | Answers a needs-you item and queues the run that continues it | Refused | `.skilled/bin/bots.cjs:1493` |
| `bots skill` | `skill propose` drafts a skill from one finished run | Refused | `.skilled/bin/bots.cjs:1632` |
| `bots chat` | Sends a message to a bot, where each message is one run, and lists, searches, resets, deletes and prunes conversations | A send, a reset, a delete, a prune and a rename are refused. `--transcript`, `--list` and `--search` are reads and stay open | `.skilled/bin/bots.cjs:1776` |
| `bots remember` | Adds, lists or forgets a memory fact | A write is refused. `--list` stays open | `.skilled/bin/bots.cjs:2271` |
| `bots channel` | Sets one channel up, links a chat, writes the roster, sends, drains and listens | Every form is refused except `channel list` and `channel roster list`. Setup is refused in every form before parsing, `--check` included | `.skilled/bin/bots.cjs:3535` |
| `bots secret` | Sets, lists or forgets a vault secret | `set` and `forget` are refused. `list` stays open | `.skilled/bin/bots.cjs:3869` |
| `bots status` | Shows installed bots, last runs, deliveries and open items | `--rebuild` and `--unregister` are refused. The reads stay open | `.skilled/bin/bots.cjs:4490` |
| `bots inbox` | Lists needs-you items | Open, a read | `.skilled/bin/bots.cjs:4225` |
| `bots inbox --json --with` | Answers the screen's refresh: the inbox and the named reads from one process | Open, a read | `.skilled/bin/bots.cjs:4444` |
| `bots activity` | Groups what every bot is doing. `--explain <bot>` prints that bot's rows with their `reason` and `detail` | Open, a read | `.skilled/bin/bots.cjs:4621` |
| `bots routines` | Lists every bot with a routine block | Open, a read | `.skilled/bin/bots.cjs:3447` |
| `bots show` | Prints one bot's timeline. `--follow [--run <run-id>] [--after <seq>] [--jsonl]` prints the steps of one run as they are written, from the run's `events.jsonl`: the run in flight, else the newest one, until its `end` | The timeline is open, a read. `--follow` is refused | `.skilled/bin/bots.cjs:4505` |
| `bots runs` | Lists every run record newest first with its bot, exit, duration and cost. `bots runs show <run-id> [--json] [--all]` prints one run's exit, delivery, kept worktree with its diff stat and its answer, read back from the redacted log and checked again for stored secrets. It looks in the checkout's identity unless `--all` | Open for `runs`; `runs show` refused `child-read-refused` | `.skilled/bin/bots.cjs:4674`, `.skilled/bin/bots.cjs:4716` |
| `bots stop` | Asks the bot's live run to end: writes `<lease>.stop.json`, which the run's control timer reads, and waits up to 20 seconds for the run to close. The line it prints reads the run's record, so a run that ended on another reason says `ended <reason> before the stop`. First it ends the group of any leftover child, a dead run's executor child that still works (`stopLeftoverChildren`), and prints `leftover child pid <pid> of run <run id> ended`, or `did not end` with exit 1 when the group survives SIGKILL. Exits 4 with `no-live-run` when nothing runs and no leftover child works | Refused | `.skilled/bin/bots.cjs:4781` |
| `bots ui` | Starts the terminal app | Open. The screen's own writes return through the CLI and are refused there | `.skilled/bin/bots.cjs:5159` |

The `secret`, `runs`, `setup`, `ui` and `intake` verbs are CLI or screen only: no `/bots:*` route runs them, so a request for one is answered with the CLI command rather than routed.

Three facts hold for every verb:

- **One environment decides the state root.** Every verb except `bots schedule` resolves the identity and the state root under the environment launchd gives the job, never the shell's, so a switch written from a shell is the switch the job reads (`.skilled/bin/bots.cjs:5729`, `runtime/lib/installer.ts:1243`). A run still executes under the shell's environment.
- **The runtime loads on demand.** `loadRuntimeOnce` registers `tsx` and imports seventeen modules (`.skilled/bin/bots.cjs:1222`). The seven read verbs, `status`, `activity`, `runs`, `routines`, `inbox`, `list` and `show`, load three modules through `loadLight` instead, four for `inbox` and `list`, five for `show` (`.skilled/bin/bots.cjs:1269`, `.skilled/bin/bots.cjs:1262`). The `--with` form of `inbox` loads the same light set and never the runner. A verb that needs another module imports it alone through `runtimeModule` (`.skilled/bin/bots.cjs:1207`).
- **Eight exit codes.** 0 completed, 1 run failure, 2 usage, 3 recursion guard, 4 refused before dispatch, 5 awaiting decision, 6 a chat message saved and waiting for a free bot, 70 an internal error (`.skilled/bin/bots.cjs:332`, `runtime/lib/run-context.ts:39`).

**Verb and form changes.** A row tagged built is in the code today. `bots runs` and `bots workflow check` are `VERB_SPECS` keys, and `bots setup channel` parses as a sub of the `channel` verb, so with the `intake`, `grants`, `setup` and `stop` keys the CLI has 30 verbs (`.skilled/bin/bots.cjs:455`).

| Form | What it adds | Inside a bot run | Tag |
|---|---|---|---|
| `bots setup [--check [--json]] [--remove]` | First-run setup of a repository: dependencies, state, a first bot, the drain job and a channel | Refused in every form | `[built: first-run-setup]` (`.skilled/bin/bots.cjs:3601`) |
| `bots setup channel <channel> [--check [--json]] [--remove] [--secret <name>] [--as <name>] [--tunnel quick\|named\|own] [--hostname <host>]` | Guided setup of one channel: the step sheet, the secret, the config, the provider probe, the first roster owner, the jobs and the link. `--check` reads local state only and `--remove` reverses what setup itself did | Refused in every form, `--check` included, before the arguments are parsed | `[built: channel-setup]` |
| `bots runs` | Lists run records, newest first, with bot, exit, duration and cost | Open, a read | `[built: record-provenance]` |
| `bots workflow check` | Checks the workflow files with the definition checker and prints only their lines | Open, a read | `[built: declared-workflows]` |
| `bots workflow approve <workflow-id>` | Stores the sha256 of the workflow file an operator approved, under the state root | Refused | `[built: declared-chain]` |
| `bots intake listen <provider>` | Runs the loopback listener that turns a provider event into one queued request, for clickup, github and linear, on `127.0.0.1` with `GET /healthz` | Refused in every form, before the arguments are parsed | `[built: event-intake]` |
| `bots grants list`, `bots grants revoke <grant-id>`, `bots answer --scope always --expires <hours>` | A standing permission for one bot and the one command or place that was shown, with an expiry | Refused. `bots grants` is refused in every form, the list included, before the arguments are parsed (`.skilled/bin/bots.cjs:3305`, `.skilled/bin/bots.cjs:5580`) | `[built: grants-and-skills]` |
| `bots schedule install intake:<provider> [--port <n>] [--team <id>]` | Installs a kept-alive job for one provider's intake listener on the port `--port` names, else the port its record holds, else 47800. With `--team` a clickup job also polls that team on each bot's poll start `[built: trigger-extensions]` | Refused | `[built: event-intake]` |
| `bots chat <id> --list --json` | Lists a bot's conversations for the screen's command menu | Open, a read | `[built: screen-commands]` |

**The two-stage start.** `bots setup` is dispatched before the runtime loads, the way `bots ui` is (`.skilled/bin/bots.cjs:5627`). Stage one is `scripts/setup-bootstrap.cjs`, a script with no dependency that checks the Node range, `npm` on `PATH` and `tsx` in both runtime roots, then installs both after a yes (`scripts/setup-bootstrap.cjs:405`, `scripts/setup-bootstrap.cjs:372`). Stage two loads the runtime and runs the shared setup engine (`.skilled/bin/bots.cjs:3638`, `runtime/lib/first-run-setup.ts:1353`) `[built: first-run-setup]`.

**Output changes the cli clarity phase built.** A refusal under `--json` is one JSON object on stderr with `version`, `reason`, `class` and `detail`, where the class comes from the runner's `REFUSAL_CAUSES`. A failed read prints `bots: read failed: <what>` and never the empty line, and each empty `routines`, `inbox`, `status` and `channel list` prints one teaching line. `bots/config.json` takes a `skilledTree` key that the CLI reads after the `--skilled-tree` flag `[built: cli-clarity]`.

---

## 2. PACKAGE TOPOLOGY

```text
.skilled/
├── bin/bots.cjs                      # The CLI. Every caller enters here
├── commands/bots/                    # Four slash commands and their workflow assets
├── commands/doctor/bots.md           # /doctor:bots, the read-only definition check
├── scripts/git-hooks/post-commit     # The opt-in commit trigger
└── skills/system-skilled-bots/
    ├── SKILL.md, ROUTER.md           # Hub contract and routing
    ├── mode-registry.json            # The four modes, their commands and tool limits
    ├── hub-router.json               # Router signals, vocabulary and the tie-break
    ├── leaf-manifest.json            # Generated list of every mode's leaves
    ├── skilled-bot-creation/         # Mode folder: write or edit a BOT.md
    ├── skilled-bot-execution/        # Mode folder: run, queue, drain, answer, chat
    ├── skilled-bot-scheduling/       # Mode folder: launchd jobs and stop switches
    ├── skilled-bot-status/           # Mode folder: status, inbox, activity, screen
    ├── assets/                       # bot-template.txt and the architecture map
    ├── scripts/bot-check.cjs         # The definition checker
    ├── scripts/factory.cjs           # The front door of the software factory
    └── runtime/
        ├── factory/                  # The software factory, see section 4
        ├── lib/                      # 103 flat TypeScript modules, no build step
        ├── tests/                    # Vitest suites, one per module and per CLI leg
        ├── package.json              # Its own dependency root: tsx, yaml, better-sqlite3
        └── bots-tui/                 # The terminal app crate, binary bots-ui
            ├── src/cli/              # The only module that runs the bots CLI
            ├── src/screens/          # Drawing: the bands and the pane bodies
            └── src/components/       # Drawing: one file per visual part, from the header to the panels
```

Allowed dependency direction:

- `.skilled/bin/bots.cjs ──▶ runtime/lib/` through a `tsx` import (`.skilled/bin/bots.cjs:1207`).
- `scripts/bot-check.cjs ──▶ runtime/lib/` for seventeen modules, so the checker and the runtime read a definition the same way (`scripts/bot-check.cjs:142`).
- `runtime/lib/ ──▶ system-deep-loop/runtime/` for atomic file writes, the loop lock, the executor config, the audited executor command and the append gateway (`runtime/lib/runner.ts:49`, `runtime/lib/dispatch.ts:24`, `runtime/lib/result-ledger.ts:35`).
- `runtime/lib/repo-config.ts ──▶ sk-code` for the shared repository identity resolver (`runtime/lib/repo-config.ts:159`).
- `runtime/lib/isolation.ts ──▶ sk-git` for the worktree numbering script (`runtime/lib/isolation.ts:47`).
- `runtime/factory/ ──▶ runtime/lib/`, never the other way. Where the installer needs a factory value it runs `scripts/factory.cjs check` as a program.
- `.skilled/skills/system-skilled-bots/runtime/bots-tui/ ──▶ .skilled/bin/bots.cjs` as a child process only. The crate imports no runtime code (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/cli/argv.rs:42`).
- The hub files and the mode folders import no code. A mode names CLI commands for an operator or an AI session to run.

Nothing in `runtime/lib/` imports the CLI or the crate.

### Runtime library modules

The library is flat: every module sits in `runtime/lib/` and imports a sibling by file name. The group tables below list 66 of its 103 files, and the table of modules a tagged change adds names nine more. `event-adapters.ts` shares the `event-intake.ts` row in that table, and `ui-window.ts` appears in neither. "Calls into" and "Called by" count value imports between siblings. A type-only import is listed apart because it creates no call. The evidence column cites the module's sibling import lines, or its first export when it imports no sibling.

**Contracts and state.**

| Module | What it owns | Calls into | Called by | Evidence |
|---|---|---|---|---|
| `repo-config.ts` | Reads `bots/config.json` once for every caller and loads the shared repository identity resolver | no sibling. Outside the library: `sk-code` | `definition`, `first-run-setup`, `identity`, `installer`, `label`, `needs-you`, `request-queue`, `request-record`, `run-record`, `runner`, `status`, `status-index` | `runtime/lib/repo-config.ts:24` |
| `definition.ts` | Parses one `BOT.md` into a definition with a trigger, a runtime block, a budget and a delivery block | `repo-config`, `request-record`, `routine`, `skills`. Outside the library: `system-deep-loop` | `chain`, `conversation`, `delivery`, `event-intake`, `first-run-setup`, `installer`, `label`, `posture`, `request-queue`, `routine-state`, `runner`, `workflow` | `runtime/lib/definition.ts:20-29` |
| `identity.ts` | Resolves the `owner/name` identity: the job pin, then the config, then the shared resolver | `repo-config` | `first-run-setup`, `installer`, `plist-render`, `request-drain`, `request-queue`, `runner`, `state-root`, `status`, `status-index` | `runtime/lib/identity.ts:13-15` |
| `actor.ts` | Validates and resolves the name an answer or a run records | no sibling. Types only: `repo-config` | `answer`, `channel-link`, `installer`, `needs-you`, `plist-render`, `runner` | `runtime/lib/actor.ts:21` |
| `state-root.ts` | Names every path under the state root and the run root, so no caller joins a state path by hand | `action-kind`, `identity`. Types only: `repo-config`. Outside the library: `system-deep-loop` | `answer`, `approval`, `chain`, `channel`, `channel-approval`, `channel-link`, `channel-queue`, `channel-setup`, `conversation`, `delivery`, `event-intake`, `event-poll-clickup`, `first-run-setup`, `installer`, `memory`, `needs-you`, `plist-render`, `request-drain`, `request-queue`, `request-record`, `result-ledger`, `routine-state`, `run-record`, `runner`, `secrets`, `setup-steps`, `skill-proposal`, `skills`, `slot-accounting`, `status`, `status-index`, `switches` | `runtime/lib/state-root.ts:26-31` |
| `approval.ts` | Hashes a definition and the config, and refuses an unattended run of unapproved bytes | `state-root`. Outside the library: `system-deep-loop` | `chain`, `installer`, `runner` | `runtime/lib/approval.ts:29` |
| `action-kind.ts` | Names the kind of action a parked question asks for | no sibling. Types only: `repo-config` | `answer`, `needs-you`, `routine-state`, `run-record`, `runner`, `skill-proposal`, `state-root` | `runtime/lib/action-kind.ts:11` |
| `standing-permission.ts` | Decides whether a standing permission may be offered, given or used, lists them and opens a question again when one is taken back | `action-kind`, `approval`, `definition`, `needs-you`, `request-queue`, `run-record`, `state-root`. Types only: `repo-config` | `answer`, `bots.cjs`, `runner`. Types only: `needs-you` | `runtime/lib/standing-permission.ts` |
| `command-kinds.ts` | Reads a shown command for the kinds of action it holds and for the short list a permission may cover | no sibling. Types only: `action-kind` | `action-kind`, `channel-approval`, `needs-you`, `question-facts`, `standing-permission` | `runtime/lib/command-kinds.ts` |
| `question-kind.ts` | Decides whether a question asks for approval or for an answer | `action-kind` | `answer`, `channel-approval`, `needs-you`, `question-facts`, `standing-permission` | `runtime/lib/question-kind.ts` |
| `question-facts.ts` | Works out what a card draws beside the words of a question | `channel-approval`, `command-kinds`, `dispatch`, `fixture-candidate`, `needs-you`, `question-kind`, `run-changes`, `run-record`, `secret-matcher`, `secrets`, `skill-proposal` | `timeline`, `bots.cjs` | `runtime/lib/question-facts.ts` |
| `run-changes.ts` | Measures what a run changed in its own tree without git inside it | `run-record`, `run-steps-diff` | `answer`, `delivery`, `question-facts`, `run-history` | `runtime/lib/run-changes.ts` |
| `approval-text.ts` | Writes the one text of an approval in a chat and says whether it holds the whole action | `channel`. Types only: `action-kind` | `answer`, `channel-approval`, `delivery`, `question-facts`, `request-drain` | `runtime/lib/approval-text.ts` |
| `approval-ladder.ts` | Decides which rung made a bot ask and which scope an answer grants | no sibling. Types only: `action-kind` | `answer`, `needs-you`, `routine-state`, `runner`, `skill-proposal` | `runtime/lib/approval-ladder.ts:19` |
| `run-record.ts` | Writes and reads the one record per run that every later surface joins on | `action-kind`, `injection-scan`, `repo-config`, `state-root`. Types only: `definition`. Outside the library: `system-deep-loop` | `answer`, `channel-queue`, `delivery`, `request-drain`, `routine-state`, `runner`, `skill-proposal`, `skills`, `slot-accounting`, `status-index` | `runtime/lib/run-record.ts:17-28` |
| `switches.ts` | Sets, clears and reads the disabled, paused and completed stop files | `state-root`. Types only: `repo-config`. Outside the library: `system-deep-loop` | `event-intake`, `installer`, `routine-state`, `runner`, `status` | `runtime/lib/switches.ts:17-19` |
| `needs-you.ts` | Writes, reads and lists needs-you items and derives their state | `action-kind`, `actor`, `approval-ladder`, `channel`, `repo-config`, `request-record`, `state-root`. Types only: `request-queue`. Outside the library: `system-deep-loop` | `answer`, `channel-approval`, `channel-slack`, `delivery`, `request-drain`, `routine-state`, `runner`, `skill-proposal`, `status-index` | `runtime/lib/needs-you.ts:11-43` |
| `routine.ts` | Parses the optional routine block of a definition. Pure data | no sibling. Types only: `definition`, `repo-config` | `definition`, `event-intake`, `installer`, `runner`, `status` | `runtime/lib/routine.ts:14-15` |
| `routine-state.ts` | Keeps the per-bot routine state, records the last run and switches a bot off once it fails `fatigueThreshold` runs in a row | `action-kind`, `approval-ladder`, `definition`, `needs-you`, `run-record`, `state-root`, `switches`. Types only: `repo-config`. Outside the library: `system-deep-loop` | `answer`, `runner` | `runtime/lib/routine-state.ts:16-27` |
| `contract.ts` | Holds the payload contract number. No sibling imports it, and the CLI reads it for every `--json` payload | no sibling | no sibling | `runtime/lib/contract.ts:17` |

**Memory, skills and the vault.**

| Module | What it owns | Calls into | Called by | Evidence |
|---|---|---|---|---|
| `memory.ts` | Reads, appends and forgets entries in the two bounded memory files | `state-root`. Types only: `repo-config` | `answer`, `conversation`, `runner`, `skills` | `runtime/lib/memory.ts:16-71` |
| `skills.ts` | Loads the skill bodies a definition names and pins their digests | `memory`, `run-record`, `state-root`. Types only: `repo-config` | `definition`, `installer`, `runner`, `skill-proposal` | `runtime/lib/skills.ts:24-30` |
| `skill-proposal.ts` | Drafts a skill from a finished run and raises its review item | `action-kind`, `approval-ladder`, `dispatch`, `label`, `needs-you`, `run-record`, `skills`, `state-root`. Types only: `repo-config` | `answer` | `runtime/lib/skill-proposal.ts:20-31` |
| `secrets.ts` | The vault. The only module that reads or writes a stored value | `secret-matcher`, `state-root`. Types only: `repo-config` | `channel-approval`, `channel-discord`, `channel-email`, `channel-matrix`, `channel-ntfy`, `channel-setup`, `channel-signal`, `channel-slack`, `channel-sms`, `channel-teams`, `channel-telegram`, `channel-webpush`, `channel-whatsapp`, `dispatch`, `event-intake`, `event-poll-clickup`, `first-run-setup`, `github-app`, `pull-request`, `question-facts`, `readiness`, `runner`, `sandbox-daytona`, `sandbox-e2b`, `skill-proposal` | `runtime/lib/secrets.ts:19-44` |
| `secret-matcher.ts` | Finds many secret values in a text in one pass | no sibling | `dispatch`, `hold-back`, `question-facts`, `runner`, `run-steps`, `secrets`, `skill-proposal` | `runtime/lib/secret-matcher.ts:27` |

**Schedule.**

| Module | What it owns | Calls into | Called by | Evidence |
|---|---|---|---|---|
| `cron-translator.ts` | The only cron reader. Turns a cron string into launchd calendar entries | `slot-lister`. Types only: `repo-config` | `event-intake`, `event-poll-clickup`, `installer`, `slot-accounting`, `status` | `runtime/lib/cron-translator.ts:13-15` |
| `slot-lister.ts` | Lists the wall-clock slots a set of calendar entries covers | no sibling. Types only: `cron-translator`, `repo-config` | `cron-translator`, `event-poll-clickup`, `slot-accounting`, `status` | `runtime/lib/slot-lister.ts:17-18` |
| `slot-accounting.ts` | Names the slot a scheduled fire stood for and the slots it replaced | `cron-translator`, `run-record`, `slot-lister`, `state-root`. Types only: `definition`, `repo-config`. Outside the library: `system-deep-loop` | `event-intake`, `installer`, `runner` | `runtime/lib/slot-accounting.ts:21-33` |

**Runner and dispatch.**

| Module | What it owns | Calls into | Called by | Evidence |
|---|---|---|---|---|
| `runner.ts` | Runs one bot once in a fixed order and writes its record | `action-kind`, `actor`, `approval`, `approval-ladder`, `apps`, `conversation`, `definition`, `delivery`, `dispatch`, `identity`, `isolation`, `label`, `memory`, `needs-you`, `plist-render`, `posture`, `repo-config`, `request-queue`, `request-record`, `result-ledger`, `routine`, `routine-state`, `run-context`, `run-control`, `run-record`, `secret-matcher`, `secrets`, `skills`, `slot-accounting`, `state-root`, `switches`, `tool-result-scan`. Types only: `injection-scan`. Outside the library: `system-deep-loop` | `request-drain` | `runtime/lib/runner.ts:35-161` |
| `run-context.ts` | Names the exit codes, the refusal causes and the bot context, so a verb that only reads loads them without the runner | `identity`, `repo-config`, `state-root`. Types only: `repo-config`, `run-record`. Outside the library: `system-deep-loop` | `runner` | `runtime/lib/run-context.ts:17-24` |
| `run-control.ts` | Writes and reads a live run's stop request, lists the live runs from their lease side files and reads a run's progress from its stdout log | `run-record`, `state-root`. Types only: `activity`, `repo-config`. Outside the library: `system-deep-loop` | `bots.cjs`, `runner`, `status` | `runtime/lib/run-control.ts` |
| `run-steps.ts` | Turns one raw line of a Codex, Claude Code, OpenCode, Pi or Vibe log into clean, numbered and cut step records, and holds the arguments that make each runtime print them. It reads no file | `hold-back`, `live-lines`, `secret-matcher`, `step-text`. Types only: `run-record` | `dispatch`, `run-control`, `run-steps-recorder`, `sandbox`. Types only: `run-follow` | `runtime/lib/run-steps.ts` |
| `hold-back.ts` | Says how much of a growing text may be shown before it could show a stored secret | `secret-matcher`, `step-text` | `run-steps` | `runtime/lib/hold-back.ts` |
| `step-text.ts` | What a terminal shows of a printed text, and the views a secret may be hidden in | no sibling | `hold-back`, `run-steps` | `runtime/lib/step-text.ts` |
| `live-lines.ts` | Counts the output lines that hold only a piece or a repeat of a message, and takes them out of a finished log | no sibling | `run-steps`, `runner` | `runtime/lib/live-lines.ts` |
| `run-steps-recorder.ts` | The worker thread that reads a live run's stdout log and writes `events.jsonl`, and the closing records of that file | `run-steps`, `run-steps-diff` | `runner` | `runtime/lib/run-steps-recorder.ts` |
| `dispatch.ts` | Builds the child prompt and environment and starts the one headless child | `request-record`, `secret-matcher`, `secrets`. Types only: `repo-config`, `run-record`. Outside the library: `system-deep-loop` | `answer`, `conversation`, `delivery`, `posture`, `runner`, `skill-proposal` | `runtime/lib/dispatch.ts:36-57` |
| `posture.ts` | Refuses an isolation and sandbox pair the executor kind cannot honor | `definition`, `dispatch`. Types only: `repo-config`, `run-record`. Outside the library: `system-deep-loop` | `installer`, `runner` | `runtime/lib/posture.ts:14-28` |
| `apps.ts` | Filters the connector config a run may reach | no sibling. Types only: `repo-config` | `runner` | `runtime/lib/apps.ts:19` |
| `isolation.ts` | Gives a worktree bot its own tree through the sk-git numbering script | no sibling. Types only: `repo-config` | `runner` | `runtime/lib/isolation.ts:40` |
| `result-ledger.ts` | Writes the one result event of a run through the deep-loop append gateway | `state-root`. Types only: `repo-config`. Outside the library: `system-deep-loop` | `runner` | `runtime/lib/result-ledger.ts:36-43` |
| `delivery.ts` | Tells the declared targets what a run did, at most once | `channel-queue`, `definition`, `dispatch`, `needs-you`, `run-record`, `state-root`. Types only: `repo-config`. Outside the library: `system-deep-loop` | `runner` | `runtime/lib/delivery.ts:33-55` |

**Request pipeline.**

| Module | What it owns | Calls into | Called by | Evidence |
|---|---|---|---|---|
| `request-record.ts` | Builds and validates a run or resume request and its idempotency key | `injection-scan`, `repo-config`, `state-root` | `answer`, `definition`, `dispatch`, `event-intake`, `needs-you`, `request-drain`, `request-queue`, `status` | `runtime/lib/request-record.ts:27-29` |
| `tool-result-scan.ts` | Reads the redacted `claude-stream-json` child stream after the run, pairs each `tool_result` with its earlier `tool_use` and scans the text of `WebFetch`, `WebSearch` and `mcp__` fetch tools only | `injection-scan`. Types only: `run-record` | `runner` | `runtime/lib/tool-result-scan.ts:114` |
| `request-queue.ts` | The file queue. Every state change is one rename between sibling folders | `definition`, `identity`, `repo-config`, `request-record`, `run-record`, `state-root` | `answer`, `channel-signal`, `channel-slack`, `channel-telegram`, `channel-terminal`, `channel-whatsapp`, `event-intake`, `event-poll-clickup`, `installer`, `request-drain`, `runner`, `status`, `status-index` | `runtime/lib/request-queue.ts:33-37` |
| `request-drain.ts` | Claims each queued request, hands it to the runner and routes the outcome | `chain`, `conversation`, `identity`, `needs-you`, `request-queue`, `request-record`, `run-record`, `runner`, `state-root`. Types only: `repo-config` | `installer` | `runtime/lib/request-drain.ts:42-71` |
| `answer.ts` | Records an answer on an item and queues the one resume request | `action-kind`, `actor`, `approval-ladder`, `channel-link`, `dispatch`, `memory`, `needs-you`, `request-queue`, `request-record`, `routine-state`, `run-record`, `skill-proposal`, `state-root`. Types only: `repo-config` | `channel-signal`, `channel-slack`, `channel-telegram`, `channel-terminal`, `channel-whatsapp` | `runtime/lib/answer.ts:40-65` |
| `conversation.ts` | The append-only conversation file and the chat prompt block | `definition`, `dispatch`, `memory`, `state-root`. Types only: `repo-config` | `channel-signal`, `channel-slack`, `channel-telegram`, `channel-terminal`, `channel-whatsapp`, `request-drain` | `runtime/lib/conversation.ts:16-28` |

**Channels.**

| Module | What it owns | Calls into | Called by | Evidence |
|---|---|---|---|---|
| `channel.ts` | The adapter contract of every transport, the channel config, the locks, the seen records and the listen lease | `channel-format`, `state-root` | `answer`, `approval-text`, `channel-approval`, `channel-discord`, `channel-email`, `channel-format`, `channel-imessage`, `channel-link`, `channel-matrix`, `channel-ntfy`, `channel-queue`, `channel-setup`, `channel-signal`, `channel-slack`, `channel-sms`, `channel-teams`, `channel-telegram`, `channel-terminal`, `channel-webpush`, `channel-whatsapp`, `conversation`, `delivery`, `first-run-setup`, `label`, `needs-you`, `readiness`, `setup-steps`, `status` | `runtime/lib/channel.ts:16` |
| `channel-link.ts` | The link records and the roster of who may answer from a chat | `actor`, `channel`, `state-root`. Types only: `repo-config` | `answer`, `channel-approval`, `channel-discord`, `channel-email`, `channel-imessage`, `channel-matrix`, `channel-ntfy`, `channel-setup`, `channel-signal`, `channel-slack`, `channel-sms`, `channel-teams`, `channel-telegram`, `channel-webpush`, `channel-whatsapp`, `delivery`, `dispatch`, `readiness` | `runtime/lib/channel-link.ts:18-23` |
| `channel-approval.ts` | The file-backed index of every prompt a chat holds | `action-kind`, `approval-text`, `channel`, `channel-link`, `channel-queue`, `command-kinds`, `conversation`, `needs-you`, `question-kind`, `run-record`, `secrets`, `state-root` | `answer`, `channel-discord`, `channel-email`, `channel-imessage`, `channel-matrix`, `channel-ntfy`, `channel-signal`, `channel-slack`, `channel-sms`, `channel-teams`, `channel-telegram`, `channel-terminal`, `channel-webpush`, `channel-whatsapp`, `delivery`, `question-facts`, `readiness`, `request-drain` | `runtime/lib/channel-approval.ts:27-48` |
| `channel-queue.ts` | The durable outbound send queue and its drain | `channel`, `channel-errors`, `channel-format`, `conversation`, `needs-you`, `repo-config`, `run-record`, `state-root` | `channel-approval`, `channel-discord`, `channel-email`, `channel-imessage`, `channel-matrix`, `channel-ntfy`, `channel-signal`, `channel-slack`, `channel-sms`, `channel-teams`, `channel-telegram`, `channel-webpush`, `channel-whatsapp`, `delivery`, `readiness` | `runtime/lib/channel-queue.ts:23-37` |
| `channel-terminal.ts` | The terminal transport: a stdin line answers a prompt or sends a chat message | `answer`, `channel`, `channel-approval`, `conversation`, `request-queue` | channel-setup | `runtime/lib/channel-terminal.ts:182` |
| `channel-telegram.ts` | The Telegram transport: long polling, no public URL | `answer`, `channel`, `channel-approval`, `channel-errors`, `channel-format`, `channel-link`, `channel-queue`, `conversation`, `listener-backoff`, `needs-you`, `request-queue`, `secrets` | channel-setup | `runtime/lib/channel-telegram.ts:356` |
| `channel-slack.ts` | The Slack transport: Socket Mode over one outbound socket | `answer`, `channel`, `channel-approval`, `channel-errors`, `channel-format`, `channel-link`, `channel-queue`, `conversation`, `listener-backoff`, `needs-you`, `request-queue`, `secrets`, `state-root` | channel-setup | `runtime/lib/channel-slack.ts:435` |
| `channel-signal.ts` | The Signal transport: a local signal-cli daemon on loopback | `answer`, `channel`, `channel-approval`, `channel-errors`, `channel-link`, `channel-queue`, `conversation`, `listener-backoff`, `request-queue`, `secrets` | channel-setup | `runtime/lib/channel-signal.ts:195` |
| `channel-whatsapp.ts` | The WhatsApp transport: a webhook listener bound to loopback | `answer`, `channel`, `channel-approval`, `channel-errors`, `channel-link`, `channel-queue`, `conversation`, `plist-render`, `request-queue`, `secrets` | channel-setup | `runtime/lib/channel-whatsapp.ts:312` |
| `channel-ntfy.ts` | The ntfy transport: one notice post to a topic, plus the reply-topic stream for answers | `answer`, `channel`, `channel-approval`, `channel-errors`, `channel-link`, `channel-queue`, `needs-you`, `secrets`, `state-root` | channel-setup | `runtime/lib/channel-ntfy.ts:475` |
| `channel-discord.ts` | The Discord transport: the Gateway over one outbound socket, with buttons and in-place edits | `answer`, `channel`, `channel-approval`, `channel-errors`, `channel-link`, `channel-queue`, `conversation`, `listener-backoff`, `needs-you`, `request-queue`, `secrets`, `state-root` | channel-setup | `runtime/lib/channel-discord.ts:463` |
| `channel-teams.ts` | The Microsoft Teams transport: a loopback webhook listener and Adaptive Card prompts | `answer`, `channel`, `channel-approval`, `channel-errors`, `channel-link`, `channel-queue`, `conversation`, `plist-render`, `request-queue`, `secrets`, `state-root` | channel-setup | `runtime/lib/channel-teams.ts:565` |
| `channel-webpush.ts` | The web push transport: encrypted pushes and the page server that answers prompts | `answer`, `channel`, `channel-approval`, `channel-errors`, `channel-link`, `channel-queue`, `needs-you`, `plist-render`, `secrets`, `state-root`, `webpush-crypto` | channel-setup | `runtime/lib/channel-webpush.ts:522` |
| `channel-imessage.ts` | The iMessage transport: a read-only Messages database poll and osascript posts on a Mac | `answer`, `channel`, `channel-approval`, `channel-errors`, `channel-link`, `channel-queue`, `conversation`, `state-root` | channel-setup | `runtime/lib/channel-imessage.ts:639` |
| `channel-sms.ts` | The SMS transport through Twilio: a signed webhook listener and numbered answers | `answer`, `channel`, `channel-approval`, `channel-errors`, `channel-link`, `channel-queue`, `plist-render`, `secrets`, `state-root` | channel-setup | `runtime/lib/channel-sms.ts:360` |
| `channel-email.ts` | The email transport: IMAP IDLE inbound and SMTP outbound through an injected mail client | `answer`, `channel`, `channel-approval`, `channel-errors`, `channel-link`, `channel-queue`, `listener-backoff`, `secrets`, `state-root` | channel-setup | `runtime/lib/channel-email.ts:925` |
| `channel-matrix.ts` | The Matrix transport: a sync long poll over the client-server API, with in-place edits | `answer`, `channel`, `channel-approval`, `channel-errors`, `channel-link`, `channel-queue`, `channel-telegram`, `conversation`, `listener-backoff`, `needs-you`, `request-queue`, `secrets`, `state-root` | channel-setup | `runtime/lib/channel-matrix.ts:732` |

**launchd installer.**

| Module | What it owns | Calls into | Called by | Evidence |
|---|---|---|---|---|
| `installer.ts` | The only module that writes a job file or calls `launchctl`, and on Linux `systemctl --user` through its seams | `actor`, `approval`, `chain`, `cron-translator`, `definition`, `event-intake`, `event-poll-clickup`, `host-tools`, `identity`, `label`, `plist-render`, `posture`, `repo-config`, `routine`, `skills`, `slot-accounting`, `state-root`, `switches`, `systemd-seams`. Types only: `request-drain`. Outside the library: `system-deep-loop` | `channel-setup`, `first-run-setup`, `launchctl-print`, `status` | `runtime/lib/installer.ts:54-214` |
| `plist-render.ts` | Renders a job file as text with absolute paths and pinned values | `actor`, `identity`, `state-root`. Types only: `cron-translator`, `repo-config` | `channel-setup`, `channel-whatsapp`, `installer`, `runner` | `runtime/lib/plist-render.ts:28-33` |
| `label.ts` | Builds and parses job labels and holds the reserved bot ids | `channel`, `definition`, `event-adapters`, `repo-config` | `installer`, `runner`, `skill-proposal`, `status` | `runtime/lib/label.ts:16-25` |
| `launchctl-print.ts` | Reads three fields from `launchctl print` and answers unknown for the rest | `installer` | `status` | `runtime/lib/launchctl-print.ts:16-18` |

**Setup.**

| Module | What it owns | Calls into | Called by | Evidence |
|---|---|---|---|---|
| `channel-setup.ts` | One step table per channel, and the setup, check, plan and remove verbs around it | `channel`, `channel-discord`, `channel-email`, `channel-imessage`, `channel-link`, `channel-matrix`, `channel-ntfy`, `channel-signal`, `channel-slack`, `channel-sms`, `channel-teams`, `channel-telegram`, `channel-webpush`, `channel-whatsapp`, `host-tools`, `installer`, `plist-render`, `secrets`, `setup-steps`, `state-root`, `webpush-crypto`. Types only: `repo-config` | `first-run-setup`. Outside the library: the CLI's `channel setup` form | `runtime/lib/channel-setup.ts:17-66` |
| `setup-steps.ts` | The setup engine: the step runner, the setup record and the test seams | `channel`, `state-root`. Types only: `repo-config` | `channel-setup`, `first-run-setup` | `runtime/lib/setup-steps.ts:16-19` |
| `host-tools.ts` | The table of outside tools and the brew install and uninstall plan for each | no sibling | `channel-setup`, `first-run-setup`, `installer` | `runtime/lib/host-tools.ts:36` |

**Status and reads.**

| Module | What it owns | Calls into | Called by | Evidence |
|---|---|---|---|---|
| `status-index.ts` | The derived SQLite index built from run records and items | `identity`, `needs-you`, `repo-config`, `run-record`, `state-root` | `run-history`, `status` | `runtime/lib/status-index.ts:26-50` |
| `status.ts` | Joins the index, the install records and `launchctl print` into the status and activity reports | `activity`, `channel`, `conversation`, `cron-translator`, `definition`, `event-poll-clickup`, `identity`, `installer`, `label`, `launchctl-print`, `repo-config`, `request-queue`, `request-record`, `routine`, `run-control`, `slot-lister`, `state-root`, `status-index`, `switches`. Types only: `runner`. Outside the library: `system-deep-loop` | no sibling | `runtime/lib/status.ts:23-74` |
| `activity.ts` | Groups runs, items, leases, requests and fires into the activity payload. Reads no file | no sibling. Types only: `status-index` | `status` | `runtime/lib/activity.ts:20` |
| `run-history.ts` | Reads every run record under the state root, newest first, and names one that does not read. The CLI's `bots runs` verb reads it | `state-root`, `status-index`. Types only: `run-record` | no sibling | `runtime/lib/run-history.ts:17-27` |
| `run-follow.ts` | Follows one run's `events.jsonl` and prints its lines or readable rows until `end`, a gone runner or a stopped reader. It refuses a link and a newer version | no sibling. Types only: `run-steps` | `bots.cjs` | `runtime/lib/run-follow.ts` |
| `better-sqlite3.d.ts` | Ambient types for the part of `better-sqlite3` the index calls | no sibling | no sibling | `runtime/lib/better-sqlite3.d.ts:12` |

**What the CLI loads.** `loadRuntimeOnce` imports `runner`, `switches`, `needs-you`, `request-queue`, `request-drain`, `answer`, `installer`, `memory`, `actor`, `dispatch`, `repo-config`, `state-root`, `identity`, `secrets`, `skill-proposal`, `fixture-candidate` and `conversation` (`.skilled/bin/bots.cjs:1222`). The seven read verbs load `run-context`, `repo-config` and `installer` in its place, `inbox` and `list` add `needs-you`, and `show` adds `needs-you` and `conversation` (`.skilled/bin/bots.cjs:1257`). `bots show --follow` also loads `run-control`, `run-history`, `identity` and `run-follow`. It loads no runner and opens no secret store. The channel group adds `channel`, `channel-link`, `channel-queue` and `channel-approval` (`.skilled/bin/bots.cjs:2445`). Each transport module loads only when its channel is named (`.skilled/bin/bots.cjs:2768`). The read verbs add `status`, `activity`, `definition`, `routine`, `routine-state`, `slot-accounting`, `run-history` and `contract` (`.skilled/bin/bots.cjs:4502`, `.skilled/bin/bots.cjs:4629`, `.skilled/bin/bots.cjs:4858`). `bots schedule preview` adds `definition`, `cron-translator` and `routine` (`.skilled/bin/bots.cjs:4178`). `bots setup channel` adds `channel-setup` and `setup-steps` (`.skilled/bin/bots.cjs:3447`). `bots setup` adds `first-run-setup` beside those two (`.skilled/bin/bots.cjs:3638`). `bots intake listen` adds `event-intake`, and `event-poll-clickup` when it polls (`.skilled/bin/bots.cjs:3761`, `.skilled/bin/bots.cjs:3778`). The terminal channel adds `run-record` and `delivery` (`.skilled/bin/bots.cjs:3003`).

**Modules a tagged change adds.** A row tagged built is in the code today.

| File | What it owns | Called by | Tag |
|---|---|---|---|
| `runtime/lib/first-run-setup.ts` | The first-run step table | The CLI's `setup` verb | `[built: first-run-setup]` |
| `scripts/setup-bootstrap.cjs` | Stage one of the two-stage start | The CLI's `setup` verb, before the runtime loads | `[built: first-run-setup]` |
| `runtime/lib/workflow.ts` | Reads a workflow file and owns its shape | `chain.ts`, `bots workflow check`, `scripts/bot-check.cjs` | `[built: declared-workflows]` |
| `runtime/lib/chain.ts` | Reads a workflow file once with its sha256, keeps each chain run's progress under a lock and plans the steps whose needs are complete. It holds no enqueue call | `request-drain.ts`, `installer.ts`, `scripts/bot-check.cjs` | `[built: declared-chain]` |
| `runtime/lib/event-intake.ts` and `runtime/lib/event-adapters.ts` | The loopback event listener and one adapter row per provider | `bots intake listen`, `installer.ts` and `event-poll-clickup.ts` load `event-intake.ts`. `event-intake.ts` and `label.ts` load `event-adapters.ts` | `[built: event-intake]` |
| `runtime/lib/event-poll-clickup.ts` | The ClickUp poll fetcher and the poll schedule the intake job runs | `bots intake listen clickup --team <id>`, `installer.ts`, `status.ts` | `[built: trigger-extensions]` |
| `runtime/lib/run-history.ts` | Reads run records for the run list | `bots runs` | `[built: record-provenance]` |
| `runtime/lib/injection-scan.ts` | Names the injection rules a request's text trips, audit only (`runtime/lib/injection-scan.ts:85`) | `request-record.ts`, `run-record.ts` | `[built: other-recommendations]` |
| `runtime/lib/tool-result-scan.ts` | Scans web and fetch tool results in the redacted Claude Code stream after the run and records `contentScan` (`runtime/lib/tool-result-scan.ts:114`) | `runner.ts` | `[built: tool-result-scan]` |
| `runtime/lib/systemd-render.ts` | Reads a rendered job file without plutil and renders it into systemd user units (`runtime/lib/systemd-render.ts:135`, `runtime/lib/systemd-render.ts:207`) | `systemd-seams.ts` | `[built: other-recommendations]` |
| `runtime/lib/systemd-seams.ts` | Answers the installer's launchctl and plutil seam through `systemctl --user` on Linux (`runtime/lib/systemd-seams.ts:90`) | `installer.ts` | `[built: other-recommendations]` |
| `scripts/bots-ui-release.cjs` | Writes and checks the prebuilt screen's release manifest, and downloads a verified binary (`scripts/bots-ui-release.cjs:78`, `scripts/bots-ui-release.cjs:186`) | The `Bots UI Release` workflow, `bots ui --download` | `[built: other-recommendations]` |
| `scripts/capability-report.cjs` | Joins the feature catalog's test listings to vitest and cargo results, one row per feature (`scripts/capability-report.cjs:116`) | An operator or CI, by hand | `[built: other-recommendations]` |

**Files the channel setup added.** `assets/channels/` holds one step sheet per channel and the Slack app manifest. A setup run prints the sheet's manual steps before it starts work, and the Slack sheet's manifest becomes a prefilled app link (`runtime/lib/channel-setup.ts:1351`, `runtime/lib/channel-setup.ts:1379`) `[built: channel-setup]`.

**Calls the trust gates added.** Every transport that accepts inbound text (Telegram, Slack, Signal, WhatsApp, Discord, Teams, iMessage, SMS, Email and Matrix) calls `mayStartFromChat` first, before the address check and before its `enqueueFromCheckout(` call; ntfy and webpush have no inbound chat. It checks the channel's trust tier first, then the roster, so a chat line on a channel whose tier lacks the start verb queues nothing and gets the one-line `verbRefusedReply`, and a line from an actor the roster does not name queues nothing and gets reply `M24`, or `M17` when the host has no roster, whatever bot it names (`runtime/lib/channel-telegram.ts:677`, `runtime/lib/channel-link.ts:286`). `dispatch.ts` wraps the request text of every queued request whose source is not `answer` in a request block, the label `REQUEST_UNTRUSTED_LABEL` and the escaped text (`runtime/lib/dispatch.ts:539`). `renderEventFields` is the only path from an event field to a prompt (`runtime/lib/request-record.ts:341`) `[built: trust-gates]`.

**Files the recipe gallery added.** `assets/recipes/` holds the ready bot definitions, each a `bot.txt` definition and a `recipe.json`. `scripts/recipe-instantiate.cjs` fills one into `bots/<id>/BOT.md` or, with `--check`, runs `scripts/bot-check.cjs` on every recipe filled with its sample values. `/bots:create --recipe` copies one recipe and prints its operator commands without running them `[built: recipe-gallery]`. `first-run-setup.ts` reaches the folder through the recipe script (`runtime/lib/first-run-setup.ts:173`) `[built: first-run-setup]`.

**Calls the routine clock added.** `routine-state.ts`, `slot-accounting.ts` and `status.ts` supply the next fire, the last run and the missed slots of a routine `[built: routine-clock]`.

**Calls the channel health phase added.** `status.ts` reads each configured channel's listener health from the listen lease `channel.ts` writes, so a lease whose process is gone reads as down and one taken since boot reads as up (`runtime/lib/channel.ts:1223`, `runtime/lib/status.ts:752`) `[built: channel-health]`.

**Calls between modules.**

- `channel-setup.ts` calls `setup-steps.ts` for the run, the check and the plan, and the engine records each step in `setup.json` (`runtime/lib/channel-setup.ts:1461`, `runtime/lib/channel-setup.ts:1489`, `runtime/lib/channel-setup.ts:1522`, `runtime/lib/setup-steps.ts:375`) `[built: channel-setup]`. The step table reaches `secrets.ts`, `channel-link.ts`, `channel.ts`, each transport's `probe()`, `installer.ts`, `plist-render.ts`, `state-root.ts` and `host-tools.ts` (`runtime/lib/channel-setup.ts:17-50`, `runtime/lib/channel-setup.ts:474`) `[built: channel-setup]`. `first-run-setup.ts` calls the same engine (`runtime/lib/first-run-setup.ts:1353`) `[built: first-run-setup]`.
- `first-run-setup.ts` also reaches `scripts/bot-check.cjs` through the installer's checker seam and `assets/recipes/` through the recipe script (`runtime/lib/first-run-setup.ts:905`, `runtime/lib/first-run-setup.ts:173`) `[built: first-run-setup]`.
- `request-drain.ts` calls `chain.ts` after a completed outcome and queues each ready step itself `[built: declared-chain]`.
- `standing-permission.ts` decides whether a standing permission may answer a question. `runner.ts` asks it before a permission answers, `answer.ts` before one is given and the `inbox` read before one is offered, so a card never offers what the runner would refuse (`runtime/lib/standing-permission.ts`). `state-root.ts` owns the files, the lock and the history, and `needs-you.ts` writes the permission's answer on the item `[built: grants-and-skills]`.
- `answer.ts` calls `skill-proposal.ts` to install a confirmed draft into the bots-owned skill folder, which checks the draft with `skills.ts` and where `skills.ts` loads it (`runtime/lib/answer.ts:262`, `runtime/lib/skill-proposal.ts:26`, `runtime/lib/skill-proposal.ts:815`) `[built: grants-and-skills]`.
- `event-intake.ts` verifies a signature with the row `event-adapters.ts` supplies, builds the event key through `request-record.ts` and queues through `request-queue.ts` `[built: event-intake]`.
- `routine.ts` lists every cron start a definition schedules, `cron-translator.ts` merges them into one calendar, `installer.ts` writes that calendar into the bot's one job and `slot-accounting.ts` reads a fire against the merged slots (`runtime/lib/routine.ts:208`, `runtime/lib/cron-translator.ts:386`, `runtime/lib/installer.ts:945`, `runtime/lib/runner.ts:2014`). `definition.ts` reads a `cursor` flag (`runtime/lib/definition.ts:813`) `[built: trigger-extensions]`.
- `event-poll-clickup.ts` runs a ClickUp poll pass inside the intake job on each slot of the poll starts `event-intake.ts` lists, and hands what it found to the poll leg in `event-intake.ts`, which enqueues through `request-queue.ts` under the key the webhook leg also claims (`runtime/lib/event-poll-clickup.ts:553`, `runtime/lib/event-intake.ts:819`, `.skilled/bin/bots.cjs:3941`) `[built: trigger-extensions]`.
- `channel-whatsapp.ts` ends a WhatsApp send outside the 24-hour window before any network call, reading the chat's last inbound through `channel.ts`. `channel.ts` marks every channel whose `CAPABILITY_MATRIX` row declares edit (Telegram, Slack, Discord, Teams and Matrix) as able to edit a sent prompt, `channel-approval.ts` queues the rewrite of an answered prompt and the CLI's drain hooks queue it for an answer given on the host. `channel-queue.ts` posts a Slack run's later messages under its first one `[built: channel-messages]`.

### The state root and its records

Bot state lives outside every checkout, so a second clone of one repository shares it. The root is the `SKILLED_BOTS_STATE_ROOT` pin, else the `stateRoot` of `bots/config.json`, else `${XDG_STATE_HOME:-$HOME/.local/state}/system-skilled-bots` (`runtime/lib/state-root.ts:121`). Folders are created at mode 0700 and files at 0600 (`runtime/lib/state-root.ts:336`). No caller joins a state path by hand. `state-root.ts` names every one (`runtime/lib/state-root.ts:136`).

```text
<state root>/
├── index/status.sqlite              # Derived status index, shared by every identity
├── registered-roots                 # One file: which checkouts registered which identity
├── authority/                       # Result ledgers of the append gateway
├── memory/shared.md                 # The memory file every bot reads
└── <identity key>/                  # One folder per owner/name identity
    ├── requests/
    │   ├── tmp/  inbox/  claimed/   # A request moves by rename, never by copy
    │   ├── done/  quarantine/
    │   └── seen/                    # One marker per idempotency key
    ├── leases/                      # One run lock per bot
    ├── switches/                    # disabled, paused and completed stop files
    ├── needs-you/                   # One item per parked question or review
    ├── records/                     # One record per run
    ├── installs/                    # One install record per launchd job
    ├── approvals/<bot>.json         # The approved digest of a definition
    ├── slots/<bot>.<n>.json         # The last-fire snapshot of one schedule
    ├── routines/<bot>.json          # Routine state and the failure streak
    ├── memory/<bot>.md              # One bot's own memory file
    ├── secrets/                     # The vault index and the file store
    ├── proposals/                   # Skill drafts waiting for review
    ├── conversations/<id>.jsonl     # Append-only chat threads
    ├── receipts/<run id>/           # Dispatch receipts of one run
    ├── deliveries/                  # One claim file per send, so no notice goes twice
    ├── channels/                    # Channel config, links, prompts and send queue
    ├── operators.json               # The roster of who may answer from a chat
    ├── drain-backoff.json           # The drain job's back-off after a setup fault
    ├── agent-logs/<label>.log       # Output of each launchd job
    ├── setup.json                   # The setup record, one scope per channel, and setup.lock beside it
    └── generation.json              # A stamp the status index compares
```

A run folder is the one piece of bot state inside the Skilled tree: `.skilled/skills/.state/system-skilled-bots/<identity key>/runs/<run id>` (`runtime/lib/state-root.ts:39`, `runtime/lib/state-root.ts:1779`).

| Record | Owner | Evidence |
|---|---|---|
| `requests/` and its six folders | `request-queue.ts` | `runtime/lib/state-root.ts:57`, `runtime/lib/request-queue.ts:201` |
| `leases/<key>` | `runner.ts`, through the deep-loop loop lock | `runtime/lib/runner.ts:484` |
| `switches/` | `switches.ts` | `runtime/lib/switches.ts:59` |
| `needs-you/<id>.json` | `needs-you.ts` writes the item and owns the item lock, `<id>.lock` beside it. `answer.ts` writes the answer under that lock, and a standing grant's answer takes the same lock | `runtime/lib/needs-you.ts:557`, `runtime/lib/answer.ts:440`, `runtime/lib/needs-you.ts:913`, `runtime/lib/needs-you.ts:1144` |
| `records/<run id>.json` | `run-record.ts`, called by `runner.ts` | `runtime/lib/run-record.ts:790` |
| `installs/` | `installer.ts` | `runtime/lib/state-root.ts:1316` |
| `approvals/<bot>.json` | `approval.ts` | `runtime/lib/approval.ts:201` |
| `approvals/workflows/<workflow id>.json`, the sha256 an operator approved for one workflow file | `installer.ts` writes it through `approveWorkflow` and `state-root.ts` names and reads it | `runtime/lib/state-root.ts:496`, `runtime/lib/state-root.ts:507` |
| `chains/<workflow id>/<chain run id>.json` with its `.lock`, the steps one chain run started and completed | `chain.ts`, called by `request-drain.ts` | `runtime/lib/chain.ts:213`, `runtime/lib/chain.ts:347` |
| `slots/<bot>.<n>.json` | `slot-accounting.ts` | `runtime/lib/slot-accounting.ts:232` |
| `routines/<bot>.json` | `routine-state.ts` | `runtime/lib/routine-state.ts:103` |
| `memory/<bot>.md` and `memory/shared.md` | `memory.ts` | `runtime/lib/memory.ts:76`, `runtime/lib/state-root.ts:327` |
| `secrets/` | `secrets.ts` | `runtime/lib/secrets.ts:872` |
| `proposals/` | `skill-proposal.ts` | `runtime/lib/skill-proposal.ts:102` |
| `conversations/<id>.jsonl` | `conversation.ts` | `runtime/lib/conversation.ts:107` |
| `receipts/<run id>/` | `runner.ts`, for the dispatch receipts | `runtime/lib/state-root.ts:469` |
| `deliveries/` | `delivery.ts` | `runtime/lib/state-root.ts:479` |
| `channels/config.json`, `channels/seen/`, `channels/inbound/whatsapp/`, `channels/listen-<channel>.lease` | `channel.ts` | `runtime/lib/channel.ts:1139` |
| `channels/links.json` and `operators.json` | `channel-link.ts` | `runtime/lib/channel-link.ts:594`, `runtime/lib/channel-link.ts:321` |
| `channels/approvals.json` | `channel-approval.ts` | `runtime/lib/channel-approval.ts:653` |
| `channels/queue/` and `channels/sent/` | `channel-queue.ts` | `runtime/lib/channel-queue.ts:591` |
| `drain-backoff.json` and `agent-logs/` | `installer.ts` | `runtime/lib/state-root.ts:1440`, `runtime/lib/state-root.ts:1454` |
| `index/status.sqlite` | `status-index.ts` | `runtime/lib/status-index.ts:279` |
| `registered-roots` | `state-root.ts`, called by `installer.ts` | `runtime/lib/state-root.ts:1749` |
| `authority/` | `result-ledger.ts` | `runtime/lib/result-ledger.ts:140` |
| Run folders in the Skilled tree | `runner.ts` | `runtime/lib/state-root.ts:1828` |
| `<identity key>/setup.json` with its lock file, one scope per channel. It holds secret names and never a value | `setup-steps.ts` | `runtime/lib/state-root.ts:393`, `runtime/lib/state-root.ts:403`, `runtime/lib/setup-steps.ts:252` |

**Further records.**

| Record | Owner | Tag |
|---|---|---|
| One more scope in `setup.json` for the first run | `first-run-setup.ts` (`runtime/lib/setup-steps.ts:29`) | `[built: first-run-setup]` |
| A grant store under the state root, one owner-only `grants/<grantId>.json` per bot, kind and covered command or place | `state-root.ts` names the path and writes, reads, lists and revokes a grant and counts its uses, and `standing-permission.ts` reads it for a question (`runtime/lib/state-root.ts:594`, `runtime/lib/state-root.ts:677`) | `[built: grants-and-skills]` |
| The approved hash of a workflow file | `installer.ts` writes it through `approveWorkflow` and `state-root.ts` names the path and reads it back | `[built: declared-chain]` |
| The workflow file `bots/<workflow-id>.workflow.yaml`. It lives in the repository, beside the bots | `workflow.ts` reads it | `[built: declared-workflows]` |
| New fields on the run record for the workflow and the event key, and the surface an answer came from | `run-record.ts`, `answer.ts` | `[built: record-provenance]` |
| The last run and its outcome in `routines/<bot>.json` | `routine-state.ts` | `[built: routine-clock]` |
| A stored cursor per polling bot, one owner-only `cursors/<botId>.json`, and one ClickUp poll cursor per team under `intake-poll/`, beside `clickup-refusal.json` for the last refused pass | `state-root.ts` names the bot's file and reads and writes it, and `event-poll-clickup.ts` keeps the team's and the refusal (`runtime/lib/state-root.ts:1575`, `runtime/lib/event-poll-clickup.ts:136`) | `[built: trigger-extensions]` |
| The last inbound instant of each WhatsApp chat, under `channels/inbound/whatsapp/` | `channel-whatsapp.ts` records it through `channel.ts`, and `bots channel list` reads it | `[built: channel-messages]` |
| A prune of old markers in `requests/seen/`, for the sources that sign a timestamp, once as the listener starts and only when `retention.seenMarkerDays` is set | `request-queue.ts` | `[built: event-intake]` |

### The hub, its modes, its commands and the advisor routing

The skill is a parent hub: one advisor identity over four modes. `mode-registry.json` is the source of truth for the modes, and each row names its mode folder, its slash command and the tools the mode may use.

| Mode | Mode folder | Command | What a session may run | Evidence |
|---|---|---|---|---|
| skilled-bot-creation | `skilled-bot-creation/` | `/bots:create` | No shell at all. The mode writes a `BOT.md` and hands the check to `/doctor:bots` | `mode-registry.json:23`, `mode-registry.json:35` |
| skilled-bot-execution | `skilled-bot-execution/` | `/bots:run` | `node .skilled/bin/bots.cjs`, with no file writes | `mode-registry.json:43` |
| skilled-bot-scheduling | `skilled-bot-scheduling/` | `/bots:schedule` | `node .skilled/bin/bots.cjs`, with no file writes | `mode-registry.json:63` |
| skilled-bot-status | `skilled-bot-status/` | `/bots:status` | Only these twelve read commands: list, show, status, inbox, activity, routines, runs, grants list, channel list, remember --list, workflow check and help | `mode-registry.json:83`, `mode-registry.json:90` |

- **Routing.** A prompt reaches the hub through the skill advisor, which finds it by the metadata in `graph-metadata.json` and `description.json`. Every mode has the routing class `metadata` (`mode-registry.json:38`). Inside the hub, `ROUTER.md` and `hub-router.json` pick the mode. The compiled route is the first choice (`ROUTER.md:102`). A tie resolves in the order status, create, schedule, run, and there is no default mode (`hub-router.json:7`, `hub-router.json:5`).
- **Commands.** Each mode has one slash command in `.skilled/commands/bots/` with an `auto` and a `confirm` workflow file beside it. The advisor keeps one bridge row per command (`.skilled/skills/system-skilled-advisor/runtime/scripts/command-bridges/command-bridges.generated.json:13`).
- **Verbs without a mode.** `bots inbox` belongs to status and `bots answer` belongs to run (`SKILL.md:33`). No mode runs the vault. A secret is the operator's own terminal step (`ROUTER.md:115`).
- **Dependencies.** The hub depends on `system-deep-loop` for the dispatch runtime and names `system-skilled-doctor` as its sibling (`graph-metadata.json:10`, `graph-metadata.json:18`).

**Hub changes added later.**

- Each mode's folder and mode id share one `skilled-bot-` name: `skilled-bot-creation/`, `skilled-bot-execution/`, `skilled-bot-scheduling/` and `skilled-bot-status/`. The commands stay `/bots:create`, `/bots:run`, `/bots:schedule` and `/bots:status`, and the CLI, the runtime and the crate did not change `[built: create-mode-rename]`.
- `/bots:create` takes an optional `--recipe` that copies a ready definition, and the create aliases include recipe and trigger words, while workflow and loop phrases reach create only through the command bridge in `command-metadata.json` `[built: recipe-gallery]`.
- Setup adds no mode and no slash command. An AI session has no tty, so it can run only the check form and name the command for the operator to type (`.skilled/bin/bots.cjs:3595`) `[built: first-run-setup]`.

---

## 3. CANONICAL FLOWS

Five paths carry almost everything the system does. Each one starts outside a bot run and ends in a file under the state root.

### A request, from enqueue to a finished run

```text
 bots enqueue ───┐
 commit hook ────┼──▶ requests/tmp ──▶ seen marker ──▶ requests/inbox
 chat message ───┘     (write)         (exclusive)       (rename)
                                                            │
                               launchd watches the inbox    ▼
                                                 bots drain --scheduled
                                                            │ claim by rename
                                                            ▼
                                        requests/claimed ──▶ runBot (one run)
                                                            │
            ┌──────────────────┬──────────────────┬─────────┴────────┬──────────────────┐
            ▼                  ▼                  ▼                  ▼                  ▼
      requests/done      back to inbox      back to inbox   requests/quarantine   stop the pass
     (ran or parked)   (retry, 3 times)   (deferred, waits)  (refused or held)    (setup fault)
```

**Queue path (`bots enqueue`):** a request enters `enqueueVerb`, which calls `enqueueFromCheckout` or `enqueueCommit` (`.skilled/bin/bots.cjs:1399`, `.skilled/bin/bots.cjs:1419`). `enqueueRequest` writes the request into `tmp/`, creates its seen marker exclusively and renames it into `inbox/`, so an event sent twice is stored once (`runtime/lib/request-queue.ts:201`). A request is a `run` or a `resume` (`runtime/lib/request-record.ts:38`).

**Drain path (`bots drain`):** `drainQueue` lists the inbox once, in the order the requests were queued (`enqueuedAt`, then the name), so a chat's lines run in the order they were sent (a same-millisecond tie goes by the place of each message in the conversation file, and a conversation with an earlier request running, not yet due, or deferred, retried or claimed by another drain in this pass holds its later requests in the inbox), peeks at each entry before claiming it and skips one whose `notBefore` has not come without printing a line (`runtime/lib/request-queue.ts:800`, `runtime/lib/request-drain.ts:669`). It claims each remaining request by rename, hands it to `runBot` and routes the outcome (`runtime/lib/request-drain.ts:669`, `runtime/lib/request-queue.ts:706`). A pass that leaves a request waiting reports the count it left and exits 1, as it does for any request left in the inbox (`.skilled/bin/bots.cjs:1486`). A run that completed or parked on a question is done. A failure returns to the inbox until the bound of three, then goes to quarantine, and each retry carries a `notBefore` 30 seconds after the first failure and 60 after the second (`runtime/lib/request-queue.ts:48`, `runtime/lib/request-queue.ts:810`). A refusal is quarantined with its cause and never retried, except `lease-held` and `awaiting-resume-hold`, which send the request back with one more `deferrals` and a `notBefore` 30 seconds out. That wait doubles with each deferral and stops at 15 minutes, and the request spends no attempt while the bot is busy (`runtime/lib/request-drain.ts:159`, `runtime/lib/request-queue.ts:58`, `runtime/lib/request-queue.ts:780`). The line for that request reads `<request id> deferred` (`runtime/lib/request-drain.ts:269`). A request still busy 6 hours after it was enqueued is quarantined `wait-bound`, with its cause and its deferral count as the detail (`runtime/lib/request-queue.ts:68`, `runtime/lib/request-drain.ts:619`). A chat request defers the same way and is never retried, because a second dispatch would answer twice (`runtime/lib/request-drain.ts:844`). A setup fault stops the pass and puts the claimed request back, so a broken setup never burns the queue (`runtime/lib/request-drain.ts:864`, `runtime/lib/request-drain.ts:249`). A pass whose inbox and claimed folders are both empty returns 0 before the drain module and the runner load, and it still creates the state folders (`.skilled/bin/bots.cjs:1468`).

**Seven sources feed the queue today.** The `bots enqueue` verb, the commit hook through `bots enqueue --git-commit` and a chat message through a transport or `bots chat` (`runtime/lib/request-record.ts:47`, `runtime/lib/conversation.ts:41`). An answer adds the fourth source: one `resume` request (`runtime/lib/request-record.ts:44`). The event intake adds the fifth: one request per bot a signed clickup event matches, through the same seen marker `[built: event-intake]`. The drain adds the sixth: each ready step of an approved workflow, with the source `chain` (`runtime/lib/chain.ts:37`) `[built: declared-chain]`. The runner adds the seventh: the next run of a routine that continues until its count, with the source `continue` (`runtime/lib/runner.ts:281`).

**Chain and event starts.** After a completed run, the drain asks the chain planner which steps of an approved workflow are ready and queues each with the source `chain` `[built: declared-chain]`. A delegated run moves no chain on, because the next step needs work that is on the vendor's branch and not in the checkout. A routine may declare an event start, which renders no launchd job `[built: declared-workflows]`. The queue feeds it today for a clickup event, the only source `EVENT_SOURCES` names `[built: event-intake]`.

### One run inside the runner

`runBot` runs one bot once in a fixed order. Every stop before dispatch is a refusal with a named cause and never a run failure, so a scheduler can tell "did not start" from "broke" (`runtime/lib/runner.ts:5`, `runtime/lib/run-context.ts:51`).

```text
 runBot ──▶ approval ──▶ slot accounting ──▶ disabled and completed switches
              │
              ▼
         needs-you hold ──▶ lease ──▶ paused switch ──▶ precheck ──▶ posture
              │
              ▼
         apps ──▶ secret resolve ──▶ skills ──▶ memory ──▶ body secret check
              │
              ▼
         worktree (only for isolation: worktree) ──▶ dispatch one child
              │
              ▼
         decision marker? ──▶ yes: write a needs-you item and exit 5
              │ no
              ▼
         result event ──▶ run record ──▶ delivery ──▶ release the lease
```

| Step | What decides it | Evidence |
|---|---|---|
| Approval | An unattended run uses only a definition and a config whose hashes an operator approved | `runtime/lib/approval.ts:328` |
| Hold | An open decision item of the bot refuses the run | `runtime/lib/needs-you.ts:786` |
| Lease | The deep-loop loop lock, keyed by bot, repository and target, never by a checkout path. It records the owner's start token, so a lease whose pid now belongs to a later process reads stale at once, and a reclaimed lease closes the dead run's record only once that token proves the owner gone. It runs on a 10 minute TTL, so it reads stale after 20 minutes with no heartbeat, refreshed every 15 seconds by a timer the run owns. The refresh writes the new record to a temp file and renames it over the lease, so the lease path never reads empty while the run lives and a drain or a fire for the same bot cannot take it in between. The rename runs while the lease's heartbeat is under one and a half TTLs (15 minutes), so a run that slept through its heartbeats and wakes beside a drain still keeps its lease; a live owner's lease is reclaimable only past two TTLs, which leaves half a TTL of margin. A lease older than that is refreshed through the deep-loop claim path, which never overwrites another owner's lease but can let one in. A refresh that fails prints `bots: <bot> run <run id> lost its lease; another run of the bot may start beside it` once on stderr, and the run goes on without refreshing, because ending it mid-dispatch would lose its work. `bots activity` lists a run as working only while the lease's start token still matches its owner | `runtime/lib/runner.ts:466`, `runtime/lib/runner.ts:2013`, `runtime/lib/runner.ts:2015`, `runtime/lib/runner.ts:785`, `runtime/lib/runner.ts:198`, `runtime/lib/runner.ts:2079`, `runtime/lib/runner.ts:477` |
| Posture | An isolation and sandbox pair the executor kind cannot honor is refused | `runtime/lib/posture.ts:116` |
| Secrets | A named secret is resolved from the vault, and a secret literal in the body refuses the run | `runtime/lib/secrets.ts:1005`, `runtime/lib/dispatch.ts:505` |
| Worktree | A worktree bot gets its own tree just before dispatch | `runtime/lib/isolation.ts:607` |
| Dispatch | One headless child through the audited executor command, with the run markers in its environment | `runtime/lib/dispatch.ts:1123`, `runtime/lib/dispatch.ts:911` |
| Parking | A child that prints the decision marker parks the run as a needs-you item | `runtime/lib/dispatch.ts:68`, `runtime/lib/runner.ts:3138` |
| Result | One result event through the append gateway, retried by re-sending and never by a second dispatch | `runtime/lib/result-ledger.ts:256` |
| Delivery | Starts only after the terminal record is written. A failed send never changes the outcome | `runtime/lib/delivery.ts:437` |

**Key modules:**

- `runtime/lib/runner.ts` owns the order and the record (`runtime/lib/runner.ts:1802`).
- `runtime/lib/dispatch.ts` owns the prompt, the child environment and the one child process (`runtime/lib/dispatch.ts:771`).
- `runtime/lib/request-drain.ts` owns the route from a claimed request to a run (`runtime/lib/request-drain.ts:669`).

### Own per-run sandboxes

A repository switches one-run sandboxes on with `sandbox.provider` in `bots/config.json`; absent or `off` leaves every run local (`runtime/lib/repo-config.ts`, `runtime/lib/dispatch.ts`). A configured bot's dispatch routes to `runtime/lib/sandbox.ts`: it creates a fresh sandbox through `SandboxProvider` (`create`, `upload`, `exec`, `download`, `destroy`), uploads a git bundle of the run's base commit, clones it inside the sandbox, runs the executor there, downloads the commits and applies them to the host worktree for the pull request step, and destroys the sandbox on every path.

**Trust boundary.** The sandbox gets only a small environment allowlist and run-scoped tokens: a gateway run token when the bot routes through the gateway, and a git credential helper with its run token when the repository names a GitHub App. The host state root, vault files, model API keys and App private key never enter it. The local fake provider (`runtime/lib/sandbox-fake.ts`) proves the path with a temp directory and a child process; the E2B and Daytona adapters (`runtime/lib/sandbox-e2b.ts`, `runtime/lib/sandbox-daytona.ts`) map the same interface onto recorded REST request shapes and read their API keys only from the vault. The fake cannot prove vendor isolation itself; that remains a property of the vendor. Destroy is retried three times and a sandbox that still survives is recorded `sandbox-leaked` with its id in the run receipts and state log; a provider create error leaves no run started and records `sandbox-unavailable`. Only the local fake and loopback vendor fakes are exercised; live adapters wait for operator actions OA8 and OA10 `[built: own-run-sandboxes]`.

### A parked question and its answer

```text
 bot child prints the decision marker
        │
        ▼
 runner ──▶ needs-you/<id>.json ──▶ notice to the delivery targets
        │                                     │
        │ exit 5, no process waits            ▼
        ▼                          operator reads bots inbox, the screen or a chat
 lease released                               │
                                              ▼
                        bots answer, or a reply from a linked chat
                                              │
                                              ▼
           answerItem: roster check, item lock, secret check, write the answer
                                              │
                                              ▼
                    one resume request keyed by the item id ──▶ requests/inbox
                                              │
                                              ▼
                              the drain runs it as a resumed run
```

**Answer path (`bots answer`):** `answerVerb` calls `answerItem` with the surface `terminal` (`.skilled/bin/bots.cjs:1493`). A transport calls the same function with the surface `channel:<name>`, such as `channel:telegram`, stored on the answer as its surface (`runtime/lib/channel-telegram.ts:650`). The answer is written before the resume is queued, so by the time a drain claims the request the item no longer holds the bot (`runtime/lib/answer.ts:624`, `runtime/lib/answer.ts:5`). The resume request is keyed by the item id, so answering twice stores it once (`runtime/lib/answer.ts:11`).

### A message from a chat

```text
 chat network ──▶ transport (long poll, socket, daemon or webhook)
                        │
                        ▼
        resolveLink: is this chat linked to an actor?
              │ no                         │ yes
              ▼                            ▼
        pairChat with the          does the text answer a prompt this chat holds?
        one-time code                   │ yes                  │ no
                                        ▼                      ▼
                                   answerItem         mayStartFromChat: does the tier allow start, then is the actor on the roster?
                            (surface channel:<name>)  │ yes                       │ no
                                                      ▼                           ▼
                                              /reset? remove the conversation     verb refusal, or M24 (M17 with no roster), no run
                                              file, reply, no run
                                              otherwise append to the chat's own
                                              conversation, queue one run with
                                              source chat and that conversation id
                                                               │
                                                               ▼
                                              the drain renders the block from the
                                              file just before the run, appends the
                                              one reply, and queues it to the same
                                              chat, in the same thread
```

**Inbound path (`bots channel listen`):** a transport reads a message, resolves its link, then either answers a held prompt or queues one run (`runtime/lib/channel-telegram.ts:574`, `runtime/lib/channel-telegram.ts:625`, `runtime/lib/channel-telegram.ts:718`). A linked actor the roster no longer names gets reply `M24`, or `M17` when the host has no roster, and starts nothing (`runtime/lib/channel-telegram.ts:685`). The event id is the channel name and the message id, so a redelivered message is a duplicate, and a message the conversation file already holds is never appended twice (`runtime/lib/conversation.ts:853`).

**History path.** Each chat keeps its own conversation, keyed `<channel>-<chat>-<10 hex>`, with `-t<thread>` for a Slack thread or a Telegram topic, so no chat and no thread sees another's lines (`runtime/lib/conversation.ts:127`, `runtime/lib/channel-slack.ts:868`, `runtime/lib/channel-telegram.ts:775`). The transport stores the addressed line, with the address kept, before it queues the run, and refuses a line that holds a stored secret or is over the prompt budget with a reply and no run (`runtime/lib/conversation.ts:853`, `runtime/lib/channel-telegram.ts:699`). `/reset` from an approver removes the conversation file, keeps memory and starts no run (`runtime/lib/conversation.ts:828`, `runtime/lib/channel-telegram.ts:685`). The drain renders the block from the file just before the run, for every queued chat request, the terminal's included: every message before the run's own line, then every reply after it, then the run's own line last, so a line queued behind a running one sees that run's reply. A cut past 40 messages or 8,000 characters adds a note telling the bot how many earlier lines it cannot see. When the run's own line is gone, cleared by a reset or a delete, the run uses the block stored at send time and appends no reply (`runtime/lib/request-drain.ts:367`, `runtime/lib/conversation.ts:710`, `runtime/lib/conversation.ts:681`). A reply target names a thread as `<channel>:<chat>#<thread>`, and the send queue carries it to Slack as `thread_ts` and to Telegram as `message_thread_id` (`runtime/lib/channel-queue.ts:272`, `runtime/lib/channel-slack.ts:1274`, `runtime/lib/channel-telegram.ts:1064`).

**Outbound path:** `delivery.ts` and the transports put each message into the send queue, and a drain sends every due entry once. An entry that may have landed is never resent (`runtime/lib/channel-queue.ts:591`, `runtime/lib/channel-queue.ts:1200`).

### A scheduled fire

launchd starts `bots run <id> --schedule-index <n>` with a pinned environment. The CLI accepts `--schedule-index` only when the job's fire marker is set (`.skilled/bin/bots.cjs:5679`). The runner names the slot the fire stood for, records it and then follows the fixed order above (`runtime/lib/slot-accounting.ts:154`, `runtime/lib/plist-render.ts:237`).

---

## 4. RUNTIME SUBSYSTEMS

### The launchd jobs

`installer.ts` is the one module that writes a job file into `~/Library/LaunchAgents` or calls `launchctl` (`runtime/lib/installer.ts:5`, `runtime/lib/installer.ts:575`). Every install reruns a preflight and refuses before it writes anything: the definition checker, the posture check, the stop switches and a run folder test (`runtime/lib/installer.ts:740`). The drain, gateway, bridge, listener, intake, daemon and tunnel jobs have no definition, so they skip the checker and the posture check (`runtime/lib/installer.ts:744`, `runtime/lib/installer.ts:889`, `runtime/lib/installer.ts:895`). A first install is held disabled until `bots enable` lifts the hold (`runtime/lib/installer.ts:13`, `runtime/lib/installer.ts:1537`).

`parseLabel` accepts seven label shapes, one per job kind. A bridge job's label is built and read beside it in `installer.ts`, whose `parseHubLabel` tries the bridge first (`runtime/lib/label.ts:228`, `runtime/lib/installer.ts:128`, `runtime/lib/installer.ts:141`). The table below names each kind of job the installer writes. The software factory's job is labelled like the bridge job.

| Job | Label | Process it starts | When it starts | Evidence |
|---|---|---|---|---|
| Schedule job, one per schedule of a bot | `com.skilled.bots.<identity slug>.<bot id>.<index>` | `bots run <id> --schedule-index <n> --repo <path> --skilled-tree <path>` | On an interval or on calendar entries translated from the bot's cron string. Never at load | `runtime/lib/label.ts:139`, `runtime/lib/plist-render.ts:237`, `runtime/lib/plist-render.ts:435` |
| Drain job, one per repository | `com.skilled.bots.<identity slug>.drain` | `bots drain --scheduled` | When a file lands in `requests/inbox/`, at most once every 60 seconds | `runtime/lib/label.ts:149`, `runtime/lib/plist-render.ts:253`, `runtime/lib/plist-render.ts:472`, `runtime/lib/installer.ts:267` |
| Gateway job, one per repository identity | `com.skilled.bots.<identity slug>.gateway` | `bots gateway serve --repo <path> --skilled-tree <path>` | Whenever the job loads, at login among others, and again after any exit, at most once every 60 seconds. A first install is held disabled, and while the gateway is down a run routed through it is refused rather than sent direct | `runtime/lib/label.ts:156`, `runtime/lib/plist-render.ts:309`, `runtime/lib/plist-render.ts:595`, `runtime/lib/installer.ts:1524` |
| Bridge job, one per repository identity | `com.skilled.bots.<identity slug>.bridge` | `bots bridge run --repo <path> --skilled-tree <path>` | Whenever the job loads, at login among others, and again after any exit, at most once every 60 seconds. It reads its machine token from the vault, never from its job file | `runtime/lib/installer.ts:118`, `runtime/lib/installer.ts:128`, `runtime/lib/bridge.ts:826`, `runtime/lib/installer.ts:1537` |
| Listener job, one per channel whose listener is installed | `com.skilled.bots.<identity slug>.listen-<channel>` | `bots channel listen <channel>` | Whenever the job loads, at login among others, and again after any exit, at most once every 60 seconds. A first install is held disabled | `runtime/lib/label.ts:167`, `runtime/lib/plist-render.ts:515`, `runtime/lib/plist-render.ts:535`, `runtime/lib/installer.ts:270` |
| Daemon job, one for the Signal daemon | `com.skilled.bots.<identity slug>.daemon-signal` | `<pinned signal-cli> daemon --http 127.0.0.1:8080`, with no account argument | Whenever the job loads, at login among others, and again after any exit, at most once every 60 seconds. A first install is held disabled, and `bots setup channel signal` installs and enables it in the same step `[built: channel-setup]` | `runtime/lib/label.ts:181`, `runtime/lib/plist-render.ts:318`, `runtime/lib/installer.ts:1573`, `runtime/lib/channel-setup.ts:541` |
| Tunnel job, one for the WhatsApp tunnel | `com.skilled.bots.<identity slug>.tunnel-whatsapp` | `<pinned cloudflared> tunnel run skilled-bots`, the named tunnel and the default, or `<pinned cloudflared> tunnel --url http://127.0.0.1:8787` for a quick tunnel | Whenever the job loads, at login among others, and again after any exit, at most once every 60 seconds. A first install is held disabled, and `bots setup channel whatsapp` installs and enables it in the same step `[built: channel-setup]` | `runtime/lib/label.ts:195`, `runtime/lib/plist-render.ts:329`, `runtime/lib/plist-render.ts:87`, `runtime/lib/installer.ts:1573` |
| Intake job, one per provider whose listener is installed | `com.skilled.bots.<identity slug>.intake-<provider>` | `bots intake listen <provider> --port <n> --repo <path> --skilled-tree <path>`, with the port its install recorded and no secret in its arguments | Whenever the job loads, at login among others, and again after any exit, at most once every 60 seconds. A first install is held disabled `[built: event-intake]` | `runtime/lib/label.ts:209`, `runtime/lib/plist-render.ts:288`, `runtime/lib/plist-render.ts:555`, `runtime/lib/installer.ts:168` |
| Factory job, one per repository identity | `com.skilled.bots.<identity slug>.factory` | `factory.cjs run --repo <path>`, with the person's checkout and never the factory clone | Whenever the job loads and again after a crash, at most once every 60 seconds. A first install is held disabled. It has no bot definition, pins the folders of `codex`, `claude`, the interpreter and each profile command on its `PATH` and refuses the install when one is missing | `runtime/lib/label.ts:40`, `runtime/lib/plist-render.ts:355`, `runtime/lib/installer.ts:895` |

- **Pinned environment.** A job file carries the state root, the identity and the operator name as fixed values, so a job never depends on a login shell (`runtime/lib/state-root.ts:46`, `runtime/lib/identity.ts:28`, `runtime/lib/actor.ts:31`). A schedule job also carries the fire marker that lets `--schedule-index` through (`runtime/lib/plist-render.ts:40`).
- **Cron.** `cron-translator.ts` is the only cron reader. It turns a cron string into launchd calendar entries or an interval (`runtime/lib/cron-translator.ts:274`). A routine may not fire more often than every 900 seconds (`runtime/lib/routine.ts:50`).
- **Reserved ids.** `drain`, `memory-proposals`, `skill-proposals`, `gateway`, `fixture-candidates` and `factory` are not bot ids (`runtime/lib/label.ts:70`).
- **Reads.** `bots status` joins the install records with three fields of `launchctl print` and answers unknown for the rest (`runtime/lib/launchctl-print.ts:108`, `runtime/lib/status.ts:412`).
- **One listener job per channel.** `bots schedule install listen:<channel>` writes `installs/listen.<channel>.json` and a job that starts `bots channel listen <channel>`, the same command an operator runs in the foreground (`.skilled/bin/bots.cjs:2966`, `runtime/lib/installer.ts:230`) `[built: channel-health]`.

**The intake job.** `bots schedule install intake:<provider>` writes `installs/intake.<provider>.json` and the intake row's job. The listener reads its signing secret from the vault as it starts, so the job file holds no secret value `[built: event-intake]`. Each intake job binds the port its install recorded, from 1024 to 65535 and 47800 by default, and an install whose port another installed intake job in the same state root holds is refused `intake-port-taken` (`runtime/lib/installer.ts:1043`, `runtime/lib/installer.ts:1413`) `[built: event-intake]`.

`bots setup channel` installs the listener job through the same verb and adds the daemon and tunnel jobs beside it, each installed and enabled after one typed yes (`runtime/lib/channel-setup.ts:541`, `.skilled/bin/bots.cjs:3447`) `[built: channel-setup]`. Each binary path is pinned at install, and a plain `bots schedule install daemon:signal` or `tunnel:whatsapp` takes the tool found on `PATH`, while a tunnel reinstall keeps the kind its record holds (`runtime/lib/installer.ts:1369`, `runtime/lib/installer.ts:1383`) `[built: channel-setup]`. Several cron starts of one bot merge into one schedule job (`runtime/lib/installer.ts:945`) `[built: trigger-extensions]`.

**On Linux: systemd user units behind the same seam.** `defaultSeams` hands the installer seams that answer each `launchctl` and `plutil` call through `systemctl --user` when the platform is Linux, so the transaction, the holds and the read-back stay one piece of code (`runtime/lib/installer.ts:575`, `runtime/lib/systemd-seams.ts:90`). The job file is still the rendered property list, kept under `~/.config/skilled-bots/jobs`. `bootstrap` reads it without plutil and renders it into units under `~/.config/systemd/user`: a oneshot service with a timer for a schedule job, with one `OnCalendar=` per calendar entry, two when an entry restricts both the date and the weekday so it fires on either as cron and launchd do, and `Persistent=true` on a calendar timer so a fire missed while the machine was off runs once at boot (launchd catches up only a fire missed while the Mac slept, so this differs on purpose; systemd ignores `Persistent=` on an interval timer, which carries none), a path unit on the inbox for the drain job, whose service sleeps out the 60-second throttle, and a restarting service for a kept-alive job (`runtime/lib/systemd-render.ts:207`). A held label is kept in `held-labels.json` beside the job files and writes no unit, as launchd loads nothing for a disabled label. A label counts as loaded while its units exist, and `bootout` disables the trigger and removes them. Paths come from the account's home, never the shell's XDG variables. Golden unit files and a fake `systemctl` test it on every platform, and the `bots-systemd` CI job runs that suite on Linux, parses each golden calendar with `systemd-analyze calendar` and each golden unit with `systemd-analyze --user verify`. A path, argument or value holding a control character is refused `systemd-job-invalid` before any unit is written, since a newline would start a directive of its own `[built: other-recommendations]`.

### The request queue and the drain

The queue is a set of sibling folders, and every state change is one rename (`runtime/lib/request-queue.ts:201`). There is no queue process. The drain job wakes because launchd watches `requests/inbox/`, and `bots drain` from a shell does the same pass by hand (`.skilled/bin/bots.cjs:1441`, `.skilled/bin/bots.cjs:1458`).

- **Idempotency.** The key comes from the source and the event id, or from an explicit key. The seen marker is created exclusively, so a duplicate is refused before it reaches the inbox (`runtime/lib/request-record.ts:137`).
- **Commit trigger.** `enqueueCommit` queues one request for each bot with a git-hook trigger, and only when `bots/config.json` sets `gitHookTrigger` (`runtime/lib/request-queue.ts:286`, `runtime/lib/definition.ts:37`).
- **Orphans.** A claimed request with no live drain, whose owner pid is gone or now belongs to a later process than the sidecar's start token, is judged at the start of the next pass by `dispatchEvidence`: a lease side file that names the request, or a record of the request from a run started after the claim. With neither and attempts left, it goes back to the inbox as a retry with one attempt counted, because nothing ran. With evidence, or with no attempt left, it is quarantined `claim-orphaned` with the evidence in its detail, because running it again could repeat work that already happened (`runtime/lib/request-drain.ts`, `runtime/lib/request-queue.ts`). Before any of that, `settleRunChild` (`runtime/lib/run-control.ts`) reads the `child` a run wrote into its side file at spawn through the audited runner's `onSpawn`: pid, start token, process group and deadline. While the group of a dead run still works, the claim stays put with the line reason `claim-child-running`, and the runner refuses a new run of the bot `lease-held`; past the deadline the group is ended with SIGTERM, then SIGKILL after `DISPATCH_KILL_GRACE_MS`, and `ended` is returned only once the group has no member left: a group that outlives SIGKILL (one owned by another uid, or a process in uninterruptible sleep) stays `working`, so its claim stays deferred and its bot refused. `onSpawn` writes the child with a null start token first and rewrites it once `processStartToken` (a synchronous `ps`) returns, so a run killed during that read has still named its child; a child with a null token is judged by its group alone. The remaining gap is the one synchronous atomic write between the spawn and that first record: a run killed inside it leaves a child no side file names, and its claim is judged by the dispatch evidence alone. The audited runner calls `onSpawn` inside a try/catch, so a callback that throws only logs a line and the dispatch still waits for and settles its child. `leftoverChildOf` reads the same side file for the operator's reads: `liveRunsFor` lists a dead run's working child in the Working group with reason `leftover-child` (no lease or record check, since the child holds the bot either way), and `bots stop` ends it. A bot whose definition says `recovery: true` is the exception: with evidence and fewer than two recoveries of the request in the last 24 hours, the request goes back with `recovery: {runId, at}`, no attempt counted, and the line reason `claim-recovered`; `runId` is null when the evidence named no run. The drain hands `recoveryOf` to the runner, `buildBotPrompt` adds the recovery line naming the interrupted run or saying it is unknown, the record keeps `request.recoveryOf` (null when unknown), and a session-capable kind reopens the interrupted run's harness session when it is held and the run is known.
- **Injection scan.** `buildRequest` reads every request's text for an attempt to redirect the bot and writes the rules it trips as `injectionWarnings` on the request: `override-instructions`, `prompt-exfiltration`, `fake-role-tag` and `remote-exec` at high, `role-hijack` and `conceal-from-operator` at medium (`runtime/lib/request-record.ts:258`, `runtime/lib/injection-scan.ts:85`). It is audit only and refuses nothing, because the roster and the signature check decide who may send and the false alarm rate on real traffic is not yet known. The drain carries the list to the runner, the record keeps it as `request.injectionWarnings` and `bots runs show` prints it on a `warning` line (`runtime/lib/run-record.ts:177`, `runtime/lib/run-history.ts:234`) `[built: other-recommendations]`.
- **Tool-result scan.** After the redaction scan, `runner.ts` reads the redacted `claude-stream-json` stdout through `scanToolResults`, keeps the result as `contentScan` on the record of every dispatched run, and lets a high hit skip a standing grant with reason `tool-result-injection-high`. It reads `WebFetch`, `WebSearch` and `mcp__` fetch results only; a non-`claude-stream-json` kind records `unavailable` with reason `no-tool-results-in-stream` and its grant answers as before, while an unreadable stream or scan error records `stream-unreadable` or `scan-error` and fails closed by skipping the grant. A parked run's high `contentScan` warning carries into its resume, and the record and events hold only rule ids, severities, a count and a reason, never tool-result text (`runtime/lib/runner.ts:2875`, `runtime/lib/tool-result-scan.ts:114`) `[built: tool-result-scan]`.
- **Work commit.** A queued request may carry `workCommit`, a full lower-case commit id of 40 or 64 characters. The record refuses it on a resume as `resume-work-commit-invalid`, because the parked record already says where the work is (`runtime/lib/request-record.ts:327`). The request id comes from the key alone, and a request without the field has the same bytes as before. The drain copies it to the runner only when it is set (`runtime/lib/request-drain.ts:820`).
- **Held bots.** A request for a bot with an open question is quarantined with the reason `held-needs-you`. It is not replayed when the question is answered. The answer's own resume request continues the work (`runtime/lib/request-drain.ts:139`).
- **Provider waits.** A run recorded `provider-unavailable` defers its request with `waitCause` and a not-before time at least ten minutes on, with no attempt counted (`PROVIDER_WAIT_MIN_MS`). When the provider stated a reset time that is later than that floor and at most seven days ahead, the request waits until the stated reset time instead (`PROVIDER_RESET_MAX_MS`); any missing, past, unparseable or further reset keeps the ten-minute floor. Only a queued or resumed run is kept out of the streak and its targets for this reason; a scheduled or manual run has no retry, so it counts and tells (`streakExempt`).
- **Lanes.** `drainLanes` in `bots/config.json`, 1 to 8, lets one pass run that many bots at once through `runInLanes`. A bot in its own worktree or under a read-only sandbox gets a lane of its own, every other bot shares one serial lane, and one bot's requests always run in turn. A bot worktree still links the shared paths (the `worktreeSharedPaths` list, else `SPECKIT_WORKTREE_SHARED_PATHS`, else the launcher's default list of system-spec-kit `node_modules` and `dist` folders), so lanes are not isolated there: two worktree bots can write that shared output at once. Without the key a pass is serial.
- **Back-off.** The scheduled drain backs off after a setup fault, so a broken setup does not spin (`runtime/lib/installer.ts:2248`). A start with an empty inbox clears the back-off and returns without loading the drain (`runtime/lib/installer.ts:2275`).

The drain runs the chain hook described in section 3 `[built: declared-chain]`. A chain run is capped at eight steps and a step runs at most once. The drain process queues the next step. The bot child never does, because `bots enqueue` and `bots drain` stay refused inside a bot run.

### Runs and the runner

A run is one call of `runBot` and ends in exactly one record, even when something throws (`runtime/lib/runner.ts:1802`, `runtime/lib/run-record.ts:790`). Four kinds of request reach it: manual, queued, resume and scheduled (`runtime/lib/runner.ts:211`).

- **The prompt.** `buildBotPrompt` assembles fixed blocks in a fixed order: the exemption line, the spec folder line, the working place, the checkout, memory, skills, the decision marker rule, the recovery line, the bot's `AGENTS.md`, the bot's body and the request text. The whole prompt stays under 32,000 characters (`runtime/lib/dispatch.ts:771`, `runtime/lib/dispatch.ts:475`).
- **The bot's AGENTS.md.** `readAgentsFile` reads `bots/<id>/AGENTS.md` as a regular file only, refuses a link or a folder `agents-md-unreadable` and a file over 8,192 bytes `agents-md-too-large`, and reads a missing or blank file as none (`runtime/lib/definition.ts:973`). The runner reads it only for a freshly composed prompt, scans it with the body's secret detector and hands it to `buildBotPrompt`, which writes it just before the body under `agentsHeader` (`runtime/lib/runner.ts:2445`, `runtime/lib/dispatch.ts:740`, `runtime/lib/dispatch.ts:864`). A chat send passes the same text to its budget check (`runtime/lib/conversation.ts`). The definition approval carries `agentsDigest`, so a file added or changed after the approval refuses an unattended run `definition-drifted`; a folder, link or unreadable file at that path is recorded as `unreadable` rather than throwing, and the run then refuses `agents-md-unreadable` (`runtime/lib/approval.ts:201`, `runtime/lib/approval.ts:328`).
- **The child.** `dispatchHeadless` starts one executor through the asynchronous deep-loop audited command and awaits it with a 5 second kill grace, so the event loop stays free while the child works. A run that hits its bound ends every process the executor started: the grace timer keeps the process open until it sends the group SIGKILL, so a `bots run` that returns inside the grace still ends a child that ignored SIGTERM. A prompt the child never reads costs no EPIPE crash, and an error while the dispatch is wrapped up rejects to the runner, which closes the record. The executor kind must be one `bots/config.json` allows (`runtime/lib/dispatch.ts:1123`, `runtime/lib/dispatch.ts:1117`, `runtime/lib/posture.ts:149`, `runtime/lib/repo-config.ts:113`).
- **Isolation.** A bot that declares `isolation: worktree` works in its own numbered tree, created through the sk-git naming script and removed or kept before the terminal record (`runtime/lib/isolation.ts:607`, `runtime/lib/isolation.ts:851`). With a `workCommit` the tree starts at that commit instead of HEAD, while the definition, `AGENTS.md` and the config are still read from the checkout. The commit has to exist, share history with HEAD and leave the instruction files alone, else the run is refused `worktree-refused` with `work-commit-missing`, `work-commit-unrelated` or `work-commit-instructions` in its detail. Git hooks are off in such a tree. A `shared` bot, `deliver: pull-request` and a cloud delegate are refused as `work-commit-unsupported` before any tree exists (`runtime/lib/runner.ts:2381`). The run record and `bots runs show` name the commit of a kept tree. `releaseBotWorktree` removes a kept tree once a publisher has finished with it (`runtime/lib/isolation.ts`).
- **Connectors.** `apps.ts` filters the connector config a run may reach and writes a config for that run alone (`runtime/lib/apps.ts:152`, `runtime/lib/apps.ts:173`).
- **Routine state.** A bot with a routine block keeps a failure streak and its last run. Once it fails `fatigueThreshold` runs in a row, from `bots/config.json` and 10 when it is unset, the bot is switched off and one question is raised that names the reason it failed most often (`runtime/lib/routine-state.ts:41`, `runtime/lib/routine-state.ts:480`, `runtime/lib/repo-config.ts:189`).
- **Stop switches.** `disabled` stops every run, `paused` holds a run after the lease, and `completed` marks a bot that finished its work (`runtime/lib/switches.ts:86`).
- **Delivery.** After the terminal record, `deliverRecord` tells the declared targets what the run did, at most once per target. A desktop notice goes through the host's own notifier and a chat notice goes into the channel send queue (`runtime/lib/delivery.ts:437`, `runtime/lib/delivery.ts:62`).

`dispatch.ts` wraps the request text of every queued request whose source is not `answer` in a request block, the label `REQUEST_UNTRUSTED_LABEL` and the escaped text (`runtime/lib/dispatch.ts:539`) `[built: trust-gates]`.

`bots runs` lists the records through `run-history.ts` (`runtime/lib/run-history.ts:94`), and the record carries `workflow` and `request.eventKey`, the idempotency key of the queued request that started it (`runtime/lib/runner.ts:557`) `[built: record-provenance]`. A polling bot receives its stored cursor in `SKILLED_BOT_CURSOR` and returns the next one on a `[CURSOR] <value>` line, which only a completed run stores (`runtime/lib/runner.ts:294`, `runtime/lib/runner.ts:2766`) `[built: trigger-extensions]`.

**Run control** (`runtime/lib/run-control.ts`). A control timer polls once a second while the child works. It reads the stop request beside the lease and, when the bot declares `stall_minutes`, the growth of the run's stdout log and each stderr chunk, which the audited runner reports through `onStderrActivity`. For Pi without its steps it reads the growth of the session file instead, from the moment the run's own entries stand there. The definition refuses `stall_minutes` for `native`, which writes nothing until it ends (`STALL_UNJUDGED_KINDS`), `max_output_mib` for `native` and `cli-pi` (`OUTPUT_UNCAPPED_KINDS`) and `stuck_repeats` for `native`, `cli-pi` and `cli-mistral-vibe` (`STUCK_UNJUDGED_KINDS`). A Vibe run without its steps and a Pi or Vibe run in a sandbox are not judged for a stall. The live lines of Claude Code and Pi do not count for `max_output_mib` (`runtime/lib/live-lines.ts`). A stop request or a stall aborts the dispatch through the audited runner's `abortSignal`, which ends the child's process group, SIGTERM then SIGKILL after the grace, and the record names `stopped-by-operator`, class `operator`, or `stalled`, class `environment`, with a detail. A live activity row carries `progress`, the log's size, last growth and last JSON event type word, never its text.

**Live steps** (`runtime/lib/run-steps.ts`, `runtime/lib/run-steps-recorder.ts`). While a Codex, Claude Code, OpenCode, Pi or Vibe run works, a worker thread reads its stdout log, turns each line into steps, removes known secrets and appends them to `events.jsonl` in the run folder, mode 0600. Claude Code and Pi also print a thought and an answer piece by piece. The recorder writes the new letters alone, in the field `add`, and only as far as the hold-back rule lets them pass (`runtime/lib/hold-back.ts`). Pi also prints what a command wrote so far. The recorder writes its finished lines the same way, 16 KB at most, and then marks once that more came. The finished step then replaces them. When the run is over the runner takes those lines out of the saved log. The recorder never touches the child. When it fails it writes a `gap` and never the raw text. The runner closes every open step and writes `end` before it writes the run record. `live_steps: false` in `bots/config.json` or a `BOT.md` keeps the plain command line and writes no file. `bots show <bot> --follow` reads only that file (`runtime/lib/run-follow.ts`). No channel message, notice or prompt carries its text.

**Exits that wait rather than fail.** A marked usage-limit or outage failure records `provider-unavailable`, class `environment`, with the marker as `exit.detail`. A stop and a stall never count toward the failure streak (`STREAK_EXEMPT_REASONS`), and a provider refusal does not on a queued or resumed run, which the queue retries (`streakExempt`).

**After a clean run.** A bot's `postcheck` runs in the run's working folder and a non-zero exit records `postcheck-failed`, class `author`. An answer line that starts `[NO-UPDATE]` sets `noUpdate` on the record and delivery skips the declared targets. A routine with `continue: <n>` whose until check is not met queues one continuation keyed by its series, up to the count, and a continuation that finds a newer run is refused `continuation-superseded`. A delegated run skips the postcheck, the spec validation, the until check and the continuation, because its work is on the vendor's branch and not in the checkout.

**Harness sessions.** A `cli-pi` or `cli-claude-code` run starts with a session id derived from its run id and records `harnessSession`. The resume of an answered run reopens it, `--session-id` for pi and `--resume` for Claude Code, when the kind and folder match and the harness still holds it.

A failed run tells its delivery targets only when no earlier failure of the same streak was handed to a channel, and each later failure records the no-send entry with evidence `failure-streak`. A refusal never counts toward the streak and a classed refusal is never quiet `[built: routine-clock]`. A local-only bot gets one `failure-notice` inbox item on the first failure in a row instead, and `bots answer <item> dismiss` closes it and queues no run.

### Shared mode and the fence rule

Local mode stays the default: with `state.mode` absent or `local` in the host file `host.json` under the state root, the runner keeps today's pid lease unchanged. Setting `state.mode` to `shared` names a shared state service base URL in `state.url` and this host's own bearer token in `state.token`; the service at `runtime/state-service/server.ts` listens on loopback unless the operator binds a tunnel address and refuses any request without a registered host token with 401.

The service keeps one row per bot lease and one monotonic fence counter per lease key in SQLite with WAL. Acquire is one compare-and-swap transaction: a live lease answers `lease-held` with the holder's host name, while a lapsed lease after its 90 s term can be taken by another host with a strictly higher fence token. The runner's client in `runtime/lib/shared-lease.ts` renews the lease on its heartbeat and releases it on every exit; with the service unreachable a shared-mode fire is refused `state-service-unavailable` before anything runs. Every run state write through the service carries the current fence token, and a write from a lapsed or replaced holder is refused `lease-fenced`. Leases, fence counters and accepted run state writes survive a service restart.

### Needs-you, answers and the approval ladder

A bot cannot wait for a person. When its child prints the decision marker, the runner writes a needs-you item and exits with code 5. No process waits for the answer (`runtime/lib/needs-you.ts:557`, `runtime/lib/run-record.ts:39`).

- **Item kinds.** `decision` holds the bot until it is answered. `memory-proposal`, `skill-proposal` and `failure-notice` are review items that hold no bot and need no resume, and a failure notice is answered only by `dismiss` (`runtime/lib/needs-you.ts:73`, `runtime/lib/needs-you.ts:71`).
- **State is derived.** An item is open, answered or expired by what its file holds and the clock, never by a stored state field (`runtime/lib/needs-you.ts:443`).
- **One answer path.** Every surface calls `answerItem`. It accepts two surfaces, `terminal` and `channel` (`runtime/lib/answer.ts:75`).
- **The roster check.** An answer from a chat is accepted only when the roster names the actor. The actor comes from a link record or the host, never from the text of a message (`runtime/lib/channel-link.ts:204`).
- **The ladder.** A bot asks before an action of one of six kinds: pay, credentials, delete, send, share or post (`runtime/lib/action-kind.ts:19`). `decideApproval` asks unless a live standing grant covers the bot and a named kind, which answers at rung `kind`. It reports the rung `kind` for a named kind and the fallback `bot` for anything else, and the kind `other` is never granted (`runtime/lib/approval-ladder.ts:87-93`). Three more rungs are named and not implemented, because no store supplies them (`runtime/lib/approval-ladder.ts:39`).
- **Scopes.** A question is stored as `approval` or `answer` when the bot asks. An answer grants `once` or `deny`, and the scope given is never changed by the words of the answer. An approval takes `once` with `approve` or `yes` only, and a yes is given to the action that was shown. `always` with `--expires` records `once` and writes a standing permission beside it, `--hold` and `--take-back` let a person undo an answer until its run has started and `conversation` is refused (`runtime/lib/answer.ts`, `runtime/lib/approval-ladder.ts`, `runtime/lib/question-kind.ts`).
- **Definition approval.** A separate gate from the ladder. `bots schedule install` and a manual run record the hash of a definition, of `bots/config.json` and of the bot's `AGENTS.md` (`absent` when there is none, and an older approval without the field reads as `absent`), and an unattended run of other bytes is refused (`runtime/lib/approval.ts:201`, `runtime/lib/approval.ts:328`).

**Standing permissions** (`runtime/lib/standing-permission.ts`). `bots answer --scope always --expires <hours>` lets one bot skip the question for the one command or place that was shown, for 1 to 24 hours. It never covers a whole kind. A permission gives a bot no new access. A command gets one only when every part of it is on a short safe list (`runtime/lib/command-kinds.ts`), and `send`, `share` and `post` get one for a single named place. `pay`, `credentials`, `merge` and `deploy` never get one. Only the terminal and the app give one, never a chat. The file holds the digest of the action or the place, the approval key of the bot, the checkout and the question it came from, so another command, a changed bot or a second checkout asks again. `standingReach` is the one check, and it reads the question and the shown action together. One permission answers at most 20 questions, and each use is written to the history before the answer. The parked run and its item name the permission, and the timeline always shows such an item. `bots grants revoke` takes one back and opens a question whose resume has not started. A resume that finds its permission gone ends as `permission-taken-back` `[built: grants-and-skills]`. A stored answer also records the surface it came from, `terminal` or `channel:<name>` `[built: record-provenance]`.

### Memory, skills and the vault

- **Memory.** Two bounded files feed the prompt: one shared by every bot and one per bot. Each holds at most 60 entries, 3,600 bytes and 400 characters per entry (`runtime/lib/memory.ts:25`, `runtime/lib/memory.ts:199`). `bots remember` appends or forgets an entry (`.skilled/bin/bots.cjs:2271`). A bot cannot write memory. It can only propose a fact on a marker line, and the proposal becomes a review item an operator confirms (`runtime/lib/dispatch.ts:80`).
- **Skills.** A definition names skills by folder name. `loadSkills` reads each `SKILL.md` from the Skilled tree, limits one body to 16 KiB and all of them to 20 KiB, and refuses a body whose digest differs from the one pinned at install (`runtime/lib/skills.ts:370`, `runtime/lib/skills.ts:40`, `runtime/lib/skills.ts:492`).
- **Skill proposals.** `bots skill propose <run-id>` writes a draft and a proposal file into the state root and raises one review item (`runtime/lib/skill-proposal.ts:403`). Confirming it records the answer and installs the draft as `.skilled/bot-skills/<name>/SKILL.md` under the Skilled tree, a folder the bots loader reads and the advisor never scans, once its placeholder description is rewritten (`runtime/lib/skill-proposal.ts:815`) `[built: grants-and-skills]`.
- **The vault.** `secrets.ts` is the only module that reads or writes a stored value. A secret lives in the host keychain or in a 0600 file, and an index beside them holds names and never values (`runtime/lib/secrets.ts:872`, `runtime/lib/secrets.ts:66`). A run receives a secret as an environment variable with the prefix `SKILLED_BOT_SECRET_` (`runtime/lib/secrets.ts:60`).
- **Leak checks.** Known secret values are searched in the bot's body before dispatch and in an answer before it is stored (`runtime/lib/runner.ts:2231`, `runtime/lib/answer.ts:569`).

A confirmed skill draft lands in its skill folder without a manual move. A draft over the size limit is refused by name and writes nothing `[built: grants-and-skills]`.

### Conversations and channels

A conversation is an append-only file that belongs to the identity, so several bots can share one thread (`runtime/lib/conversation.ts:107`). Each human message is one run, and the drain appends exactly one bot message when that run is done or quarantined (`.skilled/bin/bots.cjs:2183`, `runtime/lib/request-drain.ts:317`). The prompt carries at most the last 40 messages, rendered from the file just before the run (`runtime/lib/conversation.ts:41`, `runtime/lib/request-drain.ts:367`). A running listener's tick, at most every 5 minutes, and the retention pass of `bots status --rebuild` remove every conversation past `channels.conversationDays` (30 by default, 0 keeps all, shell conversations included), and `bots chat --reset` and `--delete` remove one conversation, `--prune --older-than <days>` removes the conversations whose newest message is older, and `--search` reads every conversation of a bot literally. A bot run may search and list, never remove (`.skilled/bin/bots.cjs:1869`, `.skilled/bin/bots.cjs:1844`, `.skilled/bin/bots.cjs:5650`, `runtime/lib/conversation.ts:1013`).

- **Titles.** A conversation's title is the operator's when `bots chat <id> --rename` wrote `<id>.title.json` beside its file, else `autoTitle` derives it on every read from the first human message: address dropped, control, bidi and zero-width characters removed, white space collapsed, cut at a word to 60 characters counted as user-perceived characters and at most 240 code units, so a cut never splits a surrogate pair and combining marks cannot stretch it, and none when the message, as typed or with format characters dropped, holds a stored secret value or a token; an operator's title is checked again on every read and hidden once it holds a stored value (`runtime/lib/conversation.ts:1232`, `runtime/lib/conversation.ts:1314`, `.skilled/bin/bots.cjs:1902`). `listConversations` and `searchConversations` carry `title`, the list also `titleSource`, and `removeConversation` unlinks the title file with the conversation, so a reset, a delete or a prune drops it (`runtime/lib/conversation.ts:928`, `runtime/lib/conversation.ts:1058`, `runtime/lib/conversation.ts:1013`). `titleSecrets` gathers every value a shown title is checked against, for the list, the search and the chat loop's opening line alike; when the vault cannot be read every title is withheld, the verb says so on stderr and still answers (`runtime/lib/conversation.ts:1280`, `.skilled/bin/bots.cjs:1837`). The conversation file is never rewritten for a title, and the transcript envelope does not change.
- **Aliases.** `resolveBotAddress` answers an address with the id first and an alias second, and refuses an alias two bots share `alias-ambiguous` (`runtime/lib/conversation.ts:554`); the network transports that accept addressed text (Telegram, Slack, Signal, WhatsApp, Discord, Teams and Matrix) call it through `addressedBot` only after the roster gate (`runtime/lib/conversation.ts:565`). `parseAddress`, the positional bot of `bots chat` and those seven network transports resolve through it, so a message to `@<alias>` is stored and queued under the bot id. `botDisplayName` shows the alias in the CLI reply head and notices and the terminal channel's reply head (`runtime/lib/conversation.ts:571`). The checker refuses a duplicate alias and an alias equal to an id (`scripts/bot-check.cjs:510`). `bots status --json` carries `alias` on each bot row and `checkout.aliases`.

A channel is a chat network a conversation can travel over. `channel.ts` defines the contract every transport fills and holds the channel config, the locks, the seen records and the listen lease (`runtime/lib/channel.ts:272`, `runtime/lib/channel.ts:1139`).

| Transport | How it connects | Network side | Evidence |
|---|---|---|---|
| `channel-telegram.ts` | Long polling of the Bot API | Outbound only | `runtime/lib/channel-telegram.ts:72`, `runtime/lib/channel-telegram.ts:356` |
| `channel-slack.ts` | Socket Mode over one outbound socket, with an app token and a bot token | Outbound only | `runtime/lib/channel-slack.ts:76`, `runtime/lib/channel-slack.ts:435` |
| `channel-signal.ts` | A local `signal-cli` daemon | Loopback, `127.0.0.1:8080` | `runtime/lib/channel-signal.ts:66`, `runtime/lib/channel-signal.ts:195` |
| `channel-whatsapp.ts` | A webhook listener that checks the signature header of each request | Loopback bind, `127.0.0.1:8787`. The tunnel job carries the public route, and an `own` tunnel stays the operator's | `runtime/lib/channel-whatsapp.ts:65`, `runtime/lib/plist-render.ts:61`, `runtime/lib/plist-render.ts:329` |
| `channel-ntfy.ts` | One outbound notice post per notice, and an outbound reply stream when a reply topic is linked | Outbound only | `runtime/lib/channel-ntfy.ts:475` |
| `channel-discord.ts` | The Gateway over one outbound WebSocket, with REST for each send and edit | Outbound only | `runtime/lib/channel-discord.ts:463` |
| `channel-teams.ts` | A webhook listener on `/api/messages` behind the operator's HTTPS ingress | Loopback bind, `127.0.0.1:8790`; setup builds no tunnel | `runtime/lib/channel-teams.ts:75`, `runtime/lib/plist-render.ts:75`, `runtime/lib/channel-teams.ts:565` |
| `channel-webpush.ts` | Encrypted pushes outbound and a page server on loopback for answers | Loopback bind, `127.0.0.1:8789`; the operator's HTTPS ingress forwards the stored origin | `runtime/lib/channel-webpush.ts:87`, `runtime/lib/plist-render.ts:67`, `runtime/lib/channel-webpush.ts:522` |
| `channel-imessage.ts` | A read-only poll of `~/Library/Messages/chat.db` and `osascript` posts | None; local database only, on a Mac | `runtime/lib/channel-imessage.ts:639` |
| `channel-sms.ts` | A signed Twilio webhook listener and outbound Messages API posts | Loopback bind, `127.0.0.1:8788`; the operator's HTTPS ingress forwards the webhook | `runtime/lib/channel-sms.ts:66`, `runtime/lib/plist-render.ts:64`, `runtime/lib/channel-sms.ts:360` |
| `channel-email.ts` | IMAP IDLE inbound and SMTP outbound through the bound mail client | Outbound only | `runtime/lib/channel-email.ts:925` |
| `channel-matrix.ts` | A `/sync` long poll and `PUT` sends over the client-server API | Outbound only | `runtime/lib/channel-matrix.ts:732` |
| `channel-terminal.ts` | Lines on stdin | None | `runtime/lib/channel-terminal.ts:182` |

- **Listeners.** `bots channel listen <channel>` takes the listen lease, probes the transport, starts it and drains the send queue on a 60-second tick. One listener per channel can hold the lease (`.skilled/bin/bots.cjs:2982`, `.skilled/bin/bots.cjs:3059`, `.skilled/bin/bots.cjs:3149`).
- **Links.** `bots channel link` prints a one-time code. A chat that sends the code back is linked to an actor, and a limited number of wrong codes locks the chat out (`runtime/lib/channel-link.ts:594`, `runtime/lib/channel-link.ts:852`, `runtime/lib/channel-link.ts:755`).
- **The roster.** `operators.json` names one owner and its members. Two callers write it: `bots channel roster`, and the roster step of `bots setup channel` after a typed yes (`runtime/lib/channel-link.ts:321`, `runtime/lib/channel-link.ts:174`, `runtime/lib/channel-setup.ts:522`).
- **Prompts in a chat.** A parked question sent to a chat is indexed, so a short reply can be matched to the item it answers (`runtime/lib/channel-approval.ts:653`, `runtime/lib/channel-approval.ts:1407`).
- **The send queue.** Every outbound message is a file with a state: queued, sending, delivered, failed or unknown. A message whose send may have landed is never sent again (`runtime/lib/channel-queue.ts:591`, `runtime/lib/channel-queue.ts:73`).

**The network edge.** Each loopback listener in `SERVICE_PORTS` faces the internet through an ingress: the `tunnel:whatsapp` job for WhatsApp, or the operator's own tunnel or TLS proxy for Teams, web push and SMS `[built: channel-setup]`:

```text
 Meta (WhatsApp Cloud API) ──https──▶ cloudflared ──▶ 127.0.0.1:8787
        public side                  tunnel:whatsapp    channel-whatsapp.ts listener

 Operator ingress / TLS proxy ──https──▶ 127.0.0.1:8790 ──▶ channel-teams.ts (/api/messages)
 Operator ingress / TLS proxy ──https──▶ 127.0.0.1:8789 ──▶ channel-webpush.ts page server
 Operator ingress / TLS proxy ──https──▶ 127.0.0.1:8788 ──▶ channel-sms.ts webhook listener

 channel-signal.ts ──▶ 127.0.0.1:8080 ──▶ signal-cli daemon ──▶ Signal network
                        loopback            daemon:signal         outbound

 channel-telegram.ts, channel-slack.ts, channel-discord.ts, channel-ntfy.ts,
 channel-matrix.ts, channel-email.ts ──▶ outbound connections only
 channel-imessage.ts ──▶ local Messages database on a Mac
```

The tunnel and the daemon jobs are `[built: channel-setup]`, and the tunnel forwards a public hostname to the loopback listener the WhatsApp transport binds (`runtime/lib/plist-render.ts:48`, `runtime/lib/plist-render.ts:329`). Teams, web push and SMS bind their own loopback ports from `SERVICE_PORTS` and rely on the operator's ingress; setup builds no tunnel for them. Neither setup module binds a public address. The event listener binds `127.0.0.1` as well and answers `GET /healthz` `[built: event-intake]`.

A chat may start a run only when `mayStartFromChat` allows it: the channel's trust tier is checked first, then the roster, and an unlink drops the channel's pending link code (`runtime/lib/channel-link.ts:286`, `runtime/lib/channel-link.ts:672`) `[built: trust-gates]`. `bots channel list` reports whether each listener is up, the prompts a chat holds and the actors a chat refused (`.skilled/bin/bots.cjs:2498`, `.skilled/bin/bots.cjs:2507`) `[built: channel-health]`. An answered prompt is edited in place on every channel that declares edit (Telegram, Slack, Discord, Teams and Matrix), a Slack run's later messages stay in its thread, and `bots channel list` shows the WhatsApp window of each linked chat `[built: channel-messages]`.

### The terminal app and its CLI boundary

The terminal app is the binary `bots-ui`, built from the crate `.skilled/skills/system-skilled-bots/runtime/bots-tui/`. `bots ui` finds the binary, compares contract numbers and starts it with the repository and the Skilled tree as arguments. It refuses with a named cause when the binary is missing or speaks another contract (`.skilled/bin/bots.cjs:5171`, `.skilled/bin/bots.cjs:5199`, `.skilled/bin/bots.cjs:5210`).

The boundary is the CLI and nothing else. The crate reads no state file and imports no runtime code. `src/cli/` is the only module that runs the bots CLI, and every bots call is `node .skilled/bin/bots.cjs`; the crate also starts `git ls-files` for the file picker (`data.rs`), the editor (`external_editor.rs`) and the clipboard and opener tools through `run_helper` (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/cli/argv.rs:42`).

| Direction | Call | Evidence |
|---|---|---|
| Read | `bots status --json`, `bots activity --json`, `bots inbox --json`, `bots routines --json`, each with `--repo` | `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/cli/argv.rs:56` |
| Read | `bots inbox --json --with activity,status`, with `--repo`, when the inbox and a surface beside it are due together | `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/cli/read.rs:173` |
| Read | `bots chat <id> --transcript --json`, with `--conversation` for a named one | `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/cli/argv.rs:161`, `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/cli/argv.rs:174` |
| Read | `bots chat <id> --list --json` | `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/cli/argv.rs:189` |
| Write | `bots answer --scope once`, `--scope deny` or `--scope always --expires <hours>` | `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/cli/argv.rs:66` |
| Write | `bots run`, `bots pause`, `bots resume`, `bots enable` or `bots disable`, each on one bot | `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/cli/argv.rs:86` |
| Write | `bots chat <id> --message -`, with the text on stdin and `--conversation` for a named one | `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/cli/argv.rs:226`, `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/cli/argv.rs:244` |

- **One contract number.** Every `--json` payload carries `PAYLOAD_CONTRACT`, and the crate holds the same number as `CONTRACT`. `bots ui` refuses to start a binary that disagrees (`runtime/lib/contract.ts:17`, `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/lib.rs:70`). `tests/payload-contract.vitest.ts` prints the chat transcript, the conversation list and the inbox with grants from a real CLI and fails when one changes shape while the number stays, or when a crate sample holds a key the runtime no longer prints `[built: other-recommendations]`.
- **A prebuilt binary.** `bots ui --download` asks one typed yes, then installs the macOS binary from the release tagged `bots-ui-contract-<n>` only when three checks pass, each guarding against one thing. The contract check keeps out a release built for another payload contract. The SHA-256 against the release manifest catches a corrupted download or one asset swapped on its own; it cannot catch a compromised release, because the manifest comes from that same release. The build attestation, checked with `gh attestation verify --repo <repo> --signer-workflow <repo>/.github/workflows/bots-ui-release.yml --source-ref refs/heads/main` on a private copy that is neither executable nor at the install path, is what ties the bytes to a build of the release workflow on `main`, so the release must be dispatched from `main`; a missing `gh` refuses `ui-attestation-unavailable`, a gh that does not answer within 60 seconds `ui-attestation-timeout` and a failed verify `ui-attestation-failed`, all exit 4 with no bypass (`.skilled/bin/bots.cjs:5075`, `scripts/bots-ui-release.cjs:153`). A final address that is not https refuses `ui-download-insecure`, and a disk error `ui-install-failed` with no staged file left. The `Bots UI Release` workflow's build job holds a read-only token, builds both macOS targets, writes the manifest and checks each asset with the same call; its publish job, the only one with write, id-token and attestation permissions, runs only when a maintainer starts it with `publish` set and records one build attestation per binary before the upload `[built: other-recommendations]`.
- **The bar still holds.** A child of the screen inherits the screen's environment unchanged, so a screen opened inside a bot run meets the CLI's refusal on every write (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/cli/child.rs:58`).
- **Optional fields read ahead of the runtime.** An activity row may carry `reason` and `detail`, a working row `progress` with `outputBytes`, `lastOutputAt` and `lastEvent`, a routine's last run `reason`, and the status read's checkout `waitingElsewhere` as a list of `{identity, waiting}`. The screen draws the reason on a failed or a stopped row, the progress as a working row's second line and the summed count of waits in other identities as `<n> waiting elsewhere` on the header line, from 60 columns. A conversation draws no header line. The screens that are not a conversation keep it. Every field defaults, so a payload without them parses and the screen draws as before (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/model.rs:150`). The command menu's `stop` sends `bots stop -- <bot>`, which the CLI answers with its own refusal where the verb is missing. A bot that never ran stands last in the bots list, under Idle, named from the status read's rows.
- **Open bots.** Bots stay open in an order that `Ctrl+Left`, `Ctrl+Right` and `Ctrl+W` use, but no row draws them and nothing on the page closes them by mouse. The bots list and the slash commands reach them (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/tabs.rs`, `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/keys/shell.rs:507`, `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/screens/bot_page.rs:1064`, `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/footer_keys.rs:803`).
- **The bots list.** The conversation takes the whole terminal at every width, and the bots list opens as a layer over it with `Option+S` or `/bots` and closes with `Esc`, which gives the draft, the caret, the scroll and the mode back (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/keys/shell.rs:453`, `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/screens/mod.rs:664`, `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/mod.rs:659`). It lists every bot the status read names in attention order: a waiting question first, then the rows of other repositories where one waits, then a failed run not seen yet, then a run at work, then the rest, and last a bot that has never run (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/attention.rs:713`). While the first read of the questions has failed, a bot the status read names as asking counts as waiting (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/attention.rs`). Each bot takes one main row with its mark, name, status and age, and a question or news that does not fit wraps whole on the rows under it (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/sidebar.rs:601`). Wherever the screen names a bot it draws the bot's alias when only that bot holds it, else its id (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/identity.rs:113`).
- **One child per refresh.** A poll's fetches merge into one `Effect::FetchRefresh` in the reducer and run as one `Job::FetchRefresh` on the read worker, so a refresh that owes the inbox and a surface beside it costs one child. The bot page keeps its own `show` and `chat --transcript` children beside it, a surface that is the only one due keeps its plain read, a failed call or a document that does not parse marks every surface it asked for and a failed part marks only its own. A merged call that times out is the one exception: it marks the other surfaces timed out and reads the inbox once on its own, so a slow part never keeps needs-you items off the inbox (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/reads.rs:124`, `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/cli/read.rs:138`, `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/cli/read.rs:175`).
- **A quiet screen polls slower.** The screen polls every 5 seconds while something changes and every 10 once a poll found nothing new. A key, a paste, a landed answer, verb or chat send, a failed read or a read whose rows changed brings the 5-second poll back, and a key pulls the next poll to at most 5 seconds away (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/reads.rs:79`).

The open question draws one numbered list of answers with a `❯` mark on the chosen one. A number, Up, Down or a click chooses and `Enter` or a click on `Send` sends, so every answer takes two steps. The answers, `Send`, `Change`, `Take back` and the footer hints are buttons. A press arms one and the release over the same one acts. `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/screens/buttons.rs` lists the buttons of a frame and `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/app.rs` holds back a press that came too soon. Any letter opens the line for the operator's own words, and on a permission those words are a No with a reason. The text wraps to the card and pages with PgUp and PgDn, and `↓ N more lines` counts what was not drawn. The model of the card is `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/card.rs`, its rows are built in `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/overlay/card.rs` and its keys stand in `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/keys/overlay.rs` `[built: trust-gates]`.

A payload that lacks its envelope key is a parse error, not an empty view, because the four payload structs carry no container-level default (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/model.rs:22`, `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/model.rs:24`, `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/model.rs:165`, `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/model.rs:229`). A read cancelled at quit is `FailKind::Cancelled` and its line says the read stopped at quit, so it is never shown as a timeout (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/cli/read.rs:83`, `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/messages.rs:24`). The binary reads environment variables only to choose how it draws and signals, never to find a state file: `NO_COLOR`, `TERM`, `COLORTERM`, `TERM_PROGRAM` and `BOTS_NO_MOTION` at start for the palette, the colour tier and the spinner, `TMUX` and `KITTY_WINDOW_ID` under `--bell` for the form of a notice, and `VISUAL` or `EDITOR` for the external editor (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/main.rs:9`, `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/notify_osc.rs:114`, `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/external_editor.rs:132`). Besides the frame it writes two kinds of bytes to the terminal: the title, saved on entry, set to `bots` or `! <n> waiting - bots` and restored on exit, and, with `--bell`, one notification or bell byte for each waiting item no earlier notice named, naming its bot and the first words of its question, plus one per failed run under `--bell-failed` (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/terminal.rs:84`, `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/terminal.rs:89`, `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/app.rs:66`, `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/app.rs:263`). Neither starts, queues or answers anything. A timed-out answer's error carries the `bots answer` command that re-runs it (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/cli/write.rs:84`) and the prompt draws it (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/overlay.rs:237`) `[built: screen-fixes]`. The header flags each channel whose listener is down `[built: channel-health]` (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/header.rs:127`).

The screen's command menu opens with `Ctrl+P` or `/` (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/keys/shell.rs:69`, `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/keys/shell.rs:78`) and lists the six verbs `run`, `stop`, `pause`, `resume`, `enable` and `disable`, then `print` for the shown bot, its named conversations, the runs on its page, `expired` while old questions stand, `health`, `settings`, the three filters `needs you`, `answered` and `answered today`, `ask`, one `answer` per waiting question, `permissions` for the page of what runs without asking, `take back` while an answer can be taken back, `no questions` where the shown bot's open approval can take it, `edit`, `ask why`, `rename`, `fields` and `refresh` for what has no letter on the page, and the key labels of the context it opened from that resolve to one action (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/palette.rs:48`, `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/palette.rs:182`, `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/palette.rs:435`). There is no `open` command and no `bot` command: the page already shows one bot, and `Alt+J` and `Alt+K` show the next or the previous bot. Each verb draws a confirm line and sends `bots <verb> --repo <checkout> -- <bot>` only on a second `Enter` while the line is shown (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/cli/argv.rs:86`, `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/update/shell.rs:187`, `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/keys/shell.rs:210`, `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/keys/shell.rs:228`) `[built: screen-commands]`. The command menu lists the shown bot's conversations from `bots chat --list --json --repo <checkout> -- <bot>` (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/cli/argv.rs:189`), which `listVerb` answers (`.skilled/bin/bots.cjs:1844`), and the list is a read that stays open inside a bot run (`.skilled/bin/bots.cjs:5650`) `[built: screen-commands]`. The first-run page draws on the bot page once a status read lands and names no bot. It says the CLI answered, whether the status index is built and that no bot is installed, and names `bots status --rebuild` for the index, `/bots:create` for the first bot and `bots setup` for the whole first run. It starts nothing (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/screens/mod.rs`, `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/first_run.rs:78`) `[built: screen-commands]`.

The first-run page also names `bots setup`, the one command that sets the repository up (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/components/first_run.rs:33`) `[built: first-run-setup]`. A permission card has a row that also skips the same question for a time, with the end the operator picks on that row (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/card.rs`) `[built: grants-and-skills]`. No tagged change moves the contract number or lets the crate read a file.

The bot page draws one timeline of messages, run events and question cards with no schedule line above it, and the run-detail sheet shows the run's reason, start, cost and steps. There is no Routines tab on the one screen `[built: routine-clock]`.

### Setup

Setup is built. `bots setup channel` takes one channel from nothing to a linked chat `[built: channel-setup]`, and `bots setup` takes a repository from nothing to a first bot (`.skilled/bin/bots.cjs:3601`) `[built: first-run-setup]`.

```text
 /doctor:install ──▶ /doctor:bots ──▶ bots setup --check --json      (reads only)

 screen first-run page ──names──▶ bots setup                          (typed by the operator)

 bots setup ──▶ pre-parse bar check ──▶ stage one: scripts/setup-bootstrap.cjs
                                              │ Node range, npm, tsx, then npm ci after a yes
                                              ▼
                                   stage two: runtime loads
                                              │
                first-run-setup.ts ───────────┤
                channel-setup.ts ─────────────┴──▶ setup-steps.ts ──▶ setup.json
                                                        │
        ┌───────────────┬───────────────┬───────────────┼──────────────┬──────────────┐
        ▼               ▼               ▼               ▼              ▼              ▼
   secrets.ts    channel-link.ts   transport       installer.ts   state-root.ts   host-tools.ts
                 channel.ts        probe()         plist-render   repo-config.ts       │
                                                                  identity.ts          ▼
                                                                          consent, then brew, npm,
                                                                          cargo, signal-cli, cloudflared
```

The drawing follows `bots setup`. Both halves are built and cited below.

- **Verbs.** `bots setup channel <channel> [--check [--json]] [--remove]` sets up one channel, and it parses as a sub of the `channel` verb, so it adds no verb of its own (`runtime/lib/channel-setup.ts:1517`, `.skilled/bin/bots.cjs:1035`) `[built: channel-setup]`. `bots setup` sets up a repository and calls the channel setup as one of its steps (`.skilled/bin/bots.cjs:3601`, `runtime/lib/first-run-setup.ts:1250`) `[built: first-run-setup]`.
- **Steps.** Each step can check itself, apply itself and undo itself. Every run checks every step again from the top and applies only the first that is not done, so a rerun resumes and a finished setup changes nothing (`runtime/lib/setup-steps.ts:375`) `[built: channel-setup]`.
- **Consent.** One function in the CLI prints the exact commands, asks for a typed yes and accepts nothing else (`.skilled/bin/bots.cjs:3340`). The channel setup sits behind it: `brew` installs `signal-cli` and `cloudflared`, every launchd job is installed and enabled, and the first roster owner is written, each after one typed yes (`runtime/lib/channel-setup.ts:236`, `runtime/lib/channel-setup.ts:505`, `runtime/lib/channel-setup.ts:541`) `[built: channel-setup]`. The `npm` and `cargo` steps, `cargo` building the terminal app and `brew` installing `rust` belong to the first run and go through the same function (`.skilled/bin/bots.cjs:3649`, `.skilled/bin/bots.cjs:3388`, `runtime/lib/host-tools.ts:39`) `[built: first-run-setup]`.
- **No tty.** Without a tty, only the check form runs. Any other form prints the pending commands, changes nothing and exits 4. This is why an AI session can check a setup and name the command, and cannot run it (`.skilled/bin/bots.cjs:3501`, `.skilled/bin/bots.cjs:3510`, `runtime/lib/setup-steps.ts:91`) `[built: channel-setup]`.
- **Doctor.** `/doctor:install` gains a step that runs `/doctor:bots`, and `/doctor:bots` gains a read-only leg that runs `bots setup --check --json` and names the setup command. No doctor route runs setup (`.skilled/commands/doctor/_routes.yaml:728`, `.skilled/commands/doctor/assets/doctor-install-presentation.txt:127`) `[built: first-run-setup]`.

---

### The software factory

`runtime/factory/` turns tickets and pull requests of one repository into checked commits. `scripts/factory.cjs` parses the arguments and holds no rule. `bots setup factory` is a form of the `setup` verb that walks the eight steps of `factory/setup.ts` through `setup-steps.ts` under the scope `factory` (`.skilled/bin/bots.cjs:3600`). Both programs load TypeScript with the runtime's own `tsconfig.json` and with the tsx cache off, so a file in the current folder or in the temp folder cannot run its code.

| Module | Owns |
|---|---|
| `profile.ts` | The settings, their closed-key parser, the reading of `bots/factory.json` from the HEAD commit of the clone and the check of its approval |
| `propose.ts`, `setup.ts` | The proposal from the repository's manifests and the ordered setup steps |
| `factory-state.ts`, `records.ts` | The state folder under the user state root, the lock and the record types |
| `feeder.ts`, `rules/*.ts` | One cycle and the rules `fix`, `review`, `parity`, `ticket`, `upkeep` and `standards`, asked in that order, with at most one new run |
| `clone-prep.ts`, `host-check.ts` | The reset of the factory clone and the start command of every bot, judged before a run |
| `tracker.ts`, `tracker-clickup.ts`, `tracker-github.ts`, `github-client.ts` | Tickets, comments, issues and one App token per purpose |
| `diff-guard.ts`, `commit-build.ts`, `outgoing-text.ts`, `publisher.ts` | The checks on the exact tree, the commit built without hooks, the secret scan and the publish steps |
| `design-map.ts`, `design-figma.ts`, `capture.ts`, `parity-compare.ts`, `component-use.ts`, `parity-report.ts` | The `factory-parity` check: the map, the frozen design, the confined capture, the comparison and the page |
| `person-verbs.ts` | `run`, `approve`, `answer`, `status`, `ui`, the local `parity` look and the request for a check of a task |

| Job or record | What it is |
|---|---|
| Factory job | The installer job kind `factory`, in the launchd table above |
| Bot job, `job/current.json` | What the feeder writes for one run. A bot reads it and cannot write it. It holds no ticket text |
| Publish job, `jobs/<job-id>.json` | One finished run on its way to GitHub, safe to run again after a kill |

The state of a factory lies in `<user state root>/factory/<owner>/<name>/` with its own bots state root `bots-state/`, so a drain in your own checkout cannot run a factory request. The settings file `bots/factory.json` is not read by the bots runtime. A `factory-parity` check starts when a ClickUp task arrives with its tag in its status, or through `factory.cjs parity <task id>`, which stores a request under `check-requests/`. The feeder lists these before any hold and again every `pollSeconds` while a bot runs. It files the rule issues of a `factory-standards` check before the item leaves `working`, and an issue starts work only after a person set the trigger label on it. [runtime/factory/README.md](./runtime/factory/README.md) describes the profile, the cycle and the guard.

---

## 5. HOOK AND PLUGIN INTEGRATION

Nothing calls into the runtime library except the CLI and the definition checker. Everything below reaches the system through one of those two.

| Caller | Enters through | What it may do | On failure | Evidence |
|---|---|---|---|---|
| The git post-commit hook | `bots enqueue --git-commit <sha>` | Queue one request per bot with a git-hook trigger, only when `bots/config.json` opts in. It never runs a bot, so a commit never waits on an agent | A refused enqueue prints one `bots:` line on stderr. The hook never blocks a commit | `.skilled/scripts/git-hooks/post-commit:120`, `.skilled/scripts/git-hooks/post-commit:157` |
| An AI session, through `/bots:create`, `/bots:run`, `/bots:schedule` or `/bots:status` | The CLI, within the mode's tool limits | What the mode's row in `mode-registry.json` allows | The command reports the CLI's refusal and its exit code | `mode-registry.json:50` |
| The skill advisor | `graph-metadata.json`, `description.json` and the compiled route | Pick this hub and one of its modes for a prompt. It runs nothing | An unknown intent falls back to a checklist that asks which mode is meant | `ROUTER.md:111` |
| `/doctor:bots` | `scripts/bot-check.cjs` | Read a repository's `bots/` folder and name each failed invariant. Exit 0 passes, 1 names a failed invariant, 2 is a usage or setup fault | Read-only, so a failure changes nothing | `.skilled/commands/doctor/bots.md:33`, `scripts/bot-check.cjs:178` |
| launchd | The seven job kinds in section 4 | Start `bots run`, `bots drain --scheduled`, `bots channel listen <channel>`, `bots intake listen <provider>`, `bots gateway serve` or one of the two service jobs with a pinned environment | A job that dies before the runner writes a record still leaves its output in `agent-logs/` | `runtime/lib/state-root.ts:1454` |
| The terminal app | The CLI calls listed in section 4 | Read four payloads, a conversation list and a transcript, answer an item, send a chat message and send six verbs on one bot | A failed read shows its first stderr line. A read times out after 10 seconds and a write after 30 | `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/cli/argv.rs:42` |
| A chat network | A transport inside `bots channel listen` | Link a chat, answer a prompt the chat holds or start one run | A direct chat with no link can only pair by sending back the one-time code. Anything else from it is dropped | `runtime/lib/channel-link.ts:734` |

**What the runtime calls out to.**

- **The deep-loop runtime.** The lease, atomic writes, the executor config, the audited executor command and the append gateway come from `system-deep-loop/runtime/` (`runtime/lib/dispatch.ts:24`). The audited command passes both run markers to the child (`.skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts:165`). Its asynchronous form gives what the blocking form gives: the stdout file, the `onStdout` and `onStderr` sinks, the caller's `dispatchEnv` keys behind the same gate, the echo switch, the completion check, the unavailable marker and the provenance check. A key outside the gate throws before any receipt, and the child runs in its own process group, which gets SIGTERM at the bound and SIGKILL after the grace even when its leader has exited (`.skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts:1939`, `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts:2158`). The blocking form stays for the deep-loop iteration dispatch (`.skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts:1748`, `.skilled/skills/system-deep-loop/runtime/scripts/dispatch-iteration.cjs:611`).
- **sk-git.** A worktree bot's tree is numbered by the sk-git naming script, so bot trees and human trees share one sequence (`runtime/lib/isolation.ts:47`).
- **sk-code.** The repository identity resolver is shared, so a bot and a human session agree on which repository they are in (`runtime/lib/repo-config.ts:159`).
- **Connectors.** A run that names apps gets a connector config filtered to those apps (`runtime/lib/apps.ts:26`).
- **The host.** `launchctl` and `plutil` through the installer's seams, the keychain through the vault and the desktop notifier through delivery (`runtime/lib/installer.ts:575`, `runtime/lib/secrets.ts:258`, `runtime/lib/delivery.ts:312`).

**Integration added later.**

- `/doctor:install` runs `/doctor:bots`, which runs `bots setup --check --json`. The chain reads and never writes (`.skilled/commands/doctor/_routes.yaml:728`, `.skilled/commands/doctor/assets/doctor-install-presentation.txt:127`) `[built: first-run-setup]`.
- `/doctor:bots` shows the workflow file findings in their own block `[built: declared-workflows]`.
- Three event providers reach the intake listener: ClickUp, GitHub and Linear. ClickUp starts runs, while a GitHub or Linear event is verified and then filtered, because only clickup is in `EVENT_SOURCES`. The listener binds loopback only, so a provider reaches it through a route the operator supplies `[built: event-intake]`. The user guide has a section on that route `[built: guide-refresh]`.
- The channel setup needs two outside tools, each reaching this machine through the consent function: `brew` installs `signal-cli` or `cloudflared`, and the tool then runs as the launchd job a typed yes approved, and `signal-cli link` runs once on the terminal so the operator can scan its code (`runtime/lib/channel-setup.ts:373`) (`runtime/lib/host-tools.ts:36`, `.skilled/bin/bots.cjs:3340`) `[built: channel-setup]`. The first run adds `npm`, `cargo` and `brew` installing `rust` behind the same function (`scripts/setup-bootstrap.cjs:372`, `runtime/lib/host-tools.ts:39`) `[built: first-run-setup]`.

---

## 6. ENFORCEMENT AND VERIFICATION

### The child-write bar

**The rule.** No bot may start, queue, schedule or answer a run of any bot, its own included. A run is started only by an operator, a schedule, a commit, a chat message or a drain.

**How a bot run is recognised.** `buildGuardEnv` puts two markers into the child's copy of the environment: `AI_SESSION_CHILD=1` and `SKILLED_BOT_RUN_ID` with the run id (`runtime/lib/dispatch.ts:911`, `runtime/lib/dispatch.ts:65`). The parent process is not marked, which is why the drain can queue and run. `isBotChild` answers yes when the run id is a non-empty string or the child flag is `1` (`.skilled/bin/bots.cjs:672`).

**Where it is enforced today.** There are three enforcement points in the CLI: the per-verb checks, the channel check and four bars that run before the arguments are parsed. One more sits in the commit hook.

| Point | What it refuses inside a bot run | What stays open | Evidence |
|---|---|---|---|
| 1. The per-verb checks in `main` | `bots remember` writes | `--list` | `.skilled/bin/bots.cjs:5642` |
| | `bots chat` sends | `--transcript`, `--list` and `--search` | `.skilled/bin/bots.cjs:5650` |
| | `bots status --rebuild` and `--unregister` | Plain status, `--json`, `--all` | `.skilled/bin/bots.cjs:5663` |
| | Every form of sixteen verbs: `answer`, `enable`, `skill`, `fixture`, `run`, `disable`, `pause`, `resume`, `stop`, `enqueue`, `drain`, `schedule`, `intake`, `gateway`, `host` and `bridge`. `bots gateway` is refused before its own parser runs | Nothing | `.skilled/bin/bots.cjs:515`, `.skilled/bin/bots.cjs:5669` |
| | `bots secret set` and `bots secret forget` | `secret list` | `.skilled/bin/bots.cjs:5675` |
| 2. The check in `runChannelVerb` | Every `bots channel` form: link, unlink, roster add, roster remove, send, drain, listen | `channel list`, `channel roster list` | `.skilled/bin/bots.cjs:3549`, `.skilled/bin/bots.cjs:3548` |
| 3. The pre-parse bars in `main`: the setup bar | Every form of `bots setup` and `bots setup channel`, `--check` and a malformed form included | Nothing | `.skilled/bin/bots.cjs:3219`, `.skilled/bin/bots.cjs:5562`, `.skilled/bin/bots.cjs:3540`, `.skilled/bin/bots.cjs:3606` |
| The intake bar | Every form of `bots intake` | Nothing | `.skilled/bin/bots.cjs:3273`, `.skilled/bin/bots.cjs:5568`, `.skilled/bin/bots.cjs:3750` |
| The workflow bar | Every form of `bots workflow approve` | `workflow check` | `.skilled/bin/bots.cjs:3321`, `.skilled/bin/bots.cjs:5574` |
| The grants bar | Every form of `bots grants`, the list included | Nothing | `.skilled/bin/bots.cjs:3305`, `.skilled/bin/bots.cjs:5580` |
| The post-commit hook | The enqueue for a commit made inside a bot run, so a bot that commits cannot queue itself | A commit by a dispatched session that is not a bot run | `.skilled/scripts/git-hooks/post-commit:136` |

Every write refusal prints `bots: child-write-refused`, with the verb named in most cases, and exits 2 before the runtime loads. `bots runs show` and `bots show --follow` are the two read refusals: each prints `bots: child-read-refused` and exits 2 (`.skilled/bin/bots.cjs:5785`). The pure reads stay open on purpose: `bots list`, `bots show` without `--follow`, `bots inbox`, `bots activity`, `bots routines`, `bots runs` except `runs show`, `bots workflow check` and `bots ui`.

**What the bar is not.** It is a bar against the ordinary case and not an authentication. A child runs as the same OS user as the operator, so a child that clears the markers is not stopped by it (`.skilled/bin/bots.cjs:672`). The check lives in the CLI. No module in `runtime/lib/` refuses on the markers, so code that imports the library directly is outside the bar. The per-verb and channel checks run after the arguments are parsed, so a malformed command from a child ends in a usage error before it reaches either of them (`.skilled/bin/bots.cjs:5604`). The four bars are the exception, because they read the words ahead of the parser. Nothing runs either way.

**A second guard.** The audited executor command carries the deep-loop recursion guard. A run it refuses ends with exit code 3 (`runtime/lib/run-context.ts:43`, `runtime/lib/dispatch.ts:174`).

**Bar changes added later.**

- `bots setup` uses the same pre-parse check (`.skilled/bin/bots.cjs:3606`) `[built: first-run-setup]`.
- `bots workflow approve` is refused by its own bar before its arguments are parsed `[built: declared-chain]`. `bots intake` is in the refused set, refused before its arguments are parsed `[built: event-intake]`.
- `bots grants` is refused in every form before its arguments are parsed, and the standing answer is a form of `bots answer`, which is already refused `[built: grants-and-skills]`.
- The screen's new run, stop, pause, resume, enable and disable commands go through the CLI, so the sixteen-verb check already covers them `[built: screen-commands]`.
- A workflow chain does not weaken the rule. The drain process queues the next step, and the drain is not a bot's child `[built: declared-chain]`.
- `bots runs` and `bots workflow check` are reads and stay open `[built: record-provenance]` `[built: declared-workflows]`.

### Other gates

**Definition checker.** `scripts/bot-check.cjs` checks every `BOT.md`, every `bots/<workflow-id>.workflow.yaml` and `bots/config.json` against named invariants, using the runtime's own parsers. `/doctor:bots` runs it by hand and every bot schedule install runs it as part of the preflight (`scripts/bot-check.cjs:178`, `runtime/lib/installer.ts:902`). Command: `node .skilled/skills/system-skilled-bots/scripts/bot-check.cjs <checkout-root>`.

**Definition approval.** An unattended run refuses a definition, a config or an `AGENTS.md` whose hash no operator approved (`runtime/lib/approval.ts:328`).

**Identity guard.** Install and enqueue refuse while the repository identity is unknown. The guard reads `bots/config.json` itself, so no caller can skip a declared identity (`runtime/lib/identity.ts:112`).

**Posture.** A sandbox and isolation pair the executor cannot honor is refused before dispatch (`runtime/lib/posture.ts:116`).

**Seatbelt.** A gate-only kind, which is cli-claude-code, cli-opencode or cli-pi, honors `workspace-write` only where `bots/config.json` sets `seatbelt` to `required`: the dispatch seam then wraps the built command in `/usr/bin/sandbox-exec` with a write-confining profile built from the run's roots, its git folders and the git files a commit never writes, while an absent key leaves every verdict and command line as it was and a host without the launcher refuses that posture rather than running unconfined (`runtime/lib/seatbelt.ts:143`, `runtime/lib/dispatch.ts:1320`, `runtime/lib/repo-config.ts:137`).

**Capability report.** `scripts/capability-report.cjs` joins each catalog feature's "Validation And Tests" rows to a vitest JSON report and a cargo test log and prints one row per feature: `pass` only when every automated test it lists passed, `fail` when one failed, and `not run` for a feature with no automated test or a test missing from the results, never a pass. It runs no test itself and exits 1 when a feature failed (`scripts/capability-report.cjs:116`) `[built: other-recommendations]`. Command: `node .skilled/skills/system-skilled-bots/scripts/capability-report.cjs --vitest <report.json> --cargo <test.log>`.

**Roster.** An answer from a chat is refused unless `operators.json` names the actor (`runtime/lib/channel-link.ts:204`).

**Vault.** Only `secrets.ts` returns a value, and a listing never prints one (`runtime/lib/secrets.ts:938`).

**Payload contract.** `bots ui` refuses a binary whose contract number differs from the CLI's (`.skilled/bin/bots.cjs:5210`).

**Test surfaces.**

| Surface | Where | Command |
|---|---|---|
| Runtime suites, one per module and per CLI leg | `runtime/tests/` | `npm --prefix .skilled/skills/system-skilled-bots/runtime test` |
| Type check | `runtime/` | `npm --prefix .skilled/skills/system-skilled-bots/runtime run typecheck` |
| Commit hook leg | `runtime/tests/post-commit-leg.test.sh` | `bash .skilled/skills/system-skilled-bots/runtime/tests/post-commit-leg.test.sh` |
| Terminal app | `.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/` | `cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/runtime/bots-tui/Cargo.toml` |
| Child refusals | `runtime/tests/cli-run.vitest.ts`, `runtime/tests/secrets.vitest.ts` | Part of the runtime suites |
| Manual scenarios | `manual-testing-playbook/` | Run by hand, one scenario per file |

The CI workflow `.github/workflows/bots-runtime.yml` runs the first four on every change to the runtime or the crate (`.github/workflows/bots-runtime.yml:119`, `.github/workflows/bots-runtime.yml:122`, `.github/workflows/bots-runtime.yml:125`, `.github/workflows/bots-runtime.yml:241`).

---

## 7. DECISION RECORDS

The numbers below belong to this document. A row marked Built came with the change its tag names and is in the code today.

| ADR | Subject | Status |
|---|---|---|
| 1 | No bot starts, queues, schedules or answers a run of any bot. The CLI refuses a marked child (`.skilled/bin/bots.cjs:5669`) | Accepted |
| 2 | Bot state lives outside every checkout, in one user-level state root (`runtime/lib/state-root.ts:121`) | Accepted |
| 3 | The CLI is thin and the runtime runs through `tsx` with no build step (`.skilled/bin/bots.cjs:9`) | Accepted |
| 4 | The queue is files and renames. There is no queue process (`runtime/lib/request-queue.ts:201`) | Accepted |
| 5 | One module writes job files and calls `launchctl` (`runtime/lib/installer.ts:5`) | Accepted |
| 6 | A run that asks a question parks and exits. No process waits for a person (`runtime/lib/runner.ts:17`) | Accepted |
| 7 | An unattended run uses only bytes an operator approved (`runtime/lib/runner.ts:7`) | Accepted |
| 8 | One module reads or writes a stored secret value (`runtime/lib/secrets.ts:5`) | Accepted |
| 9 | The terminal app reaches bot state only through the CLI (`.skilled/skills/system-skilled-bots/runtime/bots-tui/src/cli/argv.rs:42`) | Accepted |
| 10 | Every listener binds loopback (`runtime/lib/channel-whatsapp.ts:65`, `runtime/lib/channel-signal.ts:66`) | Accepted |
| 11 | The hub has four modes and one command for each (`mode-registry.json:23`) | Accepted |
| 12 | Setup is refused in every form inside a bot run, before the arguments are parsed (`.skilled/bin/bots.cjs:3219`) `[built: channel-setup]` | Built |
| 13 | Setup adds no mode and no slash command `[built: first-run-setup]` | Built |
| 14 | The drain queues the next step of a workflow. The bot's child never does `[built: declared-chain]` | Built |
| 15 | A standing answer always carries an expiry of at most 24 hours (`runtime/lib/state-root.ts:522`) `[built: grants-and-skills]` | Built |
| 16 | The mode that writes a bot has the mode id `skilled-bot-creation` and the command `/bots:create`, and nothing in the CLI or the runtime changed with it `[built: create-mode-rename]` | Accepted |
| 17 | Each mode's folder and mode id take one `skilled-bot-` name so the shipped modes read as system parts beside the bots users write, and the `/bots:*` commands stay `[built: create-mode-rename]` | Accepted |

---

## 8. RELATED

- [README.md](./README.md): Package overview
- [SKILL.md](./SKILL.md): Hub contract, the four modes and their rules
- [ROUTER.md](./ROUTER.md): How a request resolves to a mode
- [INSTALL-GUIDE.md](./INSTALL-GUIDE.md): Installing the runtime and the terminal app
- [USER-GUIDE.md](./USER-GUIDE.md): Working with bots day to day
- [assets/architecture-map.html](./assets/architecture-map.html): The drawn map of this document
- [runtime/README.md](./runtime/README.md): The runtime's dependency root and its test commands
- [runtime/lib/README.md](./runtime/lib/README.md): The library modules by group
- [scripts/README.md](./scripts/README.md): The definition checker and its invariants
- [skilled-bot-execution/references/run-queue-and-answer.md](./skilled-bot-execution/references/run-queue-and-answer.md): The queue, the drain and the answer path for an operator
- [skilled-bot-execution/references/approval-ladder.md](./skilled-bot-execution/references/approval-ladder.md): The kinds of action a bot asks about
- [skilled-bot-execution/references/messaging-channels.md](./skilled-bot-execution/references/messaging-channels.md): Linking a chat and running a listener
- [skilled-bot-scheduling/references/schedule-lifecycle.md](./skilled-bot-scheduling/references/schedule-lifecycle.md): Install, enable, pause and remove a schedule
- [skilled-bot-status/references/terminal-screen.md](./skilled-bot-status/references/terminal-screen.md): The terminal app's screens and keys
- [feature-catalog/feature-catalog.md](./feature-catalog/feature-catalog.md): Every shipped feature with its source
- [manual-testing-playbook/manual-testing-playbook.md](./manual-testing-playbook/manual-testing-playbook.md): Manual scenarios
- [runtime/bots-tui/README.md](runtime/bots-tui/README.md): The terminal app crate
- [../system-deep-loop/ARCHITECTURE.md](../system-deep-loop/ARCHITECTURE.md): The runtime this one builds on
