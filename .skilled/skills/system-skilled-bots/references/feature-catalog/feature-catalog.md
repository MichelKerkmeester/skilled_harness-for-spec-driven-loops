---
title: "system-skilled-bots: Feature Catalog"
description: "Current-state inventory of what serves every mode of the bots hub: the shared foundations, the hub routing, the terminal screen and the software factory, with a table that leads to the catalog of each mode."
last_updated: "2026-12-30"
version: 1.0.56.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "system-skilled-bots feature catalog"
  - "headless bots features"
  - "bot runner capabilities"
  - "bots cli inventory"
  - "feature catalog"
  - "recipe gallery"
  - "first-run setup"
  - "software factory"
  - "cloud agent work"
  - "five-mode hub routing"
  - "system-skilled-bots routing"
  - "bots hub modes"
  - "bot request defer"
---

# system-skilled-bots: Feature Catalog

This document is the current feature inventory for the root of the `system-skilled-bots` hub, which defines, runs, schedules and reports on file-defined headless bots and runs normal agent work on the server. It holds what serves several modes. The features of one mode stand in the catalog of that mode. Each entry summarizes one shipped capability and links to the heading that carries its source files and tests.

## OVERVIEW

A bot is one `BOT.md` file under a repository's `bots/` folder. It runs headless through a deep-loop executor by hand, on a launchd schedule or from a queued request. The runtime under `backend/lib/` holds every rule and the `bots` CLI at `.skilled/bin/bots.cjs` is its front door. The hub routes a request to one of five modes. The sections below hold the shared foundations, the hub routing, the terminal screen and the software factory. The last section leads to the catalogs of the five modes.

## FOUNDATIONS

These check the interactive first-run setup contract when the operator declines a step, the CLI's short help, the old verb names that keep working and the capability report that joins the feature catalogs to a test run.

### Repository config and identity

Reads the per-repository bots/config.json policy and resolves the repository identity that keys every label, queue and state folder.
`bots/config.json` is optional. A missing file yields the defaults, and a malformed one is refused rather than read as defaults. It can restrict executor kinds, move the state root, set a default isolation, declare an identity, opt in to git-hook triggers and bound retention. Identity comes from the value an installed job pins first, then the declared field, the environment and the origin remote. An unknown identity is the refusal `identity-unknown`, never a fallback key.

See [features--foundations.md](features--foundations.md#repository-config-and-identity)

### State layout

Keeps everything a run must not write under a user-level state root outside every checkout, and run evidence in the Skilled tree's gitignored state folder.
Requests, leases, switches, needs-you items, run records, install records, definition approvals and receipts live under `${XDG_STATE_HOME:-$HOME/.local/state}/system-skilled-bots`, keyed by identity and created owner-only. An installed job pins its state root, which outranks the config's `stateRoot`. Ledgers, logs and transcripts live in the Skilled tree's gitignored state folder. Every caller takes its paths from one module.

See [features--foundations.md](features--foundations.md#state-layout)

### First-run setup

Takes a repository from nothing to a first bot with one command, `bots setup`, with a check form that changes nothing and an undo.
`bots setup` runs in two stages. The first needs no installed package: it checks the Node range, `npm` on `PATH` and `tsx` in both runtime folders, and after a typed yes runs `npm ci` in each. The second walks the steps in order: the state root, `bots/config.json`, the worktree base, a first bot from a recipe (`nightly-report` by default), the commit trigger offer when a bot starts on a git hook, the definition checker, the drain job, `cargo` and the terminal screen build, then one question per chat channel. Every change to the repository or the host shows the exact commands first and waits for a typed yes, and the state root is created owner-only with no question. The screen is optional: a declined build, a declined `brew install rust` or a host with neither cargo nor brew records the step skipped with the command that builds it later, and the run goes on to the channels. A drain job the operator installed, enabled or not, is left as found, and one that a stopped setup installed and never enabled is enabled by the rerun. Setup never runs a bot and never enables a bot's schedule, and it ends by naming the next commands. `bots setup --check` reads local state only and prints one line per step, or with `--json` one document whose `next` names `bots setup` until every step settles, and it exits 0 only then. `bots setup --remove` reverses only what setup did, in reverse order, deletes a file only while it still reads as setup wrote it and never touches the state root. A stopped run exits 1 when a step failed and 5 when a step waits for the operator. Without a tty the run prints every pending command and exits 4 with nothing changed, and inside a bot run every form is refused `child-write-refused`. `/doctor:install` names it as its sixth step and `/doctor:bots` runs its check form.

See [features--foundations.md](features--foundations.md#first-run-setup)

### Capability report

Joins each catalog feature's listed tests to a vitest report and a cargo test log and prints one row per feature, where a feature with no passing automated test never reads as a pass.
`scripts/capability-report.cjs` reads the "Validation And Tests" table of every feature in the hub catalog and the five mode catalogs, matches each vitest file to a vitest JSON report and each crate test file to a cargo test log, and counts the manual playbook rows apart. A feature passes only when every automated test it lists passed, fails when one failed and otherwise reads not run. It runs no test and exits 1 when a feature failed.

See [features--foundations.md](features--foundations.md#capability-report)

### CLI short help and verb aliases

Shows the daily verbs first in the CLI's help and keeps every replaced verb name working with one stderr notice.
`bots --help` prints about ten daily verbs in under 40 lines, `bots help all` prints every verb, and `bots help <verb>` or `bots <verb> --help` prints one verb's lines. `status`, `activity`, `routines` and `inbox` now point at `bots list`, `activity --explain` and `runs show` at `bots show <bot>`, and `channel setup` at `bots setup channel <channel>`; each old name prints its old output and one stderr line naming the new verb, and none prints under `--json`, `--with` or a scheduled fire. Bare `bots` opens the screen on a terminal and prints `bots list` otherwise. The payload contract is 2, so a screen built for contract 1 is refused.

See [features--foundations.md](features--foundations.md#cli-short-help-and-verb-aliases)

## HUB ROUTING

### Five-mode hub routing

Routes a request to the create, run, schedule, status or cloud mode through the hub router and mode registry, and defers when no mode is named.
`hub-router.json` picks one of five modes, a bundle or a defer, and `mode-registry.json` maps it to its packet and command: `/bots:create`, `/bots:run`, `/bots:schedule`, `/bots:status` or `/bots:cloud`. Every signal but `~link chat`, the `link my` channel aliases, `standing grant`, `revoke the grant`, `approve the workflow`, `factory recipe`, `software factory`, `setup factory` and `channel listener` is anchored on the word bot or the bot-only term needs-you, and the cloud signals stay narrow to server job phrases. A bot request that names no mode defers.

Routes a request to the create, run, schedule, status or cloud mode through the hub router and mode registry, and defers when no mode is named.

The hub is one skill with one advisor identity and five workflow modes. It holds no per-mode logic: each mode keeps its contract in its own packet and calls the runtime, and the hub only picks the mode.

#### How It Works

`hub-router.json` scores a request against its vocabulary classes and selects one `workflowMode`, an ordered bundle or a defer outcome. `mode-registry.json` maps that mode to its packet folder, its command and its tool surface. The root router then picks the selected mode's leaves. Every mode routes by hub membership, so the advisor routes the hub and the hub picks the mode.

Create writes or edits a definition from the template, or copies one from a recipe with `--recipe`, through `/bots:create` and grants no Bash. Its aliases name a bot recipe, `bot recipe` and `a bot from a recipe`, and the trigger phrase `make a bot that triggers when`. They carry no workflow or loop word, so a request that names only a workflow or a loop does not route to create through this hub. Run, schedule, status and cloud each run verbs of `.skilled/bin/bots.cjs` through `/bots:run`, `/bots:schedule`, `/bots:status` and `/bots:cloud`, limited to that CLI by the Bash allowlist each mode declares in `mode-registry.json`. The cloud mode runs normal Claude Code jobs on the operator's server, follows them and fetches their commits under `refs/cloud/<job>` for review before landing through `sk-git` on the Mac. The command files grant plain `Bash`, so the allowlist is the declared contract the workflow steps follow, not a permission the runtime enforces. `bots inbox` belongs to status and `bots answer` belongs to run, and neither has a mode of its own.

Almost every signal is anchored on the word bot or the bot-only term needs-you, because bare verbs like run, schedule and status also name unrelated work. The exceptions name a chat channel, a grant, a listener or a narrow server job phrase rather than a bot. In the execution aliases they are `~link chat`, the `link my` channel aliases, `standing grant`, `revoke the grant` and `approve the workflow`. In the scheduling aliases the one exception is `channel listener`. The cloud signals stay narrow to server job phrases such as `run this on the server`, `bots cloud` and `fetch the job from the server`. A request can therefore reach a mode without naming a bot. A bot request that names no mode defers and asks which mode the reader means. A request that matches no keyword, such as running tests or scheduling a meeting, routes elsewhere. Checking definitions as a doctor task goes to `/doctor:bots`.

The `/bots` workflow assets are checked against the CLI parser exported by `parseArgs`. `command-assets.vitest.ts` verifies every command a route names, checks that owned CLI options appear in a step or have a current waiver and fails on deliberate drift mutations. It also checks that every CLI verb has a route owner or an explicit CLI-only record. `/bots:run` accepts `--skilled-tree <path>` and passes it only to `run` and `drain`. `/bots:schedule` accepts it and passes it only to `schedule install`. Each workflow passes the flag only when the operator supplies it. Each of the five `/bots` presentation files also carries a `STATUS=CANCELLED` result block, so a confirm route the operator cancels reports that, not a failure.

#### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/hub-router.json` | Shared | Stage-one policy, signals, vocabulary classes and tie-break order |
| `.skilled/skills/system-skilled-bots/mode-registry.json` | Shared | Mode identity, packet, command, aliases and tool surface |
| `.skilled/skills/system-skilled-bots/ROUTER.md` | Shared | The hub routing directive and stage-two maps |
| `.skilled/skills/system-skilled-bots/SKILL.md` | Handler | The hub contract and its mode table |
| `.skilled/skills/system-skilled-bots/skilled-bot-cloud/SKILL.md` | Handler | The cloud mode contract and its workflow |

#### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/manual-testing-playbook.md` | Manual playbook | The hub-routing scenario index |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/hub-routing/hub-only-defer.md` | Manual playbook | A bot request naming no mode defers |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/hub-routing/out-of-domain-defer.md` | Manual playbook | A request that matches no keyword routes elsewhere |
| `.skilled/skills/system-skilled-bots/backend/tests/command-assets.vitest.ts` | Vitest | Route commands parse, owned options are covered and drift mutations fail |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/hub-routing/cloud-request-routes-to-cloud.md` | Manual playbook | A server task request routes to the cloud mode |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/hub-routing/command-assets-match-cli.md` | Manual playbook | The command asset suite checks routes, option coverage and deliberate drift |

#### Related

- [BOT.md definition contract](../../skilled-bot-creation/references/feature-catalog/features.md#botmd-definition-contract) - what the create mode writes
- [Bot runner](../../skilled-bot-execution/references/feature-catalog/features--running-a-bot.md#bot-runner) - what the run mode starts
- [Cloud agent work](../../skilled-bot-cloud/references/feature-catalog/features.md#cloud-agent-work) - what the cloud mode runs on the server

## TERMINAL SCREEN

### Terminal screen

Draws the bots runtime as one terminal screen with a full-page conversation and the bots, health and settings lists in the place of the input, reads the CLI's JSON verbs and answers a needs-you item without leaving the screen.
`bots ui` resolves the screen binary at `.skilled/skills/system-skilled-bots/app/target/release/bots-ui` and refuses `ui-unavailable`, `ui-not-built` or `ui-contract-mismatch` before it touches the terminal. At a terminal and outside a bot run, a missing binary is first offered a `cargo build --release --locked` that only a typed `yes` runs. The screen reads the board with `bots list --json`, the shown bot's timeline with `bots show --json`, the chat with `bots chat --transcript --json` and the status, activity, inbox and routines surfaces through `--json`. It keeps the settings the operator changes on screen in `skilled-bots/ui.json` under the user's config folder. The help panel, the permissions page and the page of a question in another repository keep a header line. It carries the brand `BOTS` and what needs the operator at the left, `Questions not read` when the first read of the questions failed, then one flag: `status failed`, the stale label or `listener down: <channels>` in the error colour, and from 60 columns `<n> waiting elsewhere` when other identities hold waits. The right end holds one thing: an answer that did not leave, `Ctrl+X Take back`, `Ctrl+N Next question` or the age of a reading that is a minute old. A conversation draws no header line and no key legend. The bots list stands in the place of the input with `Option+S` or `/bots` and closes with `Esc`, which clears the search else gives the draft back. It lists every bot once in attention order, typing narrows it to the bots whose name or id holds the text, and what acts on a bot stands in the command menu behind `/`. A bot takes one main row with its mark, name, status and age, and news that does not fit wraps whole on the rows under it. No row draws the open bots. Bots stay open in an order that `Ctrl+Left`, `Ctrl+Right` and `Ctrl+W` use, and nothing on the page closes them by mouse. The conversation takes the whole terminal. Its transcript opens on a blank row and the day line, with one timeline of messages, replies, run events and open questions. A blank row and a day line mark each day. An operator turn opens on `❯` on the `#221f1e` band. A plain reply opens on `●`, a needs-you reply on `?`, and a failed reply on `×`. A turn's head row draws empty while only one speaker talks, and names the speaker quiet when a second bot talks. The input grows to 30 percent of the terminal rows, at least five, and stands between two accent rules, with two quiet footer lines under it. From 24 rows on, one blank row stands above the input's upper rule, and one blank row stands above the working line. A run at work draws no transcript row. Its working line at the foot is the only row that says a run works. While a send is out, its sent line carries `sending…` at its right end, or on a row of its own where the text leaves no room. At rest a transcript taller than the window shows its end, with the hidden lines counted in the day divider or the earlier marker above the cut. While a card holds the keys over the talk, a reply taller than the transcript shows from its start with `↓ <n> more lines · /transcript read all` on its last row. `Ctrl+O` opens every folded tool output on the page or folds them all again. A letter typed on the page starts a message. A waiting question of the shown bot opens by itself on a resting page as a screen in the place of the input, with the conversation above it. A card opened with `Ctrl+N`, a click or `Enter` takes keys at once. A card that opened by itself is a guest: it takes no number in its first second without a key, its arrows choose nothing and a letter or a paste goes to the message box, so a sentence and `Enter` never send an answer. The question screen draws one rule above and one below and no box, with who asks as `<bot> asks`, the deadline, the question, the evidence and numbered answers with a description under each. Arrows move the highlight and `Enter` chooses the highlighted row. A number or a click chooses an answer at once. A chosen answer stands marked `❯` with `Enter to send   Esc to change` under it, and a standing permission adds `←/→ to change the end`. Typed own words confirm on the send line on the first `Enter` and send on the second. A No without words sends on the first `Enter`. A No with words reads `No, “<words>”` when confirmed. No single click sends, and a permission never takes typed words as a yes. Only when the screen cannot hold what an answer needs, in a small window or under a very long question, the question takes the whole window. Nothing is sent before the whole question was drawn, and the answer is recorded through `bots answer`. A closed question keeps its rows above the input: `? <bot> asks` with its deadline, the question, and `Ctrl+] brings it back · typing does not answer the question`, and the empty input draws a bare `❯`. Typing never answers the question itself. `Ctrl+P` or `/` opens the command menu. From the list or on the page, it rides in a list under the input, with at most five rows around the picked one. The picked row starts with `→` and draws in the picked weight, and a quiet row beneath reads `(1/<n>)` while more commands match than the list shows. Its filter ranks word-start matches first, then matches inside a word, then the first letters of a name's words. A filter that matches only inside a word or by first letters arms no row until an arrow picks one. On a screen with no composer, or while the bots list is open, the menu docks in its panel with the `Commands` title and its `1 of <n>` count. Entries cover the six verbs, `print`, the health and settings entries, `ask`, `permissions`, `no questions`, `take back`, `run detail`, `expired`, the named conversations, one `answer` per waiting item and the keys of the current context. A verb waits for a second `Enter` on its confirm line. The screen draws in a terminal of at least 24 columns and 8 rows, and below either bound it draws one line naming the exit key and nothing else.

See [features--terminal-screen.md](features--terminal-screen.md#terminal-screen)

## SOFTWARE FACTORY

### Software factory

Takes tickets and pull requests of one GitHub repository, runs one bot at a time in a factory clone and publishes what a second program has checked as a pull request.
`bots setup factory` writes `bots/factory.json` and the bots, stores the secrets, waits until both are on the base branch, makes the factory clone, asks for the approvals and installs the job. `factory.cjs cycle` finishes old work and starts at most one new run, and `factory.cjs run` repeats it. Tickets come from GitHub issues and ClickUp. A ticket is built only after a person approves its plan, and the fix, review and upkeep rules start the other runs. A factory bot gets no token. The publisher checks the exact tree and pushes it as a GitHub App. `factory.cjs parity <entry> --branch <name>` compares a branch with its Figma design and writes a local page. A full design check starts from a tagged ClickUp task or from `factory.cjs parity <task id>` and repairs in a separate pull request. A check of the coding rules files issues for stale rules, and a person approves a change by label.

See [features--software-factory.md](features--software-factory.md#software-factory)

## MODE CATALOGS

Each mode holds the inventory of its own work.

| Mode | Features | What It Lists | Catalog |
|---|---|---|---|
| `skilled-bot-cloud` | 7 | Running a normal task on the server with `bots cloud`: the connection, the job, its commits and the Claude app switch | [../../skilled-bot-cloud/references/feature-catalog/feature-catalog.md](../../skilled-bot-cloud/references/feature-catalog/feature-catalog.md) |
| `skilled-bot-creation` | 5 | Writing a bot: the definition contract, the checker that proves it and the recipes that fill it | [../../skilled-bot-creation/references/feature-catalog/feature-catalog.md](../../skilled-bot-creation/references/feature-catalog/feature-catalog.md) |
| `skilled-bot-execution` | 23 | Running a bot: the runner, the request queue, questions and answers, chat and channels, memory, skills, apps and the vault | [../../skilled-bot-execution/references/feature-catalog/feature-catalog.md](../../skilled-bot-execution/references/feature-catalog/feature-catalog.md) |
| `skilled-bot-scheduling` | 5 | Starting a bot on its own: cron and routines, the launchd and systemd jobs, missed slots and the switches that stop a bot | [../../skilled-bot-scheduling/references/feature-catalog/feature-catalog.md](../../skilled-bot-scheduling/references/feature-catalog/feature-catalog.md) |
| `skilled-bot-status` | 5 | Reading what the bots did and need: the list, one bot's timeline, status, inbox, activity and the index behind them | [../../skilled-bot-status/references/feature-catalog/feature-catalog.md](../../skilled-bot-status/references/feature-catalog/feature-catalog.md) |
