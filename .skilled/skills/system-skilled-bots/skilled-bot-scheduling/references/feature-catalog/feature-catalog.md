---
title: "skilled-bot-scheduling: Feature Catalog"
description: "Current-state inventory of the skilled-bot-scheduling mode: starting a bot on its own: cron and routines, the launchd and systemd jobs, missed slots and the switches that stop a bot."
version: 1.0.6.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "skilled-bot-scheduling feature catalog"
  - "bot scheduling features"
  - "bot scheduling inventory"
  - "stop switches"
  - "pause the bot"
  - "disable a bot"
  - "bots enable"
  - "routine layer"
  - "bots routines"
  - "routine block"
  - "until outcome"
---

# skilled-bot-scheduling: Feature Catalog

## Overview

A schedule stands in the bot's `BOT.md`. This mode turns it into a launchd job on macOS or a systemd timer on Linux, holds a new job disabled until the operator enables it and accounts for each slot that passed.

| Category | Features | Details |
|---|---|---|
| [Scheduling](#scheduling) | 4 | [features--schedules.md](features--schedules.md) |
| [Operator loop](#operator-loop) | 1 | [features--schedules.md](features--schedules.md) |
| [Routines](#routines) | 1 | [features--routines.md](features--routines.md) |

---

## Scheduling

| Feature | What it does |
|---|---|
| [Cron translation](features--schedules.md#cron-translation) | Turns a cron expression into launchd calendar dictionaries that fire exactly as cron would, or refuses it with a named id. |
| [launchd installer](features--schedules.md#launchd-installer) | Installs a bot schedule or a hub service job as a launchd agent or a systemd user unit, held disabled on first install. |
| [Missed-slot accounting](features--schedules.md#missed-slot-accounting) | Names the slot each scheduled fire stands for, classes how late it ran and summarizes missed slots without running them. |
| [Self-undoing update](features--schedules.md#self-undoing-update) | Runs a server update to a proof and puts the old image and checkout back by itself when the watch window ends without the proofs. |

---

## Operator loop

| Feature | What it does |
|---|---|
| [Stop switches](features--schedules.md#stop-switches) | Disables or pauses a bot through switch files under the user-level state root that no run can reach. |

---

## Routines

| Feature | What it does |
|---|---|
| [Routine layer](features--routines.md#routine-layer) | Lets one BOT.md block declare what a bot is for, when it starts, whether it acts or only tells and when it is done. |
