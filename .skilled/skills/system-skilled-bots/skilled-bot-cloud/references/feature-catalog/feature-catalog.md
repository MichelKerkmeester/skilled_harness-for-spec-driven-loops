---
title: "skilled-bot-cloud: Feature Catalog"
description: "Current-state inventory of the skilled-bot-cloud mode: running a normal task on the server with bots cloud: the connection, the job, its commits and the Claude app switch."
version: 1.1.4.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "skilled-bot-cloud feature catalog"
  - "cloud agent work features"
  - "cloud agent work inventory"
---

# skilled-bot-cloud: Feature Catalog

## Overview

A cloud job runs a normal task on the operator's own server and needs no `BOT.md`. The Mac holds the connection settings and sends each command over ssh while the server holds the copy of the repository, the session and the commits until they are fetched here.

| Category | Features | Details |
|---|---|---|
| [Cloud agent work](#cloud-agent-work) | 7 | [features.md](features.md) |

---

## Cloud agent work

| Feature | What it does |
|---|---|
| [Cloud agent work](features.md#cloud-agent-work) | Runs a normal Claude Code task on the server in its own agents container, follows the job and fetches its commits under refs/cloud/<job> for review on the Mac. |
| [Connection setup](features.md#connection-setup) | Stores the server connection in one owner-only settings file and reports each part of the connection in order with the next step for a missing part. |
| [Fetch and remove](features.md#fetch-and-remove) | Fetches a job's commits under refs/cloud/<job> after a bundle check and removes a job copy only after naming work this Mac does not have. |
| [Claude app switch](features.md#claude-app-switch) | Switches the Claude app server on the reserved job app with app on and app off and reports the switch with app status. |
| [Cloud verbs refused in a bot run](features.md#cloud-verbs-refused-in-a-bot-run) | Refuses every form of bots cloud inside a bot run before the parser, with one stderr line and exit 2. |
| [Project setup script](features.md#project-setup-script) | Runs a project-tracked .bots-cloud-setup.sh in each new job copy before the session and names a failed setup without stopping the job. |
| [Throwaway list](features.md#throwaway-list) | Leaves the ignored files a project lists in .bots-cloud-throwaway out of the loss naming of bots cloud remove. |

---

## Notes

- The shared foundations, the hub routing, the terminal screen and the software factory stand in the [hub catalog](../../../references/feature-catalog/feature-catalog.md).
