---
title: "system-skilled-bots: Feature Catalog"
description: "Current-state inventory of what serves every mode of the bots hub: the shared foundations, the hub routing, the terminal screen and the software factory, with a table that leads to the catalog of each mode."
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
last_updated: "2026-12-30"
version: 1.0.53.0
---

# system-skilled-bots: Feature Catalog

This document is the current feature inventory for the root of the `system-skilled-bots` hub, which defines, runs, schedules and reports on file-defined headless bots and runs normal agent work on the server. It holds what serves several modes. The features of one mode stand in the catalog of that mode. Each entry summarizes one shipped capability and links to a per-feature reference that carries its source files and tests.

---

## 1. OVERVIEW

A bot is one `BOT.md` file under a repository's `bots/` folder. It runs headless through a deep-loop executor by hand, on a launchd schedule or from a queued request. The runtime under `backend/lib/` holds every rule and the `bots` CLI at `.skilled/bin/bots.cjs` is its front door. The hub routes a request to one of five modes. The sections below hold the shared foundations, the hub routing, the terminal screen and the software factory. The last section leads to the catalogs of the five modes.

---

## 2. FOUNDATIONS

These check the interactive first-run setup contract when the operator declines a step, the CLI's short help, the old verb names that keep working and the capability report that joins the feature catalogs to a test run.

### Repository config and identity

#### Description

Reads the per-repository bots/config.json policy and resolves the repository identity that keys every label, queue and state folder.

#### Current Reality

`bots/config.json` is optional. A missing file yields the defaults, and a malformed one is refused rather than read as defaults. It can restrict executor kinds, move the state root, set a default isolation, declare an identity, opt in to git-hook triggers and bound retention. Identity comes from the value an installed job pins first, then the declared field, the environment and the origin remote. An unknown identity is the refusal `identity-unknown`, never a fallback key.

#### Source Files

See [`foundations/repository-config-and-identity.md`](foundations/repository-config-and-identity.md) for full implementation and test file listings.

---

### State layout

#### Description

Keeps everything a run must not write under a user-level state root outside every checkout, and run evidence in the Skilled tree's gitignored state folder.

#### Current Reality

Requests, leases, switches, needs-you items, run records, install records, definition approvals and receipts live under `${XDG_STATE_HOME:-$HOME/.local/state}/system-skilled-bots`, keyed by identity and created owner-only. An installed job pins its state root, which outranks the config's `stateRoot`. Ledgers, logs and transcripts live in the Skilled tree's gitignored state folder. Every caller takes its paths from one module.

#### Source Files

See [`foundations/state-layout.md`](foundations/state-layout.md) for full implementation and test file listings.

---

### First-run setup

#### Description

Takes a repository from nothing to a first bot with one command, `bots setup`, with a check form that changes nothing and an undo.

#### Current Reality

`bots setup` runs in two stages. The first needs no installed package: it checks the Node range, `npm` on `PATH` and `tsx` in both runtime folders, and after a typed yes runs `npm ci` in each. The second walks the steps in order: the state root, `bots/config.json`, the worktree base, a first bot from a recipe (`nightly-report` by default), the commit trigger offer when a bot starts on a git hook, the definition checker, the drain job, `cargo` and the terminal screen build, then one question per chat channel. Every change to the repository or the host shows the exact commands first and waits for a typed yes, and the state root is created owner-only with no question. The screen is optional: a declined build, a declined `brew install rust` or a host with neither cargo nor brew records the step skipped with the command that builds it later, and the run goes on to the channels. A drain job the operator installed, enabled or not, is left as found, and one that a stopped setup installed and never enabled is enabled by the rerun. Setup never runs a bot and never enables a bot's schedule, and it ends by naming the next commands. `bots setup --check` reads local state only and prints one line per step, or with `--json` one document whose `next` names `bots setup` until every step settles, and it exits 0 only then. `bots setup --remove` reverses only what setup did, in reverse order, deletes a file only while it still reads as setup wrote it and never touches the state root. A stopped run exits 1 when a step failed and 5 when a step waits for the operator. Without a tty the run prints every pending command and exits 4 with nothing changed, and inside a bot run every form is refused `child-write-refused`. `/doctor:install` names it as its sixth step and `/doctor:bots` runs its check form.

#### Source Files

See [`foundations/first-run-setup.md`](foundations/first-run-setup.md) for the two stages, the step table and the setup record, with full implementation and test file listings.

---

### Capability report

#### Description

Joins each catalog feature's listed tests to a vitest report and a cargo test log and prints one row per feature, where a feature with no passing automated test never reads as a pass.

#### Current Reality

`scripts/capability-report.cjs` reads the "Validation And Tests" table of every feature in the hub catalog and the five mode catalogs, matches each vitest file to a vitest JSON report and each crate test file to a cargo test log, and counts the manual playbook rows apart. A feature passes only when every automated test it lists passed, fails when one failed and otherwise reads not run. It runs no test and exits 1 when a feature failed.

#### Source Files

See [`foundations/capability-report.md`](foundations/capability-report.md) for full implementation and test file listings.

---

### CLI short help and verb aliases

#### Description

Shows the daily verbs first in the CLI's help and keeps every replaced verb name working with one stderr notice.

#### Current Reality

`bots --help` prints about ten daily verbs in under 40 lines, `bots help all` prints every verb, and `bots help <verb>` or `bots <verb> --help` prints one verb's lines. `status`, `activity`, `routines` and `inbox` now point at `bots list`, `activity --explain` and `runs show` at `bots show <bot>`, and `channel setup` at `bots setup channel <channel>`; each old name prints its old output and one stderr line naming the new verb, and none prints under `--json`, `--with` or a scheduled fire. Bare `bots` opens the screen on a terminal and prints `bots list` otherwise. The payload contract is 2, so a screen built for contract 1 is refused.

#### Source Files

See [`foundations/cli-short-help-and-aliases.md`](foundations/cli-short-help-and-aliases.md) for full implementation and test file listings.

---

## 3. HUB ROUTING

### Five-mode hub routing

#### Description

Routes a request to the create, run, schedule, status or cloud mode through the hub router and mode registry, and defers when no mode is named.

#### Current Reality

`hub-router.json` picks one of five modes, a bundle or a defer, and `mode-registry.json` maps it to its packet and command: `/bots:create`, `/bots:run`, `/bots:schedule`, `/bots:status` or `/bots:cloud`. Every signal but `~link chat`, the `link my` channel aliases, `standing grant`, `revoke the grant`, `approve the workflow`, `factory recipe`, `software factory`, `setup factory` and `channel listener` is anchored on the word bot or the bot-only term needs-you, and the cloud signals stay narrow to server job phrases. A bot request that names no mode defers.

#### Source Files

See [`hub-routing/four-mode-hub-routing.md`](hub-routing/four-mode-hub-routing.md) for the five modes, the two stages and defer, with full implementation and test file listings.

---

## 4. TERMINAL SCREEN

### Terminal screen

#### Description

Draws the bots runtime as one terminal screen with a full-page conversation and the bots, health and settings lists in the place of the input, reads the CLI's JSON verbs and answers a needs-you item without leaving the screen.

#### Current Reality

`bots ui` resolves the screen binary at `.skilled/skills/system-skilled-bots/app/target/release/bots-ui` and refuses `ui-unavailable`, `ui-not-built` or `ui-contract-mismatch` before it touches the terminal. At a terminal and outside a bot run, a missing binary is first offered a `cargo build --release --locked` that only a typed `yes` runs. The screen reads the board with `bots list --json`, the shown bot's timeline with `bots show --json`, the chat with `bots chat --transcript --json` and the status, activity, inbox and routines surfaces through `--json`. It keeps the settings the operator changes on screen in `skilled-bots/ui.json` under the user's config folder. The help panel, the permissions page and the page of a question in another repository keep a header line. It carries the brand `BOTS` and what needs the operator at the left, `Questions not read` when the first read of the questions failed, then one flag: `status failed`, the stale label or `listener down: <channels>` in the error colour, and from 60 columns `<n> waiting elsewhere` when other identities hold waits. The right end holds one thing: an answer that did not leave, `Ctrl+X Take back`, `Ctrl+N Next question` or the age of a reading that is a minute old. A conversation draws no header line and no key legend. The bots list stands in the place of the input with `Option+S` or `/bots` and closes with `Esc`, which clears the search else gives the draft back. It lists every bot once in attention order, typing narrows it to the bots whose name or id holds the text, and what acts on a bot stands in the command menu behind `/`. A bot takes one main row with its mark, name, status and age, and news that does not fit wraps whole on the rows under it. No row draws the open bots. Bots stay open in an order that `Ctrl+Left`, `Ctrl+Right` and `Ctrl+W` use, and nothing on the page closes them by mouse. The conversation takes the whole terminal. Its transcript opens on a blank row and the day line, with one timeline of messages, replies, run events and open questions. A blank row and a day line mark each day. An operator turn opens on `❯` on the `#221f1e` band. A plain reply opens on `●`, a needs-you reply on `?`, and a failed reply on `×`. A turn's head row draws empty while only one speaker talks, and names the speaker quiet when a second bot talks. The input grows to 30 percent of the terminal rows, at least five, and stands between two accent rules, with two quiet footer lines under it. From 24 rows on, one blank row stands above the input's upper rule, and one blank row stands above the working line. A run at work draws no transcript row. Its working line at the foot is the only row that says a run works. While a send is out, its sent line carries `sending…` at its right end, or on a row of its own where the text leaves no room. At rest a transcript taller than the window shows its end, with the hidden lines counted in the day divider or the earlier marker above the cut. While a card holds the keys over the talk, a reply taller than the transcript shows from its start with `↓ <n> more lines · /transcript read all` on its last row. `Ctrl+O` opens every folded tool output on the page or folds them all again. A letter typed on the page starts a message. A waiting question of the shown bot opens by itself on a resting page as a screen in the place of the input, with the conversation above it. A card opened with `Ctrl+N`, a click or `Enter` takes keys at once. A card that opened by itself is a guest: it takes no number in its first second without a key, its arrows choose nothing and a letter or a paste goes to the message box, so a sentence and `Enter` never send an answer. The question screen draws one rule above and one below and no box, with who asks as `<bot> asks`, the deadline, the question, the evidence and numbered answers with a description under each. Arrows move the highlight and `Enter` chooses the highlighted row. A number or a click chooses an answer at once. A chosen answer stands marked `❯` with `Enter to send   Esc to change` under it, and a standing permission adds `←/→ to change the end`. Typed own words confirm on the send line on the first `Enter` and send on the second. A No without words sends on the first `Enter`. A No with words reads `No, “<words>”` when confirmed. No single click sends, and a permission never takes typed words as a yes. Only when the screen cannot hold what an answer needs, in a small window or under a very long question, the question takes the whole window. Nothing is sent before the whole question was drawn, and the answer is recorded through `bots answer`. A closed question keeps its rows above the input: `? <bot> asks` with its deadline, the question, and `Ctrl+] brings it back · typing does not answer the question`, and the empty input draws a bare `❯`. Typing never answers the question itself. `Ctrl+P` or `/` opens the command menu. From the list or on the page, it rides in a list under the input, with at most five rows around the picked one. The picked row starts with `→` and draws in the picked weight, and a quiet row beneath reads `(1/<n>)` while more commands match than the list shows. Its filter ranks word-start matches first, then matches inside a word, then the first letters of a name's words. A filter that matches only inside a word or by first letters arms no row until an arrow picks one. On a screen with no composer, or while the bots list is open, the menu docks in its panel with the `Commands` title and its `1 of <n>` count. Entries cover the six verbs, `print`, the health and settings entries, `ask`, `permissions`, `no questions`, `take back`, `run detail`, `expired`, the named conversations, one `answer` per waiting item and the keys of the current context. A verb waits for a second `Enter` on its confirm line. The screen draws in a terminal of at least 24 columns and 8 rows, and below either bound it draws one line naming the exit key and nothing else.

#### Source Files

See [`terminal-screen/terminal-screen.md`](terminal-screen/terminal-screen.md) for the verb, the conversation page and the bots list, the answer path and the size floor, with full implementation and test file listings.

---

## 5. SOFTWARE FACTORY

### Software factory

#### Description

Takes tickets and pull requests of one GitHub repository, runs one bot at a time in a factory clone and publishes what a second program has checked as a pull request.

#### Current Reality

`bots setup factory` writes `bots/factory.json` and the bots, stores the secrets, waits until both are on the base branch, makes the factory clone, asks for the approvals and installs the job. `factory.cjs cycle` finishes old work and starts at most one new run, and `factory.cjs run` repeats it. Tickets come from GitHub issues and ClickUp. A ticket is built only after a person approves its plan, and the fix, review and upkeep rules start the other runs. A factory bot gets no token. The publisher checks the exact tree and pushes it as a GitHub App. `factory.cjs parity <entry> --branch <name>` compares a branch with its Figma design and writes a local page. A full design check starts from a tagged ClickUp task or from `factory.cjs parity <task id>` and repairs in a separate pull request. A check of the coding rules files issues for stale rules, and a person approves a change by label.

#### Source Files

See [`factory/software-factory.md`](factory/software-factory.md) for the steps, the verbs and the limits, with implementation and test file listings.

---

## 6. MODE CATALOGS

Each mode holds the inventory of its own work.

| Mode | Features | What It Lists | Catalog |
|---|---|---|---|
| `skilled-bot-cloud` | 7 | Running a normal task on the server with `bots cloud`: the connection, the job, its commits and the Claude app switch | [skilled-bot-cloud/feature-catalog/feature-catalog.md](../skilled-bot-cloud/feature-catalog/feature-catalog.md) |
| `skilled-bot-creation` | 5 | Writing a bot: the definition contract, the checker that proves it and the recipes that fill it | [skilled-bot-creation/feature-catalog/feature-catalog.md](../skilled-bot-creation/feature-catalog/feature-catalog.md) |
| `skilled-bot-execution` | 23 | Running a bot: the runner, the request queue, questions and answers, chat and channels, memory, skills, apps and the vault | [skilled-bot-execution/feature-catalog/feature-catalog.md](../skilled-bot-execution/feature-catalog/feature-catalog.md) |
| `skilled-bot-scheduling` | 5 | Starting a bot on its own: cron and routines, the launchd and systemd jobs, missed slots and the switches that stop a bot | [skilled-bot-scheduling/feature-catalog/feature-catalog.md](../skilled-bot-scheduling/feature-catalog/feature-catalog.md) |
| `skilled-bot-status` | 5 | Reading what the bots did and need: the list, one bot's timeline, status, inbox, activity and the index behind them | [skilled-bot-status/feature-catalog/feature-catalog.md](../skilled-bot-status/feature-catalog/feature-catalog.md) |
