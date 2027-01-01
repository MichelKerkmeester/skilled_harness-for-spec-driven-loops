---
title: "Architecture: system-skilled-bots"
description: "Current architecture of system-skilled-bots, with a tag on what later changes added: the bots CLI, the backend library beneath it, the state root, the launchd jobs, the channels, the terminal app and the hub that routes to them."
trigger_phrases:
  - "system-skilled-bots architecture"
  - "bots runtime architecture"
  - "bots state root layout"
  - "child-write bar"
  - "bots request queue and drain"
importance_tier: "important"
version: 1.0.157.0
---

# Architecture: system-skilled-bots

> **Work in progress.** Skilled Bots is still under development. Commands, file formats and the terminal screen can change between releases, and some features are unfinished, so expect rough edges and do not rely on it for anything critical yet. See [WORK-IN-PROGRESS.md](./WORK-IN-PROGRESS.md).

> Current-reality architecture for the `system-skilled-bots` package, with a tag on each connection a later change added. The package runs file-defined headless bots, reached through the `bots` CLI at `.skilled/bin/bots.cjs`.

The drawn form of this document is [assets/architecture-map.html](./assets/architecture-map.html). It shows the same parts and the same tags.

---

## 1. OVERVIEW

A bot is a folder in a repository: `bots/<id>/BOT.md` holds its instructions and `bots/config.json` holds the settings every bot of that repository shares. Without a `bots/` in the root, a checkout may hold them in `.skilled/.bots/` (`botsFolder` in `backend/lib/bots-folder.cjs`). Nothing runs inside a chat session. An operator, a launchd job, a git hook or a chat message asks the `bots` CLI for a run, and the runtime starts one headless executor as a child process, writes one record and stops.

The CLI is thin. It parses one verb, refuses what a bot's own child may not do, loads the TypeScript runtime through `tsx` with no build step and hands the verb to a library module (`main` in `.skilled/bin/bots.cjs`, `loadRuntimeOnce` in `.skilled/bin/bots.cjs`).

The package owns six main zones:

- The hub root (`SKILL.md`, `ROUTER.md`, `mode-registry.json`, `hub-router.json`, `graph-metadata.json`) routes a request to one of five modes and holds no bot logic.
- The five mode folders `skilled-bot-creation/`, `skilled-bot-execution/`, `skilled-bot-scheduling/`, `skilled-bot-status/` and `skilled-bot-cloud/` carry each mode's contract, its references, its feature catalog and its manual testing playbook.
- `backend/` carries the library of 122 flat TypeScript files, its tests, its own `node_modules` and its host and setup scripts in `backend/scripts/`.
- `app/` carries the terminal app: the Rust crate named `bots-tui` with the binary `bots-ui`.
- `scripts/` carries the definition checker `bot-check.cjs`, the recipe filler, the capability report, the factory front door and the checker fixtures.
- `assets/` carries the bot template and the architecture map.

The remaining folders carry the hub's own feature catalog and manual testing playbook, which lead to those of the modes, the benchmarks and the changelogs.

**Where it sits among agent harnesses.** Skilled bots is an orchestrator, not a harness: it starts an executor CLI that owns its own loop, sandbox and model calls, and keeps only what lies around one run. Placed on the five axes harness comparisons use (session container, memory substrate, work representation, evaluation loop, deployment surface), it reads as one row `[built: other-recommendations]`:

| Session container | Memory substrate | Work representation | Evaluation loop | Deployment surface |
|---|---|---|---|---|
| One run, one child process and one run record (`RunRecord` in `backend/lib/run-record.ts`) | A bounded memory file per bot, at most 60 entries and 3,600 bytes, and the conversation file of a chat (`MEMORY_LIMITS` in `backend/lib/memory.ts`) | `BOT.md`, queued requests and needs-you items (`QueuedRequest` in `backend/lib/request-record.ts`) | The precheck, the routine's `until_check` and the operator's answer (`runSeeded` in `backend/lib/runner.ts`) | The `bots` CLI with launchd or systemd jobs, chat channels and the terminal app (`main` in `.skilled/bin/bots.cjs`) |

One part lives outside the skill folder: the CLI at `.skilled/bin/bots.cjs`. The terminal app, a Rust crate, sits inside it at `app/`.

**How to read a citation.** Every statement about the code as it is cites `item` in `path`. A path that starts with `backend/`, `app/`, `scripts/` or a file name is relative to this skill folder. A path that starts with `.skilled/` is relative to the repository root. The item is the name of a function, constant, type, heading or other item the path holds. A citation of `imports` names the import lines of a file, or its first export when the table cites a module that imports no sibling.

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
│                      │ Backend library           │─────▶│ Bot run         │ │
│                      │ backend/lib, 122 files    │      │ one headless    │ │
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

The CLI has 32 verbs (`.skilled/bin/bots.cjs`, `VERB_SPECS` and `CLOUD_SPEC`). `main` runs five bars, parses the arguments, hands the verbs that leave early to their own function, runs the child refusals, loads the runtime and dispatches (`main` in `.skilled/bin/bots.cjs`). `bots ui`, `bots setup`, `bots git-credential`, `bots workflow check`, `bots channel`, `bots intake` and `bots gateway` leave `main` after the five bars and before the other child refusals (`main` in `.skilled/bin/bots.cjs`, `main` in `.skilled/bin/bots.cjs`, `main` in `.skilled/bin/bots.cjs`, `main` in `.skilled/bin/bots.cjs`, `main` in `.skilled/bin/bots.cjs`, `main` in `.skilled/bin/bots.cjs`, `main` in `.skilled/bin/bots.cjs`), and the first of those refusals sits at `main` in `.skilled/bin/bots.cjs`. The `uiVerb` handler never loads the runtime (`uiVerb` in `.skilled/bin/bots.cjs`, `main` in `.skilled/bin/bots.cjs`), and the channel group carries its own refusal (`runChannelVerb` in `.skilled/bin/bots.cjs`, `runChannelVerb` in `.skilled/bin/bots.cjs`). The setup, intake, workflow, grants and cloud bars are the five checks that run before the arguments are parsed (`main` in `.skilled/bin/bots.cjs`, `main` in `.skilled/bin/bots.cjs`, `main` in `.skilled/bin/bots.cjs`, `main` in `.skilled/bin/bots.cjs`, `main` in `.skilled/bin/bots.cjs`). `setupBarRefusal` scans the words ahead of the parser and refuses every form of `bots setup` and `bots setup channel` inside a bot run, the check form and a malformed form included. `main` calls it first, and `runChannelVerb` and `runSetupVerb` call it again before their own parse (`setupBarRefusal` in `.skilled/bin/bots.cjs`, `main` in `.skilled/bin/bots.cjs`, `runChannelVerb` in `.skilled/bin/bots.cjs`, `runSetupVerb` in `.skilled/bin/bots.cjs`).

| Verb | What it does | Inside a bot run | Handler |
|---|---|---|---|
| `bots run` | Runs one bot now through the runner | Refused | `main` in `.skilled/bin/bots.cjs` |
| `bots disable`, `bots enable`, `bots pause`, `bots resume` | Set or clear a stop switch. `bots enable` also rechecks an installed schedule. `bots enable` and `bots disable` on a listener id `listen:<channel>`, a service id `daemon:signal` or `tunnel:whatsapp` or an intake id `intake:<provider>` act on that job alone, because the job has no bot definition to switch (`main` in `.skilled/bin/bots.cjs`) | Refused | `main` in `.skilled/bin/bots.cjs`, `main` in `.skilled/bin/bots.cjs` |
| `bots enqueue` | Queues one run request, or one per bot with a git-hook trigger | Refused | `enqueueVerb` in `.skilled/bin/bots.cjs` |
| `bots drain` | Claims every queued request once, runs it and routes the outcome | Refused | `drainVerb` in `.skilled/bin/bots.cjs` |
| `bots schedule` | Installs or removes a launchd job, or previews a cron bot's fire times in the local zone `[built: routine-clock]`. An id of `listen:<channel>` installs that channel's kept-alive listener job, held disabled until `bots enable listen:<channel>` `[built: channel-health]` | Refused | `scheduleVerb` in `.skilled/bin/bots.cjs`, `schedulePreviewVerb` in `.skilled/bin/bots.cjs` |
| `bots answer` | Answers a needs-you item and queues the run that continues it. The `--answers <json>` form answers a batch item with one entry per question and no positional text | Refused | `answerVerb` in `.skilled/bin/bots.cjs` |
| `bots skill` | `skill propose` drafts a skill from one finished run | Refused | `skillVerb` in `.skilled/bin/bots.cjs` |
| `bots chat` | Sends a message to a bot, where each message is one run, and lists, searches, resets, deletes and prunes conversations | A send, a reset, a delete, a prune and a rename are refused. `--transcript`, `--list` and `--search` are reads and stay open | `chatVerb` in `.skilled/bin/bots.cjs` |
| `bots remember` | Adds, lists or forgets a memory fact | A write is refused. `--list` stays open | `rememberVerb` in `.skilled/bin/bots.cjs` |
| `bots channel` | Sets one channel up, links a chat, writes the roster, sends, drains and listens | Every form is refused except `channel list` and `channel roster list`. Setup is refused in every form before parsing, `--check` included | `runChannelVerb` in `.skilled/bin/bots.cjs` |
| `bots secret` | Sets, lists or forgets a vault secret | `set` and `forget` are refused. `list` stays open | `secretVerb` in `.skilled/bin/bots.cjs` |
| `bots status` | Shows installed bots, last runs, deliveries and open items | `--rebuild` and `--unregister` are refused. The reads stay open | `statusVerb` in `.skilled/bin/bots.cjs` |
| `bots inbox` | Lists needs-you items | Open, a read | `inboxVerb` in `.skilled/bin/bots.cjs` |
| `bots inbox --json --with` | Answers the screen's refresh: the inbox and the named reads from one process. `--bot` and `--conversation` name the page whose timeline and transcript come with them | Open, a read | `refreshVerb` in `.skilled/bin/bots.cjs` |
| `bots activity` | Groups what every bot is doing. `--explain <bot>` prints that bot's rows with their `reason` and `detail` | Open, a read | `activityVerb` in `.skilled/bin/bots.cjs` |
| `bots routines` | Lists every bot with a routine block | Open, a read | `routinesVerb` in `.skilled/bin/bots.cjs` |
| `bots show` | Prints one bot's timeline. `--follow [--run <run-id>] [--after <seq>] [--jsonl]` prints the steps of one run as they are written, from the run's `events.jsonl`: the run in flight, else the newest one, until its `end` | The timeline is open, a read. `--follow` is refused | `captureRead` in `.skilled/bin/bots.cjs` |
| `bots runs` | Lists every run record newest first with its bot, exit, duration and cost. `bots runs show <run-id> [--json] [--all]` prints one run's exit, delivery, kept worktree with its diff stat and its answer, read back from the redacted log and checked again for stored secrets. It looks in the checkout's identity unless `--all` | Open for `runs`; `runs show` refused `child-read-refused` | `runsVerb` in `.skilled/bin/bots.cjs`, `runShowVerb` in `.skilled/bin/bots.cjs` |
| `bots stop` | Asks the bot's live run to end: writes `<lease>.stop.json`, which the run's control timer reads, and waits up to 20 seconds for the run to close. The line it prints reads the run's record, so a run that ended on another reason says `ended <reason> before the stop`. First it ends the group of any leftover child, a dead run's executor child that still works (`stopLeftoverChildren`), and prints `leftover child pid <pid> of run <run id> ended`, or `did not end` with exit 1 when the group survives SIGKILL. Exits 4 with `no-live-run` when nothing runs and no leftover child works | Refused | `stopVerb` in `.skilled/bin/bots.cjs` |
| `bots steer` | Adds one operator message to a live run. It picks the one live run or refuses `multiple-live-runs` listing the run ids or `no-live-run` and writes a steer line beside the lease of the picked run. Only a Pi run with live steps and a read-only sandbox on the host path forwards a live line to the program. Every other run queues each undelivered line as a chat request for the next run at its end | Refused | `steerVerb` in `.skilled/bin/bots.cjs` |
| `bots cloud` | Runs `setup`, `start`, `list`, `show`, `tell`, `open`, `stop`, `fetch`, `remove` and `app` for normal agent work on the server | Refused in every form | `runCloudVerb` in `.skilled/bin/bots.cjs` |
| `bots ui` | Starts the terminal app | Open. The screen's own writes return through the CLI and are refused there | `uiVerb` in `.skilled/bin/bots.cjs` |

The `secret`, `setup`, `ui`, `intake` and `steer` verbs are CLI or screen only. No `/bots:*` route runs them. A request for one is answered with the CLI command rather than routed. The `runs` verb is the exception. The `/bots:status` route runs it.

Three facts hold for every verb:

- **One environment decides the state root.** Every verb except `bots schedule` resolves the identity and the state root under the environment launchd gives the job, never the shell's, so a switch written from a shell is the switch the job reads (`main` in `.skilled/bin/bots.cjs`, `jobEnv` in `backend/lib/installer.ts`). A run still executes under the shell's environment.
- **The runtime loads on demand.** `loadRuntimeOnce` registers `tsx` and imports seventeen modules (`loadRuntimeOnce` in `.skilled/bin/bots.cjs`). The seven read verbs, `status`, `activity`, `runs`, `routines`, `inbox`, `list` and `show`, load three modules through `loadLight` instead, four for `inbox` and `list`, five for `show` (`loadLight` in `.skilled/bin/bots.cjs`, `LIGHT_VERBS` in `.skilled/bin/bots.cjs`). The `--with` form of `inbox` loads the same light set, or the set of `show` when `--bot` names a page, and never the runner. A verb that needs another module imports it alone through `runtimeModule` (`runtimeModule` in `.skilled/bin/bots.cjs`).
- **Eight exit codes.** 0 completed, 1 run failure, 2 usage, 3 recursion guard, 4 refused before dispatch, 5 awaiting decision, 6 a chat message saved and waiting for a free bot, 70 an internal error (`USAGE` in `.skilled/bin/bots.cjs`, `EXIT_CODES` in `backend/lib/run-context.ts`).

**Verb and form changes.** A row tagged built is in the code today. `bots runs` and `bots workflow check` are `VERB_SPECS` keys, `bots setup channel` parses as a sub of the `channel` verb, and `bots cloud` parses through its own spec, so with the `intake`, `grants`, `setup`, `stop`, `steer` and `cloud` keys the CLI has 32 verbs (`VERB_SPECS`, `CLOUD_SPEC` in `.skilled/bin/bots.cjs`).

| Form | What it adds | Inside a bot run | Tag |
|---|---|---|---|
| `bots setup [--check [--json]] [--remove]` | First-run setup of a repository: dependencies, state, a first bot, the drain job and a channel | Refused in every form | `[built: first-run-setup]` (`runSetupVerb` in `.skilled/bin/bots.cjs`) |
| `bots setup channel <channel> [--check [--json]] [--remove] [--secret <name>] [--as <name>] [--tunnel quick\|named\|own] [--hostname <host>]` | Guided setup of one channel: the step sheet, the secret, the config, the provider probe, the first roster owner, the jobs and the link. `--check` reads local state only and `--remove` reverses what setup itself did | Refused in every form, `--check` included, before the arguments are parsed | `[built: channel-setup]` |
| `bots runs` | Lists run records, newest first, with bot, exit, duration and cost | Open, a read | `[built: record-provenance]` |
| `bots workflow check` | Checks the workflow files with the definition checker and prints only their lines | Open, a read | `[built: declared-workflows]` |
| `bots workflow approve <workflow-id>` | Stores the sha256 of the workflow file an operator approved, under the state root | Refused | `[built: declared-chain]` |
| `bots intake listen <provider>` | Runs the loopback listener that turns a provider event into one queued request, for clickup, github and linear, on `127.0.0.1` with `GET /healthz` | Refused in every form, before the arguments are parsed | `[built: event-intake]` |
| `bots intake preview clickup --team <id>` | Prints the kept and skipped decisions of the next ClickUp poll pass for that team, with the same fetch and the same decision code a pass uses, and writes no inbox request, no cursor and no catch-up report | Refused in every form, before the arguments are parsed, because it reads the vault token | `[built: clickup-catch-up]` |
| `bots grants list`, `bots grants revoke <grant-id>`, `bots answer --scope always --expires <hours>` | A standing permission for one bot and the one command or place that was shown, with an expiry | Refused. `bots grants` is refused in every form, the list included, before the arguments are parsed (`grantsBarRefusal` in `.skilled/bin/bots.cjs`, `main` in `.skilled/bin/bots.cjs`) | `[built: grants-and-skills]` |
| `bots schedule install intake:<provider> [--port <n>] [--team <id>]` | Installs a kept-alive job for one provider's intake listener on the port `--port` names, else the port its record holds, else 47800. With `--team` a clickup job also polls that team on each bot's poll start `[built: trigger-extensions]` | Refused | `[built: event-intake]` |
| `bots chat <id> --list --json` | Lists a bot's conversations for the screen's command menu | Open, a read | `[built: screen-commands]` |

**The two-stage start.** `bots setup` is dispatched before the runtime loads, the way `bots ui` is (`main` in `.skilled/bin/bots.cjs`). Stage one is `backend/scripts/setup-bootstrap.cjs`, a script with no dependency that checks the Node range, `npm` on `PATH` and `tsx` in both dependency roots, then installs both after a yes (`stageOne` in `backend/scripts/setup-bootstrap.cjs`, `installDeps` in `backend/scripts/setup-bootstrap.cjs`). Stage two loads the runtime and runs the shared setup engine (`runSetupVerb` in `.skilled/bin/bots.cjs`, `setupFirstRun` in `backend/lib/first-run-setup.ts`) `[built: first-run-setup]`.

**Output changes the cli clarity phase built.** A refusal under `--json` is one JSON object on stderr with `version`, `reason`, `class` and `detail`, where the class comes from the runner's `REFUSAL_CAUSES`. A failed read prints `bots: read failed: <what>` and never the empty line, and each empty `routines`, `inbox`, `status` and `channel list` prints one teaching line. `bots/config.json` takes a `skilledTree` key that the CLI reads after the `--skilled-tree` flag `[built: cli-clarity]`.

---

## 2. PACKAGE TOPOLOGY

```text
.skilled/
├── bin/bots.cjs                      # The CLI. Every caller enters here
├── commands/bots/                    # Five slash commands and their workflow assets
├── commands/doctor/bots.md           # /doctor:bots, the read-only definition check
├── scripts/git-hooks/post-commit     # The opt-in commit trigger
└── skills/system-skilled-bots/
    ├── SKILL.md, ROUTER.md           # Hub contract and routing
    ├── mode-registry.json            # The five modes, their commands and tool limits
    ├── hub-router.json               # Router signals, vocabulary and the tie-break
    ├── leaf-manifest.json            # Generated list of every mode's leaves
    ├── skilled-bot-creation/         # Mode folder: write or edit a BOT.md
    ├── skilled-bot-execution/        # Mode folder: run, queue, drain, answer, chat
    ├── skilled-bot-scheduling/       # Mode folder: launchd jobs and stop switches
    ├── skilled-bot-status/           # Mode folder: status, inbox, activity, screen
    ├── skilled-bot-cloud/            # Mode folder: normal agent work on the server
    ├── assets/                       # bot-template.txt and the architecture map
    ├── scripts/bot-check.cjs         # The definition checker
    ├── scripts/factory.cjs           # The front door of the software factory
    ├── backend/
    │   ├── factory/                  # The software factory, see section 4
    │   ├── lib/                      # 122 flat TypeScript files, no build step
    │   ├── scripts/                  # Setup, vault, disk check, upgrade drill, cloud server and cloud spike scripts
    │   ├── tests/                    # Vitest suites, one per module and per CLI leg
    │   └── package.json              # Its own dependency root: tsx, yaml, better-sqlite3
    └── app/                          # The terminal app crate bots-tui, binary bots-ui
        ├── scripts/                  # Release manifest helper and screen picture scripts
        ├── src/cli/                  # The only module that runs the bots CLI
        ├── src/screens/              # Drawing: the bands and the pane bodies
        └── src/components/           # Drawing: one file per visual part, from the header to the panels
```

Allowed dependency direction:

- `.skilled/bin/bots.cjs ──▶ backend/lib/` through a `tsx` import (`runtimeModule` in `.skilled/bin/bots.cjs`).
- `scripts/bot-check.cjs ──▶ backend/lib/` for seventeen modules, so the checker and the backend read a definition the same way (`loadRuntime` in `scripts/bot-check.cjs`).
- `backend/lib/ ──▶ backend/engine/ ──▶ system-deep-loop/runtime/` for atomic file writes, the loop lock, the executor config, the audited executor command and the append gateway (`imports` in `backend/lib/runner.ts`, `imports` in `backend/lib/dispatch.ts`, `imports` in `backend/lib/result-ledger.ts`).
- `backend/lib/repo-config.ts ──▶ sk-code` for the shared repository identity resolver (`repositoryIdentity` in `backend/lib/repo-config.ts`).
- `backend/lib/isolation.ts ──▶ sk-git` for the worktree numbering script (`NAMING_SCRIPT` in `backend/lib/isolation.ts`).
- `backend/factory/ ──▶ backend/lib/`, never the other way. Where the installer needs a factory value it runs `scripts/factory.cjs check` as a program.
- `.skilled/skills/system-skilled-bots/app/ ──▶ .skilled/bin/bots.cjs` as a child process only. The crate imports no backend code (`production` in `.skilled/skills/system-skilled-bots/app/src/cli/argv.rs`).
- The hub files and the mode folders import no code. A mode names CLI commands for an operator or an AI session to run.

Nothing in `backend/lib/` imports the CLI or the crate.

### Runtime library modules

The library is flat: every module sits in `backend/lib/` and imports a sibling by file name. The group tables below list 80 of its 122 files, and the table of modules a tagged change adds names thirteen more rows. `event-adapters.ts` shares the `event-intake.ts` row in that table, and `ui-window.ts` appears in neither. "Calls into" and "Called by" count value imports between siblings. A type-only import is listed apart because it creates no call. The evidence column holds `imports` in the module's path, or the name of its first export when it imports no sibling.

**Contracts and state.**

| Module | What it owns | Calls into | Called by | Evidence |
|---|---|---|---|---|
| `repo-config.ts` | Reads `bots/config.json` once for every caller and loads the shared repository identity resolver | no sibling. Outside the library: `sk-code` | `definition`, `first-run-setup`, `identity`, `installer`, `label`, `needs-you`, `request-queue`, `request-record`, `run-record`, `runner`, `status`, `status-index` | `Result` in `backend/lib/repo-config.ts` |
| `definition.ts` | Parses one `BOT.md` into a definition with a trigger, a runtime block, a budget and a delivery block | `repo-config`, `request-record`, `routine`, `skills`. Outside the library: `system-deep-loop` | `chain`, `conversation`, `delivery`, `event-intake`, `first-run-setup`, `installer`, `label`, `posture`, `request-queue`, `routine-state`, `runner`, `workflow` | `imports` in `backend/lib/definition.ts` |
| `identity.ts` | Resolves the `owner/name` identity: the job pin, then the config, then the shared resolver | `repo-config` | `first-run-setup`, `installer`, `plist-render`, `request-drain`, `request-queue`, `runner`, `state-root`, `status`, `status-index` | `imports` in `backend/lib/identity.ts` |
| `actor.ts` | Validates and resolves the name an answer or a run records | no sibling. Types only: `repo-config` | `answer`, `channel-link`, `installer`, `needs-you`, `plist-render`, `runner` | `imports` in `backend/lib/actor.ts` |
| `state-root.ts` | Names every path under the state root and the run root, so no caller joins a state path by hand | `action-kind`, `identity`. Types only: `repo-config`. Outside the library: `system-deep-loop` | `answer`, `approval`, `chain`, `channel`, `channel-approval`, `channel-link`, `channel-queue`, `channel-setup`, `conversation`, `delivery`, `event-intake`, `event-poll-clickup`, `first-run-setup`, `installer`, `memory`, `needs-you`, `plist-render`, `request-drain`, `request-queue`, `request-record`, `result-ledger`, `routine-state`, `run-record`, `runner`, `secrets`, `setup-steps`, `skill-proposal`, `skills`, `slot-accounting`, `status`, `status-index`, `switches` | `imports` in `backend/lib/state-root.ts` |
| `approval.ts` | Hashes a definition and the config, and refuses an unattended run of unapproved bytes | `state-root`. Outside the library: `system-deep-loop` | `chain`, `installer`, `runner` | `imports` in `backend/lib/approval.ts` |
| `action-kind.ts` | Names the kind of action a parked question asks for | no sibling. Types only: `repo-config` | `answer`, `needs-you`, `routine-state`, `run-record`, `runner`, `skill-proposal`, `state-root` | `imports` in `backend/lib/action-kind.ts` |
| `standing-permission.ts` | Decides whether a standing permission may be offered, given or used, lists them and opens a question again when one is taken back | `action-kind`, `approval`, `definition`, `needs-you`, `request-queue`, `run-record`, `state-root`. Types only: `repo-config` | `answer`, `bots.cjs`, `runner`. Types only: `needs-you` | `backend/lib/standing-permission.ts` |
| `command-kinds.ts` | Reads a shown command for the kinds of action it holds and for the short list a permission may cover | no sibling. Types only: `action-kind` | `action-kind`, `channel-approval`, `needs-you`, `question-facts`, `standing-permission` | `backend/lib/command-kinds.ts` |
| `question-kind.ts` | Decides whether a question asks for approval or for an answer | `action-kind` | `answer`, `channel-approval`, `needs-you`, `question-facts`, `standing-permission` | `backend/lib/question-kind.ts` |
| `question-facts.ts` | Works out what a card draws beside the words of a question | `channel-approval`, `command-kinds`, `dispatch`, `fixture-candidate`, `needs-you`, `question-kind`, `run-changes`, `run-record`, `secret-matcher`, `secrets`, `skill-proposal` | `timeline`, `bots.cjs` | `backend/lib/question-facts.ts` |
| `run-changes.ts` | Measures what a run changed in its own tree without git inside it | `run-record`, `run-steps-diff` | `answer`, `delivery`, `question-facts`, `run-history` | `backend/lib/run-changes.ts` |
| `approval-text.ts` | Writes the one text of an approval in a chat and says whether it holds the whole action | `channel`. Types only: `action-kind` | `answer`, `channel-approval`, `delivery`, `question-facts`, `request-drain` | `backend/lib/approval-text.ts` |
| `approval-ladder.ts` | Decides which rung made a bot ask and which scope an answer grants | no sibling. Types only: `action-kind` | `answer`, `needs-you`, `routine-state`, `runner`, `skill-proposal` | `imports` in `backend/lib/approval-ladder.ts` |
| `run-record.ts` | Writes and reads the one record per run that every later surface joins on | `action-kind`, `injection-scan`, `repo-config`, `state-root`. Types only: `definition`. Outside the library: `system-deep-loop` | `answer`, `channel-queue`, `delivery`, `request-drain`, `routine-state`, `runner`, `skill-proposal`, `skills`, `slot-accounting`, `status-index` | `imports` in `backend/lib/run-record.ts` |
| `switches.ts` | Sets, clears and reads the disabled, paused and completed stop files | `state-root`. Types only: `repo-config`. Outside the library: `system-deep-loop` | `event-intake`, `installer`, `routine-state`, `runner`, `status` | `imports` in `backend/lib/switches.ts` |
| `needs-you.ts` | Writes, reads and lists needs-you items and derives their state. A batch item stores up to eight questions and one stored answer set and the helpers derive one entry for a legacy item | `action-kind`, `actor`, `approval-ladder`, `channel`, `repo-config`, `request-record`, `state-root`. Types only: `request-queue`. Outside the library: `system-deep-loop` | `answer`, `channel-approval`, `channel-slack`, `delivery`, `request-drain`, `routine-state`, `runner`, `skill-proposal`, `status-index` | `imports` in `backend/lib/needs-you.ts` |
| `routine.ts` | Parses the optional routine block of a definition. Pure data | no sibling. Types only: `definition`, `repo-config` | `definition`, `event-intake`, `installer`, `runner`, `status` | `imports` in `backend/lib/routine.ts` |
| `routine-state.ts` | Keeps the per-bot routine state, records the last run and switches a bot off once it fails `fatigueThreshold` runs in a row | `action-kind`, `approval-ladder`, `definition`, `needs-you`, `run-record`, `state-root`, `switches`. Types only: `repo-config`. Outside the library: `system-deep-loop` | `answer`, `runner` | `imports` in `backend/lib/routine-state.ts` |
| `contract.ts` | Holds the payload contract number. No sibling imports it, and the CLI reads it for every `--json` payload | no sibling | no sibling | `PAYLOAD_CONTRACT` in `backend/lib/contract.ts` |

**Memory, skills and the vault.**

| Module | What it owns | Calls into | Called by | Evidence |
|---|---|---|---|---|
| `memory.ts` | Reads, appends and forgets entries in the two bounded memory files | `state-root`. Types only: `repo-config` | `answer`, `conversation`, `runner`, `skills` | `imports` in `backend/lib/memory.ts` |
| `skills.ts` | Loads the skill bodies a definition names and pins their digests | `memory`, `run-record`, `state-root`. Types only: `repo-config` | `definition`, `installer`, `runner`, `skill-proposal` | `imports` in `backend/lib/skills.ts` |
| `skill-proposal.ts` | Drafts a skill from a finished run and raises its review item | `action-kind`, `approval-ladder`, `dispatch`, `label`, `needs-you`, `run-record`, `skills`, `state-root`. Types only: `repo-config` | `answer` | `imports` in `backend/lib/skill-proposal.ts` |
| `secrets.ts` | The vault. The only module that reads or writes a stored value | `secret-matcher`, `state-root`. Types only: `repo-config` | `channel-approval`, `channel-discord`, `channel-email`, `channel-matrix`, `channel-ntfy`, `channel-setup`, `channel-signal`, `channel-slack`, `channel-sms`, `channel-teams`, `channel-telegram`, `channel-webpush`, `channel-whatsapp`, `dispatch`, `event-intake`, `event-poll-clickup`, `first-run-setup`, `github-app`, `pull-request`, `question-facts`, `readiness`, `runner`, `sandbox-daytona`, `sandbox-e2b`, `skill-proposal`, `ticket-proposals` | `imports` in `backend/lib/secrets.ts` |
| `secret-matcher.ts` | Finds many secret values in a text in one pass | no sibling | `dispatch`, `hold-back`, `question-facts`, `runner`, `run-steps`, `secrets`, `skill-proposal` | `SecretMatcher` in `backend/lib/secret-matcher.ts` |

**Schedule.**

| Module | What it owns | Calls into | Called by | Evidence |
|---|---|---|---|---|
| `cron-translator.ts` | The only cron reader. Turns a cron string into launchd calendar entries | `slot-lister`. Types only: `repo-config` | `event-intake`, `event-poll-clickup`, `installer`, `slot-accounting`, `status` | `imports` in `backend/lib/cron-translator.ts` |
| `slot-lister.ts` | Lists the wall-clock slots a set of calendar entries covers | no sibling. Types only: `cron-translator`, `repo-config` | `cron-translator`, `event-poll-clickup`, `slot-accounting`, `status` | `imports` in `backend/lib/slot-lister.ts` |
| `slot-accounting.ts` | Names the slot a scheduled fire stood for and the slots it replaced | `cron-translator`, `run-record`, `slot-lister`, `state-root`. Types only: `definition`, `repo-config`. Outside the library: `system-deep-loop` | `event-intake`, `installer`, `runner` | `imports` in `backend/lib/slot-accounting.ts` |

**Runner and dispatch.**

| Module | What it owns | Calls into | Called by | Evidence |
|---|---|---|---|---|
| `runner.ts` | Runs one bot once in a fixed order and writes its record | `action-kind`, `actor`, `approval`, `approval-ladder`, `apps`, `browser-run`, `conversation`, `definition`, `delivery`, `dispatch`, `identity`, `isolation`, `label`, `memory`, `needs-you`, `plist-render`, `posture`, `repo-config`, `request-queue`, `request-record`, `result-ledger`, `routine`, `routine-state`, `run-context`, `run-control`, `run-record`, `secret-matcher`, `secrets`, `skills`, `slot-accounting`, `state-root`, `switches`, `tool-result-scan`. Types only: `injection-scan`. Outside the library: `system-deep-loop` | `request-drain` | `imports` in `backend/lib/runner.ts` |
| `run-context.ts` | Names the exit codes, the refusal causes and the bot context, so a verb that only reads loads them without the runner | `identity`, `repo-config`, `state-root`. Types only: `repo-config`, `run-record`. Outside the library: `system-deep-loop` | `runner` | `imports` in `backend/lib/run-context.ts` |
| `run-control.ts` | Writes and reads a live run's stop request and its steer lines and acknowledgment lines beside the same lease, lists the live runs from their lease side files and reads a run's progress from its stdout log | `run-record`, `state-root`. Types only: `activity`, `repo-config`. Outside the library: `system-deep-loop` | `bots.cjs`, `runner`, `status` | `backend/lib/run-control.ts` |
| `run-steps.ts` | Turns one raw line of a Codex, Claude Code, OpenCode, Pi or Vibe log into clean, numbered and cut step records, and holds the arguments that make each runtime print them. It reads no file | `hold-back`, `live-lines`, `secret-matcher`, `step-text`. Types only: `run-record` | `dispatch`, `run-control`, `run-steps-recorder`, `sandbox`. Types only: `run-follow` | `backend/lib/run-steps.ts` |
| `hold-back.ts` | Says how much of a growing text may be shown before it could show a stored secret | `secret-matcher`, `step-text` | `run-steps` | `backend/lib/hold-back.ts` |
| `step-text.ts` | What a terminal shows of a printed text, and the views a secret may be hidden in | no sibling | `hold-back`, `run-steps` | `backend/lib/step-text.ts` |
| `live-lines.ts` | Counts the output lines that hold only a piece or a repeat of a message, and takes them out of a finished log | no sibling | `run-steps`, `runner` | `backend/lib/live-lines.ts` |
| `run-steps-recorder.ts` | The worker thread that reads a live run's stdout log and writes `events.jsonl`, and the closing records of that file | `run-steps`, `run-steps-diff` | `runner` | `backend/lib/run-steps-recorder.ts` |
| `dispatch.ts` | Builds the child prompt and environment and starts the one headless child. It reads a batch of decision blocks as one list and forwards steer lines to a Pi run whose input stays open and splices the browser hand-over into a built command | `browser-run`, `request-record`, `secret-matcher`, `secrets`. Types only: `repo-config`, `run-record`. Outside the library: `system-deep-loop` | `answer`, `conversation`, `delivery`, `posture`, `runner`, `skill-proposal` | `imports` in `backend/lib/dispatch.ts` |
| `browser.ts` | Runs one closed browser in its own user space and network space and pid space over a read-only root. The supervisor starts the inner forwarder and the browser daemon and ends both when the runtime closes its stdin pipe | no sibling. Types only: `repo-config` | `browser-run`. Types only: `runner` | `imports` in `backend/lib/browser.ts` |
| `browser-run.ts` | Mints the browser proxy token with only the bot site list and prepares and splices the hand-over each tool reads. Pi takes an extension file that registers the server with direct exposure | `browser`, `egress`, `state-root`. Types only: `dispatch`, `egress`, `repo-config` | `dispatch`, `runner` | `imports` in `backend/lib/browser-run.ts` |
| `posture.ts` | Refuses an isolation and sandbox pair the executor kind cannot honor | `definition`, `dispatch`. Types only: `repo-config`, `run-record`. Outside the library: `system-deep-loop` | `installer`, `runner` | `imports` in `backend/lib/posture.ts` |
| `apps.ts` | Filters the connector config a run may reach | no sibling. Types only: `repo-config` | `runner` | `imports` in `backend/lib/apps.ts` |
| `isolation.ts` | Gives a worktree bot its own tree through the sk-git numbering script, without the folders `worktreeLeaveOut` names | no sibling. Types only: `repo-config` | `runner` | `imports` in `backend/lib/isolation.ts` |
| `disk-space.ts` | Hands finished bot copies to the worktree reaper by name, reads the free space before a run and lists the copies that stay | `host-backup`, `isolation`, `needs-you`, `run-record`, `state-root`. Types only: `repo-config`. Outside the library: `system-deep-loop` | `runner` | `imports` in `backend/lib/disk-space.ts` |
| `result-ledger.ts` | Writes the one result event of a run through the deep-loop append gateway | `state-root`. Types only: `repo-config`. Outside the library: `system-deep-loop` | `runner` | `imports` in `backend/lib/result-ledger.ts` |
| `delivery.ts` | Tells the declared targets what a run did, at most once | `channel-queue`, `definition`, `dispatch`, `needs-you`, `run-record`, `state-root`. Types only: `repo-config`. Outside the library: `system-deep-loop` | `runner` | `imports` in `backend/lib/delivery.ts` |

**Request pipeline.**

| Module | What it owns | Calls into | Called by | Evidence |
|---|---|---|---|---|
| `request-record.ts` | Builds and validates a run or resume request and its idempotency key | `injection-scan`, `repo-config`, `state-root` | `answer`, `definition`, `dispatch`, `event-intake`, `needs-you`, `request-drain`, `request-queue`, `status` | `imports` in `backend/lib/request-record.ts` |
| `tool-result-scan.ts` | Reads the redacted `claude-stream-json` child stream after the run, pairs each `tool_result` with its earlier `tool_use` and scans the text of `WebFetch`, `WebSearch` and `mcp__` fetch tools only | `injection-scan`. Types only: `run-record` | `runner` | `scanToolResults` in `backend/lib/tool-result-scan.ts` |
| `request-queue.ts` | The file queue. Every state change is one rename between sibling folders | `definition`, `identity`, `repo-config`, `request-record`, `run-record`, `state-root` | `answer`, `channel-signal`, `channel-slack`, `channel-telegram`, `channel-terminal`, `channel-whatsapp`, `event-intake`, `event-poll-clickup`, `installer`, `request-drain`, `runner`, `status`, `status-index` | `imports` in `backend/lib/request-queue.ts` |
| `request-drain.ts` | Claims each queued request, hands it to the runner and routes the outcome | `chain`, `conversation`, `identity`, `needs-you`, `request-queue`, `request-record`, `run-record`, `runner`, `spend-window`, `state-root`. Types only: `repo-config` | `installer` | `imports` in `backend/lib/request-drain.ts` |
| `answer.ts` | Records an answer on an item and queues the one resume request | `action-kind`, `actor`, `approval-ladder`, `channel-link`, `dispatch`, `memory`, `needs-you`, `request-queue`, `request-record`, `routine-state`, `run-record`, `skill-proposal`, `state-root`. Types only: `repo-config` | `channel-signal`, `channel-slack`, `channel-telegram`, `channel-terminal`, `channel-whatsapp` | `imports` in `backend/lib/answer.ts` |
| `conversation.ts` | The append-only conversation file and the chat prompt block | `definition`, `dispatch`, `memory`, `state-root`. Types only: `repo-config` | `channel-signal`, `channel-slack`, `channel-telegram`, `channel-terminal`, `channel-whatsapp`, `request-drain` | `imports` in `backend/lib/conversation.ts` |

**Channels.**

| Module | What it owns | Calls into | Called by | Evidence |
|---|---|---|---|---|
| `channel.ts` | The adapter contract of every transport, the channel config, the locks, the seen records and the listen lease | `channel-format`, `state-root` | `answer`, `approval-text`, `chain`, `channel-approval`, `channel-discord`, `channel-email`, `channel-format`, `channel-imessage`, `channel-link`, `channel-matrix`, `channel-ntfy`, `channel-queue`, `channel-setup`, `channel-signal`, `channel-slack`, `channel-sms`, `channel-teams`, `channel-telegram`, `channel-terminal`, `channel-webpush`, `channel-whatsapp`, `conversation`, `delivery`, `first-run-setup`, `label`, `needs-you`, `readiness`, `serve`, `setup-steps`, `status`, `ticket-proposals` | `imports` in `backend/lib/channel.ts` |
| `channel-link.ts` | The link records and the roster of who may answer from a chat | `actor`, `channel`, `state-root`. Types only: `repo-config` | `answer`, `channel-approval`, `channel-discord`, `channel-email`, `channel-imessage`, `channel-matrix`, `channel-ntfy`, `channel-setup`, `channel-signal`, `channel-slack`, `channel-sms`, `channel-teams`, `channel-telegram`, `channel-webpush`, `channel-whatsapp`, `delivery`, `dispatch`, `readiness` | `imports` in `backend/lib/channel-link.ts` |
| `channel-approval.ts` | The file-backed index of every prompt a chat holds | `action-kind`, `approval-text`, `channel`, `channel-link`, `channel-queue`, `command-kinds`, `conversation`, `needs-you`, `question-kind`, `run-record`, `secrets`, `state-root` | `answer`, `channel-discord`, `channel-email`, `channel-imessage`, `channel-matrix`, `channel-ntfy`, `channel-signal`, `channel-slack`, `channel-sms`, `channel-teams`, `channel-telegram`, `channel-terminal`, `channel-webpush`, `channel-whatsapp`, `delivery`, `question-facts`, `readiness`, `request-drain` | `imports` in `backend/lib/channel-approval.ts` |
| `channel-queue.ts` | The durable outbound send queue and its drain | `channel`, `channel-errors`, `channel-format`, `conversation`, `needs-you`, `repo-config`, `run-record`, `state-root` | `channel-approval`, `channel-discord`, `channel-email`, `channel-imessage`, `channel-matrix`, `channel-ntfy`, `channel-signal`, `channel-slack`, `channel-sms`, `channel-teams`, `channel-telegram`, `channel-webpush`, `channel-whatsapp`, `delivery`, `readiness` | `imports` in `backend/lib/channel-queue.ts` |
| `channel-terminal.ts` | The terminal transport: a stdin line answers a prompt or sends a chat message | `answer`, `channel`, `channel-approval`, `conversation`, `request-queue` | channel-setup | `createTerminalTransport` in `backend/lib/channel-terminal.ts` |
| `channel-telegram.ts` | The Telegram transport: long polling, no public URL | `answer`, `channel`, `channel-approval`, `channel-errors`, `channel-format`, `channel-link`, `channel-queue`, `conversation`, `listener-backoff`, `needs-you`, `request-queue`, `secrets` | channel-setup | `createTelegramTransport` in `backend/lib/channel-telegram.ts` |
| `channel-slack.ts` | The Slack transport: Socket Mode over one outbound socket | `answer`, `channel`, `channel-approval`, `channel-errors`, `channel-format`, `channel-link`, `channel-queue`, `conversation`, `listener-backoff`, `needs-you`, `request-queue`, `secrets`, `state-root` | channel-setup | `createSlackTransport` in `backend/lib/channel-slack.ts` |
| `channel-signal.ts` | The Signal transport: a local signal-cli daemon on loopback | `answer`, `channel`, `channel-approval`, `channel-errors`, `channel-link`, `channel-queue`, `conversation`, `listener-backoff`, `request-queue`, `secrets` | channel-setup | `createSignalTransport` in `backend/lib/channel-signal.ts` |
| `channel-whatsapp.ts` | The WhatsApp transport: a webhook listener bound to loopback | `answer`, `channel`, `channel-approval`, `channel-errors`, `channel-link`, `channel-queue`, `conversation`, `plist-render`, `request-queue`, `secrets` | channel-setup | `createWhatsAppTransport` in `backend/lib/channel-whatsapp.ts` |
| `channel-ntfy.ts` | The ntfy transport: one notice post to a topic, plus the reply-topic stream for answers | `answer`, `channel`, `channel-approval`, `channel-errors`, `channel-link`, `channel-queue`, `needs-you`, `secrets`, `state-root` | channel-setup | `createNtfyTransport` in `backend/lib/channel-ntfy.ts` |
| `channel-discord.ts` | The Discord transport: the Gateway over one outbound socket, with buttons and in-place edits | `answer`, `channel`, `channel-approval`, `channel-errors`, `channel-link`, `channel-queue`, `conversation`, `listener-backoff`, `needs-you`, `request-queue`, `secrets`, `state-root` | channel-setup | `createDiscordTransport` in `backend/lib/channel-discord.ts` |
| `channel-teams.ts` | The Microsoft Teams transport: a loopback webhook listener and Adaptive Card prompts | `answer`, `channel`, `channel-approval`, `channel-errors`, `channel-link`, `channel-queue`, `conversation`, `plist-render`, `request-queue`, `secrets`, `state-root` | channel-setup | `createTeamsTransport` in `backend/lib/channel-teams.ts` |
| `channel-webpush.ts` | The web push transport: encrypted pushes and the page server that answers prompts | `answer`, `channel`, `channel-approval`, `channel-errors`, `channel-link`, `channel-queue`, `needs-you`, `plist-render`, `secrets`, `state-root`, `webpush-crypto` | channel-setup | `createWebPushTransport` in `backend/lib/channel-webpush.ts` |
| `channel-imessage.ts` | The iMessage transport: a read-only Messages database poll and osascript posts on a Mac | `answer`, `channel`, `channel-approval`, `channel-errors`, `channel-link`, `channel-queue`, `conversation`, `state-root` | channel-setup | `createIMessageTransport` in `backend/lib/channel-imessage.ts` |
| `channel-sms.ts` | The SMS transport through Twilio: a signed webhook listener and numbered answers | `answer`, `channel`, `channel-approval`, `channel-errors`, `channel-link`, `channel-queue`, `plist-render`, `secrets`, `state-root` | channel-setup | `createSmsTransport` in `backend/lib/channel-sms.ts` |
| `channel-email.ts` | The email transport: IMAP IDLE inbound and SMTP outbound through an injected mail client | `answer`, `channel`, `channel-approval`, `channel-errors`, `channel-link`, `channel-queue`, `listener-backoff`, `secrets`, `state-root` | channel-setup | `createEmailTransport` in `backend/lib/channel-email.ts` |
| `channel-matrix.ts` | The Matrix transport: a sync long poll over the client-server API, with in-place edits | `answer`, `channel`, `channel-approval`, `channel-errors`, `channel-link`, `channel-queue`, `channel-telegram`, `conversation`, `listener-backoff`, `needs-you`, `request-queue`, `secrets`, `state-root` | channel-setup | `createMatrixTransport` in `backend/lib/channel-matrix.ts` |

**launchd installer.**

| Module | What it owns | Calls into | Called by | Evidence |
|---|---|---|---|---|
| `installer.ts` | The only module that writes a job file or calls `launchctl`, and on Linux `systemctl --user` through its seams | `actor`, `approval`, `chain`, `cron-translator`, `definition`, `event-intake`, `event-poll-clickup`, `host-tools`, `identity`, `label`, `plist-render`, `posture`, `repo-config`, `routine`, `skills`, `slot-accounting`, `state-root`, `switches`, `systemd-seams`. Types only: `request-drain`. Outside the library: `system-deep-loop` | `channel-setup`, `first-run-setup`, `launchctl-print`, `status` | `imports` in `backend/lib/installer.ts` |
| `plist-render.ts` | Renders a job file as text with absolute paths and pinned values | `actor`, `identity`, `state-root`. Types only: `cron-translator`, `repo-config` | `channel-setup`, `channel-whatsapp`, `installer`, `runner` | `imports` in `backend/lib/plist-render.ts` |
| `label.ts` | Builds and parses job labels and holds the reserved bot ids | `channel`, `definition`, `event-adapters`, `repo-config` | `installer`, `runner`, `skill-proposal`, `status` | `imports` in `backend/lib/label.ts` |
| `launchctl-print.ts` | Reads three fields from `launchctl print` and answers unknown for the rest | `installer` | `status` | `imports` in `backend/lib/launchctl-print.ts` |

**Setup.**

| Module | What it owns | Calls into | Called by | Evidence |
|---|---|---|---|---|
| `channel-setup.ts` | One step table per channel, and the setup, check, plan and remove verbs around it | `channel`, `channel-discord`, `channel-email`, `channel-imessage`, `channel-link`, `channel-matrix`, `channel-ntfy`, `channel-signal`, `channel-slack`, `channel-sms`, `channel-teams`, `channel-telegram`, `channel-webpush`, `channel-whatsapp`, `host-tools`, `installer`, `plist-render`, `secrets`, `setup-steps`, `state-root`, `webpush-crypto`. Types only: `repo-config` | `first-run-setup`. Outside the library: the CLI's `channel setup` form | `imports` in `backend/lib/channel-setup.ts` |
| `setup-steps.ts` | The setup engine: the step runner, the setup record and the test seams | `channel`, `state-root`. Types only: `repo-config` | `channel-setup`, `first-run-setup` | `imports` in `backend/lib/setup-steps.ts` |
| `host-tools.ts` | The table of outside tools and the brew install and uninstall plan for each | no sibling | `channel-setup`, `first-run-setup`, `installer` | `HOST_TOOLS` in `backend/lib/host-tools.ts` |

**Status and reads.**

| Module | What it owns | Calls into | Called by | Evidence |
|---|---|---|---|---|
| `status-index.ts` | The derived SQLite index built from run records and items | `identity`, `needs-you`, `repo-config`, `run-record`, `state-root` | `run-history`, `status` | `imports` in `backend/lib/status-index.ts` |
| `status.ts` | Joins the index, the install records and `launchctl print` into the status and activity reports | `activity`, `channel`, `conversation`, `cron-translator`, `definition`, `event-poll-clickup`, `identity`, `installer`, `label`, `launchctl-print`, `repo-config`, `request-queue`, `request-record`, `routine`, `run-control`, `slot-lister`, `state-root`, `status-index`, `switches`. Types only: `runner`. Outside the library: `system-deep-loop` | no sibling | `imports` in `backend/lib/status.ts` |
| `activity.ts` | Groups runs, items, leases, requests and fires into the activity payload. Reads no file | no sibling. Types only: `status-index` | `status` | `imports` in `backend/lib/activity.ts` |
| `run-history.ts` | Reads every run record under the state root, newest first, and names one that does not read. The CLI's `bots runs` verb reads it | `state-root`, `status-index`. Types only: `run-record` | no sibling | `imports` in `backend/lib/run-history.ts` |
| `run-follow.ts` | Follows one run's `events.jsonl` and prints its lines or readable rows until `end`, a gone runner or a stopped reader. It refuses a link and a newer version | no sibling. Types only: `run-steps` | `bots.cjs` | `backend/lib/run-follow.ts` |
| `better-sqlite3.d.ts` | Ambient types for the part of `better-sqlite3` the index calls | no sibling | no sibling | `RunResult` in `backend/lib/better-sqlite3.d.ts` |

**What the CLI loads.** `loadRuntimeOnce` imports `runner`, `switches`, `needs-you`, `request-queue`, `request-drain`, `answer`, `installer`, `memory`, `actor`, `dispatch`, `repo-config`, `state-root`, `identity`, `secrets`, `skill-proposal`, `fixture-candidate` and `conversation` (`loadRuntimeOnce` in `.skilled/bin/bots.cjs`). The cloud verb loads `cloud` alone through `runtimeModule` (`runCloudVerb` in `.skilled/bin/bots.cjs`). The seven read verbs load `run-context`, `repo-config` and `installer` in its place, `inbox` and `list` add `needs-you`, and `show` adds `needs-you` and `conversation` (`loadLight` in `.skilled/bin/bots.cjs`). `bots show --follow` also loads `run-control`, `run-history`, `identity` and `run-follow`. It loads no runner and opens no secret store. The channel group adds `channel`, `channel-link`, `channel-queue` and `channel-approval` (`channelVerb` in `.skilled/bin/bots.cjs`). Each transport module loads only when its channel is named (`channelVerb` in `.skilled/bin/bots.cjs`). The read verbs add `status`, `activity`, `definition`, `routine`, `routine-state`, `slot-accounting`, `run-history` and `contract` (`statusVerb` in `.skilled/bin/bots.cjs`, `activityVerb` in `.skilled/bin/bots.cjs`, `routinesVerb` in `.skilled/bin/bots.cjs`). `bots schedule preview` adds `definition`, `cron-translator` and `routine` (`schedulePreviewVerb` in `.skilled/bin/bots.cjs`). `bots setup channel` adds `channel-setup` and `setup-steps` (`setupVerb` in `.skilled/bin/bots.cjs`). `bots setup` adds `first-run-setup` beside those two (`runSetupVerb` in `.skilled/bin/bots.cjs`). `bots intake listen` adds `event-intake`, and `event-poll-clickup` when it polls (`runIntakeVerb` in `.skilled/bin/bots.cjs`, `runIntakeVerb` in `.skilled/bin/bots.cjs`). `bots intake preview clickup` adds `event-poll-clickup` alone (`runIntakeVerb` in `.skilled/bin/bots.cjs`). The terminal channel adds `run-record` and `delivery` (`listenVerb` in `.skilled/bin/bots.cjs`).

**Modules a tagged change adds.** A row tagged built is in the code today.

| File | What it owns | Called by | Tag |
|---|---|---|---|
| `backend/lib/cloud.ts` | The `bots cloud` verbs on the Mac, the owner-only settings file, the ssh command, the pack send, the fetch bundle check and the `refs/cloud/<job>` write | `runCloudVerb` in `.skilled/bin/bots.cjs` | `[built: cloud-agent-work]` |
| `backend/lib/first-run-setup.ts` | The first-run step table | The CLI's `setup` verb | `[built: first-run-setup]` |
| `backend/scripts/setup-bootstrap.cjs` | Stage one of the two-stage start | The CLI's `setup` verb, before the runtime loads | `[built: first-run-setup]` |
| `backend/lib/workflow.ts` | Reads a workflow file and owns its shape | `chain.ts`, `bots workflow check`, `scripts/bot-check.cjs` | `[built: declared-workflows]` |
| `backend/lib/chain.ts` | Reads a workflow file once with its sha256, keeps each chain run's progress under a lock and plans the steps whose needs are complete. It holds no enqueue call | `request-drain.ts`, `installer.ts`, `scripts/bot-check.cjs` | `[built: declared-chain]` |
| `backend/lib/event-intake.ts` and `backend/lib/event-adapters.ts` | The loopback event listener and one adapter row per provider | `bots intake listen`, `installer.ts` and `event-poll-clickup.ts` load `event-intake.ts`. `event-intake.ts` and `label.ts` load `event-adapters.ts` | `[built: event-intake]` |
| `backend/lib/event-poll-clickup.ts` | The ClickUp poll fetcher, the catch-up report and preview, and the poll schedule the intake job runs | `bots intake listen clickup --team <id>`, `bots intake preview clickup --team <id>`, `installer.ts`, `status.ts` | `[built: trigger-extensions]` |
| `backend/lib/run-history.ts` | Reads run records for the run list | `bots runs` | `[built: record-provenance]` |
| `backend/lib/injection-scan.ts` | Names the injection rules a request's text trips, audit only (`scanInboundText` in `backend/lib/injection-scan.ts`) | `request-record.ts`, `run-record.ts` | `[built: other-recommendations]` |
| `backend/lib/tool-result-scan.ts` | Scans web and fetch tool results in the redacted Claude Code stream after the run and records `contentScan` (`scanToolResults` in `backend/lib/tool-result-scan.ts`) | `runner.ts` | `[built: tool-result-scan]` |
| `backend/lib/systemd-render.ts` | Reads a rendered job file without plutil and renders it into systemd user units (`parsePlistXml` in `backend/lib/systemd-render.ts`, `renderSystemdUnits` in `backend/lib/systemd-render.ts`) | `systemd-seams.ts` | `[built: other-recommendations]` |
| `backend/lib/systemd-seams.ts` | Answers the installer's launchctl and plutil seam through `systemctl --user` on Linux (`systemdSeams` in `backend/lib/systemd-seams.ts`) | `installer.ts` | `[built: other-recommendations]` |
| `app/scripts/bots-ui-release.cjs` | Writes and checks the prebuilt screen's release manifest, and downloads a verified binary (`buildManifest` in `app/scripts/bots-ui-release.cjs`, `downloadAndVerify` in `app/scripts/bots-ui-release.cjs`) | The `Bots UI Release` workflow, `bots ui --download` | `[built: other-recommendations]` |
| `scripts/capability-report.cjs` | Joins the test listings of the hub catalog and the five mode catalogs to vitest and cargo results, one row per feature (`buildReport` in `scripts/capability-report.cjs`) | An operator or CI, by hand | `[built: other-recommendations]` |
| `backend/scripts/cloud-server.cjs` | The program each ssh call runs inside the `agents` container: `check`, `pack`, `packbase`, `start`, `listdata`, `showdata`, `tell`, `session`, `stop`, `fetchpack`, `fetchinfo`, `remove`, `removeinfo` and `app` (`cloud-server.cjs` in `backend/scripts/cloud-server.cjs`) | The Mac sends its text to `node -e` through `ssh` and `docker exec` (`buildRemoteCommand` in `backend/lib/cloud.ts`) | `[built: cloud-agent-work]` |

**Files the channel setup added.** `assets/channels/` holds one step sheet per channel and the Slack app manifest. A setup run prints the sheet's manual steps before it starts work, and the Slack sheet's manifest becomes a prefilled app link (`manualLines` in `backend/lib/channel-setup.ts`, `slackCreateLink` in `backend/lib/channel-setup.ts`) `[built: channel-setup]`.

**Calls the trust gates added.** Every transport that accepts inbound text (Telegram, Slack, Signal, WhatsApp, Discord, Teams, iMessage, SMS, Email and Matrix) calls `mayStartFromChat` first, before the address check and before its `enqueueFromCheckout(` call; ntfy and webpush have no inbound chat. It checks the channel's trust tier first, then the roster, so a chat line on a channel whose tier lacks the start verb queues nothing and gets the one-line `verbRefusedReply`, and a line from an actor the roster does not name queues nothing and gets reply `M24`, or `M17` when the host has no roster, whatever bot it names (`createTelegramTransport` in `backend/lib/channel-telegram.ts`, `mayStartFromChat` in `backend/lib/channel-link.ts`). `dispatch.ts` wraps the request text of every queued request whose source is not `answer` in a request block, the label `REQUEST_UNTRUSTED_LABEL` and the escaped text (`REQUEST_UNTRUSTED_LABEL` in `backend/lib/dispatch.ts`). `renderEventFields` is the only path from an event field to a prompt (`renderEventFields` in `backend/lib/request-record.ts`) `[built: trust-gates]`.

**Files the recipe gallery added.** `assets/recipes/` holds the ready bot definitions, each a `bot.txt` definition and a `recipe.json`. `scripts/recipe-instantiate.cjs` fills one into `bots/<id>/BOT.md` or, with `--check`, runs `scripts/bot-check.cjs` on every recipe filled with its sample values. `/bots:create --recipe` copies one recipe and prints its operator commands without running them `[built: recipe-gallery]`. `first-run-setup.ts` reaches the folder through the recipe script (`recipes` in `backend/lib/first-run-setup.ts`) `[built: first-run-setup]`.

**Calls the routine clock added.** `routine-state.ts`, `slot-accounting.ts` and `status.ts` supply the next fire, the last run and the missed slots of a routine `[built: routine-clock]`.

**Calls the channel health phase added.** `status.ts` reads each configured channel's listener health from the listen lease `channel.ts` writes, so a lease whose process is gone reads as down and one taken since boot reads as up (`readListenerHealth` in `backend/lib/channel.ts`, `statusReport` in `backend/lib/status.ts`) `[built: channel-health]`.

**Calls between modules.**

- `channel-setup.ts` calls `setup-steps.ts` for the run, the check and the plan, and the engine records each step in `setup.json` (`setupChannel` in `backend/lib/channel-setup.ts`, `checked` in `backend/lib/channel-setup.ts`, `checked` in `backend/lib/channel-setup.ts`, `runSteps` in `backend/lib/setup-steps.ts`) `[built: channel-setup]`. The step table reaches `secrets.ts`, `channel-link.ts`, `channel.ts`, each transport's `probe()`, `installer.ts`, `plist-render.ts`, `state-root.ts` and `host-tools.ts` (`imports` in `backend/lib/channel-setup.ts`, `probeStep` in `backend/lib/channel-setup.ts`) `[built: channel-setup]`. `first-run-setup.ts` calls the same engine (`setupFirstRun` in `backend/lib/first-run-setup.ts`) `[built: first-run-setup]`.
- `first-run-setup.ts` also reaches `scripts/bot-check.cjs` through the installer's checker seam and `assets/recipes/` through the recipe script (`checkerStep` in `backend/lib/first-run-setup.ts`, `recipes` in `backend/lib/first-run-setup.ts`) `[built: first-run-setup]`.
- `request-drain.ts` calls `chain.ts` after a completed outcome and queues each ready step itself `[built: declared-chain]`.
- `standing-permission.ts` decides whether a standing permission may answer a question. `runner.ts` asks it before a permission answers, `answer.ts` before one is given and the `inbox` read before one is offered, so a card never offers what the runner would refuse (`backend/lib/standing-permission.ts`). `state-root.ts` owns the files, the lock and the history, and `needs-you.ts` writes the permission's answer on the item `[built: grants-and-skills]`.
- `answer.ts` calls `skill-proposal.ts` to install a confirmed draft into the bots-owned skill folder, which checks the draft with `skills.ts` and where `skills.ts` loads it (`settle` in `backend/lib/answer.ts`, `imports` in `backend/lib/skill-proposal.ts`, `installProposalDraft` in `backend/lib/skill-proposal.ts`) `[built: grants-and-skills]`.
- `event-intake.ts` verifies a signature with the row `event-adapters.ts` supplies, builds the event key through `request-record.ts` and queues through `request-queue.ts` `[built: event-intake]`.
- `routine.ts` lists every cron start a definition schedules, `cron-translator.ts` merges them into one calendar, `installer.ts` writes that calendar into the bot's one job and `slot-accounting.ts` reads a fire against the merged slots (`cronExpressions` in `backend/lib/routine.ts`, `translateCronStarts` in `backend/lib/cron-translator.ts`, `preflight` in `backend/lib/installer.ts`, `runSeeded` in `backend/lib/runner.ts`). `definition.ts` reads a `cursor` flag (`collectDefinition` in `backend/lib/definition.ts`) `[built: trigger-extensions]`.
- `event-poll-clickup.ts` runs a ClickUp poll pass inside the intake job on each slot of the poll starts `event-intake.ts` lists, and hands what it found to the poll leg in `event-intake.ts`, which enqueues through `request-queue.ts` under the key the webhook leg also claims (`startPollSchedule` in `backend/lib/event-poll-clickup.ts`, `pollStartExpressions` in `backend/lib/event-intake.ts`, `runIntakeVerb` in `.skilled/bin/bots.cjs`) `[built: trigger-extensions]`.
- `channel-whatsapp.ts` ends a WhatsApp send outside the 24-hour window before any network call, reading the chat's last inbound through `channel.ts`. `channel.ts` marks every channel whose `CAPABILITY_MATRIX` row declares edit (Telegram, Slack, Discord, Teams and Matrix) as able to edit a sent prompt, `channel-approval.ts` queues the rewrite of an answered prompt and the CLI's drain hooks queue it for an answer given on the host. `channel-queue.ts` posts a Slack run's later messages under its first one `[built: channel-messages]`.

### The state root and its records

Bot state lives outside every checkout, so a second clone of one repository shares it. The root is the `SKILLED_BOTS_STATE_ROOT` pin, else the `stateRoot` of `bots/config.json`, else `${XDG_STATE_HOME:-$HOME/.local/state}/system-skilled-bots` (`userStateRoot` in `backend/lib/state-root.ts`). Folders are created at mode 0700 and files at 0600 (`ensureIdentityState` in `backend/lib/state-root.ts`). No caller joins a state path by hand. `state-root.ts` names every one (`identityStatePaths` in `backend/lib/state-root.ts`).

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

A run folder is the one piece of bot state inside the Skilled tree: `.skilled/skills/.state/system-skilled-bots/<identity key>/runs/<run id>` (`RUN_ROOT_RELATIVE` in `backend/lib/state-root.ts`, `runFolderPath` in `backend/lib/state-root.ts`).

| Record | Owner | Evidence |
|---|---|---|
| `requests/` and its six folders | `request-queue.ts` | `REQUEST_FOLDERS` in `backend/lib/state-root.ts`, `enqueueRequest` in `backend/lib/request-queue.ts` |
| `leases/<key>` | `runner.ts`, through the deep-loop loop lock | `RecordSeed` in `backend/lib/runner.ts` |
| `switches/` | `switches.ts` | `setSwitch` in `backend/lib/switches.ts` |
| `needs-you/<id>.json` | `needs-you.ts` writes the item and owns the item lock, `<id>.lock` beside it. `answer.ts` writes the answer under that lock, and a standing grant's answer takes the same lock | `writeNeedsYouItem` in `backend/lib/needs-you.ts`, `answerItem` in `backend/lib/answer.ts`, `answerByGrant` in `backend/lib/needs-you.ts`, `acquireItemLock` in `backend/lib/needs-you.ts` |
| `records/<run id>.json` | `run-record.ts`, called by `runner.ts` | `validateRunRecord` in `backend/lib/run-record.ts` |
| `installs/` | `installer.ts` | `installFile` in `backend/lib/state-root.ts` |
| `approvals/<bot>.json` | `approval.ts` | `approveDefinition` in `backend/lib/approval.ts` |
| `approvals/workflows/<workflow id>.json`, the sha256 an operator approved for one workflow file | `installer.ts` writes it through `approveWorkflow` and `state-root.ts` names and reads it | `workflowApprovalFile` in `backend/lib/state-root.ts`, `readWorkflowApproval` in `backend/lib/state-root.ts` |
| `chains/<workflow id>/<chain run id>.json` with its `.lock`, the steps one chain run started and completed | `chain.ts`, called by `request-drain.ts` | `chainRunFile` in `backend/lib/chain.ts`, `withChainLock` in `backend/lib/chain.ts` |
| `slots/<bot>.<n>.json` | `slot-accounting.ts` | `recordScheduledFire` in `backend/lib/slot-accounting.ts` |
| `routines/<bot>.json` | `routine-state.ts` | `routineStateFile` in `backend/lib/routine-state.ts` |
| `memory/<bot>.md` and `memory/shared.md` | `memory.ts` | `botMemoryFile` in `backend/lib/memory.ts`, `sharedMemoryFile` in `backend/lib/state-root.ts` |
| `secrets/` | `secrets.ts` | `setSecret` in `backend/lib/secrets.ts` |
| `proposals/` | `skill-proposal.ts` | `proposalFolder` in `backend/lib/skill-proposal.ts` |
| `conversations/<id>.jsonl` | `conversation.ts` | `conversationFile` in `backend/lib/conversation.ts` |
| `receipts/<run id>/` | `runner.ts`, for the dispatch receipts | `receiptFolder` in `backend/lib/state-root.ts` |
| `deliveries/` | `delivery.ts` | `deliveryClaimFolder` in `backend/lib/state-root.ts` |
| `channels/config.json`, `channels/seen/`, `channels/inbound/whatsapp/`, `channels/listen-<channel>.lease` | `channel.ts` | `acquireListenLease` in `backend/lib/channel.ts` |
| `channels/links.json` and `operators.json` | `channel-link.ts` | `startLink` in `backend/lib/channel-link.ts`, `rosterAdd` in `backend/lib/channel-link.ts` |
| `channels/approvals.json` | `channel-approval.ts` | `writePromptEntry` in `backend/lib/channel-approval.ts` |
| `channels/queue/` and `channels/sent/` | `channel-queue.ts` | `enqueueChannel` in `backend/lib/channel-queue.ts` |
| `drain-backoff.json` and `agent-logs/` | `installer.ts` | `drainBackoffFile` in `backend/lib/state-root.ts`, `agentLogFile` in `backend/lib/state-root.ts` |
| `index/status.sqlite` | `status-index.ts` | `openIndex` in `backend/lib/status-index.ts` |
| `registered-roots` | `state-root.ts`, called by `installer.ts` | `registerRoot` in `backend/lib/state-root.ts` |
| `authority/` | `result-ledger.ts` | `openResultLedger` in `backend/lib/result-ledger.ts` |
| Run folders in the Skilled tree | `runner.ts` | `resolveRunFolder` in `backend/lib/state-root.ts` |
| `<identity key>/setup.json` with its lock file, one scope per channel. It holds secret names and never a value | `setup-steps.ts` | `setupFile` in `backend/lib/state-root.ts`, `setupLockFile` in `backend/lib/state-root.ts`, `updateSetupScope` in `backend/lib/setup-steps.ts` |

**Further records.**

| Record | Owner | Tag |
|---|---|---|
| One more scope in `setup.json` for the first run | `first-run-setup.ts` (`FIRST_RUN_SCOPE` in `backend/lib/setup-steps.ts`) | `[built: first-run-setup]` |
| A grant store under the state root, one owner-only `grants/<grantId>.json` per bot, kind and covered command or place | `state-root.ts` names the path and writes, reads, lists and revokes a grant and counts its uses, and `standing-permission.ts` reads it for a question (`GRANT_ID_DIGEST_CHARS` in `backend/lib/state-root.ts`, `writeGrantLocked` in `backend/lib/state-root.ts`) | `[built: grants-and-skills]` |
| The approved hash of a workflow file | `installer.ts` writes it through `approveWorkflow` and `state-root.ts` names the path and reads it back | `[built: declared-chain]` |
| The workflow file `bots/<workflow-id>.workflow.yaml`. It lives in the repository, beside the bots | `workflow.ts` reads it | `[built: declared-workflows]` |
| New fields on the run record for the workflow and the event key, and the surface an answer came from | `run-record.ts`, `answer.ts` | `[built: record-provenance]` |
| The last run and its outcome in `routines/<bot>.json` | `routine-state.ts` | `[built: routine-clock]` |
| A stored cursor per polling bot, one owner-only `cursors/<botId>.json`, and one ClickUp poll cursor per team under `intake-poll/`, beside `clickup-refusal.json` for the last refused pass | `state-root.ts` names the bot's file and reads and writes it, and `event-poll-clickup.ts` keeps the team's and the refusal (`cursorFile` in `backend/lib/state-root.ts`, `pollCursorFile` in `backend/lib/event-poll-clickup.ts`) | `[built: trigger-extensions]` |
| The last inbound instant of each WhatsApp chat, under `channels/inbound/whatsapp/` | `channel-whatsapp.ts` records it through `channel.ts`, and `bots channel list` reads it | `[built: channel-messages]` |
| A prune of old markers in `requests/seen/`, for the sources that sign a timestamp, once as the listener starts and only when `retention.seenMarkerDays` is set | `request-queue.ts` | `[built: event-intake]` |

### The hub, its modes, its commands and the advisor routing

The skill is a parent hub: one advisor identity over five modes. `mode-registry.json` is the source of truth for the modes, and each row names its mode folder, its slash command and the tools the mode may use.

| Mode | Mode folder | Command | What a session may run | Evidence |
|---|---|---|---|---|
| skilled-bot-creation | `skilled-bot-creation/` | `/bots:create` | No shell at all. The mode writes a `BOT.md` and hands the check to `/doctor:bots` | `workflowMode` in `mode-registry.json`, `command` in `mode-registry.json` |
| skilled-bot-execution | `skilled-bot-execution/` | `/bots:run` | `node .skilled/bin/bots.cjs`, with no file writes | `workflowMode` in `mode-registry.json` |
| skilled-bot-scheduling | `skilled-bot-scheduling/` | `/bots:schedule` | `node .skilled/bin/bots.cjs`, with no file writes | `workflowMode` in `mode-registry.json` |
| skilled-bot-status | `skilled-bot-status/` | `/bots:status` | Only these twelve read commands: list, show, status, inbox, activity, routines, runs, grants list, channel list, remember --list, workflow check and help | `workflowMode` in `mode-registry.json`, `bashAllowlist` in `mode-registry.json` |
| skilled-bot-cloud | `skilled-bot-cloud/` | `/bots:cloud` | `node .skilled/bin/bots.cjs`, with `cloud` and no file writes | `workflowMode` in `mode-registry.json`, `bashAllowlist` in `mode-registry.json` |

- **Routing.** A prompt reaches the hub through the skill advisor, which finds it by the metadata in `graph-metadata.json` and `description.json`. Every mode has the routing class `metadata` (`routingClass` in `mode-registry.json`). Inside the hub, `ROUTER.md` and `hub-router.json` pick the mode. The compiled route is the first choice (`MACHINE ROUTER` in `ROUTER.md`). A tie resolves in the order status, create, schedule, run, cloud, and there is no default mode (`tieBreak` in `hub-router.json`, `defaultMode` in `hub-router.json`).
- **Commands.** Each mode has one slash command in `.skilled/commands/bots/` with an `auto` and a `confirm` workflow file beside it. The advisor keeps one bridge row per command (`id` in `.skilled/skills/system-skilled-advisor/runtime/scripts/command-bridges/command-bridges.generated.json`).
- **Verbs without a mode.** `bots inbox` belongs to status and `bots answer` belongs to run (`1. WHEN TO USE` in `SKILL.md`). No mode runs the vault. A secret is the operator's own terminal step (`MACHINE ROUTER` in `ROUTER.md`).
- **Dependencies.** The hub depends on `system-deep-loop` for the dispatch runtime and names `system-skilled-doctor` as its sibling (`target` in `graph-metadata.json`, `target` in `graph-metadata.json`).

**Hub changes added later.**

- Each mode's folder and mode id share one `skilled-bot-` name: `skilled-bot-creation/`, `skilled-bot-execution/`, `skilled-bot-scheduling/`, `skilled-bot-status/` and `skilled-bot-cloud/`. The commands stay `/bots:create`, `/bots:run`, `/bots:schedule`, `/bots:status` and `/bots:cloud`, and the CLI, the runtime and the crate did not change `[built: create-mode-rename]`.
- `/bots:create` takes an optional `--recipe` that copies a ready definition, and the create aliases include recipe and trigger words, while workflow and loop phrases reach create only through the command bridge in `command-metadata.json` `[built: recipe-gallery]`.
- Setup adds no mode and no slash command. An AI session has no tty, so it can run only the check form and name the command for the operator to type (`runSetupVerb` in `.skilled/bin/bots.cjs`) `[built: first-run-setup]`.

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

**Queue path (`bots enqueue`):** a request enters `enqueueVerb`, which calls `enqueueFromCheckout` or `enqueueCommit` (`enqueueVerb` in `.skilled/bin/bots.cjs`, `enqueueVerb` in `.skilled/bin/bots.cjs`). `enqueueRequest` writes the request into `tmp/`, creates its seen marker exclusively and renames it into `inbox/`, so an event sent twice is stored once (`enqueueRequest` in `backend/lib/request-queue.ts`). A request is a `run` or a `resume` (`REQUEST_KINDS` in `backend/lib/request-record.ts`).

**Drain path (`bots drain`):** `drainQueue` lists the inbox once, in the order the requests were queued (`enqueuedAt`, then the name), so a chat's lines run in the order they were sent (a same-millisecond tie goes by the place of each message in the conversation file, and a conversation with an earlier request running, not yet due, or deferred, retried or claimed by another drain in this pass holds its later requests in the inbox), peeks at each entry before claiming it and skips one whose `notBefore` has not come without printing a line (`notDueYet` in `backend/lib/request-queue.ts`, `drainQueue` in `backend/lib/request-drain.ts`). It claims each remaining request by rename, hands it to `runBot` and routes the outcome (`drainQueue` in `backend/lib/request-drain.ts`, `claimRequest` in `backend/lib/request-queue.ts`). A pass that leaves a request waiting reports the count it left and exits 1, as it does for any request left in the inbox (`drainVerb` in `.skilled/bin/bots.cjs`). A run that completed or parked on a question is done. A failure returns to the inbox until the bound of three, then goes to quarantine, and each retry carries a `notBefore` 30 seconds after the first failure and 60 after the second (`RETRY_BOUND` in `backend/lib/request-queue.ts`, `retryDelayMs` in `backend/lib/request-queue.ts`). A refusal is quarantined with its cause and never retried, except `lease-held`, `awaiting-resume-hold` and `disk-low`, which send the request back with one more `deferrals` and a `notBefore` 30 seconds out. That wait doubles with each deferral and stops at 15 minutes, and the request spends no attempt while the bot is busy (`routeOutcome` in `backend/lib/request-drain.ts`, `RETRY_DELAY_MAX_MS` in `backend/lib/request-queue.ts`, `deferRequest` in `backend/lib/request-queue.ts`). The line for that request reads `<request id> deferred` (`formatDrainLine` in `backend/lib/request-drain.ts`). A request still busy 6 hours after it was enqueued is quarantined `wait-bound`, with its cause and its deferral count as the detail (`WAIT_BOUND_REASON` in `backend/lib/request-queue.ts`, `drainQueue` in `backend/lib/request-drain.ts`). A chat request defers the same way and is never retried, because a second dispatch would answer twice (`drainQueue` in `backend/lib/request-drain.ts`). A setup fault stops the pass and puts the claimed request back, so a broken setup never burns the queue (`drainQueue` in `backend/lib/request-drain.ts`, `routeOutcome` in `backend/lib/request-drain.ts`). A pass whose inbox and claimed folders are both empty returns 0 before the drain module and the runner load, and it still creates the state folders (`drainVerb` in `.skilled/bin/bots.cjs`).

**Seven sources feed the queue today.** The `bots enqueue` verb, the commit hook through `bots enqueue --git-commit` and a chat message through a transport or `bots chat` (`COMMIT_SOURCE` in `backend/lib/request-record.ts`, `TRANSCRIPT_MAX_MESSAGES` in `backend/lib/conversation.ts`). An answer adds the fourth source: one `resume` request (`ANSWER_SOURCE` in `backend/lib/request-record.ts`). The event intake adds the fifth: one request per bot a signed clickup event matches, through the same seen marker `[built: event-intake]`. The drain adds the sixth: each ready step of an approved workflow, with the source `chain` (`CHAIN_SOURCE` in `backend/lib/chain.ts`) `[built: declared-chain]`. The runner adds the seventh: the next run of a routine that continues until its count, with the source `continue` (`CONTINUE_SOURCE` in `backend/lib/runner.ts`).

**Chain and event starts.** After a completed run, the drain asks the chain planner which steps of an approved workflow are ready and queues each with the source `chain` `[built: declared-chain]`. A delegated run moves no chain on, because the next step needs work that is on the vendor's branch and not in the checkout. A routine may declare an event start, which renders no launchd job `[built: declared-workflows]`. The queue feeds it today for a clickup event, the only source `EVENT_SOURCES` names `[built: event-intake]`.

### One run inside the runner

`runBot` runs one bot once in a fixed order. Every stop before dispatch is a refusal with a named cause and never a run failure, so a scheduler can tell "did not start" from "broke" (`runBot` in `backend/lib/runner.ts`, `REFUSAL_CAUSES` in `backend/lib/run-context.ts`).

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
| Approval | An unattended run uses only a definition and a config whose hashes an operator approved | `checkApproval` in `backend/lib/approval.ts` |
| Hold | An open decision item of the bot refuses the run | `holdForBot` in `backend/lib/needs-you.ts` |
| Lease | The deep-loop loop lock, keyed by bot, repository and target, never by a checkout path. It records the owner's start token, so a lease whose pid now belongs to a later process reads stale at once, and a reclaimed lease closes the dead run's record only once that token proves the owner gone. It runs on a 10 minute TTL, so it reads stale after 20 minutes with no heartbeat, refreshed every 15 seconds by a timer the run owns. The refresh writes the new record to a temp file and renames it over the lease, so the lease path never reads empty while the run lives and a drain or a fire for the same bot cannot take it in between. The rename runs while the lease's heartbeat is under one and a half TTLs (15 minutes), so a run that slept through its heartbeats and wakes beside a drain still keeps its lease; a live owner's lease is reclaimable only past two TTLs, which leaves half a TTL of margin. A lease older than that is refreshed through the deep-loop claim path, which never overwrites another owner's lease but can let one in. A refresh that fails prints `bots: <bot> run <run id> lost its lease; another run of the bot may start beside it` once on stderr, and the run goes on without refreshing, because ending it mid-dispatch would lose its work. `bots activity` lists a run as working only while the lease's start token still matches its owner | `leaseKey` in `backend/lib/runner.ts`, `LeaseSideFile` in `backend/lib/runner.ts`, `closeKilledRun` in `backend/lib/runner.ts`, `LEASE_HEARTBEAT_TTL_MS` in `backend/lib/runner.ts`, `refreshRunLease` in `backend/lib/runner.ts`, `runSeeded` in `backend/lib/runner.ts`, `ownStartToken` in `backend/lib/runner.ts` |
| Posture | An isolation and sandbox pair the executor kind cannot honor is refused | `validatePosture` in `backend/lib/posture.ts` |
| Secrets | A named secret is resolved from the vault, and a secret literal in the body refuses the run | `resolveSecret` in `backend/lib/secrets.ts`, `findSecretLiteral` in `backend/lib/dispatch.ts` |
| Worktree | A worktree bot gets its own tree just before dispatch | `createBotWorktree` in `backend/lib/isolation.ts` |
| Dispatch | One headless child through the audited executor command, with the run markers in its environment | `dispatchHeadless` in `backend/lib/dispatch.ts`, `buildGuardEnv` in `backend/lib/dispatch.ts` |
| Parking | A child that prints the decision marker parks the run as a needs-you item | `DECISION_MARKER` in `backend/lib/dispatch.ts`, `runSeeded` in `backend/lib/runner.ts` |
| Result | One result event through the append gateway, retried by re-sending and never by a second dispatch | `sendResultEvent` in `backend/lib/result-ledger.ts` |
| Delivery | Starts only after the terminal record is written. A failed send never changes the outcome | `deliverRecord` in `backend/lib/delivery.ts` |

**Key modules:**

- `backend/lib/runner.ts` owns the order and the record (`watchRunSignals` in `backend/lib/runner.ts`).
- `backend/lib/dispatch.ts` owns the prompt, the child environment and the one child process (`buildBotPrompt` in `backend/lib/dispatch.ts`).
- `backend/lib/request-drain.ts` owns the route from a claimed request to a run (`drainQueue` in `backend/lib/request-drain.ts`).

### Own per-run sandboxes

A repository switches one-run sandboxes on with `sandbox.provider` in `bots/config.json`; absent or `off` leaves every run local (`backend/lib/repo-config.ts`, `backend/lib/dispatch.ts`). A configured bot's dispatch routes to `backend/lib/sandbox.ts`: it creates a fresh sandbox through `SandboxProvider` (`create`, `upload`, `exec`, `download`, `destroy`), uploads a git bundle of the run's base commit, clones it inside the sandbox, runs the executor there, downloads the commits and applies them to the host worktree for the pull request step, and destroys the sandbox on every path.

**Trust boundary.** The sandbox gets only a small environment allowlist and run-scoped tokens: a gateway run token when the bot routes through the gateway, and a git credential helper with its run token when the repository names a GitHub App. The host state root, vault files, model API keys and App private key never enter it. The local fake provider (`backend/lib/sandbox-fake.ts`) proves the path with a temp directory and a child process; the E2B and Daytona adapters (`backend/lib/sandbox-e2b.ts`, `backend/lib/sandbox-daytona.ts`) map the same interface onto recorded REST request shapes and read their API keys only from the vault. The fake cannot prove vendor isolation itself; that remains a property of the vendor. Destroy is retried three times and a sandbox that still survives is recorded `sandbox-leaked` with its id in the run receipts and state log; a provider create error leaves no run started and records `sandbox-unavailable`. Only the local fake and loopback vendor fakes are exercised; live adapters wait for operator actions OA8 and OA10 `[built: own-run-sandboxes]`.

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

**Answer path (`bots answer`):** `answerVerb` calls `answerItem` with the surface `terminal` (`answerVerb` in `.skilled/bin/bots.cjs`). A transport calls the same function with the surface `channel:<name>`, such as `channel:telegram`, stored on the answer as its surface (`createTelegramTransport` in `backend/lib/channel-telegram.ts`). The answer is written before the resume is queued, so by the time a drain claims the request the item no longer holds the bot (`answerLocked` in `backend/lib/answer.ts`, `answerItem` in `backend/lib/answer.ts`). The resume request is keyed by the item id, so answering twice stores it once (`answerItem` in `backend/lib/answer.ts`).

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

**Inbound path (`bots channel listen`):** a transport reads a message, resolves its link, then either answers a held prompt or queues one run (`createTelegramTransport` in `backend/lib/channel-telegram.ts`, `createTelegramTransport` in `backend/lib/channel-telegram.ts`, `createTelegramTransport` in `backend/lib/channel-telegram.ts`). A linked actor the roster no longer names gets reply `M24`, or `M17` when the host has no roster, and starts nothing (`createTelegramTransport` in `backend/lib/channel-telegram.ts`). The event id is the channel name and the message id, so a redelivered message is a duplicate, and a message the conversation file already holds is never appended twice (`storeChannelMessage` in `backend/lib/conversation.ts`).

**History path.** Each chat keeps its own conversation, keyed `<channel>-<chat>-<10 hex>`, with `-t<thread>` for a Slack thread or a Telegram topic, so no chat and no thread sees another's lines (`channelConversationId` in `backend/lib/conversation.ts`, `createSlackTransport` in `backend/lib/channel-slack.ts`, `createTelegramTransport` in `backend/lib/channel-telegram.ts`). The transport stores the addressed line, with the address kept, before it queues the run, and refuses a line that holds a stored secret or is over the prompt budget with a reply and no run (`storeChannelMessage` in `backend/lib/conversation.ts`, `createTelegramTransport` in `backend/lib/channel-telegram.ts`). `/reset` from an approver removes the conversation file, keeps memory and starts no run (`resetCommand` in `backend/lib/conversation.ts`, `createTelegramTransport` in `backend/lib/channel-telegram.ts`). The drain renders the block from the file just before the run, for every queued chat request, the terminal's included: every message before the run's own line, then every reply after it, then the run's own line last, so a line queued behind a running one sees that run's reply. A cut past 40 messages or 8,000 characters adds a note telling the bot how many earlier lines it cannot see. When the run's own line is gone, cleared by a reset or a delete, the run uses the block stored at send time and appends no reply (`appendReply` in `backend/lib/request-drain.ts`, `renderDispatchBlock` in `backend/lib/conversation.ts`, `renderConversationBlock` in `backend/lib/conversation.ts`). A reply target names a thread as `<channel>:<chat>#<thread>`, and the send queue carries it to Slack as `thread_ts` and to Telegram as `message_thread_id` (`chatTarget` in `backend/lib/channel-queue.ts`, `createSlackTransport` in `backend/lib/channel-slack.ts`, `createTelegramTransport` in `backend/lib/channel-telegram.ts`).

**Outbound path:** `delivery.ts` and the transports put each message into the send queue, and a drain sends every due entry once. An entry that may have landed is never resent (`enqueueChannel` in `backend/lib/channel-queue.ts`, `drainQueue` in `backend/lib/channel-queue.ts`).

### A scheduled fire

launchd starts `bots run <id> --schedule-index <n>` with a pinned environment. The CLI accepts `--schedule-index` only when the job's fire marker is set (`main` in `.skilled/bin/bots.cjs`). The runner names the slot the fire stood for, records it and then follows the fixed order above (`accountFire` in `backend/lib/slot-accounting.ts`, `botProgramArguments` in `backend/lib/plist-render.ts`).

### A cloud job, from start to fetch

The cloud mode runs a normal Claude Code task on the operator's server without a `BOT.md`. Its container is the `agents` service in `docker/compose.yaml`, built from the same image as `bots` and started by `docker/start-agents.sh`. It has its own home and work folder. In the plain form they are the named volumes `agents-home` at `/home/bots` and `agents-work` at `/srv/agents`. In the vault form they are the five folders `agents-home`, `agents-work`, `agents-tmp`, `agents-var-tmp` and `agents-logs` in `compose.vault.yaml`, created by `backend/scripts/server-vault.sh` on unlock. The service joins `agents-net`, opens no port, drops every capability and has a 12 GiB memory limit. It mounts no bot volume and reads no bot state.

The Mac side is `backend/lib/cloud.ts`, which stores one owner-only settings file for the ssh target and runs every call over `ssh` into `docker exec`. The program on the server is `backend/scripts/cloud-server.cjs`. The Mac sends its text to `node -e` with each call, so the image needs no rebuild when the program changes and standard input stays free for the task or the package.

```text
 Mac checkout ──${base}..HEAD shallow pack──▶ ssh + docker exec ──▶ cloud-server.cjs
                                                                       │
                 /srv/agents/repos/<project>.git  ◀── bare repo ────────┤
                 /srv/agents/jobs/<job>/         ◀── job copy ─────────┤ claude --bg
                 /srv/agents/records/<job>.json  ◀── record ───────────┘
                                                                       │
 Mac refs/cloud/<job> ◀── bundle base..HEAD ── ssh ◀── fetchpack ◀─────┘
```

- **Start.** `start` packs the current commit of the Mac with no older history and sends it through `ssh` to the container. The server keeps one bare repository per project, adds the pack and its `shallow` line, and records the base. It makes one copy per job by `git init`, hard links to the pack files, the `shallow` file and a checkout of `cloud/<job>`. The copy gets no remote. The server trusts the job folder in `~/.claude.json` under the lock Claude Code uses, then starts `claude --bg` in the copy with `--permission-mode auto`, the background isolation setting that keeps the work in the copy, and `--strict-mcp-config` so no project MCP server blocks the job.
- **Locks.** Start, tell, stop and remove hold one lock per job, and changes to the bare repository hold one lock per project. A lock names its holder, so one left by a killed process is taken over at once. A start writes its record before the copy, so a start that was cut shows as failed and can be removed.
- **List, show and tell.** `list` reads `claude agents --json --all` and the records. It marks work the Mac does not have yet. A restart of the server stops a running session, so `list` shows a job that ran before the container started as stopped. `show` reads the record, git state, the session row and the last answers from the conversation file. `tell` stops a finished session first, resumes the same full session id with no flags and checks that the id stays the same. A copy that starts instead is stopped, removed and reported as a failure.
- **Open and stop.** `open` attaches the terminal over `ssh -t` to the short session id. `stop` ends the session and keeps the copy and conversation.
- **Fetch.** `fetch` bundles the commits from the base to the head of the job copy in the container and streams the bundle to the Mac. The Mac checks the bundle, unbundles its objects and updates only `refs/cloud/<job>`. It changes no branch and no file of the Mac checkout. It names changed instruction files, hooks and settings that can act on the Mac, and the commits stay untrusted until read and landed on the Mac.
- **Remove.** `remove` stops and proves the session ended, compares a fingerprint of every ref, stash, worktree and changed or ignored file, and refuses work the Mac does not have unless the operator gives a clear yes. It then removes the session entry, the copy, the trust entry, the record and the bare refs of the job. Claude Code ends its background service when no session runs and can then refuse to stop or remove one, so after such a refusal the program runs `claude daemon run` for that one call.
- **Claude app switch.** `bots cloud app on|off|status` reads or writes `/srv/agents/app-on`. While the file exists, `docker/start-agents.sh` runs `claude remote-control --name server --spawn session --permission-mode auto` in the reserved job `app` and restarts it 30 seconds after an exit. The switch is off after setup, opens no port and needs a full Claude login.

---

## 4. RUNTIME SUBSYSTEMS

### The launchd jobs

`installer.ts` is the one module that writes a job file into `~/Library/LaunchAgents` or calls `launchctl` (`installSchedule` in `backend/lib/installer.ts`, `defaultSeams` in `backend/lib/installer.ts`). Every install reruns a preflight and refuses before it writes anything: the definition checker, the posture check, the stop switches and a run folder test (`preflight` in `backend/lib/installer.ts`). The drain, gateway, bridge, listener, intake, daemon and tunnel jobs have no definition, so they skip the checker and the posture check (`preflight` in `backend/lib/installer.ts`, `preflight` in `backend/lib/installer.ts`, `preflight` in `backend/lib/installer.ts`). A first install is held disabled until `bots enable` lifts the hold (`installSchedule` in `backend/lib/installer.ts`, `installSchedule` in `backend/lib/installer.ts`).

`parseLabel` accepts seven label shapes, one per job kind. A bridge job's label is built and read beside it in `installer.ts`, whose `parseHubLabel` tries the bridge first (`parseLabel` in `backend/lib/label.ts`, `buildSingleLabel` in `backend/lib/installer.ts`, `parseHubLabel` in `backend/lib/installer.ts`). The table below names each kind of job the installer writes. The software factory's job is labelled like the bridge job.

| Job | Label | Process it starts | When it starts | Evidence |
|---|---|---|---|---|
| Schedule job, one per schedule of a bot | `com.skilled.bots.<identity slug>.<bot id>.<index>` | `bots run <id> --schedule-index <n> --repo <path> --skilled-tree <path>` | On an interval or on calendar entries translated from the bot's cron string. Never at load | `buildBotLabel` in `backend/lib/label.ts`, `botProgramArguments` in `backend/lib/plist-render.ts`, `renderBotPlist` in `backend/lib/plist-render.ts` |
| Drain job, one per repository | `com.skilled.bots.<identity slug>.drain` | `bots drain --scheduled` | When a file lands in `requests/inbox/`, at most once every 60 seconds | `buildDrainLabel` in `backend/lib/label.ts`, `drainProgramArguments` in `backend/lib/plist-render.ts`, `renderDrainPlist` in `backend/lib/plist-render.ts`, `DRAIN_THROTTLE_SECONDS` in `backend/lib/installer.ts` |
| Gateway job, one per repository identity | `com.skilled.bots.<identity slug>.gateway` | `bots gateway serve --repo <path> --skilled-tree <path>` | Whenever the job loads, at login among others, and again after any exit, at most once every 60 seconds. A first install is held disabled, and while the gateway is down a run routed through it is refused rather than sent direct | `buildGatewayLabel` in `backend/lib/label.ts`, `gatewayProgramArguments` in `backend/lib/plist-render.ts`, `renderGatewayPlist` in `backend/lib/plist-render.ts`, `installSchedule` in `backend/lib/installer.ts` |
| Bridge job, one per repository identity | `com.skilled.bots.<identity slug>.bridge` | `bots bridge run --repo <path> --skilled-tree <path>` | Whenever the job loads, at login among others, and again after any exit, at most once every 60 seconds. It reads its machine token from the vault, never from its job file | `BRIDGE_ID` in `backend/lib/installer.ts`, `buildSingleLabel` in `backend/lib/installer.ts`, `renderBridgePlist` in `backend/lib/bridge.ts`, `installSchedule` in `backend/lib/installer.ts` |
| Listener job, one per channel whose listener is installed | `com.skilled.bots.<identity slug>.listen-<channel>` | `bots channel listen <channel>` | Whenever the job loads, at login among others, and again after any exit, at most once every 60 seconds. A first install is held disabled | `buildListenLabel` in `backend/lib/label.ts`, `renderListenPlist` in `backend/lib/plist-render.ts`, `renderListenPlist` in `backend/lib/plist-render.ts`, `LISTEN_THROTTLE_SECONDS` in `backend/lib/installer.ts` |
| Daemon job, one for the Signal daemon | `com.skilled.bots.<identity slug>.daemon-signal` | `<pinned signal-cli> daemon --http 127.0.0.1:8080`, with no account argument | Whenever the job loads, at login among others, and again after any exit, at most once every 60 seconds. A first install is held disabled, and `bots setup channel signal` installs and enables it in the same step `[built: channel-setup]` | `buildDaemonLabel` in `backend/lib/label.ts`, `daemonProgramArguments` in `backend/lib/plist-render.ts`, `installSchedule` in `backend/lib/installer.ts`, `jobStep` in `backend/lib/channel-setup.ts` |
| Tunnel job, one for the WhatsApp tunnel | `com.skilled.bots.<identity slug>.tunnel-whatsapp` | `<pinned cloudflared> tunnel run skilled-bots`, the named tunnel and the default, or `<pinned cloudflared> tunnel --url http://127.0.0.1:8787` for a quick tunnel | Whenever the job loads, at login among others, and again after any exit, at most once every 60 seconds. A first install is held disabled, and `bots setup channel whatsapp` installs and enables it in the same step `[built: channel-setup]` | `buildTunnelLabel` in `backend/lib/label.ts`, `tunnelProgramArguments` in `backend/lib/plist-render.ts`, `TUNNEL_NAME` in `backend/lib/plist-render.ts`, `installSchedule` in `backend/lib/installer.ts` |
| Intake job, one per provider whose listener is installed | `com.skilled.bots.<identity slug>.intake-<provider>` | `bots intake listen <provider> --port <n> --repo <path> --skilled-tree <path>`, with the port its install recorded and no secret in its arguments | Whenever the job loads, at login among others, and again after any exit, at most once every 60 seconds. A first install is held disabled `[built: event-intake]` | `buildIntakeLabel` in `backend/lib/label.ts`, `intakeProgramArguments` in `backend/lib/plist-render.ts`, `renderIntakePlist` in `backend/lib/plist-render.ts`, `INTAKE_ID_PREFIX` in `backend/lib/installer.ts` |
| Factory job, one per repository identity | `com.skilled.bots.<identity slug>.factory` | `factory.cjs run --repo <path>`, with the person's checkout and never the factory clone | Whenever the job loads and again after a crash, at most once every 60 seconds. A first install is held disabled. It has no bot definition, pins the folders of `codex`, `claude`, the interpreter and each profile command on its `PATH` and refuses the install when one is missing | `FACTORY_SUFFIX` in `backend/lib/label.ts`, `factoryProgramArguments` in `backend/lib/plist-render.ts`, `preflight` in `backend/lib/installer.ts` |

- **Pinned environment.** A job file carries the state root, the identity and the operator name as fixed values, so a job never depends on a login shell (`PINNED_STATE_ROOT_ENV` in `backend/lib/state-root.ts`, `PINNED_IDENTITY_ENV` in `backend/lib/identity.ts`, `PINNED_OPERATOR_ENV` in `backend/lib/actor.ts`). A schedule job also carries the fire marker that lets `--schedule-index` through (`SCHEDULED_FIRE_ENV` in `backend/lib/plist-render.ts`).
- **Cron.** `cron-translator.ts` is the only cron reader. It turns a cron string into launchd calendar entries or an interval (`translateCron` in `backend/lib/cron-translator.ts`). A routine may not fire more often than every 900 seconds (`ROUTINE_FLOOR_SECONDS` in `backend/lib/routine.ts`).
- **Reserved ids.** `drain`, `memory-proposals`, `skill-proposals`, `gateway`, `fixture-candidates` and `factory` are not bot ids (`RESERVED_BOT_IDS` in `backend/lib/label.ts`).
- **Reads.** `bots status` joins the install records with three fields of `launchctl print` and answers unknown for the rest (`printLabel` in `backend/lib/launchctl-print.ts`, `botRow` in `backend/lib/status.ts`).
- **One listener job per channel.** `bots schedule install listen:<channel>` writes `installs/listen.<channel>.json` and a job that starts `bots channel listen <channel>`, the same command an operator runs in the foreground (`listenVerb` in `.skilled/bin/bots.cjs`, `recordKey` in `backend/lib/installer.ts`) `[built: channel-health]`.

**The intake job.** `bots schedule install intake:<provider>` writes `installs/intake.<provider>.json` and the intake row's job. The listener reads its signing secret from the vault as it starts, so the job file holds no secret value `[built: event-intake]`. Each intake job binds the port its install recorded, from 1024 to 65535 and 47800 by default, and an install whose port another installed intake job in the same state root holds is refused `intake-port-taken` (`resolveIntakePort` in `backend/lib/installer.ts`, `installSchedule` in `backend/lib/installer.ts`) `[built: event-intake]`.

`bots setup channel` installs the listener job through the same verb and adds the daemon and tunnel jobs beside it, each installed and enabled after one typed yes (`jobStep` in `backend/lib/channel-setup.ts`, `setupVerb` in `.skilled/bin/bots.cjs`) `[built: channel-setup]`. Each binary path is pinned at install, and a plain `bots schedule install daemon:signal` or `tunnel:whatsapp` takes the tool found on `PATH`, while a tunnel reinstall keeps the kind its record holds (`installSchedule` in `backend/lib/installer.ts`, `installSchedule` in `backend/lib/installer.ts`) `[built: channel-setup]`. Several cron starts of one bot merge into one schedule job (`preflight` in `backend/lib/installer.ts`) `[built: trigger-extensions]`.

**On Linux: systemd user units behind the same seam.** `defaultSeams` hands the installer seams that answer each `launchctl` and `plutil` call through `systemctl --user` when the platform is Linux, so the transaction, the holds and the read-back stay one piece of code (`defaultSeams` in `backend/lib/installer.ts`, `systemdSeams` in `backend/lib/systemd-seams.ts`). The job file is still the rendered property list, kept under `~/.config/skilled-bots/jobs`. `bootstrap` reads it without plutil and renders it into units under `~/.config/systemd/user`: a oneshot service with a timer for a schedule job, with one `OnCalendar=` per calendar entry, two when an entry restricts both the date and the weekday so it fires on either as cron and launchd do, and `Persistent=true` on a calendar timer so a fire missed while the machine was off runs once at boot (launchd catches up only a fire missed while the Mac slept, so this differs on purpose; systemd ignores `Persistent=` on an interval timer, which carries none), a path unit on the inbox for the drain job, whose service sleeps out the 60-second throttle, and a restarting service for a kept-alive job (`renderSystemdUnits` in `backend/lib/systemd-render.ts`). A held label is kept in `held-labels.json` beside the job files and writes no unit, as launchd loads nothing for a disabled label. A label counts as loaded while its units exist, and `bootout` disables the trigger and removes them. Paths come from the account's home, never the shell's XDG variables. Golden unit files and a fake `systemctl` test it on every platform, and the `bots-systemd` CI job runs that suite on Linux, parses each golden calendar with `systemd-analyze calendar` and each golden unit with `systemd-analyze --user verify`. A path, argument or value holding a control character is refused `systemd-job-invalid` before any unit is written, since a newline would start a directive of its own `[built: other-recommendations]`.

**On a host without systemd: the serve process.** Only `SKILLED_BOTS_SCHEDULER=serve` on Linux picks this form, and nothing guesses it (`defaultSeams` in `backend/lib/installer.ts`). The same installer calls are answered through files under the account config home (`serveSeams` in `backend/lib/serve-seams.ts`): the job document stays the rendered property list, a held label is kept in `held-labels.json` beside it and a label counts as loaded while its marker stands in the loaded folder. One process, `bots host serve`, reads those documents and runs them by calendar, by interval, by waiting queue folder or all the time (`runServe` in `backend/lib/serve.ts`). Calendar times follow the host time zone, which the process prints at start, and a zone that does not exist refuses the start. A fire missed while the process was down leads to one catch-up run per calendar job, as `Persistent=true` gives on systemd. A job starts with its document environment, the values of one owner-only host settings file and `TZ`, and nothing else from the process, so a metered key in that file refuses an install without `--metered` exactly as a key in the user manager environment does. Two serve processes cannot run on one account because the second is refused by the lock file, one job never runs twice at once, and on SIGTERM every running job is asked to stop and has ended before the process ends. While a nightly backup packs, a mark in the state root holds the jobs: a due job waits, and the kept-alive jobs that write bot data stop and start again after it (`backend/lib/host-hold.ts`). The process gives the host role back when the backup behind a mark is gone. `bots host serve --check` exits 0 only while the process lives, keeps its time and can write its state, and otherwise names the part that failed. The host check rows for this form replace linger and the unit environment with one row that asks whether the serve process lives (`hostCheckSteps` in `backend/lib/setup-steps.ts`).

### The request queue and the drain

The queue is a set of sibling folders, and every state change is one rename (`enqueueRequest` in `backend/lib/request-queue.ts`). There is no queue process. The drain job wakes because launchd watches `requests/inbox/`, and `bots drain` from a shell does the same pass by hand (`drainVerb` in `.skilled/bin/bots.cjs`, `drainVerb` in `.skilled/bin/bots.cjs`).

- **Idempotency.** The key comes from the source and the event id, or from an explicit key. The seen marker is created exclusively, so a duplicate is refused before it reaches the inbox (`deriveIdempotencyKey` in `backend/lib/request-record.ts`).
- **Commit trigger.** `enqueueCommit` queues one request for each bot with a git-hook trigger, and only when `bots/config.json` sets `gitHookTrigger` (`definition` in `backend/lib/request-queue.ts`, `TRIGGER_KINDS` in `backend/lib/definition.ts`).
- **Orphans.** A claimed request with no live drain, whose owner pid is gone or now belongs to a later process than the sidecar's start token, is judged at the start of the next pass by `dispatchEvidence`: a lease side file that names the request, or a record of the request from a run started after the claim. With neither and attempts left, it goes back to the inbox as a retry with one attempt counted, because nothing ran. With evidence, or with no attempt left, it is quarantined `claim-orphaned` with the evidence in its detail, because running it again could repeat work that already happened (`backend/lib/request-drain.ts`, `backend/lib/request-queue.ts`). Before any of that, `settleRunChild` (`backend/lib/run-control.ts`) reads the `child` a run wrote into its side file at spawn through the audited runner's `onSpawn`: pid, start token, process group and deadline. While the group of a dead run still works, the claim stays put with the line reason `claim-child-running`, and the runner refuses a new run of the bot `lease-held`; past the deadline the group is ended with SIGTERM, then SIGKILL after `DISPATCH_KILL_GRACE_MS`, and `ended` is returned only once the group has no member left: a group that outlives SIGKILL (one owned by another uid, or a process in uninterruptible sleep) stays `working`, so its claim stays deferred and its bot refused. `onSpawn` writes the child with a null start token first and rewrites it once `processStartToken` (a synchronous `ps`) returns, so a run killed during that read has still named its child; a child with a null token is judged by its group alone. The remaining gap is the one synchronous atomic write between the spawn and that first record: a run killed inside it leaves a child no side file names, and its claim is judged by the dispatch evidence alone. The audited runner calls `onSpawn` inside a try/catch, so a callback that throws only logs a line and the dispatch still waits for and settles its child. `leftoverChildOf` reads the same side file for the operator's reads: `liveRunsFor` lists a dead run's working child in the Working group with reason `leftover-child` (no lease or record check, since the child holds the bot either way), and `bots stop` ends it. A bot whose definition says `recovery: true` is the exception: with evidence and fewer than two recoveries of the request in the last 24 hours, the request goes back with `recovery: {runId, at}`, no attempt counted, and the line reason `claim-recovered`; `runId` is null when the evidence named no run. The drain hands `recoveryOf` to the runner, `buildBotPrompt` adds the recovery line naming the interrupted run or saying it is unknown, the record keeps `request.recoveryOf` (null when unknown), and a session-capable kind reopens the interrupted run's harness session when it is held and the run is known.
- **Injection scan.** `buildRequest` reads every request's text for an attempt to redirect the bot and writes the rules it trips as `injectionWarnings` on the request: `override-instructions`, `prompt-exfiltration`, `fake-role-tag` and `remote-exec` at high, `role-hijack` and `conceal-from-operator` at medium (`buildRequest` in `backend/lib/request-record.ts`, `scanInboundText` in `backend/lib/injection-scan.ts`). It is audit only and refuses nothing, because the roster and the signature check decide who may send and the false alarm rate on real traffic is not yet known. The drain carries the list to the runner, the record keeps it as `request.injectionWarnings` and `bots runs show` prints it on a `warning` line (`RequestJoin` in `backend/lib/run-record.ts`, `formatRunDetail` in `backend/lib/run-history.ts`) `[built: other-recommendations]`.
- **Tool-result scan.** After the redaction scan, `runner.ts` reads the redacted `claude-stream-json` stdout through `scanToolResults`, keeps the result as `contentScan` on the record of every dispatched run, and lets a high hit skip a standing grant with reason `tool-result-injection-high`. It reads `WebFetch`, `WebSearch` and `mcp__` fetch results only; a non-`claude-stream-json` kind records `unavailable` with reason `no-tool-results-in-stream` and its grant answers as before, while an unreadable stream or scan error records `stream-unreadable` or `scan-error` and fails closed by skipping the grant. A parked run's high `contentScan` warning carries into its resume, and the record and events hold only rule ids, severities, a count and a reason, never tool-result text (`runSeeded` in `backend/lib/runner.ts`, `scanToolResults` in `backend/lib/tool-result-scan.ts`) `[built: tool-result-scan]`.
- **Work commit.** A queued request may carry `workCommit`, a full lower-case commit id of 40 or 64 characters. The record refuses it on a resume as `resume-work-commit-invalid`, because the parked record already says where the work is (`validateRequest` in `backend/lib/request-record.ts`). The request id comes from the key alone, and a request without the field has the same bytes as before. The drain copies it to the runner only when it is set (`drainQueue` in `backend/lib/request-drain.ts`).
- **Held bots.** A request for a bot with an open question is quarantined with the reason `held-needs-you`. It is not replayed when the question is answered. The answer's own resume request continues the work (`DrainInput` in `backend/lib/request-drain.ts`).
- **Provider waits.** A run recorded `provider-unavailable` defers its request with `waitCause` and a not-before time at least ten minutes on, with no attempt counted (`PROVIDER_WAIT_MIN_MS`). When the provider stated a reset time that is later than that floor and at most seven days ahead, the request waits until the stated reset time instead (`PROVIDER_RESET_MAX_MS`); any missing, past, unparseable or further reset keeps the ten-minute floor. Only a queued or resumed run is kept out of the streak and its targets for this reason; a scheduled or manual run has no retry, so it counts and tells (`streakExempt`).
- **Lanes.** `drainLanes` in `bots/config.json`, 1 to 8, lets one pass run that many bots at once through `runInLanes`. A bot in its own worktree or under a read-only sandbox gets a lane of its own, every other bot shares one serial lane, and one bot's requests always run in turn. A bot worktree still links the shared paths (the `worktreeSharedPaths` list, else `SPECKIT_WORKTREE_SHARED_PATHS`, else the launcher's default list of system-spec-kit `node_modules` and `dist` folders), so lanes are not isolated there: two worktree bots can write that shared output at once. Without the key a pass is serial.
- **Back-off.** The scheduled drain backs off after a setup fault, so a broken setup does not spin (`scheduledDrain` in `backend/lib/installer.ts`). A start with an empty inbox clears the back-off and returns without loading the drain (`scheduledDrain` in `backend/lib/installer.ts`).

The drain runs the chain hook described in section 3 `[built: declared-chain]`. A chain run is capped at eight steps and a step runs at most once. The drain process queues the next step. The bot child never does, because `bots enqueue` and `bots drain` stay refused inside a bot run.

### Runs and the runner

A run is one call of `runBot` and ends in exactly one record, even when something throws (`runBot` in `backend/lib/runner.ts`, `writeRunRecord` in `backend/lib/run-record.ts`). Four kinds of request reach it: manual, queued, resume and scheduled (`RunRequest` in `backend/lib/runner.ts`).

- **The prompt.** `buildBotPrompt` assembles fixed blocks in a fixed order: the exemption line, the spec folder line, the working place, the checkout, memory, skills, the decision marker rule, the recovery line, the bot's `AGENTS.md`, the bot's body and the request text. The whole prompt stays under 32,000 characters (`buildBotPrompt` in `backend/lib/dispatch.ts`, `PROMPT_BUDGET_CHARS` in `backend/lib/dispatch.ts`).
- **The bot's AGENTS.md.** `readAgentsFile` reads `bots/<id>/AGENTS.md` as a regular file only, refuses a link or a folder `agents-md-unreadable` and a file over 8,192 bytes `agents-md-too-large`, and reads a missing or blank file as none (`readAgentsFile` in `backend/lib/definition.ts`). The runner reads it only for a freshly composed prompt, scans it with the body's secret detector and hands it to `buildBotPrompt`, which writes it just before the body under `agentsHeader` (`runSeeded` in `backend/lib/runner.ts`, `buildBotPrompt` in `backend/lib/dispatch.ts`, `buildBotPrompt` in `backend/lib/dispatch.ts`). A chat send passes the same text to its budget check (`backend/lib/conversation.ts`). The definition approval carries `agentsDigest`, so a file added or changed after the approval refuses an unattended run `definition-drifted`; a folder, link or unreadable file at that path is recorded as `unreadable` rather than throwing, and the run then refuses `agents-md-unreadable` (`approveDefinition` in `backend/lib/approval.ts`, `checkApproval` in `backend/lib/approval.ts`).
- **The child.** `dispatchHeadless` starts one executor through the asynchronous deep-loop audited command and awaits it with a 5 second kill grace, so the event loop stays free while the child works. A run that hits its bound ends every process the executor started: the grace timer keeps the process open until it sends the group SIGKILL, so a `bots run` that returns inside the grace still ends a child that ignored SIGTERM. A prompt the child never reads costs no EPIPE crash, and an error while the dispatch is wrapped up rejects to the runner, which closes the record. The executor kind must be one `bots/config.json` allows (`dispatchHeadless` in `backend/lib/dispatch.ts`, `dispatchHeadless` in `backend/lib/dispatch.ts`, `validatePosture` in `backend/lib/posture.ts`, `RepoConfig` in `backend/lib/repo-config.ts`).
- **Isolation.** A bot that declares `isolation: worktree` works in its own numbered tree, created through the sk-git naming script and removed or kept before the terminal record (`createBotWorktree` in `backend/lib/isolation.ts`, `finishBotWorktree` in `backend/lib/isolation.ts`). With a `workCommit` the tree starts at that commit instead of HEAD, while the definition, `AGENTS.md` and the config are still read from the checkout. The commit has to exist, share history with HEAD and leave the instruction files alone, else the run is refused `worktree-refused` with `work-commit-missing`, `work-commit-unrelated` or `work-commit-instructions` in its detail. Git hooks are off in such a tree. A `shared` bot, `deliver: pull-request` and a cloud delegate are refused as `work-commit-unsupported` before any tree exists (`runSeeded` in `backend/lib/runner.ts`). The run record and `bots runs show` name the commit of a kept tree. `releaseBotWorktree` removes a kept tree once a publisher has finished with it (`backend/lib/isolation.ts`).
- **Connectors.** `apps.ts` filters the connector config a run may reach and writes a config for that run alone (`resolveApps` in `backend/lib/apps.ts`, `writeRunUtcpConfig` in `backend/lib/apps.ts`).
- **Routine state.** A bot with a routine block keeps a failure streak and its last run. Once it fails `fatigueThreshold` runs in a row, from `bots/config.json` and 10 when it is unset, the bot is switched off and one question is raised that names the reason it failed most often (`FATIGUE_THRESHOLD` in `backend/lib/routine-state.ts`, `evaluateFatigue` in `backend/lib/routine-state.ts`, `DEFAULT_FATIGUE_THRESHOLD` in `backend/lib/repo-config.ts`).
- **Stop switches.** `disabled` stops every run, `paused` holds a run after the lease, and `completed` marks a bot that finished its work (`readSwitch` in `backend/lib/switches.ts`).
- **Delivery.** After the terminal record, `deliverRecord` tells the declared targets what the run did, at most once per target. A desktop notice goes through the host's own notifier and a chat notice goes into the channel send queue (`deliverRecord` in `backend/lib/delivery.ts`, `DELIVERY_CHANNELS` in `backend/lib/delivery.ts`).

`dispatch.ts` wraps the request text of every queued request whose source is not `answer` in a request block, the label `REQUEST_UNTRUSTED_LABEL` and the escaped text (`REQUEST_UNTRUSTED_LABEL` in `backend/lib/dispatch.ts`) `[built: trust-gates]`.

`bots runs` lists the records through `run-history.ts` (`listRunHistory` in `backend/lib/run-history.ts`), and the record carries `workflow` and `request.eventKey`, the idempotency key of the queued request that started it (`leaseFile` in `backend/lib/runner.ts`) `[built: record-provenance]`. A polling bot receives its stored cursor in `SKILLED_BOT_CURSOR` and returns the next one on a `[CURSOR] <value>` line, which only a completed run stores (`SCHEDULE_SOURCE` in `backend/lib/runner.ts`, `runSeeded` in `backend/lib/runner.ts`) `[built: trigger-extensions]`.

**Run control** (`backend/lib/run-control.ts`). A control timer polls once a second while the child works. It reads the stop request beside the lease and, when the bot declares `stall_minutes`, the growth of the run's stdout log and each stderr chunk, which the audited runner reports through `onStderrActivity`. For Pi without its steps it reads the growth of the session file instead, from the moment the run's own entries stand there. The definition refuses `stall_minutes` for `native`, which writes nothing until it ends (`STALL_UNJUDGED_KINDS`), `max_output_mib` for `native` and `cli-pi` (`OUTPUT_UNCAPPED_KINDS`) and `stuck_repeats` for `native`, `cli-pi` and `cli-mistral-vibe` (`STUCK_UNJUDGED_KINDS`). A Vibe run without its steps and a Pi or Vibe run in a sandbox are not judged for a stall. The live lines of Claude Code and Pi do not count for `max_output_mib` (`backend/lib/live-lines.ts`). A stop request or a stall aborts the dispatch through the audited runner's `abortSignal`, which ends the child's process group, SIGTERM then SIGKILL after the grace, and the record names `stopped-by-operator`, class `operator`, or `stalled`, class `environment`, with a detail. A live activity row carries `progress`, the log's size, last growth and last JSON event type word, never its text.

**Live steps** (`backend/lib/run-steps.ts`, `backend/lib/run-steps-recorder.ts`). While a Codex, Claude Code, OpenCode, Pi or Vibe run works, a worker thread reads its stdout log, turns each line into steps, removes known secrets and appends them to `events.jsonl` in the run folder, mode 0600. Claude Code and Pi also print a thought and an answer piece by piece. The recorder writes the new letters alone, in the field `add`, and only as far as the hold-back rule lets them pass (`backend/lib/hold-back.ts`). Pi also prints what a command wrote so far. The recorder writes its finished lines the same way, 16 KB at most, and then marks once that more came. The finished step then replaces them. When the run is over the runner takes those lines out of the saved log. The recorder never touches the child. When it fails it writes a `gap` and never the raw text. The runner closes every open step and writes `end` before it writes the run record. `live_steps: false` in `bots/config.json` or a `BOT.md` keeps the plain command line and writes no file. `bots show <bot> --follow` reads only that file (`backend/lib/run-follow.ts`). No channel message, notice or prompt carries its text.

**Exits that wait rather than fail.** A marked usage-limit or outage failure records `provider-unavailable`, class `environment`, with the marker as `exit.detail`. A stop and a stall never count toward the failure streak (`STREAK_EXEMPT_REASONS`), and a provider refusal does not on a queued or resumed run, which the queue retries (`streakExempt`).

**After a clean run.** A bot's `postcheck` runs in the run's working folder and a non-zero exit records `postcheck-failed`, class `author`. An answer line that starts `[NO-UPDATE]` sets `noUpdate` on the record and delivery skips the declared targets. A routine with `continue: <n>` whose until check is not met queues one continuation keyed by its series, up to the count, and a continuation that finds a newer run is refused `continuation-superseded`. A delegated run skips the postcheck, the spec validation, the until check and the continuation, because its work is on the vendor's branch and not in the checkout.

**Harness sessions.** A `cli-pi` or `cli-claude-code` run starts with a session id derived from its run id and records `harnessSession`. The resume of an answered run reopens it, `--session-id` for pi and `--resume` for Claude Code, when the kind and folder match and the harness still holds it.

A failed run tells its delivery targets only when no earlier failure of the same streak was handed to a channel, and each later failure records the no-send entry with evidence `failure-streak`. A refusal never counts toward the streak and a classed refusal is never quiet `[built: routine-clock]`. A local-only bot gets one `failure-notice` inbox item on the first failure in a row instead, and `bots answer <item> dismiss` closes it and queues no run.

### Shared mode and the fence rule

Local mode stays the default: with `state.mode` absent or `local` in the host file `host.json` under the state root, the runner keeps today's pid lease unchanged. Setting `state.mode` to `shared` names a shared state service base URL in `state.url` and this host's own bearer token in `state.token`; the service at `backend/state-service/server.ts` listens on loopback unless the operator binds a tunnel address and refuses any request without a registered host token with 401.

The service keeps one row per bot lease and one monotonic fence counter per lease key in SQLite with WAL. Acquire is one compare-and-swap transaction: a live lease answers `lease-held` with the holder's host name, while a lapsed lease after its 90 s term can be taken by another host with a strictly higher fence token. The runner's client in `backend/lib/shared-lease.ts` renews the lease on its heartbeat and releases it on every exit; with the service unreachable a shared-mode fire is refused `state-service-unavailable` before anything runs. Every run state write through the service carries the current fence token, and a write from a lapsed or replaced holder is refused `lease-fenced`. Leases, fence counters and accepted run state writes survive a service restart.

### Needs-you, answers and the approval ladder

A bot cannot wait for a person. When its child prints the decision marker, the runner writes a needs-you item and exits with code 5. No process waits for the answer (`writeNeedsYouItem` in `backend/lib/needs-you.ts`, `AWAITING_DECISION` in `backend/lib/run-record.ts`).

- **Item kinds.** `decision` holds the bot until it is answered. `memory-proposal`, `skill-proposal` and `failure-notice` are review items that hold no bot and need no resume, and a failure notice is answered only by `dismiss` (`ITEM_KINDS` in `backend/lib/needs-you.ts`, `ITEM_KINDS` in `backend/lib/needs-you.ts`).
- **State is derived.** An item is open, answered or expired by what its file holds and the clock, never by a stored state field (`needsYouState` in `backend/lib/needs-you.ts`).
- **One answer path.** Every surface calls `answerItem`. It accepts two surfaces, `terminal` and `channel` (`ANSWER_SURFACES` in `backend/lib/answer.ts`).
- **The roster check.** An answer from a chat is accepted only when the roster names the actor. The actor comes from a link record or the host, never from the text of a message (`isApprover` in `backend/lib/channel-link.ts`).
- **The ladder.** A bot asks before an action of one of six kinds: pay, credentials, delete, send, share or post (`ACTION_KINDS` in `backend/lib/action-kind.ts`). `decideApproval` asks unless a live standing grant covers the bot and a named kind, which answers at rung `kind`. It reports the rung `kind` for a named kind and the fallback `bot` for anything else, and the kind `other` is never granted (`decideApproval` in `backend/lib/approval-ladder.ts`). Three more rungs are named and not implemented, because no store supplies them (`NOT_IMPLEMENTED_RUNGS` in `backend/lib/approval-ladder.ts`).
- **Scopes.** A question is stored as `approval` or `answer` when the bot asks. An answer grants `once` or `deny`, and the scope given is never changed by the words of the answer. An approval takes `once` with `approve` or `yes` only, and a yes is given to the action that was shown. `always` with `--expires` records `once` and writes a standing permission beside it, `--hold` and `--take-back` let a person undo an answer until its run has started and `conversation` is refused (`backend/lib/answer.ts`, `backend/lib/approval-ladder.ts`, `backend/lib/question-kind.ts`).
- **Definition approval.** A separate gate from the ladder. `bots schedule install` and a manual run record the hash of a definition, of `bots/config.json` and of the bot's `AGENTS.md` (`absent` when there is none, and an older approval without the field reads as `absent`), and an unattended run of other bytes is refused (`approveDefinition` in `backend/lib/approval.ts`, `checkApproval` in `backend/lib/approval.ts`).

**Standing permissions** (`backend/lib/standing-permission.ts`). `bots answer --scope always --expires <hours>` lets one bot skip the question for the one command or place that was shown, for 1 to 24 hours. It never covers a whole kind. A permission gives a bot no new access. A command gets one only when every part of it is on a short safe list (`backend/lib/command-kinds.ts`), and `send`, `share` and `post` get one for a single named place. `pay`, `credentials`, `merge` and `deploy` never get one. Only the terminal and the app give one, never a chat. The file holds the digest of the action or the place, the approval key of the bot, the checkout and the question it came from, so another command, a changed bot or a second checkout asks again. `standingReach` is the one check, and it reads the question and the shown action together. One permission answers at most 20 questions, and each use is written to the history before the answer. The parked run and its item name the permission, and the timeline always shows such an item. `bots grants revoke` takes one back and opens every question whose resume has not started. A resume that finds its permission gone ends as `permission-taken-back` `[built: grants-and-skills]`. A stored answer also records the surface it came from, `terminal` or `channel:<name>` `[built: record-provenance]`.

### Memory, skills and the vault

- **Memory.** Two bounded files feed the prompt: one shared by every bot and one per bot. Each holds at most 60 entries, 3,600 bytes and 400 characters per entry (`MEMORY_LIMITS` in `backend/lib/memory.ts`, `renderMemoryBlock` in `backend/lib/memory.ts`). `bots remember` appends or forgets an entry (`rememberVerb` in `.skilled/bin/bots.cjs`). A bot cannot write memory. It can only propose a fact on a marker line, and the proposal becomes a review item an operator confirms (`REMEMBER_MARKER` in `backend/lib/dispatch.ts`).
- **Skills.** A definition names skills by folder name. `loadSkills` reads each `SKILL.md` from the Skilled tree, limits one body to 16 KiB and all of them to 20 KiB, and refuses a body whose digest differs from the one pinned at install (`loadSkills` in `backend/lib/skills.ts`, `SKILL_MAX_BYTES` in `backend/lib/skills.ts`, `resolveSkillPins` in `backend/lib/skills.ts`).
- **Skill proposals.** `bots skill propose <run-id>` writes a draft and a proposal file into the state root and raises one review item (`writeProposal` in `backend/lib/skill-proposal.ts`). Confirming it records the answer and installs the draft as `.skilled/bot-skills/<name>/SKILL.md` under the Skilled tree, a folder the bots loader reads and the advisor never scans, once its placeholder description is rewritten (`installProposalDraft` in `backend/lib/skill-proposal.ts`) `[built: grants-and-skills]`.
- **The vault.** `secrets.ts` is the only module that reads or writes a stored value. A secret lives in the host keychain or in a 0600 file, and an index beside them holds names and never values (`setSecret` in `backend/lib/secrets.ts`, `KEYCHAIN_SERVICE` in `backend/lib/secrets.ts`). A run receives a secret as an environment variable with the prefix `SKILLED_BOT_SECRET_` (`SECRET_ENV_PREFIX` in `backend/lib/secrets.ts`).
- **Leak checks.** Known secret values are searched in the bot's body before dispatch and in an answer before it is stored (`runSeeded` in `backend/lib/runner.ts`, `answerItem` in `backend/lib/answer.ts`).

A confirmed skill draft lands in its skill folder without a manual move. A draft over the size limit is refused by name and writes nothing `[built: grants-and-skills]`.

### Conversations and channels

A conversation is an append-only file that belongs to the identity, so several bots can share one thread (`conversationFile` in `backend/lib/conversation.ts`). Each human message is one run, and the drain appends exactly one bot message when that run is done or quarantined (`chatVerb` in `.skilled/bin/bots.cjs`, `appendReply` in `backend/lib/request-drain.ts`). The prompt carries at most the last 40 messages, rendered from the file just before the run (`TRANSCRIPT_MAX_MESSAGES` in `backend/lib/conversation.ts`, `promptAtDispatch` in `backend/lib/request-drain.ts`). A running listener's tick, at most every 5 minutes, and the retention pass of `bots status --rebuild` remove every conversation past `channels.conversationDays` (30 by default, 0 keeps all, shell conversations included), and `bots chat --reset` and `--delete` remove one conversation, `--prune --older-than <days>` removes the conversations whose newest message is older, and `--search` reads every conversation of a bot literally. A bot run may search and list, never remove (`chatVerb` in `.skilled/bin/bots.cjs`, `listVerb` in `.skilled/bin/bots.cjs`, `main` in `.skilled/bin/bots.cjs`, `removeConversation` in `backend/lib/conversation.ts`).

- **Titles.** A conversation's title is the operator's when `bots chat <id> --rename` wrote `<id>.title.json` beside its file, else `autoTitle` derives it on every read from the first human message: address dropped, control, bidi and zero-width characters removed, white space collapsed, cut at a word to 60 characters counted as user-perceived characters and at most 240 code units, so a cut never splits a surrogate pair and combining marks cannot stretch it, and none when the message, as typed or with format characters dropped, holds a stored secret value or a token; an operator's title is checked again on every read and hidden once it holds a stored value (`autoTitle` in `backend/lib/conversation.ts`, `renameConversation` in `backend/lib/conversation.ts`, `renameVerb` in `.skilled/bin/bots.cjs`). `listConversations` and `searchConversations` carry `title`, the list also `titleSource`, and `removeConversation` unlinks the title file with the conversation, so a reset, a delete or a prune drops it (`listConversations` in `backend/lib/conversation.ts`, `searchConversations` in `backend/lib/conversation.ts`, `removeConversation` in `backend/lib/conversation.ts`). `titleSecrets` gathers every value a shown title is checked against, for the list, the search and the chat loop's opening line alike; when the vault cannot be read every title is withheld, the verb says so on stderr and still answers (`titleSecrets` in `backend/lib/conversation.ts`, `titleSecretsFor` in `.skilled/bin/bots.cjs`). The conversation file is never rewritten for a title, and the transcript envelope does not change.
- **Aliases.** `resolveBotAddress` answers an address with the id first and an alias second, and refuses an alias two bots share `alias-ambiguous` (`resolveBotAddress` in `backend/lib/conversation.ts`); the network transports that accept addressed text (Telegram, Slack, Signal, WhatsApp, Discord, Teams and Matrix) call it through `addressedBot` only after the roster gate (`addressedBot` in `backend/lib/conversation.ts`). `parseAddress`, the positional bot of `bots chat` and those seven network transports resolve through it, so a message to `@<alias>` is stored and queued under the bot id. `botDisplayName` shows the alias in the CLI reply head and notices and the terminal channel's reply head (`botDisplayName` in `backend/lib/conversation.ts`). The checker refuses a duplicate alias and an alias equal to an id (`runCheck` in `scripts/bot-check.cjs`). `bots status --json` carries `alias` on each bot row and `checkout.aliases`.

A channel is a chat network a conversation can travel over. `channel.ts` defines the contract every transport fills and holds the channel config, the locks, the seen records and the listen lease (`ChannelAdapter` in `backend/lib/channel.ts`, `acquireListenLease` in `backend/lib/channel.ts`).

| Transport | How it connects | Network side | Evidence |
|---|---|---|---|
| `channel-telegram.ts` | Long polling of the Bot API | Outbound only | `TELEGRAM_API_BASE` in `backend/lib/channel-telegram.ts`, `createTelegramTransport` in `backend/lib/channel-telegram.ts` |
| `channel-slack.ts` | Socket Mode over one outbound socket, with an app token and a bot token | Outbound only | `SLACK_API_BASE` in `backend/lib/channel-slack.ts`, `createSlackTransport` in `backend/lib/channel-slack.ts` |
| `channel-signal.ts` | A local `signal-cli` daemon | Loopback, `127.0.0.1:8080` | `SIGNAL_DAEMON_URL` in `backend/lib/channel-signal.ts`, `createSignalTransport` in `backend/lib/channel-signal.ts` |
| `channel-whatsapp.ts` | A webhook listener that checks the signature header of each request | Loopback bind, `127.0.0.1:8787`. The tunnel job carries the public route, and an `own` tunnel stays the operator's | `WHATSAPP_LISTEN_HOST` in `backend/lib/channel-whatsapp.ts`, `WHATSAPP_LISTEN_PORT` in `backend/lib/plist-render.ts`, `tunnelProgramArguments` in `backend/lib/plist-render.ts` |
| `channel-ntfy.ts` | One outbound notice post per notice, and an outbound reply stream when a reply topic is linked | Outbound only | `createNtfyTransport` in `backend/lib/channel-ntfy.ts` |
| `channel-discord.ts` | The Gateway over one outbound WebSocket, with REST for each send and edit | Outbound only | `createDiscordTransport` in `backend/lib/channel-discord.ts` |
| `channel-teams.ts` | A webhook listener on `/api/messages` behind the operator's HTTPS ingress | Loopback bind, `127.0.0.1:8790`; setup builds no tunnel | `TEAMS_LISTEN_HOST` in `backend/lib/channel-teams.ts`, `TEAMS_LISTEN_PORT` in `backend/lib/plist-render.ts`, `createTeamsTransport` in `backend/lib/channel-teams.ts` |
| `channel-webpush.ts` | Encrypted pushes outbound and a page server on loopback for answers | Loopback bind, `127.0.0.1:8789`; the operator's HTTPS ingress forwards the stored origin | `WEBPUSH_LISTEN_HOST` in `backend/lib/channel-webpush.ts`, `WEBPUSH_LISTEN_PORT` in `backend/lib/plist-render.ts`, `createWebPushTransport` in `backend/lib/channel-webpush.ts` |
| `channel-imessage.ts` | A read-only poll of `~/Library/Messages/chat.db` and `osascript` posts | None; local database only, on a Mac | `createIMessageTransport` in `backend/lib/channel-imessage.ts` |
| `channel-sms.ts` | A signed Twilio webhook listener and outbound Messages API posts | Loopback bind, `127.0.0.1:8788`; the operator's HTTPS ingress forwards the webhook | `SMS_LISTEN_HOST` in `backend/lib/channel-sms.ts`, `SMS_LISTEN_PORT` in `backend/lib/plist-render.ts`, `createSmsTransport` in `backend/lib/channel-sms.ts` |
| `channel-email.ts` | IMAP IDLE inbound and SMTP outbound through the bound mail client | Outbound only | `createEmailTransport` in `backend/lib/channel-email.ts` |
| `channel-matrix.ts` | A `/sync` long poll and `PUT` sends over the client-server API | Outbound only | `createMatrixTransport` in `backend/lib/channel-matrix.ts` |
| `channel-terminal.ts` | Lines on stdin | None | `createTerminalTransport` in `backend/lib/channel-terminal.ts` |

- **Listeners.** `bots channel listen <channel>` takes the listen lease, probes the transport, starts it and drains the send queue on a 60-second tick. One listener per channel can hold the lease (`listenVerb` in `.skilled/bin/bots.cjs`, `listenVerb` in `.skilled/bin/bots.cjs`, `listenVerb` in `.skilled/bin/bots.cjs`).
- **Links.** `bots channel link` prints a one-time code. A chat that sends the code back is linked to an actor, and a limited number of wrong codes locks the chat out (`startLink` in `backend/lib/channel-link.ts`, `pairChat` in `backend/lib/channel-link.ts`, `MAX_PAIR_ATTEMPTS` in `backend/lib/channel-link.ts`).
- **The roster.** `operators.json` names one owner and its members. Two callers write it: `bots channel roster`, and the roster step of `bots setup channel` after a typed yes (`rosterAdd` in `backend/lib/channel-link.ts`, `readRoster` in `backend/lib/channel-link.ts`, `rosterStep` in `backend/lib/channel-setup.ts`).
- **Prompts in a chat.** A parked question sent to a chat is indexed, so a short reply can be matched to the item it answers (`writePromptEntry` in `backend/lib/channel-approval.ts`, `answerFromChat` in `backend/lib/channel-approval.ts`).
- **The send queue.** Every outbound message is a file with a state: queued, sending, delivered, failed or unknown. A message whose send may have landed is never sent again (`enqueueChannel` in `backend/lib/channel-queue.ts`, `QUEUE_STATES` in `backend/lib/channel-queue.ts`).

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

The tunnel and the daemon jobs are `[built: channel-setup]`, and the tunnel forwards a public hostname to the loopback listener the WhatsApp transport binds (`WHATSAPP_LOCAL_URL` in `backend/lib/plist-render.ts`, `tunnelProgramArguments` in `backend/lib/plist-render.ts`). Teams, web push and SMS bind their own loopback ports from `SERVICE_PORTS` and rely on the operator's ingress; setup builds no tunnel for them. Neither setup module binds a public address. The event listener binds `127.0.0.1` as well and answers `GET /healthz` `[built: event-intake]`.

A chat may start a run only when `mayStartFromChat` allows it: the channel's trust tier is checked first, then the roster, and an unlink drops the channel's pending link code (`mayStartFromChat` in `backend/lib/channel-link.ts`, `unlinkChannel` in `backend/lib/channel-link.ts`) `[built: trust-gates]`. `bots channel list` reports whether each listener is up, the prompts a chat holds and the actors a chat refused (`channelVerb` in `.skilled/bin/bots.cjs`, `channelVerb` in `.skilled/bin/bots.cjs`) `[built: channel-health]`. An answered prompt is edited in place on every channel that declares edit (Telegram, Slack, Discord, Teams and Matrix), a Slack run's later messages stay in its thread, and `bots channel list` shows the WhatsApp window of each linked chat `[built: channel-messages]`.

### The terminal app and its CLI boundary

The terminal app is the binary `bots-ui`, built from the crate `.skilled/skills/system-skilled-bots/app/`. `bots ui` finds the binary, compares contract numbers and starts it with the repository and the Skilled tree as arguments. It refuses with a named cause when the binary is missing or speaks another contract (`uiVerb` in `.skilled/bin/bots.cjs`, `uiVerb` in `.skilled/bin/bots.cjs`, `uiVerb` in `.skilled/bin/bots.cjs`).

The boundary is the CLI and nothing else. The crate reads no state file and imports no backend code. `src/cli/` is the only module that runs the bots CLI, and every bots call is `node .skilled/bin/bots.cjs`; the crate also starts `git ls-files` for the file picker (`data.rs`), the editor (`external_editor.rs`) and the clipboard and opener tools through `run_helper` (`production` in `.skilled/skills/system-skilled-bots/app/src/cli/argv.rs`).

| Direction | Call | Evidence |
|---|---|---|
| Read | `bots status --json`, `bots activity --json`, `bots inbox --json`, `bots routines --json`, each with `--repo` | `read_argv` in `.skilled/skills/system-skilled-bots/app/src/cli/argv.rs` |
| Read | `bots inbox --json --with activity,status,list,chat,show --bot <id>`, with `--repo` and with `--conversation` for a named one, when the inbox and another read are due together | `read_refresh` in `.skilled/skills/system-skilled-bots/app/src/cli/read.rs` |
| Read | `bots chat <id> --transcript --json`, with `--conversation` for a named one | `chat_transcript_argv` in `.skilled/skills/system-skilled-bots/app/src/cli/argv.rs`, `chat_transcript_in_argv` in `.skilled/skills/system-skilled-bots/app/src/cli/argv.rs` |
| Read | `bots chat <id> --list --json` | `chat_list_argv` in `.skilled/skills/system-skilled-bots/app/src/cli/argv.rs` |
| Write | `bots answer --scope once`, `--scope deny` or `--scope always --expires <hours>` | `answer_argv` in `.skilled/skills/system-skilled-bots/app/src/cli/argv.rs` |
| Write | `bots run`, `bots pause`, `bots resume`, `bots enable` or `bots disable`, each on one bot | `verb_argv` in `.skilled/skills/system-skilled-bots/app/src/cli/argv.rs` |
| Write | `bots chat <id> --message -`, with the text on stdin and `--conversation` for a named one | `chat_send_argv` in `.skilled/skills/system-skilled-bots/app/src/cli/argv.rs`, `chat_send_in_argv` in `.skilled/skills/system-skilled-bots/app/src/cli/argv.rs` |

- **One contract number.** Every `--json` payload carries `PAYLOAD_CONTRACT`, and the crate holds the same number as `CONTRACT`. `bots ui` refuses to start a binary that disagrees (`PAYLOAD_CONTRACT` in `backend/lib/contract.ts`, `CONTRACT` in `.skilled/skills/system-skilled-bots/app/src/lib.rs`). `tests/payload-contract.vitest.ts` prints the chat transcript, the conversation list and the inbox with grants from a real CLI and fails when one changes shape while the number stays, or when a crate sample holds a key the runtime no longer prints `[built: other-recommendations]`.
- **A prebuilt binary.** `bots ui --download` asks one typed yes, then installs the binary for this machine, macOS or Linux, from the release tagged `bots-ui-contract-<n>` only when three checks pass, each guarding against one thing. The contract check keeps out a release built for another payload contract. The SHA-256 against the release manifest catches a corrupted download or one asset swapped on its own; it cannot catch a compromised release, because the manifest comes from that same release. The build attestation, checked with `gh attestation verify --repo <repo> --signer-workflow <repo>/.github/workflows/bots-ui-release.yml --source-ref refs/heads/main` on a private copy that is neither executable nor at the install path, is what ties the bytes to a build of the release workflow on `main`, so the release must be dispatched from `main`; a missing `gh` refuses `ui-attestation-unavailable`, a gh that does not answer within 60 seconds `ui-attestation-timeout` and a failed verify `ui-attestation-failed`, all exit 4 with no bypass (`uiDownloadOffer` in `.skilled/bin/bots.cjs`, `ghAttestationVerifier` in `app/scripts/bots-ui-release.cjs`). A final address that is not https refuses `ui-download-insecure`, and a disk error `ui-install-failed` with no staged file left. The `Bots UI Release` workflow's build jobs hold a read-only token and build both macOS targets and one static binary per Linux processor. The last one writes the manifest and checks each asset with the same call; its publish job, the only one with write, id-token and attestation permissions, runs only when a maintainer starts it with `publish` set and records one build attestation per binary before the upload `[built: other-recommendations]`.
- **The bar still holds.** A child of the screen inherits the screen's environment unchanged, so a screen opened inside a bot run meets the CLI's refusal on every write (`command` in `.skilled/skills/system-skilled-bots/app/src/cli/child.rs`).
- **Optional fields read ahead of the runtime.** An activity row may carry `reason` and `detail`, a working row `progress` with `outputBytes`, `lastOutputAt` and `lastEvent`, a routine's last run `reason`, and the status read's checkout `waitingElsewhere` as a list of `{identity, waiting, checkout}`. The screen draws the reason on a failed or a stopped row, the progress as a working row's second line and the summed count of waits in other identities as `<n> waiting elsewhere` on the header line, from 60 columns. A conversation draws no header line. The screens that are not a conversation keep it. Every field defaults, so a payload without them parses and the screen draws as before (`StatusLastRun` in `.skilled/skills/system-skilled-bots/app/src/model.rs`). The command menu's `stop` sends `bots stop -- <bot>`, which the CLI answers with its own refusal where the verb is missing. A bot that never ran stands last in the bots list, under Idle, named from the status read's rows.
- **Open bots.** Bots stay open in an order that `Ctrl+Left`, `Ctrl+Right` and `Ctrl+W` use, but no row draws them and nothing on the page closes them by mouse. The bots list and the slash commands reach them (`.skilled/skills/system-skilled-bots/app/src/state/tabs.rs`, `STACK_BACK_ROWS` in `.skilled/skills/system-skilled-bots/app/src/keys/shell.rs`, `chat_pane` in `.skilled/skills/system-skilled-bots/app/src/screens/bot_page.rs`, `drawn_bar` in `.skilled/skills/system-skilled-bots/app/src/components/footer_keys.rs`).
- **The bots list.** The conversation takes the whole terminal at every width, and the bots list stands in the place of the input with `Option+S` or `/bots` and closes with `Esc`, which clears the search else gives the draft, the caret, the scroll and the mode back (`SHELL_ROWS` in `.skilled/skills/system-skilled-bots/app/src/keys/shell.rs`, `list_place` in `.skilled/skills/system-skilled-bots/app/src/screens/bot_panel.rs`, `draw_list_screen` in `.skilled/skills/system-skilled-bots/app/src/screens/mod.rs`, `open_list` in `.skilled/skills/system-skilled-bots/app/src/state/mod.rs`). It lists every bot the status read names in attention order: a waiting question first, then a failed run not seen yet, then a run at work, then the rest, and last a bot that has never run (`bots_by_attention` in `.skilled/skills/system-skilled-bots/app/src/state/attention.rs`). Typing narrows the list to the bots whose name or id holds the text, and what acts on a bot stands in the command menu behind `/`. While the first read of the questions has failed, a bot the status read names as asking counts as waiting (`.skilled/skills/system-skilled-bots/app/src/state/attention.rs`). Each bot takes one row with its mark, name, status and age, and news that does not fit wraps whole on the rows under it (`bot_line` in `.skilled/skills/system-skilled-bots/app/src/components/sidebar.rs`). Wherever the screen names a bot it draws the bot's alias when only that bot holds it, else its id (`bot_name` in `.skilled/skills/system-skilled-bots/app/src/state/identity.rs`).
- **One child per refresh.** A poll's fetches merge into one `Effect::FetchRefresh` in the reducer and run as one `Job::FetchRefresh` on the read worker, so a refresh costs one child for the inbox, the surfaces beside it, the board and the timeline and transcript of the shown bot. A read that is the only one due keeps its plain call, a failed call or a document that does not parse marks every surface it asked for and a failed part marks only its own. A merged call that times out is the one exception: it marks the other surfaces timed out and reads the inbox once on its own, so a slow part never keeps needs-you items off the inbox. A bots command that refuses the merged call as a usage error is older than the screen, so each read then goes out as its own call (`read_each` in `.skilled/skills/system-skilled-bots/app/src/cli/read.rs`). The live permissions keep a call of their own, at most every 30 seconds (`merge_refresh` in `.skilled/skills/system-skilled-bots/app/src/update/reads.rs`, `read_refresh` in `.skilled/skills/system-skilled-bots/app/src/cli/read.rs`, `read_refresh` in `.skilled/skills/system-skilled-bots/app/src/cli/read.rs`).
- **A quiet screen polls slower.** The screen polls every 5 seconds while something changes and every 10 once a poll found nothing new. A key, a paste, a landed answer, verb or chat send, a failed read or a read whose rows changed brings the 5-second poll back, and a key pulls the next poll to at most 5 seconds away. After five minutes without a key, a click, a paste or a landed write, a poll that found nothing new waits 30 seconds, never while a chat send is out, and the first touch reads at once. A new question can ring up to 30 seconds late there (`refresh` and `away` in `.skilled/skills/system-skilled-bots/app/src/update/reads.rs`).

The open question draws one numbered list of answers with a `❯` mark on the highlighted or chosen one. A number, Enter on a marked answer or a click chooses, and the chosen answer or own words stand on a short send line first. Up and Down move the mark over the offers and choose nothing, and on a delete permission the command stands in red. A second Enter or a click on `Send` sends, so every answer takes two steps. The answers, `Send`, `Change`, `Take back` and the footer hints are buttons. A press arms one and the release over the same one acts. `.skilled/skills/system-skilled-bots/app/src/screens/buttons.rs` lists the buttons of a frame and `.skilled/skills/system-skilled-bots/app/src/app.rs` holds back a press that came too soon. Any letter opens the line for the operator's own words, and on a permission those words are a No with a reason. The text wraps to the card and pages with PgUp and PgDn, and `↓ N more lines` counts what was not drawn. The model of the card is `.skilled/skills/system-skilled-bots/app/src/state/card.rs`, its rows are built in `.skilled/skills/system-skilled-bots/app/src/layout/overlay/card.rs` and its keys stand in `.skilled/skills/system-skilled-bots/app/src/keys/overlay.rs` `[built: trust-gates]`.

A payload that lacks its envelope key is a parse error, not an empty view, because the four payload structs carry no container-level default (`StatusPayload` in `.skilled/skills/system-skilled-bots/app/src/model.rs`, `StatusPayload` in `.skilled/skills/system-skilled-bots/app/src/model.rs`, `ActivityPayload` in `.skilled/skills/system-skilled-bots/app/src/model.rs`, `InboxPayload` in `.skilled/skills/system-skilled-bots/app/src/model.rs`). A read cancelled at quit is `FailKind::Cancelled` and its line says the read stopped at quit, so it is never shown as a timeout (`read_call` in `.skilled/skills/system-skilled-bots/app/src/cli/read.rs`, `FailKind` in `.skilled/skills/system-skilled-bots/app/src/state/messages.rs`). The binary reads environment variables only to choose how it draws and signals, never to find a state file: `NO_COLOR`, `TERM`, `COLORTERM`, `TERM_PROGRAM` and `BOTS_NO_MOTION` at start for the palette, the colour tier and the spinner, `TMUX` and `KITTY_WINDOW_ID` under `--bell` for the form of a notice, and `VISUAL` or `EDITOR` for the external editor (`main` in `.skilled/skills/system-skilled-bots/app/src/main.rs`, `detect` in `.skilled/skills/system-skilled-bots/app/src/notify_osc.rs`, `resolve_editor_command` in `.skilled/skills/system-skilled-bots/app/src/external_editor.rs`). Besides the frame it writes two kinds of bytes to the terminal: the title, saved on entry, set to `bots` or `! <n> waiting - bots` and restored on exit, and, with `--bell`, one notification or bell byte for each waiting item no earlier notice named, naming its bot and the first words of its question, plus one per failed run under `--bell-failed` (`Guard` in `.skilled/skills/system-skilled-bots/app/src/terminal.rs`, `Bracket` in `.skilled/skills/system-skilled-bots/app/src/terminal.rs`, `App` in `.skilled/skills/system-skilled-bots/app/src/app.rs`, `App` in `.skilled/skills/system-skilled-bots/app/src/app.rs`). Neither starts, queues or answers anything. A timed-out answer's error carries the `bots answer` command that re-runs it (`write_call` in `.skilled/skills/system-skilled-bots/app/src/cli/write.rs`) and the prompt draws it (`fit` in `.skilled/skills/system-skilled-bots/app/src/layout/overlay.rs`) `[built: screen-fixes]`. The header flags each channel whose listener is down `[built: channel-health]` (`listener_flag` in `.skilled/skills/system-skilled-bots/app/src/components/header.rs`).

The screen's command menu opens with `Ctrl+P` or `/` (`SHELL_ROWS` in `.skilled/skills/system-skilled-bots/app/src/keys/shell.rs`, `SHELL_ROWS` in `.skilled/skills/system-skilled-bots/app/src/keys/shell.rs`) and lists the six verbs `run`, `stop`, `pause`, `resume`, `enable` and `disable`, then `print` for the shown bot, its named conversations, the runs on its page, `expired` while old questions stand, `health`, `settings`, the three filters `needs you`, `answered` and `answered today`, `ask`, one `answer` per waiting question, `permissions` for the page of what runs without asking, `take back` while an answer can be taken back, `no questions` where the shown bot's open approval can take it, `edit`, `ask why`, `rename`, `fields` and `refresh` for what has no letter on the page, and the key labels of the context it opened from that resolve to one action (`Command` in `.skilled/skills/system-skilled-bots/app/src/state/palette.rs`, `conversation_entries` in `.skilled/skills/system-skilled-bots/app/src/state/palette.rs`, `timeline_runs` in `.skilled/skills/system-skilled-bots/app/src/state/palette.rs`). There is no `open` command and no `bot` command: the page already shows one bot, and `Alt+J` and `Alt+K` show the next or the previous bot. Each verb draws a confirm line and sends `bots <verb> --repo <checkout> -- <bot>` only on a second `Enter` while the line is shown (`verb_argv` in `.skilled/skills/system-skilled-bots/app/src/cli/argv.rs`, `on_shell_action` in `.skilled/skills/system-skilled-bots/app/src/update/shell.rs`, `SHELL_ROWS` in `.skilled/skills/system-skilled-bots/app/src/keys/shell.rs`, `SHELL_ROWS` in `.skilled/skills/system-skilled-bots/app/src/keys/shell.rs`) `[built: screen-commands]`. The command menu lists the shown bot's conversations from `bots chat --list --json --repo <checkout> -- <bot>` (`chat_list_argv` in `.skilled/skills/system-skilled-bots/app/src/cli/argv.rs`), which `listVerb` answers (`listVerb` in `.skilled/bin/bots.cjs`), and the list is a read that stays open inside a bot run (`main` in `.skilled/bin/bots.cjs`) `[built: screen-commands]`. The first-run page draws on the bot page once a status read lands and names no bot. It says the CLI answered, whether the status index is built and that no bot is installed, and names `bots status --rebuild` for the index, `/bots:create` for the first bot and `bots setup` for the whole first run. It starts nothing (`.skilled/skills/system-skilled-bots/app/src/screens/mod.rs`, `checks` in `.skilled/skills/system-skilled-bots/app/src/components/first_run.rs`) `[built: screen-commands]`.

The first-run page also names `bots setup`, the one command that sets the repository up (`SETUP` in `.skilled/skills/system-skilled-bots/app/src/components/first_run.rs`) `[built: first-run-setup]`. A permission card has a row that also skips the same question for a time, with the end the operator picks on that row (`.skilled/skills/system-skilled-bots/app/src/state/card.rs`) `[built: grants-and-skills]`. No tagged change moves the contract number or lets the crate read a file.

The bot page draws one timeline of messages, run events and question cards with no schedule line above it, and the run-detail sheet shows the run's reason, start, cost and steps. There is no Routines tab on the one screen `[built: routine-clock]`.

### Setup

Setup is built. `bots setup channel` takes one channel from nothing to a linked chat `[built: channel-setup]`, and `bots setup` takes a repository from nothing to a first bot (`runSetupVerb` in `.skilled/bin/bots.cjs`) `[built: first-run-setup]`.

```text
 /doctor:install ──▶ /doctor:bots ──▶ bots setup --check --json      (reads only)

 screen first-run page ──names──▶ bots setup                          (typed by the operator)

 bots setup ──▶ pre-parse bar check ──▶ stage one: backend/scripts/setup-bootstrap.cjs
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

- **Verbs.** `bots setup channel <channel> [--check [--json]] [--remove]` sets up one channel, and it parses as a sub of the `channel` verb, so it adds no verb of its own (`planChannel` in `backend/lib/channel-setup.ts`, `parseArgs` in `.skilled/bin/bots.cjs`) `[built: channel-setup]`. `bots setup` sets up a repository and calls the channel setup as one of its steps (`runSetupVerb` in `.skilled/bin/bots.cjs`, `channelStep` in `backend/lib/first-run-setup.ts`) `[built: first-run-setup]`.
- **Steps.** Each step can check itself, apply itself and undo itself. Every run checks every step again from the top and applies only the first that is not done, so a rerun resumes and a finished setup changes nothing (`runSteps` in `backend/lib/setup-steps.ts`) `[built: channel-setup]`.
- **Consent.** One function in the CLI prints the exact commands, asks for a typed yes and accepts nothing else (`confirmChange` in `.skilled/bin/bots.cjs`). The channel setup sits behind it: `brew` installs `signal-cli` and `cloudflared`, every launchd job is installed and enabled, and the first roster owner is written, each after one typed yes (`toolStep` in `backend/lib/channel-setup.ts`, `rosterStep` in `backend/lib/channel-setup.ts`, `jobStep` in `backend/lib/channel-setup.ts`) `[built: channel-setup]`. The `npm` and `cargo` steps, `cargo` building the terminal app and `brew` installing `rust` belong to the first run and go through the same function (`runSetupVerb` in `.skilled/bin/bots.cjs`, `setupTerminal` in `.skilled/bin/bots.cjs`, `HOST_TOOLS` in `backend/lib/host-tools.ts`) `[built: first-run-setup]`.
- **No tty.** Without a tty, only the check form runs. Any other form prints the pending commands, changes nothing and exits 4. This is why an AI session can check a setup and name the command, and cannot run it (`setupVerb` in `.skilled/bin/bots.cjs`, `setupVerb` in `.skilled/bin/bots.cjs`, `SETUP_EXIT` in `backend/lib/setup-steps.ts`) `[built: channel-setup]`.
- **Doctor.** `/doctor:install` gains a step that runs `/doctor:bots`, and `/doctor:bots` gains a read-only leg that runs `bots setup --check --json` and names the setup command. No doctor route runs setup (`.skilled/commands/doctor/_routes.yaml:728`, `.skilled/commands/doctor/assets/doctor-install-presentation.txt:127`) `[built: first-run-setup]`.

---

### The software factory

`backend/factory/` turns tickets and pull requests of one repository into checked commits. `scripts/factory.cjs` parses the arguments and holds no rule. `bots setup factory` is a form of the `setup` verb that walks the eight steps of `factory/setup.ts` through `setup-steps.ts` under the scope `factory` (`setupFactory` in `.skilled/bin/bots.cjs`). Both programs load TypeScript with the backend's own `tsconfig.json` and with the tsx cache off, so a file in the current folder or in the temp folder cannot run its code.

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

The state of a factory lies in `<user state root>/factory/<owner>/<name>/` with its own bots state root `bots-state/`, so a drain in your own checkout cannot run a factory request. The settings file `bots/factory.json` is not read by the bots backend. A `factory-parity` check starts when a ClickUp task arrives with its tag in its status, or through `factory.cjs parity <task id>`, which stores a request under `check-requests/`. The feeder lists these before any hold and again every `pollSeconds` while a bot runs. It files the rule issues of a `factory-standards` check before the item leaves `working`, and an issue starts work only after a person set the trigger label on it. [backend/factory/README.md](./backend/factory/README.md) describes the profile, the cycle and the guard.

---

## 5. HOOK AND PLUGIN INTEGRATION

Nothing calls into the backend library except the CLI and the definition checker. Everything below reaches the system through one of those two.

| Caller | Enters through | What it may do | On failure | Evidence |
|---|---|---|---|---|
| The git post-commit hook | `bots enqueue --git-commit <sha>` | Queue one request per bot with a git-hook trigger, only when `bots/config.json` opts in. It never runs a bot, so a commit never waits on an agent | A refused enqueue prints one `bots:` line on stderr. The hook never blocks a commit | `.skilled/scripts/git-hooks/post-commit:120`, `.skilled/scripts/git-hooks/post-commit:157` |
| An AI session, through `/bots:create`, `/bots:run`, `/bots:schedule`, `/bots:status` or `/bots:cloud` | The CLI, within the mode's tool limits | What the mode's row in `mode-registry.json` allows | The command reports the CLI's refusal and its exit code | `bashAllowlist` in `mode-registry.json` |
| The skill advisor | `graph-metadata.json`, `description.json` and the compiled route | Pick this hub and one of its modes for a prompt. It runs nothing | An unknown intent falls back to a checklist that asks which mode is meant | `MACHINE ROUTER` in `ROUTER.md` |
| `/doctor:bots` | `scripts/bot-check.cjs` | Read a repository's `bots/` folder and name each failed invariant. Exit 0 passes, 1 names a failed invariant, 2 is a usage or setup fault | Read-only, so a failure changes nothing | `2. OWNED ASSETS` in `.skilled/commands/doctor/bots.md`, `runCheck` in `scripts/bot-check.cjs` |
| launchd | The seven job kinds in section 4 | Start `bots run`, `bots drain --scheduled`, `bots channel listen <channel>`, `bots intake listen <provider>`, `bots gateway serve` or one of the two service jobs with a pinned environment | A job that dies before the runner writes a record still leaves its output in `agent-logs/` | `agentLogFile` in `backend/lib/state-root.ts` |
| The terminal app | The CLI calls listed in section 4 | Read four payloads, a conversation list and a transcript, answer an item, send a chat message and send six verbs on one bot | A failed read shows its first stderr line. A read times out after 10 seconds and a write after 30 | `production` in `.skilled/skills/system-skilled-bots/app/src/cli/argv.rs` |
| A chat network | A transport inside `bots channel listen` | Link a chat, answer a prompt the chat holds or start one run | A direct chat with no link can only pair by sending back the one-time code. Anything else from it is dropped | `resolveLink` in `backend/lib/channel-link.ts` |

**What the backend calls out to.**

- **The deep-loop runtime.** The lease, atomic writes, the executor config, the audited executor command and the append gateway come from `system-deep-loop/runtime/` (`imports` in `backend/lib/dispatch.ts`). The audited command passes both run markers to the child (`EXECUTOR_COMMON_ENV_ALLOWLIST` in `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts`). Its asynchronous form gives what the blocking form gives: the stdout file, the `onStdout` and `onStderr` sinks, the caller's `dispatchEnv` keys behind the same gate, the echo switch, the completion check, the unavailable marker and the provenance check. A key outside the gate throws before any receipt, and the child runs in its own process group, which gets SIGTERM at the bound and SIGKILL after the grace even when its leader has exited (`runAuditedExecutorCommandAsync` in `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts`, `runAuditedExecutorCommandAsync` in `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts`). The blocking form stays for the deep-loop iteration dispatch (`runAuditedExecutorCommand` in `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts`, `runWithStdoutLog` in `.skilled/skills/system-deep-loop/runtime/scripts/dispatch-iteration.cjs`).
- **sk-git.** A worktree bot's tree is numbered by the sk-git naming script, so bot trees and human trees share one sequence (`NAMING_SCRIPT` in `backend/lib/isolation.ts`).
- **sk-code.** The repository identity resolver is shared, so a bot and a human session agree on which repository they are in (`repositoryIdentity` in `backend/lib/repo-config.ts`).
- **Connectors.** A run that names apps gets a connector config filtered to those apps (`UTCP_CONFIG_NAME` in `backend/lib/apps.ts`).
- **The host.** `launchctl` and `plutil` through the installer's seams, the keychain through the vault and the desktop notifier through delivery (`defaultSeams` in `backend/lib/installer.ts`, `hostKeychainProgram` in `backend/lib/secrets.ts`, `createDesktopSender` in `backend/lib/delivery.ts`).

**Integration added later.**

- `/doctor:install` runs `/doctor:bots`, which runs `bots setup --check --json`. The chain reads and never writes (`.skilled/commands/doctor/_routes.yaml:728`, `.skilled/commands/doctor/assets/doctor-install-presentation.txt:127`) `[built: first-run-setup]`.
- `/doctor:bots` shows the workflow file findings in their own block `[built: declared-workflows]`.
- Three event providers reach the intake listener: ClickUp, GitHub and Linear. ClickUp starts runs, while a GitHub or Linear event is verified and then filtered, because only clickup is in `EVENT_SOURCES`. The listener binds loopback only, so a provider reaches it through a route the operator supplies `[built: event-intake]`. The user guide has a section on that route `[built: guide-refresh]`.
- The channel setup needs two outside tools, each reaching this machine through the consent function: `brew` installs `signal-cli` or `cloudflared`, and the tool then runs as the launchd job a typed yes approved, and `signal-cli link` runs once on the terminal so the operator can scan its code (`signalNumberStep` in `backend/lib/channel-setup.ts`) (`HOST_TOOLS` in `backend/lib/host-tools.ts`, `confirmChange` in `.skilled/bin/bots.cjs`) `[built: channel-setup]`. The first run adds `npm`, `cargo` and `brew` installing `rust` behind the same function (`installDeps` in `backend/scripts/setup-bootstrap.cjs`, `HOST_TOOLS` in `backend/lib/host-tools.ts`) `[built: first-run-setup]`.

---

## 6. ENFORCEMENT AND VERIFICATION

### The child-write bar

**The rule.** No bot may start, queue, schedule or answer a run of any bot, its own included. A run is started only by an operator, a schedule, a commit, a chat message or a drain.

**How a bot run is recognised.** `buildGuardEnv` puts two markers into the child's copy of the environment: `AI_SESSION_CHILD=1` and `SKILLED_BOT_RUN_ID` with the run id (`buildGuardEnv` in `backend/lib/dispatch.ts`, `RUN_MARKER_ENV` in `backend/lib/dispatch.ts`). The parent process is not marked, which is why the drain can queue and run. `isBotChild` answers yes when the run id is a non-empty string or the child flag is `1` (`isBotChild` in `.skilled/bin/bots.cjs`).

**Where it is enforced today.** There are three enforcement points in the CLI: the per-verb checks, the channel check and five bars that run before the arguments are parsed. One more sits in the commit hook.

| Point | What it refuses inside a bot run | What stays open | Evidence |
|---|---|---|---|
| 1. The per-verb checks in `main` | `bots remember` writes | `--list` | `main` in `.skilled/bin/bots.cjs` |
| | `bots chat` sends | `--transcript`, `--list` and `--search` | `main` in `.skilled/bin/bots.cjs` |
| | `bots status --rebuild` and `--unregister` | Plain status, `--json`, `--all` | `main` in `.skilled/bin/bots.cjs` |
| | Every form of eighteen verbs: `answer`, `enable`, `skill`, `fixture`, `run`, `disable`, `pause`, `resume`, `stop`, `steer`, `enqueue`, `drain`, `schedule`, `intake`, `gateway`, `host`, `bridge` and `cloud`. `bots gateway` is refused before its own parser runs | Nothing | `CHILD_REFUSED_VERBS` in `.skilled/bin/bots.cjs`, `main` in `.skilled/bin/bots.cjs` |
| | `bots secret set` and `bots secret forget` | `secret list` | `main` in `.skilled/bin/bots.cjs` |
| 2. The check in `runChannelVerb` | Every `bots channel` form: link, unlink, roster add, roster remove, send, drain, listen | `channel list`, `channel roster list` | `runChannelVerb` in `.skilled/bin/bots.cjs`, `runChannelVerb` in `.skilled/bin/bots.cjs` |
| 3. The pre-parse bars in `main`: the setup bar | Every form of `bots setup` and `bots setup channel`, `--check` and a malformed form included | Nothing | `setupBarRefusal` in `.skilled/bin/bots.cjs`, `main` in `.skilled/bin/bots.cjs`, `runChannelVerb` in `.skilled/bin/bots.cjs`, `runSetupVerb` in `.skilled/bin/bots.cjs` |
| The intake bar | Every form of `bots intake` | Nothing | `intakeBarRefusal` in `.skilled/bin/bots.cjs`, `main` in `.skilled/bin/bots.cjs`, `runIntakeVerb` in `.skilled/bin/bots.cjs` |
| The workflow bar | Every form of `bots workflow approve` | `workflow check` | `workflowBarRefusal` in `.skilled/bin/bots.cjs`, `main` in `.skilled/bin/bots.cjs` |
| The grants bar | Every form of `bots grants`, the list included | Nothing | `grantsBarRefusal` in `.skilled/bin/bots.cjs`, `main` in `.skilled/bin/bots.cjs` |
| The cloud bar | Every form of `bots cloud` | Nothing | `cloudBarRefusal` in `.skilled/bin/bots.cjs`, `main` in `.skilled/bin/bots.cjs` |
| The post-commit hook | The enqueue for a commit made inside a bot run, so a bot that commits cannot queue itself | A commit by a dispatched session that is not a bot run | `.skilled/scripts/git-hooks/post-commit:136` |

Every write refusal prints `bots: child-write-refused`, with the verb named in most cases, and exits 2 before the runtime loads. `bots runs show` and `bots show --follow` are the two read refusals: each prints `bots: child-read-refused` and exits 2 (`hostVerb` in `.skilled/bin/bots.cjs`). The pure reads stay open on purpose: `bots list`, `bots show` without `--follow`, `bots inbox`, `bots activity`, `bots routines`, `bots runs` except `runs show`, `bots workflow check` and `bots ui`.

**What the bar is not.** It is a bar against the ordinary case and not an authentication. A child runs as the same OS user as the operator, so a child that clears the markers is not stopped by it (`isBotChild` in `.skilled/bin/bots.cjs`). The check lives in the CLI. No module in `backend/lib/` refuses on the markers, so code that imports the library directly is outside the bar. The per-verb and channel checks run after the arguments are parsed, so a malformed command from a child ends in a usage error before it reaches either of them (`main` in `.skilled/bin/bots.cjs`). The five bars are the exception, because they read the words ahead of the parser. Nothing runs either way.

**A second guard.** The audited executor command carries the deep-loop recursion guard. A run it refuses ends with exit code 3 (`EXIT_CODES` in `backend/lib/run-context.ts`, `DispatchOutcome` in `backend/lib/dispatch.ts`).

**Bar changes added later.**

- `bots setup` uses the same pre-parse check (`runSetupVerb` in `.skilled/bin/bots.cjs`) `[built: first-run-setup]`.
- `bots workflow approve` is refused by its own bar before its arguments are parsed `[built: declared-chain]`. `bots intake` is in the refused set, refused before its arguments are parsed `[built: event-intake]`.
- `bots grants` is refused in every form before its arguments are parsed, and the standing answer is a form of `bots answer`, which is already refused `[built: grants-and-skills]`.
- The screen's new run, stop, pause, resume, enable and disable commands go through the CLI, so the seventeen-verb check already covers them `[built: screen-commands]`.
- A workflow chain does not weaken the rule. The drain process queues the next step, and the drain is not a bot's child `[built: declared-chain]`.
- `bots runs` and `bots workflow check` are reads and stay open `[built: record-provenance]` `[built: declared-workflows]`.

### Other gates

**Definition checker.** `scripts/bot-check.cjs` checks every `BOT.md`, every `bots/<workflow-id>.workflow.yaml` and `bots/config.json` against named invariants, using the backend's own parsers. `/doctor:bots` runs it by hand and every bot schedule install runs it as part of the preflight (`runCheck` in `scripts/bot-check.cjs`, `preflight` in `backend/lib/installer.ts`). Command: `node .skilled/skills/system-skilled-bots/scripts/bot-check.cjs <checkout-root>`.

**Definition approval.** An unattended run refuses a definition, a config or an `AGENTS.md` whose hash no operator approved (`checkApproval` in `backend/lib/approval.ts`).

**Identity guard.** Install and enqueue refuse while the repository identity is unknown. The guard reads `bots/config.json` itself, so no caller can skip a declared identity (`identityGuard` in `backend/lib/identity.ts`).

**Posture.** A sandbox and isolation pair the executor cannot honor is refused before dispatch (`validatePosture` in `backend/lib/posture.ts`).

**Seatbelt.** A gate-only kind, which is cli-claude-code, cli-opencode or cli-pi, honors `workspace-write` only where `bots/config.json` sets `seatbelt` to `required`: the dispatch seam then wraps the built command in `/usr/bin/sandbox-exec` with a write-confining profile built from the run's roots, its git folders and the git files a commit never writes, while an absent key leaves every verdict and command line as it was and a host without the launcher refuses that posture rather than running unconfined (`buildSeatbeltProfile` in `backend/lib/seatbelt.ts`, `dispatchInLineage` in `backend/lib/dispatch.ts`, `RepoConfig` in `backend/lib/repo-config.ts`).

**Capability report.** `scripts/capability-report.cjs` joins the "Validation And Tests" rows of each feature in the hub catalog and the five mode catalogs to a vitest JSON report and a cargo test log and prints one row per feature: `pass` only when every automated test it lists passed, `fail` when one failed, and `not run` for a feature with no automated test or a test missing from the results, never a pass. It runs no test itself and exits 1 when a feature failed (`buildReport` in `scripts/capability-report.cjs`) `[built: other-recommendations]`. Command: `node .skilled/skills/system-skilled-bots/scripts/capability-report.cjs --vitest <report.json> --cargo <test.log>`.

**Roster.** An answer from a chat is refused unless `operators.json` names the actor (`isApprover` in `backend/lib/channel-link.ts`).

**Vault.** Only `secrets.ts` returns a value, and a listing never prints one (`listSecrets` in `backend/lib/secrets.ts`).

**Payload contract.** `bots ui` refuses a binary whose contract number differs from the CLI's (`uiVerb` in `.skilled/bin/bots.cjs`).

**Test surfaces.**

| Surface | Where | Command |
|---|---|---|
| Runtime suites, one per module and per CLI leg | `backend/tests/` | `npm --prefix .skilled/skills/system-skilled-bots/backend test` |
| Type check | `backend/` | `npm --prefix .skilled/skills/system-skilled-bots/backend run typecheck` |
| Commit hook leg | `backend/tests/post-commit-leg.test.sh` | `bash .skilled/skills/system-skilled-bots/backend/tests/post-commit-leg.test.sh` |
| Terminal app | `.skilled/skills/system-skilled-bots/app/tests/` | `cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml` |
| Child refusals | `backend/tests/cli-run.vitest.ts`, `backend/tests/secrets.vitest.ts` | Part of the backend suites |
| Manual scenarios | `manual-testing-playbook/` and `skilled-bot-*/manual-testing-playbook/` | Run by hand, one scenario per file |

Every change to the backend or the crate runs the first four in CI. The backend suites, the type check and the terminal app run in `.github/workflows/bots-runtime.yml` (`:118`, `:115` and `:234`). The commit hook leg runs in `.github/workflows/bots-git-hooks.yml`, which a change to the hooks themselves starts on its own.

---

## 7. DECISION RECORDS

The numbers below belong to this document. A row marked Built came with the change its tag names and is in the code today.

| ADR | Subject | Status |
|---|---|---|
| 1 | No bot starts, queues, schedules or answers a run of any bot. The CLI refuses a marked child (`main` in `.skilled/bin/bots.cjs`) | Accepted |
| 2 | Bot state lives outside every checkout, in one user-level state root (`userStateRoot` in `backend/lib/state-root.ts`) | Accepted |
| 3 | The CLI is thin and the runtime runs through `tsx` with no build step (`loadRuntimeOnce` in `.skilled/bin/bots.cjs`) | Accepted |
| 4 | The queue is files and renames. There is no queue process (`enqueueRequest` in `backend/lib/request-queue.ts`) | Accepted |
| 5 | One module writes job files and calls `launchctl` (`installSchedule` in `backend/lib/installer.ts`) | Accepted |
| 6 | A run that asks a question parks and exits. No process waits for a person (`runBot` in `backend/lib/runner.ts`) | Accepted |
| 7 | An unattended run uses only bytes an operator approved (`runBot` in `backend/lib/runner.ts`) | Accepted |
| 8 | One module reads or writes a stored secret value (`setSecret` in `backend/lib/secrets.ts`) | Accepted |
| 9 | The terminal app reaches bot state only through the CLI (`production` in `.skilled/skills/system-skilled-bots/app/src/cli/argv.rs`) | Accepted |
| 10 | Every listener binds loopback (`WHATSAPP_LISTEN_HOST` in `backend/lib/channel-whatsapp.ts`, `SIGNAL_DAEMON_URL` in `backend/lib/channel-signal.ts`) | Accepted |
| 11 | The hub has five modes and one command for each (`workflowMode` in `mode-registry.json`) | Accepted |
| 12 | Setup is refused in every form inside a bot run, before the arguments are parsed (`setupBarRefusal` in `.skilled/bin/bots.cjs`) `[built: channel-setup]` | Built |
| 13 | Setup adds no mode and no slash command `[built: first-run-setup]` | Built |
| 14 | The drain queues the next step of a workflow. The bot's child never does `[built: declared-chain]` | Built |
| 15 | A standing answer always carries an expiry of at most 24 hours (`GRANT_MAX_HOURS` in `backend/lib/state-root.ts`) `[built: grants-and-skills]` | Built |
| 16 | The mode that writes a bot has the mode id `skilled-bot-creation` and the command `/bots:create`, and nothing in the CLI or the runtime changed with it `[built: create-mode-rename]` | Accepted |
| 17 | Each mode's folder and mode id take one `skilled-bot-` name so the shipped modes read as system parts beside the bots users write, and the `/bots:*` commands stay `[built: create-mode-rename]` | Accepted |

---

## 8. RELATED

- [README.md](./README.md): Package overview
- [SKILL.md](./SKILL.md): Hub contract, the five modes and their rules
- [ROUTER.md](./ROUTER.md): How a request resolves to a mode
- [INSTALL-GUIDE.md](./INSTALL-GUIDE.md): Installing the backend and the terminal app
- [USER-GUIDE.md](./USER-GUIDE.md): Working with bots day to day
- [assets/architecture-map.html](./assets/architecture-map.html): The drawn map of this document
- [backend/README.md](./backend/README.md): The backend's dependency root and its test commands
- [backend/lib/README.md](./backend/lib/README.md): The library modules by group
- [scripts/README.md](./scripts/README.md): The definition checker and its invariants
- [skilled-bot-execution/references/run-queue-and-answer.md](./skilled-bot-execution/references/run-queue-and-answer.md): The queue, the drain and the answer path for an operator
- [skilled-bot-execution/references/approval-ladder.md](./skilled-bot-execution/references/approval-ladder.md): The kinds of action a bot asks about
- [skilled-bot-execution/references/messaging-channels.md](./skilled-bot-execution/references/messaging-channels.md): Linking a chat and running a listener
- [skilled-bot-scheduling/references/schedule-lifecycle.md](./skilled-bot-scheduling/references/schedule-lifecycle.md): Install, enable, pause and remove a schedule
- [skilled-bot-status/references/terminal-screen.md](./skilled-bot-status/references/terminal-screen.md): The terminal app's screens and keys
- [references/feature-catalog/feature-catalog.md](references/feature-catalog/feature-catalog.md): The features that serve several modes, and the way to the catalog of each mode
- [manual-testing-playbook/manual-testing-playbook.md](./manual-testing-playbook/manual-testing-playbook.md): The manual scenarios of the hub, and the way to the playbook of each mode
- [app/README.md](app/README.md): The terminal app crate
- [../system-deep-loop/ARCHITECTURE.md](../system-deep-loop/ARCHITECTURE.md): The runtime this one builds on
