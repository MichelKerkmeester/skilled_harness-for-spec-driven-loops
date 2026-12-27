---
title: "system-skilled-bots"
description: "AI bots that do recurring repository work on their own, each defined in one file: create, run, schedule and status modes routed by workflowMode through mode-registry.json."
trigger_phrases:
  - "system-skilled-bots"
  - "skilled bots hub"
  - "headless bots"
version: 1.0.45.0
---

# Skilled Bots

> AI bots that do the recurring work in your repository while you do something else. They ask you only when a decision is yours.

**[What You Can Do](#2-what-you-can-do-with-it)** · [Quick Start](#3-quick-start) · [How It Works](#4-how-it-works) · [The Four Modes](#5-the-four-modes) · [Install Guide](./INSTALL-GUIDE.md) · [User Guide](./USER-GUIDE.md)

You write a bot once, as one `BOT.md` file. It then works on a schedule, on an event, from a chat message or when you ask.

<p align="center">
  <img src="app/design-system/pages/bots-list/screenshots/bots-list.png" alt="The bots list over a conversation: two bots need an answer, one failed and one is idle" width="820" />
</p>
<p align="center"><sub>Every bot on one screen: who needs you, what failed and what is idle. All pictures here show invented bots.</sub></p>

Set up your first bot from the root of your checkout:

```bash
node .skilled/bin/bots.cjs setup
```

It shows each command before it runs and waits for a typed `yes`. The [quick start](#3-quick-start) walks through it.

> ⚠️ **Work in progress.** Commands, file formats and the terminal screen can change between releases, and some features are unfinished. Do not rely on it for anything critical yet.

---

## 1. OVERVIEW

### At a Glance

| Aspect | What you get |
|---|---|
| **Use it for** | Recurring repository work that should happen without you |
| **Invoke with** | Plain words that name a bot or one of the four `/bots:*` commands |
| **Works on** | The `bots/` folder of a repository, on macOS and Linux |
| **Produces** | Finished work, a record of each run and questions for you |

### What It Does

Think of a nightly report, a review of each new commit or a weekly clean-up. Each becomes a bot with its own instructions, limits and memory.

- **One file per bot** - its start, AI tool, budget and instructions stand in one `BOT.md` you can read and diff
- **Five AI tools** - Codex, Claude Code, OpenCode, Pi and Mistral Vibe can each run a bot
- **Questions instead of guesses** - a bot that needs a decision stops, asks you and goes on after your answer
- **A live terminal screen** - see every bot, chat with it, answer it and follow its steps
- **Your own chat app** - get questions and send answers through Telegram, Slack, Signal, WhatsApp and more
- **Memory, skills and secrets** - each bot remembers facts, loads the skills you name and gets only the secrets you name
- **Ready-made recipes** - start from a nightly report, a commit reviewer or a queue worker instead of an empty file
- **A software factory** - turn tickets into pull requests, with a person deciding on every merge
- **Your own server** - run bots on a Linux machine with systemd or Docker and no open port

---

## 2. WHAT YOU CAN DO WITH IT

### Talk To A Bot

A conversation fills the whole terminal. Type to write. Press `Ctrl+T` to see each step the bot took.

<p align="center">
  <img src="app/design-system/pages/conversation/screenshots/conversation.png" alt="A conversation with a bot: questions, answers, a parked question and the input line" width="820" />
</p>

- `Option+S` or `/bots` opens the bots list
- `Ctrl+N` jumps to the next question that waits for you
- `Ctrl+P` opens the command menu with everything else

### Answer A Question

A bot that needs you pins its question to its page, with the choices and the time that is left. Nothing is sent until you confirm.

<p align="center">
  <img src="app/design-system/pages/question/screenshots/question.png" alt="A pinned question with numbered answers and the time that is left" width="820" />
</p>

- Pick a number or write your own answer, then send it with a second `Enter`
- `Ctrl+X` takes your newest answer back while its run has not started and the input line is empty
- `bots inbox` and `bots answer` do the same from the command line

### Watch It Work

Follow a run while it goes: the files it edits, the commands it runs and what they print.

<p align="center">
  <img src="app/design-system/pages/live-view/screenshots/live-view.png" alt="The live view of a run: a green edit, a red failed command and a running build" width="820" />
</p>

### See What Went Wrong

Each run keeps a record with its reason, duration and cost. It also says what was delivered and where unfinished changes are kept.

<p align="center">
  <img src="app/design-system/pages/run-detail/screenshots/run-detail.png" alt="The detail page of a failed run: what happened, where to look and the run record" width="820" />
</p>

- Press `a` to draft a question to the bot about the failure
- `bots runs` lists every run and `bots runs show <run-id>` prints one

The [design system](./app/design-system/README.md) holds more pictures of each page and part.

### Everything Else

- **Schedules** - `bots schedule preview <id>` shows the next five start times before you install anything
- **Chat apps** - `/bots:run` links a chat with `bots channel`. The [messaging channels](./skilled-bot-execution/references/messaging-channels.md) page lists every app
- **Memory** - `bots remember` stores one fact, for one bot or for all of them
- **New skills** - `bots skill propose` turns a finished run into a draft skill that you confirm or reject
- **Secrets** - `bots secret set` asks for the value in your own terminal and never shows it

The [user guide](./USER-GUIDE.md) explains each of these with examples.

---

## 3. QUICK START

You need git, Node.js `^22.23.4 || ^24.22.1 || >=26.12.1` and the AI tool your bot uses. Rust 1.92 or newer is only needed to build the terminal screen yourself.

**Step 1: Look before you change anything.**

```bash
alias bots='node .skilled/bin/bots.cjs'
bots setup --check
```

It prints one row per step and writes nothing. A row that reads `missing` is a step the setup still has to do.

Before the first setup it can stop after the rows for Node.js, npm and the packages, because the other checks need those packages.

**Step 2: Run the setup.**

```bash
bots setup
```

It installs what the bots need, writes a first bot from a recipe and offers the terminal screen and the chat apps. Only the answer `yes` runs a command.

- A no to something optional, such as the screen or a chat app, skips it and the setup goes on
- A no to something the bots need stops there, and the next run resumes at that step
- iMessage has its own setup: `bots setup channel imessage`

**Step 3: Run your bot once.**

```bash
bots run <your-bot-id>
```

A good run ends with this line:

```text
bots: <your-bot-id> run <run-id> completed
```

A line with `refused before dispatch` names the cause. The [install guide](./INSTALL-GUIDE.md#8-troubleshooting) lists the fixes.

**Step 4: Open the screen.**

```bash
bots ui
```

Without a built screen it offers to build one when Rust is installed, or else answers `ui-not-built`. Run `bots ui --download` for the ready-made one. You can also build it as the [install guide](./INSTALL-GUIDE.md#37-build-the-terminal-screen-optional) shows.

### Write A Bot By Hand

Copy the template and change three things:

```bash
mkdir -p bots/digest
cp .skilled/skills/system-skilled-bots/assets/bot-template.txt bots/digest/BOT.md
```

- `id: <your-bot-id>` becomes `id: digest`, in lowercase letters, digits and hyphens, with a letter or digit first
- `isolation: worktree` becomes `isolation: shared`, so the bot works in your checkout itself
- The body becomes its standing instruction, such as `Summarize the commits merged since the last run.`

Then check it and run it once:

```bash
node .skilled/skills/system-skilled-bots/scripts/bot-check.cjs .
bots run digest
```

The check prints `PASS: definition: bots/digest/BOT.md parses as digest` among its lines.

---

## 4. HOW IT WORKS

The skill has a folder for each part:

| Folder | What it holds |
|---|---|
| [`app/`](./app/README.md) | The terminal screen and its design system |
| [`backend/`](./backend/README.md) | The program that starts bots, keeps their records and talks to chat apps |
| [`scripts/`](./scripts/README.md) | The small programs you or an installed job start directly |

Every way to start a bot leads to the same run:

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

### What Keeps You In Control

- **Nothing starts on its own at first.** A new schedule stays off until you run `bots enable <id>`
- **A changed bot asks again.** Running it by hand approves the file as it stands. An unattended run is refused as `definition-unapproved` without an approval and as `definition-drifted` after a change
- **Writing is limited.** Only Codex bots may write by default. Claude Code, OpenCode and Pi can write on macOS once you switch on a [write lock](./INSTALL-GUIDE.md#51-the-seatbelt-key-writing-on-macos-under-a-kernel-boundary). Mistral Vibe only reads
- **Work can stay apart.** A bot with `isolation: worktree` works in its own copy of the repository, not in your checkout
- **Records stay out of your repository.** Runs, questions, memory and secrets live in a folder outside the checkout, unless you set another place

A kept worktree stays while a question or a run still needs it. Later runs check the finished ones at most once a day, or sooner on a nearly full disk, and remove only a copy that is clean, merged and idle. To check them all yourself, run `.skilled/bin/worktree-reaper.sh --numbered`.

---

## 5. THE FOUR MODES

A request in plain words reaches the right mode by itself. The commands take you there directly.

| Command | Use it for | Details |
|---|---|---|
| `/bots:create` | Write or change a bot, from the template or a recipe | [`skilled-bot-creation`](./skilled-bot-creation/README.md) |
| `/bots:run` | Run a bot, answer it, chat with it, store memory or link a chat app | [`skilled-bot-execution`](./skilled-bot-execution/README.md) |
| `/bots:schedule` | Preview, install or remove a schedule. Pause or enable a bot | [`skilled-bot-scheduling`](./skilled-bot-scheduling/README.md) |
| `/bots:status` | See what every bot is doing, its last runs and its open questions | [`skilled-bot-status`](./skilled-bot-status/README.md) |

- A request that names two modes reads first and acts second. The order is status, create, schedule and run
- `/doctor:bots` checks every bot file in the repository and changes nothing
- No mode or command handles secrets. You run `bots secret` yourself, so a value never passes through an AI tool

---

## 6. VERIFICATION

Check the hub after a change to its modes or routing:

<!-- verified-by: .skilled/skills/system-skilled-bots/backend/tests/doc-truth-markers.vitest.ts -->
```bash
node .skilled/commands/doctor/scripts/parent-skill-check.cjs .skilled/skills/system-skilled-bots
```

It passes when it ends with `OK: parent-skill-check`. That proves the files are there and not that a request reaches them, so also send one real bot request through both routing files.

---

## 7. RELATED DOCUMENTS

**Start here**

| Document | What it gives you |
|---|---|
| [`INSTALL-GUIDE.md`](./INSTALL-GUIDE.md) | Every install step with its check, for a Mac, a Linux server and Docker |
| [`USER-GUIDE.md`](./USER-GUIDE.md) | Daily use: bots, schedules, chat apps, recipes and the software factory |
| [`assets/recipes/`](./assets/recipes/README.md) | The ready-made bots and what each needs |
| [`WORK-IN-PROGRESS.md`](./WORK-IN-PROGRESS.md) | What is unfinished |
| [`changelog/`](./changelog/) | What changed in each release, one file per version |

**For people who change the skill**

| Document | What it gives you |
|---|---|
| [`ARCHITECTURE.md`](./ARCHITECTURE.md) | How every part connects, with a [map](./assets/architecture-map.html) |
| [`app/design-system/`](./app/design-system/README.md) | Each visual part and page, with pictures and rules |
| [`feature-catalog/`](./feature-catalog/feature-catalog.md) | Each feature with its source file and test |
| [`manual-testing-playbook/`](./manual-testing-playbook/manual-testing-playbook.md) | The checks a person runs |
| [`SKILL.md`](./SKILL.md) | The instructions an AI tool follows |
| [`ROUTER.md`](./ROUTER.md), [`hub-router.json`](./hub-router.json) and [`mode-registry.json`](./mode-registry.json) | How a request finds its mode and its reference files |
| [`THIRD-PARTY-NOTICES.md`](./THIRD-PARTY-NOTICES.md) | Code and rules taken from other projects, with their licences |

The Rust code in `app/` follows the [Rust rules](../sk-code/sk-code-skilled/references/rust/) of `sk-code`. How the screen draws and holds its state stands in [`terminal-screen.md`](./skilled-bot-status/references/terminal-screen.md).
