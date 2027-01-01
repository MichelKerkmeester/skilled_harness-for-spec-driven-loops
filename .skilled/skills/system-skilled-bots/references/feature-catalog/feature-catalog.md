---
title: "system-skilled-bots: Feature Catalog"
description: "Current-state inventory of what serves every mode of the bots hub: the shared foundations, the hub routing, the terminal screen and the software factory, with a table that leads to the catalog of each mode."
last_updated: "2026-12-30"
version: 1.0.58.0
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

## Overview

A bot is one `BOT.md` file under a repository's `bots/` folder and runs headless through a deep-loop executor by hand, on a launchd schedule or from a queued request. Every rule lives in the runtime under `backend/lib/`, the operator reaches it through the `bots` CLI at `.skilled/bin/bots.cjs` and the hub routes each request to one of five modes.

| Category | Features | Details |
|---|---|---|
| [Foundations](#foundations) | 5 | [features--foundations.md](features--foundations.md) |
| [Hub routing](#hub-routing) | 1 | [features--foundations.md](features--foundations.md) |
| [Terminal screen](#terminal-screen) | 1 | [features--terminal-screen.md](features--terminal-screen.md) |
| [Software factory](#software-factory) | 1 | [features--software-factory.md](features--software-factory.md) |

---

## Foundations

| Feature | What it does |
|---|---|
| [Repository config and identity](features--foundations.md#repository-config-and-identity) | Reads bots/config.json and resolves the repository identity that keys every label, queue and state folder. |
| [State layout](features--foundations.md#state-layout) | Keeps control files under a user-level state root outside every checkout and run evidence in the Skilled tree's gitignored state folder. |
| [First-run setup](features--foundations.md#first-run-setup) | Takes a repository from nothing to a first bot with one command, with a check form that changes nothing and an undo. |
| [Capability report](features--foundations.md#capability-report) | Joins each catalog feature's listed tests to a vitest report and a cargo test log and prints one row per feature. |
| [CLI short help and verb aliases](features--foundations.md#cli-short-help-and-verb-aliases) | Shows the daily verbs first in the CLI help and keeps every replaced verb name working, with one stderr notice when a person types it. |

---

## Hub routing

| Feature | What it does |
|---|---|
| [Five-mode hub routing](features--foundations.md#five-mode-hub-routing) | Routes a request to the create, run, schedule, status or cloud mode and defers when a bot request names no mode. |

---

## Terminal screen

| Feature | What it does |
|---|---|
| [Terminal screen](features--terminal-screen.md#terminal-screen) | Opens the bots runtime as one interactive terminal screen to watch every bot and answer its questions. |

---

## Software factory

| Feature | What it does |
|---|---|
| [Software factory](features--software-factory.md#software-factory) | Runs one bot at a time on the tickets and pull requests of one GitHub repository and publishes each checked result as a pull request. |

---

## Notes

### Mode catalogs

| Mode | Features | What It Lists | Catalog |
|---|---|---|---|
| `skilled-bot-cloud` | 7 | Running a normal task on the server with `bots cloud`: the connection, the job, its commits and the Claude app switch | [../../skilled-bot-cloud/references/feature-catalog/feature-catalog.md](../../skilled-bot-cloud/references/feature-catalog/feature-catalog.md) |
| `skilled-bot-creation` | 5 | Writing a bot: the definition contract, the checker that proves it and the recipes that fill it | [../../skilled-bot-creation/references/feature-catalog/feature-catalog.md](../../skilled-bot-creation/references/feature-catalog/feature-catalog.md) |
| `skilled-bot-execution` | 23 | Running a bot: the runner, the request queue, questions and answers, chat and channels, memory, skills, apps and the vault | [../../skilled-bot-execution/references/feature-catalog/feature-catalog.md](../../skilled-bot-execution/references/feature-catalog/feature-catalog.md) |
| `skilled-bot-scheduling` | 5 | Starting a bot on its own: cron and routines, the launchd and systemd jobs, missed slots and the switches that stop a bot | [../../skilled-bot-scheduling/references/feature-catalog/feature-catalog.md](../../skilled-bot-scheduling/references/feature-catalog/feature-catalog.md) |
| `skilled-bot-status` | 5 | Reading what the bots did and need: the list, one bot's timeline, status, inbox, activity and the index behind them | [../../skilled-bot-status/references/feature-catalog/feature-catalog.md](../../skilled-bot-status/references/feature-catalog/feature-catalog.md) |
