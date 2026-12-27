---
title: "system-skilled-bots"
description: "AI bots that do recurring repository work on their own, each defined in one file: create, run, schedule and status modes routed by workflowMode through mode-registry.json."
trigger_phrases:
  - "system-skilled-bots"
  - "skilled bots hub"
  - "headless bots"
version: 1.0.44.0
---

# Skilled Bots

> AI bots that do the recurring work in your repository while you do something else. They ask you only when a decision is yours.

Write a bot once as a single `BOT.md` file. It runs on a schedule, from a queued event, from a chat message or when you ask. When it needs a call it parks a question for you and waits. One terminal screen shows which bots need you, which are working, which failed and what each one did. You can answer from that screen or from the chat app you already use.

> **Work in progress.** Skilled Bots is still under development. Commands, file formats and the terminal screen can change between releases. Some features are unfinished. Expect rough edges and do not rely on it for anything critical yet.

---

## 1. OVERVIEW

### At a Glance

| Aspect | What you get |
|---|---|
| **Use it for** | Recurring repository work that should happen without you, defined as one `BOT.md` per bot |
| **Invoke with** | A request that names a bot or `/bots:create`, `/bots:run`, `/bots:schedule` and `/bots:status` |
| **Works on** | A repository's `bots/` folder, run through the `bots` CLI at `.skilled/bin/bots.cjs` |
| **Produces** | Bot runs with their records, needs-you questions, deliveries and the live terminal screen |

### What It Does

Skilled Bots runs AI bots for work you would otherwise remember to do yourself: a nightly review, a morning summary, a weekly dependency check or a recurring clean-up. A bot is one `BOT.md` under a repository's `bots/` folder. The backend under `backend/` runs it by hand, from a launchd or systemd schedule, from a queued request or from a chat message. It keeps every piece of control state outside your checkout.

Bots keep their own memory, ask you when they need a decision, deliver what each run made and can chat with you through a messaging channel. `bots activity` shows at a glance which bots need you, which are working, which failed and which are done.

This skill is also the route into that backend. `hub-router.json` scores a bot request and picks one mode. `mode-registry.json` maps that mode to its packet folder. The hub itself holds no per-mode logic. Every routing signal names a bot or the bot-only term needs-you, apart from `~link chat`, `software factory` and `setup factory`. A request to run tests or schedule a meeting never reaches it.

### What's Inside

- **One file per bot.** Frontmatter sets the trigger, the executor, the budget, the isolation and the delivery. The body is the standing instruction for every run.
- **Five executors.** `runtime.kind` is one of `cli-codex`, `cli-claude-code`, `cli-opencode`, `cli-pi` or `cli-mistral-vibe`. Only `cli-codex` can write. The others need `sandbox: read-only`. `cli-opencode`, `cli-pi` and `cli-mistral-vibe` have no default model, so they need `runtime.model`.
- **One guided setup.** `bots setup` takes a repository from nothing to a first bot and the drain job, then offers the terminal screen and each channel, every change after a typed yes.
- **A live terminal screen.** `bots ui` gives one conversation the whole terminal, with every bot one key away, and answers a needs-you item in place.
- **Questions where you already are.** Telegram, Slack, Signal, WhatsApp, ntfy, Discord, Teams, webpush, SMS, email and Matrix can each carry a needs-you item and your answer.
- **Memory, skills and secrets per bot.** Shared and per-bot memory, skill folders named in `BOT.md`, per-bot apps and a vault for the secrets a bot names.

---

## 2. WHAT YOU CAN DO WITH IT

### See every bot on one screen

`bots ui` opens the terminal screen. A conversation takes the whole width of the terminal at every size. Its transcript opens on a blank row and the day line, and the input stands between two rules at the foot with two quiet footer lines under them. The bots list opens over the lower part of the page with `Option+S` or `/bots` and lists every bot once under its most urgent group: needs you, failed, working, scheduled, done or idle. A question that waits in another repository stands there too, under elsewhere. `Esc` closes the list and gives your draft back. While another bot waits for you, the first footer line says so, as `? <bot> needs you · /bots or Option+N`, and moves nothing. `Ctrl+N` jumps to the next waiting question, `Ctrl+T` shows each step of a run and `Tab` opens the bots list too. On the page every letter you type starts a message, and the command menu (`Ctrl+P`) holds the rest by name. The sheet below shows the main screens, and the [capture notes](./assets/screenshots/terminal-screen/index.md) say what each picture is. The [design system folder](./app/design-system/README.md) shows each visual part and each page with its pictures and says when to use it.

<p align="center">
  <img src="assets/screenshots/contact-sheet.png" alt="Contact sheet of the bots-ui terminal screen: a bot page, a pinned question, the bots panel, a run detail sheet, the command palette, the health page, the settings sheet and the first-run page on a desktop grid, then four of them on a phone grid" width="900" />
</p>
<p align="center"><sub>The sheet is drawn from invented fixture data by the screen capture tool, never from real bots or real accounts.</sub></p>

### Answer a question without leaving your seat

When a run reaches a decision that is yours, it parks the question as a needs-you item and stops. A run can park up to eight questions as one item. The card then shows one tab per question plus a Submit tab and one send stores the whole answer set. The question card pins to the bot's page with its options and its expiry. Up and Down move a `❯` mark over the answers and choose nothing. A number or Enter chooses an answer, and the chosen answer or your own words stand on a send line first. A second Enter or a click on Send sends it. `Ctrl+X` takes the answer back while its run has not started. `bots answer` does the same from the command line. The answer queues the run that continues the parked one.

### Spot what failed and why

Open the bots list with `Option+S` or `/bots`. A failed bot stands there with `Run failed` and the reason its last run ended with, wrapped whole on the rows under it. Press `Enter` on a bot to open its page. Press `a` in the list, or choose `ask why` in the command menu, to draft a question to that bot about what went wrong, with the run and the failure reason already filled in.

### Read one run end to end

The run detail sheet tells the whole story of one run: what happened, where to look, the run record with its duration and cost and what was delivered. `bots runs` lists every run record newest first with its bot, exit, duration and cost. `bots runs show <run-id>` prints one. Both only read.

### Everything else a bot can do

The runtime ships more than the four verbs the modes are named for. Each surface below belongs to one mode whose packet holds its contract. The vault is the one exception, because no mode runs it.

- **Status** reads the activity report with `bots activity`, which groups every bot as needs you, working, scheduled, done, stopped, failed or recurring.
- **Status** lists routines with `bots routines`: each bot's purpose, its start, what it does, its outcome, the switch it reads as, its failure streak and, under `--json`, its next fire, last run, last fire and missed slots.
- **Run** writes memory with `bots remember`, one fact at a time to the shared file or to a bot's own.
- **Run** turns a finished run into a skill proposal with `bots skill propose`, a draft `SKILL.md` the operator confirms or rejects through one needs-you item.
- **Run** keeps a conversation with `bots chat`, one append-only file per thread, where each message is one run.
- **Run** messages a run in flight with `bots steer`. A Pi run with live steps and a read-only sandbox on the host path takes the message while it runs. Every other run queues the message for its next run when it ends.
- **Run** links a chat with `bots channel` on any configured network channel (see [messaging channels](./skilled-bot-execution/references/messaging-channels.md)). A needs-you item is answered from the chat where it was asked. `bots setup channel <channel>` runs every step of that setup. `bots channel listen` also runs a terminal transport, which answers items without a link.
- **Schedule** keeps a channel's listener alive with `bots schedule install listen:<channel>`, a job held disabled until `bots enable listen:<channel>`. `daemon:signal` and `tunnel:whatsapp` install the Signal daemon and the WhatsApp tunnel the same way.
- **Create** declares per-bot apps in the `apps` field, so a run reaches only the connector servers the bot names.
- **Create** names skill folders in the `skills` field. Each one's `SKILL.md` reaches the bot prompt whole inside its own labelled block.
- **Create** names a vault entry in the `secrets` field. The operator runs `bots secret set`, `bots secret list` and `bots secret forget` directly in a terminal because `set` reads the value from a prompt with echo off. No mode or command runs them.

---

## 3. HOW IT WORKS

Three parts carry the whole system:

1. **The bot file.** `bots/<id>/BOT.md` in your repository holds the bot's frontmatter and its standing instruction. An optional `bots/<id>/AGENTS.md` beside it holds the bot's personality and standing rules. `bots/config.json` holds repository settings such as `identity` and `defaultIsolation`.
2. **The backend.** `.skilled/bin/bots.cjs` starts the executor the bot names, under the sandbox and isolation it declares. A run by hand records an approval for the definition as it stands. An unattended run with no approval recorded is refused `definition-unapproved`.
3. **The state root.** Run folders, the request queue, conversations, memory and the status index live outside your checkout, so a bot never leaves control files in your repository.

```text
   by hand        launchd or systemd       queued event
  bots run         schedule (held           bots enqueue
     │             disabled at first)            │
     │                    │                      │
     └────────────────────┼──────────────────────┘
                          ▼
             ┌──────────────────────────┐
             │ bots/<id>/BOT.md         │
             │ trigger, executor,       │
             │ isolation, delivery      │
             └────────────┬─────────────┘
                          ▼
             ┌──────────────────────────┐
             │ backend + executor CLI   │
             │ shared checkout or a     │
             │ numbered worktree        │
             └────────────┬─────────────┘
                          ▼
   ┌───────────────┬──────┴────────┬────────────────┐
   ▼               ▼               ▼                ▼
 run record    needs-you item   delivery       memory facts
   │               │
   └───────┬───────┘
           ▼
  bots ui, bots activity, bots inbox and your chat channel
```

### Schedules stay off until you say so

On macOS a schedule is a launchd job. On Linux the same install writes systemd user units under `~/.config/systemd/user`, through `systemctl --user` and never root. A first install is always held disabled, so nothing fires until `bots enable <id>` lifts the hold. `bots schedule preview <id>` prints the next five fire times and writes nothing.

### Worktree isolation

A bot whose isolation is `worktree` runs in a numbered sk-git worktree. A tree the run keeps, for a needs-you answer or after a failed setup, stays until someone reclaims it: run `.skilled/bin/worktree-reaper.sh --numbered` by hand, which removes the numbered trees its own rules allow. No schedule runs the reaper.

### Routing a request to a mode

A request reaches this skill through the skill advisor or one of the four `/bots:*` commands. `hub-router.json` scores it against its vocabulary classes and selects one `workflowMode`. `mode-registry.json` maps that mode to its packet. The packet's own `ROUTER.md` picks the reference it loads. A bot request that names no mode gets a disambiguation question.

---

## 4. QUICK START

You need Node `^22.23.4 || ^24.22.1 || >=26.12.1` and git. Each bot also needs its executor CLI on `PATH`. The terminal screen also needs Rust 1.92 or newer. The [install guide](./INSTALL-GUIDE.md) walks through every step with a check after each one.

### The guided path

Run both commands from the root of your checkout. The check reads local state only and changes nothing:

```bash
node .skilled/bin/bots.cjs setup --check
```

It prints one row per step, each reading `<id> <state>` or `<id> <state>: <detail>`. On a fresh checkout the first rows read:

```text
state missing
config missing
bot missing
```

Then run the setup itself. It installs the runtime dependencies, creates the state root, writes `bots/config.json`, writes a first bot from a recipe, installs and enables the drain job, then offers the screen build and the Nerd Font before one offer per channel:

```bash
node .skilled/bin/bots.cjs setup
```

Each command a yes would run prints first, then `Type yes to run them: `. Only the answer `yes` proceeds. A no stops the run at that step so the next run resumes there.

### The by-hand path

Set the alias once per shell and copy the template:

```bash
alias bots='node .skilled/bin/bots.cjs'
mkdir -p bots/digest
cp .skilled/skills/system-skilled-bots/assets/bot-template.txt bots/digest/BOT.md
```

Then edit the copy:

- `id: <your-bot-id>` becomes `id: digest`. An id is lowercase letters, digits and hyphens.
- `isolation: worktree` becomes `isolation: shared`, so the run works in your checkout itself.
- The body becomes the standing instruction, such as `Summarize the commits merged since the last run.`

Check it with the read-only definition checker and run it once:

```bash
node .skilled/skills/system-skilled-bots/scripts/bot-check.cjs .
bots run digest
```

The checker prints `PASS: definition: bots/digest/BOT.md parses as digest` among its lines. The run ends with:

```text
bots: digest run <run-id> completed
```

A line reading `refused before dispatch` names the cause and exits 4. The install guide lists each refusal with its fix.

### Open the screen

Build the screen once, then open it:

```bash
cargo build --release --locked --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml
bots ui
```

The build ends with a `Finished` line for the `release` profile. On macOS and Linux `bots ui --download` installs the prebuilt screen instead. `bots ui --ascii` draws plain ASCII glyphs while `NO_COLOR` draws it without colour. Without a binary the verb refuses with `ui-not-built` at exit 4. Meanwhile `bots list` and `bots show <bot>` show the same data.

---

## 5. THE FOUR MODES

Each mode owns one verb family. Each has its own README with its full verb list and its rules.

| Packet | Command | Use it for | Pointer |
|---|---|---|---|
| `skilled-bot-creation/` | `/bots:create` | Write or edit a `BOT.md` from the template or a recipe, including its routine block, its `apps` list, its `skills` list and its `secrets` names. The check runs under `/doctor:bots` | [`README.md`](./skilled-bot-creation/README.md) |
| `skilled-bot-execution/` | `/bots:run` | Run a bot, queue or drain runs, answer a needs-you item, write memory, propose a skill, hold a conversation and set up or link a chat channel | [`README.md`](./skilled-bot-execution/README.md) |
| `skilled-bot-scheduling/` | `/bots:schedule` | Preview, install or remove a schedule. Enable, disable, pause or resume a bot | [`README.md`](./skilled-bot-scheduling/README.md) |
| `skilled-bot-status/` | `/bots:status` | Read status, the activity report, routines, last runs, deliveries and the needs-you inbox, then open the terminal screen | [`README.md`](./skilled-bot-status/README.md) |

The tie-break order is status, create, schedule, then run, so a request that names two modes reads before it acts. `bots inbox` belongs to status and `bots answer` belongs to run. Checking every bot definition in a repository as a doctor task is `/doctor:bots`, which runs the definition checker read-only.

---

## 6. NAVIGATION

| File | What it holds | Why it matters |
|---|---|---|
| [`mode-registry.json`](./mode-registry.json) | The single source of truth for every mode | Resolve which packet owns a request |
| [`hub-router.json`](./hub-router.json) | Stage-one signals, vocabulary and tie-break order | See how a request scores against each mode |
| [`ROUTER.md`](./ROUTER.md) | Stage-two intent and resource maps | See which leaves a selected mode loads |
| [`leaf-manifest.json`](./leaf-manifest.json) | The generated inventory of routed leaves | Find the reference files a mode loads |
| [`assets/bot-template.txt`](./assets/bot-template.txt) | The `BOT.md` template | Start a new bot from it |
| [`INSTALL-GUIDE.md`](./INSTALL-GUIDE.md) | The install steps, each with its check | Set the backend up on a new machine |
| [`USER-GUIDE.md`](./USER-GUIDE.md) | Task-led help for the CLI, the terminal app, the messaging clients and bot workflows | Learn how to use the bots day to day |
| [`ARCHITECTURE.md`](./ARCHITECTURE.md) and [`assets/architecture-map.html`](./assets/architecture-map.html) | How every part of the bots connects, as built and as planned, in ASCII diagrams and one HTML system map | See where behavior lives and what a change touches |
| [`scripts/bot-check.cjs`](./scripts/bot-check.cjs) | The read-only definition checker | Prove a `bots/` folder and its workflow files before anything installs it |
| [`feature-catalog/feature-catalog.md`](./feature-catalog/feature-catalog.md) | The current-state feature inventory with source and test anchors | Find which module and test back a bot capability |
| [`assets/screenshots/terminal-screen/index.md`](./assets/screenshots/terminal-screen/index.md) | The contact sheet of the main screens and how to take it again | See the screen before you build it |
| [`THIRD-PARTY-NOTICES.md`](./THIRD-PARTY-NOTICES.md) | Every file in this skill that lifts code or rules from a third-party project, with its source path, its licence and what changed | Check what is lifted and under which licence before you reuse or redistribute it |

### Code standards

The `.skilled/skills/system-skilled-bots/app` Rust crate is written and reviewed against `sk-code` through its `sk-code-skilled` surface, so its rules are [`references/rust/`](../sk-code/sk-code-skilled/references/rust/) and [`assets/checklists/rust-checklist/`](../sk-code/sk-code-skilled/assets/checklists/rust-checklist/). That surface holds no rendering or terminal-state rules for ratatui or crossterm yet, so read [`skilled-bot-status/references/terminal-screen.md`](skilled-bot-status/references/terminal-screen.md) for how the screen draws and holds its state.

---

## 7. CHANGELOG

Releases live in `changelog/` with one file per release, named `v[version].md`.

| Release | Entry |
|---|---|
| 1.7.0.0 | [`changelog/v1.7.0.0.md`](./changelog/v1.7.0.0.md) |
| 1.6.0.0 | [`changelog/v1.6.0.0.md`](./changelog/v1.6.0.0.md) |
| 1.5.0.0 | [`changelog/v1.5.0.0.md`](./changelog/v1.5.0.0.md) |
| 1.4.0.0 | [`changelog/v1.4.0.0.md`](./changelog/v1.4.0.0.md) |
| 1.3.0.0 | [`changelog/v1.3.0.0.md`](./changelog/v1.3.0.0.md) |
| 1.2.1.0 | [`changelog/v1.2.1.0.md`](./changelog/v1.2.1.0.md) |
| 1.2.2.0 | [`changelog/v1.2.2.0.md`](./changelog/v1.2.2.0.md) |
| 1.2.0.0 | [`changelog/v1.2.0.0.md`](./changelog/v1.2.0.0.md) |
| 1.1.0.0 | [`changelog/v1.1.0.0.md`](./changelog/v1.1.0.0.md) |
| 1.0.7.0 | [`changelog/v1.0.7.0.md`](./changelog/v1.0.7.0.md) |
| 1.0.6.0 | [`changelog/v1.0.6.0.md`](./changelog/v1.0.6.0.md) |
| 1.0.5.0 | [`changelog/v1.0.5.0.md`](./changelog/v1.0.5.0.md) |
| 1.0.4.0 | [`changelog/v1.0.4.0.md`](./changelog/v1.0.4.0.md) |
| 1.0.3.0 | [`changelog/v1.0.3.0.md`](./changelog/v1.0.3.0.md) |
| 1.0.2.0 | [`changelog/v1.0.2.0.md`](./changelog/v1.0.2.0.md) |
| 1.0.1.0 | [`changelog/v1.0.1.0.md`](./changelog/v1.0.1.0.md) |
| 1.0.0.0 | [`changelog/v1.0.0.0.md`](./changelog/v1.0.0.0.md) |

---

## 8. VERIFICATION

Run the parent-skill check on the hub and read the subject line before the verdict:

<!-- verified-by: .skilled/skills/system-skilled-bots/backend/tests/doc-truth-markers.vitest.ts -->
```bash
node .skilled/commands/doctor/scripts/parent-skill-check.cjs .skilled/skills/system-skilled-bots
```

The run passes when it ends with `OK: parent-skill-check`. Then replay a real bot request through both routing stages, because the check asserts presence and never reachability.
