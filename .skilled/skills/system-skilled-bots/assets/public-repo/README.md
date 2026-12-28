# Skilled Bots

> AI bots that do the recurring work in your repository while you do something else. They ask you only when a decision is yours.

**[Quick Start](#2-quick-start)** · [Your Own Repository](#3-use-it-in-your-own-repository) · [Terminal App](#4-the-terminal-app) · [What Bots Can Do](#5-what-bots-can-do) · [Loops](#6-loops-and-chains) · [Server](#7-server-and-cloud) · [Safety](#8-what-keeps-you-in-control)

You wake up to a report of last night's commits, a review of each one and a single question that only you can answer. You answer it from your phone and the bot goes on.

A bot is one `BOT.md` file in your repository. It says when to start, which AI tool to use, what it may touch and what to do. The bot then works on a schedule, on an event, from a chat message or when you ask.

<p align="center">
  <img src=".skilled/skills/system-skilled-bots/app/design-system/pages/bots-list/screenshots/bots-list.png" alt="The bots list over a conversation: two bots need an answer, one failed and one is idle" width="820" />
</p>
<p align="center"><sub>Every bot on one screen: who needs you, what failed and what is idle. All pictures here show invented bots.</sub></p>

> **Work in progress.** Commands, file formats and the terminal app can change between releases, and some features are unfinished. Do not rely on it for anything critical yet.

---

## 1. OVERVIEW

### What You Get

- **One file per bot** - its start, AI tool, limits and instructions, readable in one minute and reviewed like code
- **Five AI tools** - Codex, Claude Code, OpenCode, Pi and Mistral Vibe can each run a bot, on the plan you already pay for
- **Terminal app** - see every bot, chat with it, answer it and follow each step it takes
- **Questions instead of guesses** - a bot that needs a decision stops, asks you and goes on after your answer
- **Your own chat app** - questions reach you in Telegram, Slack, Signal, WhatsApp, Discord, Teams and more
- **Loops** - a bot repeats until a check says the goal is met, and several bots can work as a chain
- **Memory, skills and secrets** - a bot remembers facts, loads the skills you name and gets only the secret you name
- **Your own server** - a Docker image or plain systemd, no open port, encrypted data and encrypted backups

### Ready-Made Bots

The setup offers these recipes and asks what each one needs to know. The [recipe list](.skilled/skills/system-skilled-bots/assets/recipes/README.md) says more.

| Recipe | Starts | What you get |
|---|---|---|
| `nightly-report` | Each night | A report of merged commits, open pull requests and failing checks |
| `commit-reviewer` | Each hour | One review file for each new commit on a branch |
| `ci-queue-worker` | A failed build | A short note on what went wrong |
| `clickup-code-review` | A task moves to review | A review of that ClickUp task |
| `review-then-fix` | When you ask | A review first, then fixes after your yes |
| `artifact-hand-off` | An earlier step | A short update made from the file that step wrote |

Two more recipes, `scheduled-deep-review` and `deep-loop-sweep`, need the whole of [Skilled](https://github.com/{{SOURCE_REPO}}).

---

## 2. QUICK START

You need git, npm, Node.js `^22.23.4 || ^24.22.1 || >=26.12.1` and one AI tool that you are logged in to. It works on macOS and Linux. On Windows, use WSL with a Linux distribution.

**Step 1: Get the code.**

```bash
git clone https://github.com/{{REPO}}.git skilled-bots
cd skilled-bots
alias bots='node .skilled/bin/bots.cjs'
```

The alias lasts as long as your shell. Every `bots` command below runs from the root of a repository that holds `.skilled`.

**Step 2: Look before you change anything.**

```bash
bots setup --check
```

It prints one row per step and writes nothing. A row that reads `missing` is a step the setup still has to do. Before the first setup it stops after the rows for Node.js, npm and the packages.

**Step 3: Run the setup.**

```bash
bots setup
```

It installs the packages, writes a first bot from a recipe and offers the terminal app and the chat apps. It prints each command first, and only the answer `yes` runs it.

- Run it in a real terminal, because it asks questions and refuses piped answers
- Enter alone takes the value in brackets
- A no to something optional, such as a chat app, skips it and the setup goes on
- A no to something the bots need stops there, and the next run goes on at that step

The queue job `drain` starts waiting work, and it needs launchd or a systemd user manager. In a plain container the setup stops there with `scheduler-env-unreadable`. Your first bot is written by then and runs by hand. The [Docker image](.skilled/skills/system-skilled-bots/docker/README.md) brings its own scheduler.

The ready-made bots use Codex. For another tool, change two things in `bots/<your-bot-id>/BOT.md`:

- The `runtime` line names the tool: `cli-claude-code`, `cli-opencode`, `cli-pi` or `cli-mistral-vibe`. The last three also need a `model`, as in `runtime: {kind: cli-opencode, model: <model>}`
- `sandbox: read-only` is needed, as a new line or in place of the one that is there. The bot then reads and answers but writes no file, because only Codex may write by default

**Step 4: Run your bot once.**

```bash
bots run <your-bot-id>
```

A good run ends with this line:

```text
bots: <your-bot-id> run <run-id> completed
```

The line `[executor-audit] child stdout ... not echoed` before it is normal. A line with `refused before dispatch` names the cause. The [install guide](.skilled/skills/system-skilled-bots/INSTALL-GUIDE.md#8-troubleshooting) lists the fixes.

**Step 5: Open the terminal app.**

```bash
bots ui
```

Without a built app it offers to build one when `cargo` is installed. The build needs Rust 1.92 or newer. Without Rust, `bots ui --download` fetches a checked build once a release has one. To build it by hand:

```bash
cargo build --release --locked --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml
```

Press `?` with an empty message for every key. Press Ctrl+D twice to leave, and running bots go on.

### Write A Bot By Hand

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

---

## 3. USE IT IN YOUR OWN REPOSITORY

One clone can serve all your projects. Link its `.skilled` folder into each project and keep the link out of that project's commits:

```bash
cd /path/to/your-project
ln -s /path/to/skilled-bots/.skilled .skilled
echo .skilled >> .git/info/exclude
bots setup
```

The setup skips the packages, because the clone has them already. The bots of a project live in its own `bots/` folder, so they are reviewed and versioned with the project. Runs, questions, memory and secrets live in a folder outside every checkout.

To update, run `git pull` in the clone. `bots setup --check` then tells you when the packages need an install.

### With An AI Tool

The folder also holds a skill and four commands, so you can ask for a bot in plain words. Claude Code finds the commands in `.claude/commands/bots/`:

| Command | Use it for |
|---|---|
| `/bots:create` | Write or change a bot, from the template or a recipe |
| `/bots:run` | Run a bot, answer it, chat with it, store memory or link a chat app |
| `/bots:schedule` | Preview, install or remove a schedule. Pause or enable a bot |
| `/bots:status` | See what every bot is doing, its last runs and its open questions |

---

## 4. THE TERMINAL APP

`bots ui` opens one full screen app for every bot in the repository. It works with the keyboard and the mouse, also over SSH on a server.

### Talk To A Bot

<p align="center">
  <img src=".skilled/skills/system-skilled-bots/app/design-system/pages/conversation/screenshots/conversation.png" alt="A conversation with a bot: questions, answers, a parked question and the input line" width="820" />
</p>

- **Just type** - the message box is ready when the app opens, and each message starts one run
- **Name another bot or a file** - `@` lists bots and files while you write
- **Line up the next message** - type while a run is out, and take the line back before it goes
- **Find it again** - name, search and switch between conversations

### Answer A Question

<p align="center">
  <img src=".skilled/skills/system-skilled-bots/app/design-system/pages/question/screenshots/question.png" alt="A pinned question with numbered answers and the time that is left" width="820" />
</p>

- **Pick or write** - choose a number or type your own answer, then confirm it
- **Take it back** - recall your newest answer while its run has not started
- **Stop being asked** - allow one kind of action for a while, and see or end each permission on its own page
- **Some things always ask** - a payment, a merge, a deploy or a secret is never covered by that permission. A permission to send holds for one named receiver

### Watch It Work

<p align="center">
  <img src=".skilled/skills/system-skilled-bots/app/design-system/pages/live-view/screenshots/live-view.png" alt="The live view of a run: a green edit, a red failed command and a running build" width="820" />
</p>

- **Each step as it happens** - the files it edits, the commands it runs and what they print
- **Every run on record** - its reason, duration, tokens and cost, and where unfinished changes are kept
- **Health page** - schedules, listeners and what needs a repair

The [design system](.skilled/skills/system-skilled-bots/app/design-system/README.md) shows each page and part.

---

## 5. WHAT BOTS CAN DO

### Start

| Start | How |
|---|---|
| By hand | `bots run <id>` |
| On a schedule | A cron line, run by launchd on macOS and systemd on Linux |
| From a chat | A message in the app, on the command line or in a linked chat app |
| On a commit | A git hook queues one run for each commit, once you allow it |
| From a script or CI | `bots enqueue` puts a run in the queue, and the same event sent twice runs once |
| From a webhook | A ClickUp task that changes status |

### Run Well

- **Limits per bot** - steps, minutes and the time without output, so a stuck run ends by itself
- **Checks before and after** - a check can skip a run with nothing to do, and another can fail a run whose result is wrong
- **A copy of its own** - a bot can work in its own git worktree and leave your checkout alone
- **Outages wait** - when the AI provider is down, work from the queue waits and tries again later. A scheduled run fails and waits for its next start
- **Pull requests** - a bot can deliver its work as a pull request through your own GitHub App

### Reach You

`bots setup channel <channel>` links a chat app in one command. Answers work from the chat, and only people on your list may give them.

| Kind | Channels |
|---|---|
| Chat apps | Telegram, Slack, Signal, WhatsApp, Discord, Microsoft Teams, Matrix, iMessage |
| Messages | SMS. Email is prepared but does not work yet |
| Phone notices you can answer | ntfy, web push |
| Notices only | The desktop of your Mac |

### Remember And Keep Secrets

- **Memory** - `bots remember` stores a fact for one bot or for all. A bot can propose a fact, and you decide
- **Skills** - a bot can carry a skill of your own from `.skilled/bot-skills/<name>/SKILL.md`
- **Secrets** - `bots secret set` stores a value in the keychain or an owner-only file. The bot gets only the one it names

---

## 6. LOOPS AND CHAINS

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

## 7. SERVER AND CLOUD

Close your laptop and the bots go on. They run the same on a small Linux server, and you reach them from the terminal app or your chat app.

| Way | Best for |
|---|---|
| [Docker image](.skilled/skills/system-skilled-bots/docker/README.md) | A server in ten steps. You build the image yourself, with the five AI tools and Node at fixed versions, and a browser |
| [Plain Linux](.skilled/skills/system-skilled-bots/INSTALL-GUIDE.md#312-hosting-on-one-linux-vm-optional) | A machine you manage yourself, with systemd timers |

- **No open port for bots** - reach the server over Tailscale. Mosh keeps the app open on a bad connection
- **Encrypted backup** - `bots host backup` packs the bot data for a key that the server does not have
- **Safe move** - a restored server waits in standby, so two servers never do the same work
- **Locked data** - logins and bot data can sit in an encrypted folder that your Mac opens after a restart
- **Site list** - on Linux, let a bot reach only the sites you name. It needs the network rule of the [install guide](.skilled/skills/system-skilled-bots/INSTALL-GUIDE.md), because a tool can ignore the list alone
- **Cloud sandboxes** - E2B, Daytona, Claude Code cloud and Codex cloud are early, stay off until you switch them on and can cost money

---

## 8. WHAT KEEPS YOU IN CONTROL

- **Nothing starts on its own at first.** A new schedule stays off until you run `bots enable <id>`
- **A changed bot asks again.** An unattended run is refused until a person has approved the file as it stands
- **Writing is limited.** Only Codex bots may write by default. Claude Code, OpenCode and Pi can write on macOS once you switch on a [write lock](.skilled/skills/system-skilled-bots/INSTALL-GUIDE.md#51-the-seatbelt-key-writing-on-macos-under-a-kernel-boundary). Mistral Vibe only reads
- **Records stay out of your repository.** Runs, questions, memory and secrets live in a folder outside the checkout

The [security policy](SECURITY.md) says what can still go wrong and how to report a flaw.

---

## 9. WHAT IS NOT IN HERE

These bots come from [Skilled](https://github.com/{{SOURCE_REPO}}), a larger set of tools for AI coding agents. Some features need a part that only Skilled has:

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

## 10. DOCUMENTS

| Document | What it gives you |
|---|---|
| [Install guide](.skilled/skills/system-skilled-bots/INSTALL-GUIDE.md) | Every install step with its check, for a Mac, a Linux server and Docker |
| [User guide](.skilled/skills/system-skilled-bots/USER-GUIDE.md) | Daily use: bots, schedules, chat apps and recipes |
| [Architecture](.skilled/skills/system-skilled-bots/ARCHITECTURE.md) | How every part connects |
| [Feature catalog](.skilled/skills/system-skilled-bots/feature-catalog/feature-catalog.md) | Each feature with its source file and test |
| [Work in progress](.skilled/skills/system-skilled-bots/WORK-IN-PROGRESS.md) | What is unfinished |
| [Changelog](.skilled/skills/system-skilled-bots/changelog/) | What changed in each release |
| [Contributing](CONTRIBUTING.md) | How a change gets in |
| [Third-party notices](.skilled/skills/system-skilled-bots/THIRD-PARTY-NOTICES.md) | Code and rules taken from other projects, with their licences |

Released under the [MIT license](LICENSE).
