---
title: "skilled-bot-creation: Feature Catalog"
description: "Current-state inventory of the skilled-bot-creation mode: writing a bot: the definition contract, the checker that proves it, the recipes that fill it, the acceptance stub and the workflow file."
trigger_phrases:
  - "skilled-bot-creation feature catalog"
  - "bot creation features"
  - "bot creation inventory"
version: 1.0.1.0
---

# skilled-bot-creation: Feature Catalog

This document is the current feature inventory for writing a bot: the definition contract, the checker that proves it, the recipes that fill it, the acceptance stub beside a bot and the workflow file beside the bot folders. Each entry summarizes one shipped capability and links to a per-feature reference that carries its source files and tests. The shared foundations, the hub routing, the terminal screen and the software factory stand in the [hub catalog](../../feature-catalog/feature-catalog.md).

---

## 1. OVERVIEW

A bot is one `BOT.md` file under a repository's `bots/` folder. This mode writes and edits that file from the template or a recipe. It runs no bot and holds no shell, so the checker runs under `/doctor:bots`.

---

## 2. DEFINITION

### BOT.md definition contract

#### Description

Parses one BOT.md into a typed bot definition and returns a named refusal for every field defect instead of throwing.

#### Current Reality

A bot is `bots/<id>/BOT.md` with frontmatter fields for id, trigger, runtime, budget, delivery, isolation, sandbox, precheck and spec folder, plus a non-empty body that becomes the prompt. Triggers are `cron`, `queue`, `git-hook`, `manual` or `event`. Unknown keys are refused, and an undeclared isolation with no repository default is refused as `isolation-undeclared`. The create mode writes from the shipped template or a recipe and hands the check to `/doctor:bots`.

#### Source Files

See [`definition/bot-definition-contract.md`](definition/bot-definition-contract.md) for the field rules, trigger kinds and template, with full implementation and test file listings.

---

### Definition checker

#### Description

Audits a repository's bots/ folder read-only with the runtime's own predicates and names each failed invariant.

#### Current Reality

`bot-check.cjs` reads a repository's `bots/` folder with the runtime's own parser, config reader, identity resolver, posture check, cron translator, label grammar and delivery list, so a bot the runner refuses before dispatch fails here first. It prints one line per finding. It exits 0 when every hard invariant passes, 1 on a failure and 2 when the audit cannot finish. A folder whose name differs from its bot id fails. It also checks the workflow files beside the bot folders. For each workflow it also says how many steps the drain follows once the file is approved, and names a first step that needs another step or a workflow over the step cap of 8. Two advisory findings print as `WARN`, and `--strict` turns them into failures.

#### Source Files

See [`definition/definition-checker.md`](definition/definition-checker.md) for the invariant list, output format and exit codes, with full implementation and test file listings.

---

### Recipe gallery

#### Description

Ships BOT.md recipes that /bots:create copies into a new bot with --recipe.

#### Current Reality

General recipes and software factory recipes ship under `assets/recipes/`, each as a `bot.txt` and a `recipe.json`. A recipe is copied when a bot is created, so no `BOT.md` points at one. The create route prints the recipe's operator commands and runs none. `scripts/recipe-instantiate.cjs --check` fills every recipe with its samples and runs the definition checker on each, and `backend/tests/recipe-gate.vitest.ts` runs that gate in the suite.

#### Source Files

See [`definition/recipe-gallery.md`](definition/recipe-gallery.md) for the recipes, their format and the gate, with full implementation and test file listings.

---

### Acceptance stub

#### Description

States what one run of a bot should produce, in an optional file beside its BOT.md that only an operator-named run reads.

#### Current Reality

`bots/<id>/acceptance.json` sits beside the `BOT.md` and holds a required `expect` with an `outcome` of `completed`, `awaiting-decision` or `refused`, an optional `answerContains` list that only a `completed` outcome may carry, and an optional `prompt` of at most 4,096 bytes. Only `bots run <id> --acceptance` turns a stub into a run, after one COST line and a `--yes` gate. The checker reads each stub and prints `acceptance` or fails `acceptance-invalid` with the cause, and runs nothing. The create mode may write the stub and never runs it.

#### Source Files

See [`definition/acceptance-stub.md`](definition/acceptance-stub.md) for the stub shape, the refusals and the on-request run, with full implementation and test file listings.

---

### Workflow file

#### Description

Declares a chain of bot steps in one YAML file beside the bot folders, which the checker reads and the drain follows once an operator approves it.

#### Current Reality

`bots/<workflow-id>.workflow.yaml` holds `what`, an optional event `start` and `steps`, each naming a bot, the precheck that bot declares and the steps it `needs`. The checker prints `workflow`, `workflow-steps` and `workflow-chain` lines and fails a bad file under `workflow.<reason>`, a cycle in `needs` included. Once an operator approves the file's sha256 with `bots workflow approve`, the drain queues each later step after every step it needs has completed, at most 8 steps per chain run and each once. An edit stops the chain until it is approved again.

#### Source Files

See [`definition/workflow-file.md`](definition/workflow-file.md) for the file shape, the refusals and the chain, with full implementation and test file listings.

