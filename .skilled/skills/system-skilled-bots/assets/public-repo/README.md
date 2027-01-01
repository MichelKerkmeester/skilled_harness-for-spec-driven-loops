---
title: Skilled Bots - AI Bots That Work on Your Repository
description: The front page of the public bots repository. The export takes this block off.
trigger_phrases:
  - "public bots front page"
  - "public bots repository readme"
  - "skilled bots public readme"
importance_tier: normal
contextType: general
version: 1.0.2.0
---

<div align="center">

# Skilled Bots - AI Bots That Work on Your Repository

[![GitHub Stars](https://img.shields.io/github/stars/{{REPO}}?style=for-the-badge&logo=github&color=fce566&labelColor=222222)](https://github.com/{{REPO}}/stargazers)
[![License](https://img.shields.io/github/license/{{REPO}}?style=for-the-badge&color=7bd88f&labelColor=222222)](LICENSE)
[![Platform](https://img.shields.io/badge/platform-macOS%20%7C%20Linux-5ad4e6?style=for-the-badge&labelColor=222222)](#2--quick-start)
[![AI tools](https://img.shields.io/badge/AI%20tools-5-fd9353?style=for-the-badge&labelColor=222222)](#1--overview)

<a href="https://www.buymeacoffee.com/michelkerkmeester"><img src=".github/buy-me-a-coffee.png" alt="Buy me a coffee" width="184" /></a>

**[Quick Start](#2--quick-start)** · [Features](#3--features) · [Loops](#4--loops-and-chains) · [Skill and Commands](#5--skill-and-commands) · [Server](#6--server-and-cloud) · [Safety](#7--safety-and-privacy) · [FAQ](#9--faq)

</div>

&nbsp;

## 1. 📝 OVERVIEW

### Purpose

You wake up to a report of last night's commits, a review of each one and a single question that only you can answer. You answer it from your phone and the bot goes on.

Skilled Bots do the recurring work in your repository while you do something else. A bot is one `BOT.md` file that says when to start, which AI tool to use, what it may touch and what to do.

It runs with Codex, Claude Code, OpenCode, Pi and Mistral Vibe, so you keep the tools and subscriptions you already pay for.

### Usage

Install the bots and give one its first task with section 2. Sections 3 to 7 show what a bot can do, and section 9 answers common questions.

### What's inside

- **One file per bot** - its start, AI tool, limits and instructions, readable in one minute and reviewed like code
- **Terminal app** - see every bot, chat with it, answer it and follow each step it takes
- **Questions instead of guesses** - a bot that needs a decision stops, asks you and goes on after your answer
- **Your own chat app** - questions reach you in Telegram, Slack, Signal, WhatsApp, Discord, Teams and more
- **Schedules and events** - a bot starts at a set time, on a commit, from a script, from a chat or when you ask
- **Loops** - a bot repeats until a check says the goal is met, and several bots can work as a chain
- **Memory, skills and secrets** - a bot remembers facts, loads the skills you name and gets only the secret you name
- **Ready-made bots** - recipes for reports, commit reviews and failed builds
- **Agent skill and commands** - ask for a bot in plain words from your AI tool
- **Your own server** - a Docker image or plain systemd, no open port, encrypted data and encrypted backups

&nbsp;

<p align="center">
  <img src=".skilled/skills/system-skilled-bots/app/design-system/pages/conversation/screenshots/conversation-full-screen.png" alt="A bot at work on a full screen: your request, what it read and thought, its change to a file, and a box with three questions, a tab for each and numbered answers" width="900" />
</p>

> **Work in progress.** Commands, file formats and the terminal app can change between releases, and some features are unfinished. Do not rely on it for anything critical yet.

---

## 2. 🚀 QUICK START

### Install

You need git, npm, Node.js `^22.23.4 || ^24.22.1 || >=26.12.1` and one AI tool that you are logged in to. It works on macOS and Linux. On Windows, use WSL with a Linux distribution.

```bash
git clone https://github.com/{{REPO}}.git skilled-bots
cd skilled-bots
alias bots='node .skilled/bin/bots.cjs'
```

The alias lasts as long as your shell. Every `bots` command below runs from the root of a repository that holds `.skilled`.

```bash
bots setup
```

It installs the packages, writes a first bot from a recipe and offers the terminal app and the chat apps. It prints each command first, and only the answer `yes` runs it.

- Run it in a real terminal, because it asks questions and refuses piped answers
- Enter alone takes the value in brackets
- A no to something optional, such as a chat app, skips it and the setup goes on
- A no to something the bots need stops there, and the next run goes on at that step

The queue job `drain` starts waiting work, and it needs launchd or a systemd user manager. In a plain container the setup stops there with `scheduler-env-unreadable`. Your first bot is written by then and runs by hand. The [Docker image](.skilled/skills/system-skilled-bots/docker/README.md) brings its own scheduler.

&nbsp;

### Check the setup

```bash
bots setup --check
```

It prints one row per step and writes nothing. A row that reads `missing` is a step the setup still has to do. Before the first setup it stops after the rows for Node.js, npm and the packages.

&nbsp;

### First task

Run the bot that the setup wrote:

```bash
bots run <your-bot-id>
```

A good run ends with this line:

```text
bots: <your-bot-id> run <run-id> completed
```

The line `[executor-audit] child stdout ... not echoed` before it is normal. A line with `refused before dispatch` names the cause. The [install guide](.skilled/skills/system-skilled-bots/INSTALL-GUIDE.md#8-troubleshooting) lists the fixes.

&nbsp;

### Open the terminal app

```bash
bots ui
```

Without a built app it offers to build one when `cargo` is installed. The build needs Rust 1.92 or newer. Without Rust, `bots ui --download` fetches a checked build once a release has one. To build it by hand:

```bash
cargo build --release --locked --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml
```

Press `?` with an empty message for every key. Press Ctrl+D twice to leave, and running bots go on.

&nbsp;

### Use another AI tool

The ready-made bots use Codex. For another tool, change two things in `bots/<your-bot-id>/BOT.md`:

- The `runtime` line names the tool: `cli-claude-code`, `cli-opencode`, `cli-pi` or `cli-mistral-vibe`. The last three also need a `model`, as in `runtime: {kind: cli-opencode, model: <model>}`
- `sandbox: read-only` is needed, as a new line or in place of the one that is there. The bot then reads and answers but writes no file, because only Codex may write by default

&nbsp;

### Write a bot by hand

```bash
mkdir -p bots/digest
cp .skilled/skills/system-skilled-bots/assets/bot-template.txt bots/digest/BOT.md
```

Then change three things in the new file:

- `id: <your-bot-id>` becomes `id: digest`
- `isolation: worktree` becomes `isolation: shared`, so the bot works in your checkout itself
- The body, the last line of the file, becomes its standing instruction, such as `Summarize the commits merged since the last run.`

Check every bot of the repository and run yours once:

```bash
node .skilled/skills/system-skilled-bots/scripts/bot-check.cjs .
bots run digest
```

&nbsp;

### Use it in your own repository

One clone can serve all your projects. Link its `.skilled` folder into each project and keep the link out of that project's commits:

```bash
cd /path/to/your-project
ln -s /path/to/skilled-bots/.skilled .skilled
echo .skilled >> .git/info/exclude
bots setup
```

The setup skips the packages, because the clone has them already. The bots of a project live in its own `bots/` folder, so they are reviewed and versioned with the project. Runs, questions, memory and secrets live in a folder outside every checkout.

To update, run `git pull` in the clone. `bots setup --check` then tells you when the packages need an install.

---

## 3. ✨ FEATURES

Every picture shows invented bots. The [feature catalog](.skilled/skills/system-skilled-bots/references/feature-catalog/feature-catalog.md) describes every feature in detail, and the [design system](.skilled/skills/system-skilled-bots/app/design-system/README.md) shows each page and part of the app.

&nbsp;

### Talk to a bot

Every bot has a conversation. Ask it something, give it work or read what it did today.

<p align="center">
  <img src=".skilled/skills/system-skilled-bots/app/design-system/pages/conversation/screenshots/conversation.png" alt="A conversation with a bot: questions, answers, a parked question and the input line" width="900" />
</p>

- **Just type** - the message box is ready when the app opens, and each message starts one run
- **Name another bot or a file** - `@` lists bots and files while you write
- **Line up the next message** - type while a run is out, and take the line back before it goes
- **Find it again** - name, search and switch between conversations

&nbsp;

### Answer a question

A bot that needs a decision does not guess. It stops, asks and goes on after your answer.

<p align="center">
  <img src=".skilled/skills/system-skilled-bots/app/design-system/pages/question/screenshots/question.png" alt="A pinned question with numbered answers and the time that is left" width="900" />
</p>

- **Pick or write** - choose a number or type your own answer, then confirm it
- **Take it back** - recall your newest answer while its run has not started

&nbsp;

### Permissions that end

Tired of the same question? Allow it for a while, from 1 to 24 hours.

<p align="center">
  <img src=".skilled/skills/system-skilled-bots/app/design-system/pages/permissions/screenshots/permissions.png" alt="The permissions page: three permissions with their end time and how often each was used" width="900" />
</p>

- **You see each one** - what it covers, when it ends and how often it was used
- **Take it back** - press `x` on the page and confirm
- **Some things always ask** - a payment, a merge, a deploy or a secret is never covered. A permission to send holds for one named receiver

&nbsp;

### Watch it work

Follow a run while it happens, or stop it.

<p align="center">
  <img src=".skilled/skills/system-skilled-bots/app/design-system/pages/live-view/screenshots/live-view.png" alt="The live view of a run: a green edit, a red failed command and a running build" width="900" />
</p>

- **Each step as it happens** - the files it edits, the commands it runs and what they print
- **Every bot on one screen** - who needs you, what failed and what is idle
- **Keyboard and mouse** - the app is full screen and also works over SSH on a server

&nbsp;

### Every run on record

See what a run did and what it left behind, also when it failed.

<p align="center">
  <img src=".skilled/skills/system-skilled-bots/app/design-system/pages/run-detail/screenshots/run-detail.png" alt="The record of a failed run: its reason, the changes it kept, what happened and what it cost" width="900" />
</p>

- **How it ended and why** - with its duration, tokens and cost
- **Nothing gets lost** - the record names where unfinished changes are kept
- **Ask why** - type `/ask why` on a failed run

&nbsp;

### Health

One page names what needs a look: bots, schedules and listeners.

<p align="center">
  <img src=".skilled/skills/system-skilled-bots/app/design-system/pages/health/screenshots/health.png" alt="The health page: two bots wait for an answer, one failed, one schedule is not loaded and a listener is down" width="900" />
</p>

- **One block per bot** - with the reason it stands there
- **The repair beside it** - a fix command where one is known
- **Chat listeners too** - a line for each one that is down

&nbsp;

### Ways to start

| Start | How |
|---|---|
| By hand | `bots run <id>` |
| On a schedule | A cron line, run by launchd on macOS and systemd on Linux |
| From a chat | A message in the app, on the command line or in a linked chat app |
| On a commit | A git hook queues one run for each commit, once you allow it |
| From a script or CI | `bots enqueue` puts a run in the queue, and the same event sent twice runs once |
| From a webhook | A ClickUp task that changes status |

&nbsp;

### Runs that stay in bounds

- **Limits per bot** - steps, minutes and the time without output, so a stuck run ends by itself
- **Checks before and after** - a check can skip a run with nothing to do, and another can fail a run whose result is wrong
- **A copy of its own** - a bot can work in its own git worktree and leave your checkout alone
- **Outages wait** - when the AI provider is down, work from the queue waits and tries again later. A scheduled run fails and waits for its next start
- **Pull requests** - a bot can deliver its work as a pull request through your own GitHub App

&nbsp;

### Your chat app

`bots setup channel <channel>` links a chat app in one command. Answers work from the chat, and only people on your list may give them.

| Kind | Channels |
|---|---|
| Chat apps | Telegram, Slack, Signal, WhatsApp, Discord, Microsoft Teams, Matrix, iMessage |
| Messages | SMS. Email is prepared but does not work yet |
| Phone notices you can answer | ntfy, web push |
| Notices only | The desktop of your Mac |

&nbsp;

### Memory, skills and secrets

- **Memory** - `bots remember` stores a fact for one bot or for all. A bot can propose a fact, and you decide
- **Skills** - a bot can carry a skill of your own from `.skilled/bot-skills/<name>/SKILL.md`
- **Secrets** - `bots secret set` stores a value in the keychain or an owner-only file. The bot gets only the one it names

&nbsp;

### Ready-made bots

The setup offers these recipes and asks what each one needs to know. The [recipe list](.skilled/skills/system-skilled-bots/assets/recipes/README.md) says more.

| Recipe | Starts | What you get |
|---|---|---|
| `nightly-report` | Each night | A report of merged commits, open pull requests and failing checks |
| `commit-reviewer` | Each hour | One review file for each new commit on a branch |
| `ci-queue-worker` | A failed build | A short note on what went wrong |
| `clickup-code-review` | A task moves to review | A review of that ClickUp task |
| `review-then-fix` | When you ask | A review first, then fixes after your yes |
| `artifact-hand-off` | An earlier step | A short update made from the file that step wrote |
| `watch-check` | A number stays past your line | A short report that the watch fired |
| `forgotten-promises` | Each morning | One row for each open promise or buried request in your exported threads |
| `meeting-tickets` | Every 15 minutes | One proposed ClickUp ticket for each action your meeting notes assign, posted only after your confirm |

Two more recipes, `scheduled-deep-review` and `deep-loop-sweep`, need the whole of [Skilled](https://github.com/{{SOURCE_REPO}}).

---

## 4. 🔁 LOOPS AND CHAINS

A loop is a bot that runs again and again until something says stop. You describe the goal, a command that proves it and how often to try.

```yaml
routine:
  what: bring the flaky tests down to zero
  starts:
    - {kind: cron, expression: "0 2 * * *"}
  does: act
  until: the suite passes
  until_check: npm test
  continue: 3
```

Put the block in a `BOT.md` in place of the `trigger` line. Keep `until_check` a text: a bare word such as `true` needs quotes.

Switch the schedule on with `bots schedule install <id>` and `bots enable <id>`. The bot then starts at 02:00. After each completed run it runs `npm test`:

```text
      start ──▶ run ──▶ until_check
                 ▲          │
                 │          ├── passes ──▶ goal met, the bot switches itself off
                 │          │
                 └──────────┴── fails ───▶ run again, up to 3 more times,
                                           then wait for the next start
```

A loop also ends when it reaches a limit, fails too often, has a question for you or when you stop it.

A workflow file chains up to eight bots, and each step waits for the steps it needs. The `bots` command refuses a bot that tries to start, schedule or answer another bot, so a loop does not grow by accident. The [user guide](.skilled/skills/system-skilled-bots/USER-GUIDE.md#8-loops-and-workflows) builds seven examples step by step.

---

## 5. 🔌 SKILL AND COMMANDS

Your AI tool can make and run bots for you. The `.skilled` folder holds a [skill](.skilled/skills/system-skilled-bots/SKILL.md) and five commands, so you can ask for a bot in plain words. Claude Code finds the commands in `.claude/commands/bots/`:

| Command | Use it for |
|---|---|
| `/bots:create` | Write or change a bot, from the template or a recipe |
| `/bots:run` | Run a bot, answer it, chat with it, store memory or link a chat app |
| `/bots:schedule` | Preview, install or remove a schedule. Pause or enable a bot |
| `/bots:status` | See what every bot is doing, its last runs and its open questions |
| `/bots:cloud` | Run a normal task on the server, follow the job and fetch its commits |

---

## 6. 🌐 SERVER AND CLOUD

Close your laptop and the bots go on. They run the same on a small Linux server, and you reach them from the terminal app or your chat app.

| Way | Best for |
|---|---|
| [Docker image](.skilled/skills/system-skilled-bots/docker/README.md) | A server in ten steps. You build the image yourself, with the five AI tools, Node and a browser. Four of the tools update each day |
| [Plain Linux](.skilled/skills/system-skilled-bots/INSTALL-GUIDE.md#312-hosting-on-one-linux-vm-optional) | A machine you manage yourself, with systemd timers |

- **No open port for bots** - reach the server over Tailscale. Mosh keeps the app open on a bad connection
- **Encrypted backup** - `bots host backup` packs the bot data for a key that the server does not have
- **Safe move** - a restored server waits in standby, so two servers never do the same work
- **Locked data** - logins and bot data can sit in an encrypted folder that your Mac opens after a restart
- **Agent work on the server** - `bots cloud` runs a normal task in its own container and fetches its commits to `refs/cloud/<job>` for review on the Mac
- **Site list** - on Linux, let a bot reach only the sites you name. It needs the network rule of the [install guide](.skilled/skills/system-skilled-bots/INSTALL-GUIDE.md), because a tool can ignore the list alone
- **Cloud sandboxes** - E2B, Daytona, Claude Code cloud and Codex cloud are early, stay off until you switch them on and can cost money

---

## 7. 🔒 SAFETY AND PRIVACY

- **Nothing starts on its own at first.** A new schedule stays off until you run `bots enable <id>`
- **A changed bot asks again.** An unattended run is refused until a person has approved the file as it stands
- **Writing is limited.** Only Codex bots may write by default. Claude Code, OpenCode and Pi can write on macOS once you switch on a [write lock](.skilled/skills/system-skilled-bots/INSTALL-GUIDE.md#51-the-seatbelt-key-writing-on-macos-under-a-kernel-boundary). Mistral Vibe only reads
- **Records stay out of your repository.** Runs, questions, memory and secrets live in a folder outside the checkout
- **Your AI tool still talks to its provider.** A bot sends its instructions and the files it reads to the tool you chose, under the terms of that provider

The [security policy](SECURITY.md) says what can still go wrong and how to report a flaw.

---

## 8. 🧭 HOW IT WORKS

1. **You write a bot** - one `BOT.md` in the `bots/` folder of your repository, by hand, from a recipe or with your AI tool
2. **Something starts it** - a schedule, an event, a message or you
3. **The checks decide** - a start on its own needs a file you approved, and a check of your own can skip a run with nothing to do
4. **Your AI tool does the work** - within the steps, minutes and folders the file allows
5. **You decide** - a question waits for your answer, and the run goes on from there
6. **The record stays** - every run keeps its reason, steps, duration and cost outside your repository

The [architecture](.skilled/skills/system-skilled-bots/ARCHITECTURE.md) explains the parts in detail.

---

## 9. ❓ FAQ

### Do I need an API key?

Not for the bots themselves. A bot starts the AI tool you are already logged in to and uses that plan. Tools that you run with a key keep using that key.

### What does it cost?

The software is free under the MIT license. Every run uses your AI plan, and the record of a run shows its tokens and cost. Cloud sandboxes and a server of your own can cost money.

### Can a bot change my code without asking?

Only as far as its file allows. Only Codex bots may write by default, and a bot can work in a git copy of its own. An unattended run is refused until you approved the bot file as it stands.

### Do bots run when my laptop is closed?

Not on the laptop. Put them on a small Linux server for that. [Server and Cloud](#6--server-and-cloud) shows both ways.

### Where do my runs and secrets live?

In a folder outside every checkout, so they are never part of a commit. Secrets sit in the keychain or in an owner-only file.

### Is everything from Skilled in here?

No. These bots come from [Skilled](https://github.com/{{SOURCE_REPO}}), a larger set of tools for AI coding agents. Some features need a part that only Skilled has:

| Feature | Without Skilled |
|---|---|
| Spec folder checks, `spec_validate: true` | The run is refused as `spec-kit-missing` before it starts |
| The goal of a spec folder | Works, the file it needs is included |
| Deep research and deep review recipes | Need the commands of Skilled |
| Skills such as `sk-doc` in a bot | Refused as `skill-unknown`. Your own skills work |
| The review skill in `commit-reviewer` and `review-then-fix` | Left out, and the setup says so. The bot reviews by its own instructions |
| The software factory, from ticket to pull request | Not included yet |

Some guides here link to Skilled for more detail. Those links open the exact version this copy was made from.

---

## 10. 🙏 CREDITS

Skilled Bots come from [Skilled](https://github.com/{{SOURCE_REPO}}), a larger set of tools for AI coding agents.

Some code, rules and looks are adapted from other open-source projects. They include OpenBot by CopilotKit, Rakazo, OpenAI Codex, Orca, Pi, Pi-Bolt, pi-claude-code-ui, rpiv-ask-user-question and the container profiles of Docker. The [third-party notices](.skilled/skills/system-skilled-bots/THIRD-PARTY-NOTICES.md) name each source with its license.

---

## 11. ⚖️ LICENSE

Our own code and documentation are released under the [MIT license](LICENSE). Copyright (c) 2025 Michel Kerkmeester.

Adapted parts stay under their own MIT or Apache-2.0 license, as the notices above say. The AI tools a bot starts follow their own terms.

---

## 12. 📚 RELATED RESOURCES

**Start here**

- [Install Guide](.skilled/skills/system-skilled-bots/INSTALL-GUIDE.md) - every install step with its check, for a Mac, a Linux server and Docker
- [User Guide](.skilled/skills/system-skilled-bots/USER-GUIDE.md) - daily use: bots, schedules, chat apps and recipes
- [Recipes](.skilled/skills/system-skilled-bots/assets/recipes/README.md) - the ready-made bots and what each one needs
- [Docker Image](.skilled/skills/system-skilled-bots/docker/README.md) - your own server in ten steps

**Reference**

- [Architecture](.skilled/skills/system-skilled-bots/ARCHITECTURE.md) - how every part connects
- [Feature Catalog](.skilled/skills/system-skilled-bots/references/feature-catalog/feature-catalog.md) - each feature with its source file and test
- [Design System](.skilled/skills/system-skilled-bots/app/design-system/README.md) - every page and part of the terminal app
- [Work in Progress](.skilled/skills/system-skilled-bots/WORK-IN-PROGRESS.md) - what is unfinished
- [Changelog](.skilled/skills/system-skilled-bots/changelog/) - what changed in each release

**Project**

- [Contributing](CONTRIBUTING.md) - how a change gets in
- [Security](SECURITY.md) - how to report a flaw
- [Third-Party Notices](.skilled/skills/system-skilled-bots/THIRD-PARTY-NOTICES.md) - code and rules from other projects, with their licenses
