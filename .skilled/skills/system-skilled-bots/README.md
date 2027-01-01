---
title: "system-skilled-bots"
description: "AI bots that do recurring repository work on their own, each defined in one file: create, run, schedule, status and cloud modes routed by workflowMode through mode-registry.json."
trigger_phrases:
  - "system-skilled-bots"
  - "skilled bots hub"
  - "headless bots"
version: 1.0.61.0
---

# Skilled Bots

> AI bots that do the recurring work in your repository while you do something else. They ask you only when a decision is yours.

**[Quick Start](#2-quick-start)** · [Terminal App](#3-the-terminal-app) · [Backend](#4-the-backend) · [Loops](#5-loops-and-workflows) · [Spec Kit](#6-spec-kit-and-deep-loops) · [Server and Cloud](#7-server-and-cloud) · [Software Factory](#8-the-software-factory) · [Safety](#9-how-it-works-and-what-keeps-you-in-control)

You wake up to a report of last night's commits, a review of each one and a single question that only you can answer. You answer it from your phone and the bot goes on.

A bot is one `BOT.md` file in your repository. It says when to start, which AI tool to use, what it may touch and what to do. The bot then works on a schedule, on an event, from a chat message or when you ask.

<p align="center">
  <img src="app/design-system/pages/conversation/screenshots/conversation-full-screen.png" alt="A bot at work on a full screen: your request, what it read and thought, its change to a file, and three questions with a tab for each and numbered answers" width="820" />
</p>
<p align="center"><sub>One bot at work: your request, its steps, its change and the questions only you can answer. All pictures here show invented bots.</sub></p>

> ⚠️ **Work in progress.** Commands, file formats and the terminal app can change between releases, and some features are unfinished. Do not rely on it for anything critical yet.

---

## 1. OVERVIEW

### At a Glance

| Aspect | What you get |
|---|---|
| **Use it for** | Recurring repository work that should happen without you |
| **Invoke with** | Plain words that name a bot, one of the five `/bots:*` commands or the `bots` command line |
| **Works on** | The `bots/` folder of a repository, on macOS and Linux |
| **Produces** | Finished work, a record of each run and questions for you |

### What It Does

- **One file per bot** - its start, AI tool, limits and instructions, readable in one minute and reviewed like code
- **Five AI tools** - Codex, Claude Code, OpenCode, Pi and Mistral Vibe can each run a bot, with the model you name
- **Terminal app** - see every bot, chat with it, answer it and follow each step it takes
- **Questions instead of guesses** - a bot that needs a decision stops, asks you and goes on after your answer
- **Your own chat app** - questions reach you in Telegram, Slack, Signal, WhatsApp, Discord, Teams and more
- **Loops** - a bot repeats until a check says the goal is met, and several bots can work as a chain
- **Spec Kit** - a bot can work inside a spec folder, follow its goal and be held to its validation
- **Memory, skills and secrets** - a bot remembers facts, loads the skills you name and gets only the secret you name
- **Your own server** - a Docker image or plain systemd, no open port, encrypted data and encrypted backups
- **Software factory** - tickets become pull requests, and a person decides on every merge

### What People Build With It

These bots ship as ready-made recipes. `/bots:create` copies one and asks what it needs to know. The [recipe list](./assets/recipes/README.md) says what each one needs.

| Recipe | Starts | What you get |
|---|---|---|
| `nightly-report` | Each night | A report of merged commits, open pull requests and failing checks |
| `commit-reviewer` | Each hour | One review file for each new commit on a branch |
| `ci-queue-worker` | A failed build | A short note on what went wrong |
| `clickup-code-review` | A task moves to review | A review of that ClickUp task |
| `review-then-fix` | When you ask | A review first, then fixes after your yes |
| `artifact-hand-off` | An earlier step | A short update made from the file that step wrote |
| `scheduled-deep-review` | Each night | One bounded deep review of a folder, kept in a spec folder |
| `deep-loop-sweep` | Each night | A fresh deep research or deep review run on one topic |
| `watch-check` | A number stays past your line | A short report that the watch fired |
| `forgotten-promises` | Each morning | One row for each open promise or buried request in your exported threads |
| `meeting-tickets` | Every 15 minutes | One proposed ClickUp ticket for each action your meeting notes assign, posted only after your confirm |

---

## 2. QUICK START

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

- Run it in a real terminal, because it asks questions and refuses piped answers
- Enter alone takes the value in brackets
- A no to something optional, such as the screen or a chat app, skips it and the setup goes on
- A no to something the bots need stops there, and the next run resumes at that step
- iMessage has its own setup: `bots setup channel imessage`

Its last needed step is the queue job `drain`, which starts waiting work. That job needs launchd or a systemd user manager. In a plain container the setup stops there with `scheduler-env-unreadable`. Your first bot is written by then and runs by hand.

**Step 3: Run your bot once.**

```bash
bots run <your-bot-id>
```

A good run ends with this line:

```text
bots: <your-bot-id> run <run-id> completed
```

The line `[executor-audit] child stdout ... not echoed` before it is normal. A line with `refused before dispatch` names the cause. The [install guide](./INSTALL-GUIDE.md#8-troubleshooting) lists the fixes.

**Step 4: Open the screen.**

```bash
bots ui
```

Without a built screen it offers to build one when Rust is installed, or else answers `ui-not-built`. Run `bots ui --download` for the ready-made one. You can also build it as the [install guide](./INSTALL-GUIDE.md#37-build-the-terminal-screen-optional) shows.

Press `?` with an empty message for every key. Press Ctrl+D twice to leave, and running bots go on.

### Write A Bot By Hand

Copy the template and change three things:

```bash
mkdir -p bots/digest
cp .skilled/skills/system-skilled-bots/assets/bot-template.txt bots/digest/BOT.md
```

- `id: <your-bot-id>` becomes `id: digest`, in lowercase letters, digits and hyphens, with a letter or digit first
- `isolation: worktree` becomes `isolation: shared`, so the bot works in your checkout itself
- The body, the last line of the file, becomes its standing instruction, such as `Summarize the commits merged since the last run.`

Then check every bot of the repository and run yours once:

```bash
node .skilled/skills/system-skilled-bots/scripts/bot-check.cjs .
bots run digest
```

The check prints `PASS: definition: bots/digest/BOT.md parses as digest` among its lines.

---

## 3. THE TERMINAL APP

`bots ui` opens one full screen app for every bot in the repository. It works with the keyboard and the mouse, also over SSH on a server.

### Talk To A Bot

A conversation fills the whole terminal. Your messages, the replies, the runs and the questions stand in one timeline.

<p align="center">
  <img src="app/design-system/pages/conversation/screenshots/conversation.png" alt="A conversation with a bot: questions, answers, a parked question and the input line" width="820" />
</p>

- **Just type** - the message box is ready when the app opens, and each message starts one run
- **Name another bot or a file** - `@` lists bots and files while you write
- **Line up the next message** - type while a run is out, and take the line back before it goes
- **Steer a run that is busy** - `bots steer` adds a message while a read-only Pi run with live steps works. For any other run it waits for the next one
- **Drafts are safe** - set a draft aside, open it in your editor or find an old message with `Ctrl+R`
- **Named conversations** - rename, search and switch between them, and search the text with `Ctrl+F`

### See Who Needs You

`Option+S` or `/bots` opens the bots list in the place of the input. Bots stand in order of urgency: needs you, failed, working, scheduled, done and idle.

- **Next question** - `Ctrl+N` jumps to the oldest question that waits
- **Other repositories** - a question in another checkout shows there too, with the commands to open it
- **A sound or a notice** - `bots ui --bell` tells you when a question arrives, and `--bell-failed` when a run fails
- **Rests when you do** - after five quiet minutes the app reads less often, and your first key wakes it

### Answer A Question

A bot that needs you stands its question in the place of the input, with the choices and the time that is left. Nothing is chosen or sent until you do it.

<p align="center">
  <img src="app/design-system/pages/question/screenshots/question.png" alt="A question in the place of the input, with numbered answers and the time that is left" width="820" />
</p>

- **Pick or write** - choose a number or type your own answer, then confirm it with a second `Enter`
- **Several questions at once** - a bot can ask up to eight, and you review the set before it goes
- **Take it back** - `Ctrl+X` recalls your newest answer while its run has not started
- **Stop being asked** - allow one kind of action for a while, and see or end each permission on its own page
- **Some things always ask** - a payment, a send, a merge, a deploy or a secret is never covered by the hour without questions

### Watch It Work

`Ctrl+T` follows a run while it goes: the files it edits, the commands it runs and what they print.

<p align="center">
  <img src="app/design-system/pages/live-view/screenshots/live-view.png" alt="The live view of a run: a green edit, a red failed command and a running build" width="820" />
</p>

- **Read each step** - open one step or all of them, find text and copy a step
- **Stop a run** - `Ctrl+C` asks first, and stopping needs your yes
- **Read an older run** - the menu lists earlier runs by age

### See What Went Wrong

Each run keeps its reason, duration, tokens and cost. It also says what was delivered and where unfinished changes are kept.

<p align="center">
  <img src="app/design-system/pages/run-detail/screenshots/run-detail.png" alt="The page of a failed run: its steps, the facts it left and the way to ask why" width="820" />
</p>

- **Ask the bot why** - `ask why` in the command menu drafts the question for you
- **Health list** - `Option+E` shows what needs you, what needs a repair and each listener that is down
- **Everything in one menu** - `Ctrl+P` finds each command, and `?` shows the keys

The [design system](./app/design-system/README.md) holds more pictures of each page and part.

---

## 4. THE BACKEND

The backend does the work behind the app. It needs no server of its own: each run is a short program on your machine. The app, the chat channels and the command line all use the same commands.

### Start A Bot

| Start | How |
|---|---|
| By hand | `bots run <id>` |
| On a schedule | A cron line, run by launchd on macOS and systemd on Linux. `bots schedule preview <id>` shows the next five times first |
| From a chat | A message in the app, on the command line or in a linked chat app |
| On a commit | A git hook queues one run for each commit, once you allow it |
| From a script or CI | `bots enqueue` puts a run in the queue, and the same event sent twice runs once |
| From a webhook | A ClickUp task that changes status |

### Run It Well

- **Limits per bot** - steps, minutes and the time without output, so a stuck run ends by itself
- **Checks before and after** - a check can skip a run with nothing to do, and another can fail a run whose result is wrong
- **A copy of its own** - a bot can work in its own git worktree and leave your checkout alone
- **Work side by side** - the queue can run several bots at once when they cannot touch the same files
- **Outages wait** - when the AI provider is down, work from the queue waits and tries again later. A scheduled run fails and waits for its next start
- **No silent gaps** - each run ends in one record, and a missed start is counted and shown

### Reach You Anywhere

`bots setup channel <channel>` links a chat app in one command. Answers work from the chat, and only people on your list may give them.

| Kind | Channels |
|---|---|
| Chat apps | Telegram, Slack, Signal, WhatsApp, Discord, Microsoft Teams, Matrix, iMessage |
| Messages | SMS. Email is prepared but does not work yet |
| Phone notices you can answer | ntfy, web push |
| Notices only | The desktop of your Mac |

- **Next person, please** - an unanswered question can move on to your other chats after a time you set
- **One answer counts** - the first valid answer wins, and the other chats hear about it

From an AI tool, `/bots:run` links a chat with `bots channel`. The command is `bots channel link <channel>`. The [messaging channels](./skilled-bot-execution/references/messaging-channels.md) page has the steps for each one.

### Remember, Learn And Keep Secrets

- **Memory** - `bots remember` stores a fact for one bot or for all. A bot can propose a fact, and you decide
- **Skills** - a bot can carry any skill of this repository. `bots skill propose` turns a good run into a draft skill for you to approve
- **Character** - an `AGENTS.md` beside the bot sets its tone and rules
- **Connected tools** - name the outside servers a bot may reach, and it sees no others
- **Secrets** - `bots secret set` stores a value in the keychain or an owner-only file. The bot gets only the one it names, and the value is removed from what the run prints
- **Pull requests** - a bot can deliver its work as a pull request through your own GitHub App

---

## 5. LOOPS AND WORKFLOWS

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

This bot starts at 02:00. After each completed run it runs `npm test`:

```text
      start ──▶ run ──▶ until_check
                 ▲          │
                 │          ├── passes ──▶ goal met, the bot switches itself off
                 │          │
                 └──────────┴── fails ───▶ run again, up to 3 more times,
                                           then wait for the next start
```

### What Ends A Loop

- **The goal** - `until_check` passes, so the bot is done
- **A limit** - each run has its time and each series has its count
- **Too many failures** - ten failed runs in a row switch the bot off and tell you. You can change that number
- **A question** - the bot stops, asks you and continues from your answer
- **You** - pause, disable or stop it at any time

A bot can also keep a cursor, so each run continues where the last one stopped.

### Several Bots In A Row

A workflow file chains bots. Each step waits for the steps it needs, so a chain can branch and join.

```yaml
what: sort the open issues, then review them
steps:
  - id: sort
    bot: triage
  - id: check
    bot: review
    needs: [sort]
```

`bots workflow check` tests the file and `bots workflow approve <id>` allows it. Put the first bot in the queue with `bots enqueue`, and each next step starts when the one before it completes. A chain holds at most 8 steps. If you change the file, the chain stops until you approve it again.

The `bots` command refuses a bot that tries to start, schedule or answer another bot. The next step comes from a schedule, the queue or you, so a loop does not grow by accident. The [user guide](./USER-GUIDE.md#8-loops-and-workflows) builds seven examples step by step.

---

## 6. SPEC KIT AND DEEP LOOPS

[Spec Kit](../system-spec-kit/README.md) keeps the plan, the tasks and the proof of a piece of work in one folder. A bot can work inside such a folder, so its work leaves the same record as yours.

Two lines in `BOT.md` connect them:

```yaml
spec_folder: specs/website/012-faster-checkout
spec_validate: true
```

- **It knows where it works** - the folder is bound before the run starts, so the bot never has to ask which one
- **It follows the goal** - when the folder holds a `goal.md`, its goal goes into the prompt of each run
- **It is held to the rules** - with `spec_validate`, a run that changed the folder fails when the strict Spec Kit check does not pass
- **It goes on after a question** - a resumed run keeps the same folder
- **It writes no loose documents** - a bot without a folder is told to write none

### Deep Research And Deep Review On A Schedule

[Deep loops](../system-deep-loop/README.md) look at one subject in several rounds and stop when a round finds little that is new. Two recipes run them for you:

- **`deep-loop-sweep`** starts a fresh `/deep:research` or `/deep:review` run in the folder you name, each night by default
- **`scheduled-deep-review`** reviews a folder and keeps its findings and report under `review/` in the spec folder

Keep the number of rounds small, because one bot run ends after an hour. Bots also share the engine of the deep loops for starting an AI tool, locking a run and recording its result.

---

## 7. SERVER AND CLOUD

Close your laptop and the bots go on. They run the same on a small Linux server, and you reach them from the terminal app or your chat app.

### Put Bots On A Server

| Way | Best for |
|---|---|
| [Docker image](./docker/README.md) | A server in ten steps. You build the image yourself, with the five AI tools, Node and a browser. Four of the tools update each day |
| [Plain Linux](./INSTALL-GUIDE.md#312-hosting-on-one-linux-vm-optional) | A machine you manage yourself, with systemd timers |

- **No open port for bots** - reach the server over Tailscale. Mosh keeps the app open on a bad connection
- **Setup checks the host** - `bots setup --check` names each problem with its repair
- **Restarts are fine** - schedules, logins and open questions stand outside the container and come back
- **Disk stays in hand** - finished copies are cleaned up when their work is safe

### Lose The Server, Not The Work

- **Encrypted backup** - `bots host backup` packs the bot data for a key that the server does not have
- **Safe move** - a restored server waits in standby, so two servers never do the same work
- **Locked data** - logins and bot data can sit in an encrypted folder that your Mac opens after a restart. A stolen disk copy then shows neither
- **Disk care** - one script limits what Docker keeps on the server and warns you before the disk is full

### Limit What A Bot Can Reach

- **Site list** - on Linux, let a bot reach only the sites you name. It needs the network rule of the [install guide](./INSTALL-GUIDE.md), because a tool can ignore the list alone
- **Browser without a window** - a bot on Linux can open and use pages on those sites
- **Credential gateway** - keep an API key out of the run, so the bot never holds it

### Run Somewhere Else

These ways are early and stay off until you switch them on. They need their own accounts and can cost money.

- **Cloud sandbox** - run each bot in a fresh E2B or Daytona sandbox
- **Vendor cloud** - hand a task to Claude Code cloud or Codex cloud and get a pull request back
- **Another machine of yours** - let a server hand a run to your Mac, which only dials out

The [install guide](./INSTALL-GUIDE.md) holds the steps and the limits of each.

---

## 8. THE SOFTWARE FACTORY

The factory turns the tickets of one repository into pull requests. Tickets come from GitHub issues or ClickUp.

```text
 ticket ──▶ bot writes a plan ──▶ you approve ──▶ bot builds ──▶ checks ──▶ pull request ──▶ you merge
                                                                    ▲            │
                                                                    └── repair ──┘
```

- **You decide twice** - on the plan before any code, and on the merge
- **It repairs itself** - a failed check or a serious review finding starts a fix, twice at most by default
- **It keeps house** - small upkeep changes, such as dead code or missing tests, come as their own pull requests
- **It compares with the design** - a page can be checked against its Figma design
- **No keys for bots** - another program checks the exact result and pushes it through your GitHub App
- **Limits you set** - open pull requests, runs a day and the size of a change

`bots setup factory` sets it up. No run with a real model on a live GitHub repository is recorded yet, so try it on a repository you can spare. The [user guide](./USER-GUIDE.md#15-run-a-software-factory) starts from nothing.

---

## 9. HOW IT WORKS AND WHAT KEEPS YOU IN CONTROL

The skill has a folder for each part:

| Folder | What it holds |
|---|---|
| [`app/`](./app/README.md) | The terminal app and its design system |
| [`backend/`](./backend/README.md) | The program that starts bots, keeps their records and talks to chat apps |
| [`docker/`](./docker/README.md) | The image for a server |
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

## 10. THE FIVE MODES

A request in plain words reaches the right mode by itself. The commands take you there directly.

| Command | Use it for | Details |
|---|---|---|
| `/bots:create` | Write or change a bot, from the template or a recipe | [`skilled-bot-creation`](./skilled-bot-creation/README.md) |
| `/bots:run` | Run a bot, answer it, chat with it, store memory or link a chat app | [`skilled-bot-execution`](./skilled-bot-execution/README.md) |
| `/bots:schedule` | Preview, install or remove a schedule. Pause or enable a bot | [`skilled-bot-scheduling`](./skilled-bot-scheduling/README.md) |
| `/bots:status` | See what every bot is doing, its last runs and its open questions | [`skilled-bot-status`](./skilled-bot-status/README.md) |
| `/bots:cloud` | Run a normal task on the server, follow the job and fetch its commits | [`skilled-bot-cloud`](./skilled-bot-cloud/README.md) |

- A request that names two modes reads first and acts second. The order is status, create, schedule, run and cloud
- `/doctor:bots` checks every bot file in the repository and changes nothing
- No mode or command handles secrets. You run `bots secret` yourself, so a value never passes through an AI tool

---

## 11. VERIFICATION

Check the hub after a change to its modes or routing:

<!-- verified-by: .skilled/skills/system-skilled-bots/backend/tests/doc-truth-markers.vitest.ts -->
```bash
node .skilled/commands/doctor/scripts/parent-skill-check.cjs .skilled/skills/system-skilled-bots
```

It passes when it ends with `OK: parent-skill-check`. That proves the files are there and not that a request reaches them, so also send one real bot request through both routing files.

---

## 12. RELATED DOCUMENTS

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
| [`references/feature-catalog/feature-catalog.md`](references/feature-catalog/feature-catalog.md) | Each feature with its source file and test. The root leads to the catalog of each mode |
| [`manual-testing-playbook/`](./manual-testing-playbook/manual-testing-playbook.md) | The checks a person runs. The root leads to the playbook of each mode |
| [`SKILL.md`](./SKILL.md) | The instructions an AI tool follows |
| [`ROUTER.md`](./ROUTER.md), [`hub-router.json`](./hub-router.json) and [`mode-registry.json`](./mode-registry.json) | How a request finds its mode and its reference files |
| [`THIRD-PARTY-NOTICES.md`](./THIRD-PARTY-NOTICES.md) | Code and rules taken from other projects, with their licences |

The Rust code in `app/` follows the [Rust rules](../sk-code/sk-code-skilled/references/rust/) of `sk-code`. How the screen draws and holds its state stands in [`terminal-screen.md`](./skilled-bot-status/references/terminal-screen.md).

<!-- readme-check
allow-ref bots/digest/BOT.md | the reader creates this bot in the steps above
allow-ref specs/website/012-faster-checkout | an invented spec folder in an example
-->
