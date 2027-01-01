---
title: "skilled-bot-creation: Feature Catalog"
description: "Current-state inventory of the skilled-bot-creation mode: writing a bot: the definition contract, the checker that proves it, the recipes that fill it, the acceptance stub and the workflow file."
version: 1.0.6.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "skilled-bot-creation feature catalog"
  - "bot creation features"
  - "bot creation inventory"
---

# skilled-bot-creation: Feature Catalog

## Overview

This mode writes and edits one `BOT.md` file per bot under a repository's `bots/` folder, from the template or a recipe. Authors use it when they create a bot or change an existing one.

| Category | Features | Details |
|---|---|---|
| [Definition](#definition) | 5 | [features.md](features.md) |

---

## Definition

| Feature | What it does |
|---|---|
| [BOT.md definition contract](features.md#botmd-definition-contract) | Defines one bot in a single BOT.md file and refuses every field defect by name instead of throwing. |
| [Definition checker](features.md#definition-checker) | Audits a repository's bots folder read-only and names every failed invariant before anything installs a bot. |
| [Recipe gallery](features.md#recipe-gallery) | Ships ready-made bot recipes that the create route copies into a new bot and fills with your values. |
| [Acceptance stub](features.md#acceptance-stub) | States what one run of a bot should produce, in an optional file that only an operator-named run turns into a run. |
| [Workflow file](features.md#workflow-file) | Declares a chain of bot steps in one YAML file that the drain follows once an operator approves it. |
