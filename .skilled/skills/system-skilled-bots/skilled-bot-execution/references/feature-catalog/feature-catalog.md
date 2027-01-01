---
title: "skilled-bot-execution: Feature Catalog"
description: "Current-state inventory of the skilled-bot-execution mode: running a bot: the runner, the request queue, questions and answers, chat and channels, memory, skills, apps and the vault."
version: 1.0.9.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "skilled-bot-execution feature catalog"
  - "bot execution features"
  - "bot execution inventory"
  - "working place line"
  - "which branch a bot runs on"
  - "bot branch and worktree"
  - "where a bot run works"
  - "per-bot apps"
  - "bots apps key"
  - "filtered utcp config"
  - "bot connector servers"
---

# skilled-bot-execution: Feature Catalog

## Overview

A bot runs headless through a deep-loop executor, with every rule in the runtime under `backend/lib/` and the `bots` CLI at `.skilled/bin/bots.cjs` as its front door. A run starts by hand, on a schedule or from a queued request.

| Category | Features | Details |
|---|---|---|
| [Runs](#runs) | 9 | [features--running-a-bot.md](features--running-a-bot.md), [features--run-control-and-results.md](features--run-control-and-results.md) |
| [Requests](#requests) | 3 | [features--requests-and-skills.md](features--requests-and-skills.md) |
| [Operator loop](#operator-loop) | 5 | [features--needs-you-and-vault.md](features--needs-you-and-vault.md), [features--messages-and-tickets.md](features--messages-and-tickets.md) |
| [Conversations](#conversations) | 2 | [features--conversations-and-memory.md](features--conversations-and-memory.md) |
| [Working place](#working-place) | 1 | [features--run-control-and-results.md](features--run-control-and-results.md) |
| [Memory](#memory) | 1 | [features--conversations-and-memory.md](features--conversations-and-memory.md) |
| [Apps](#apps) | 1 | [features--messages-and-tickets.md](features--messages-and-tickets.md) |
| [Vault](#vault) | 1 | [features--needs-you-and-vault.md](features--needs-you-and-vault.md) |
| [Skills](#skills) | 1 | [features--requests-and-skills.md](features--requests-and-skills.md) |

---

## Runs

| Feature | What it does |
|---|---|
| [Bot runner](features--running-a-bot.md#bot-runner) | Runs one bot once through a fixed order of checks, with exit codes for completed, failed, usage, recursion-guarded, refused and parked runs. |
| [Definition approval](features--running-a-bot.md#definition-approval) | Keeps an unattended run on the `BOT.md` and `bots/config.json` an operator approved, and refuses a run whose files changed since. |
| [Executor posture and secret guard](features--running-a-bot.md#executor-posture-and-secret-guard) | Refuses a run before dispatch when the executor kind cannot honor the declared posture, and when the prompt holds a known secret. |
| [Worktree isolation](features--running-a-bot.md#worktree-isolation) | Gives a worktree bot its own numbered tree outside the checkout and removes it only when clean, at its base commit and without a stash. |
| [Run record and result ledger](features--run-control-and-results.md#run-record-and-result-ledger) | Writes one run record per run under the user-level state root and one result event per dispatched run through the deep-loop append gateway. |
| [Run control and recovery](features--run-control-and-results.md#run-control-and-recovery) | Ends, explains, continues and recovers runs, from provider waits and postchecks to stop, drain lanes, the stall watchdog and the reads that show why. |
| [Run guards](features--running-a-bot.md#run-guards) | Five guards keep a run inside its bounds: the child bar, the stuck judge, the output cap, the retry timeout and the cursor handoff. |
| [Watch check](features--run-control-and-results.md#watch-check) | Runs one reading command against one rule file and starts a bot run only when the reading crosses a threshold for long enough. |
| [Steer a running bot](features--run-control-and-results.md#steer-a-running-bot) | Sends one operator message to a bot run in flight and queues it for the next run when no run takes it live. |

---

## Requests

| Feature | What it does |
|---|---|
| [Request queue](features--requests-and-skills.md#request-queue) | Queues one request file per event under the user-level state root, so a re-sent event is stored once and only one consumer can claim it. |
| [Queue drain](features--requests-and-skills.md#queue-drain) | Claims each queued request once, runs it and routes the outcome to done, retry or quarantine, with bounded retries and named reasons. |
| [Commit-triggered requests](features--requests-and-skills.md#commit-triggered-requests) | Queues one run request per commit for every git-hook bot in an opted-in repository and never runs a bot from the hook. |

---

## Operator loop

| Feature | What it does |
|---|---|
| [Needs-you items](features--needs-you-and-vault.md#needs-you-items) | Parks a run that needs a human decision as an item and holds the bot's later runs until answered or expired. |
| [Needs-you answer](features--needs-you-and-vault.md#needs-you-answer) | Records the operator's answer on a needs-you item and queues one resume request so the parked run continues. |
| [Ticket proposals](features--messages-and-tickets.md#ticket-proposals) | Turns one folder of plain text meeting notes into proposed ClickUp tickets that the operator confirms one by one. |
| [Run delivery](features--messages-and-tickets.md#run-delivery) | Sends each run's outcome to its declared targets at most once, after the run's terminal record is written. |
| [Messaging channels](features--messages-and-tickets.md#messaging-channels) | Lets a roster member answer a bot's needs-you question from any configured network channel or the terminal, with every send queued first. |

---

## Conversations

| Feature | What it does |
|---|---|
| [Bot conversations](features--conversations-and-memory.md#bot-conversations) | Sends each chat message to one bot as one run and keeps the exchange in one append-only conversation file per identity. |
| [Bot identity and session titles](features--conversations-and-memory.md#bot-identity-and-session-titles) | Names each chat by its first message or an operator rename, gives a bot an optional unique alias and reads an optional per-bot AGENTS.md before every run. |

---

## Working place

| Feature | What it does |
|---|---|
| [Working place line](features--run-control-and-results.md#working-place-line) | Names the checkout or worktree a run works in, its branch and its run folder, and records the branch and tree on the run record. |

---

## Memory

| Feature | What it does |
|---|---|
| [Bot memory](features--conversations-and-memory.md#bot-memory) | Lets an operator record a fact once in a shared file every bot reads or a per-bot file only that bot reads, and the write stays with the operator. |

---

## Apps

| Feature | What it does |
|---|---|
| [Per-bot apps](features--messages-and-tickets.md#per-bot-apps) | Lets a bot name the connector servers it may reach and hands each run a config filtered to those names only. |

---

## Vault

| Feature | What it does |
|---|---|
| [Secret vault](features--needs-you-and-vault.md#secret-vault) | Stores a named secret in the OS keychain or a 0600 file, hands it to one bot as an environment key and redacts it from run output. |

---

## Skills

| Feature | What it does |
|---|---|
| [Bot skills](features--requests-and-skills.md#bot-skills) | Carries named skill bodies into a bot's prompt whole, inside one labelled block each, with two byte caps and a digest pin that refuses a changed body. |

---

## Notes

- The shared foundations, the hub routing, the terminal screen and the software factory stand in the [hub catalog](../../../references/feature-catalog/feature-catalog.md).
