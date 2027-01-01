---
title: "skilled-bot-status: Feature Catalog"
description: "Current-state inventory of the skilled-bot-status mode: reading what the bots did and need: the list, one bot's timeline, status, inbox, activity and the index behind them."
version: 1.0.14.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "skilled-bot-status feature catalog"
  - "bot status features"
  - "bot status inventory"
  - "activity report"
  - "bots activity"
  - "what every bot is doing"
  - "activity groups"
---

# skilled-bot-status: Feature Catalog

## Overview

This mode only reads, drawing on the run records and needs-you items under the state root through one derived index that a rebuild can always restore. Use it to see what every bot did and what needs you.

| Category | Features | Details |
|---|---|---|
| [Status](#status) | 4 | [features.md](features.md) |
| [Activity](#activity) | 1 | [features.md](features.md) |

---

## Status

| Feature | What it does |
|---|---|
| [Status index](features.md#status-index) | Keeps a derived SQLite index of run records and needs-you items that a rebuild can always restore, with retention as a count bound per identity and per bot. |
| [Status and inbox report](features.md#status-and-inbox-report) | Joins the status index, the install records and launchctl print into one report of every installed bot, its listeners and the inbox. |
| [Bot list and timeline](features.md#bot-list-and-timeline) | Shows every bot of this checkout once in its most urgent group, prints one bot's timeline in text or JSON and can follow a run's steps as they land. |
| [Inbox joined read](features.md#inbox-joined-read) | Answers the inbox and several named reads in one process and prints one JSON document with a part per read. |

---

## Activity

| Feature | What it does |
|---|---|
| [Activity report](features.md#activity-report) | Groups what every bot is doing into seven groups with the actor and the run on every row. |

---

## Notes

- The terminal screen `bots ui` serves several modes.
- The shared foundations, the hub routing, the terminal screen and the software factory stand in the [hub catalog](../../../references/feature-catalog/feature-catalog.md).
