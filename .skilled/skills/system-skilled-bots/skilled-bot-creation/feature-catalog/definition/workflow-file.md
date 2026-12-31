---
title: "Workflow file"
description: "Declares a chain of bot steps in one YAML file beside the bot folders, which the checker reads and the drain follows once an operator approves it."
trigger_phrases:
  - "workflow file"
  - "workflow.yaml"
  - "bots workflow approve"
  - "workflow.needs-cycle"
version: 1.0.0.0
---

# Workflow file (bots/<workflow-id>.workflow.yaml)

## 1. OVERVIEW

Declares a chain of bot steps in one YAML file beside the bot folders, which the checker reads and the drain follows once an operator approves it.

A workflow names several bots and the order they run in. The file sits directly in `bots/`, next to the bot folders, and its id is its file name. Writing it starts nothing. The checker reads it with the runtime's own reader, and the drain follows it only after an operator approves its exact bytes.

---

## 2. HOW IT WORKS

### The file

The name is `<workflow-id>.workflow.yaml` with a lowercase id, and the id is the name without the suffix. A `.workflow.yml` name is listed too, so it is refused by name rather than skipped. A link or any file that is not a regular file is refused `file-invalid`. The keys are `what`, the purpose in prose, an optional `start`, which is one event start, and `steps`, a non-empty list.

### The steps

Each step carries `id`, the `bot` it names, the `precheck` that bot's `BOT.md` declares, and `needs`, the ids of the steps it waits for. Ids and bot names follow the bot id grammar. The precheck is written exactly as the bot declares it and left out when the bot declares none. A step id used twice is refused `duplicate-id`. A `needs` entry no step declares is refused `needs-unknown`. A loop in `needs` is refused `needs-cycle`, and the refusal names the loop, such as `one -> two -> one`. An event start with an unknown source is refused `event-source-unknown`. Any other defect reads `file-invalid` with the key that did not read.

### The checker

The checker reads every workflow file after every bot, so a step sees each parsed bot. It prints `PASS: workflow: <file> parses as <id> with <n> step(s)`, then checks each step against the bots. A step naming no parsed bot fails `workflow.step-bot-unknown`. A precheck that differs from the bot's own fails `workflow.step-precheck-mismatch`. When every step matches it prints `PASS: workflow-steps`. It then prints one `workflow-chain` line. A file the drain can follow prints `PASS` with the number of steps the drain follows from the first step under the step cap of 8, once an operator approves the file's sha256. An `INFO` line replaces it when the first step needs another step, or when the file holds more than 8 steps. `bots workflow check` runs the same checker read-only and prints only these lines.

### The chain

A chain run starts only when the drain completes a queued run of the first step's bot, such as one from `bots enqueue`, a commit or an intake event. A `bots run` or a scheduled fire of that bot starts no chain. Once an operator approves the file with `bots workflow approve <workflow-id>`, which stores the file's sha256 under the state root, the drain queues each later step after every step it needs has completed. One chain run starts at most 8 steps and each step at most once. An edit to the file stops the chain until it is approved again, and no bot run can approve one.

---

## 3. SOURCE FILES

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/lib/workflow.ts` | Shared | The workflow file reader, the shape refusals and the cross-file step check |
| `.skilled/skills/system-skilled-bots/backend/lib/chain.ts` | Shared | The chain planner, the step cap of 8 and the approval the drain follows |
| `.skilled/skills/system-skilled-bots/backend/lib/installer.ts` | Shared | `approveWorkflow` stores the file's sha256 under the state root |
| `.skilled/skills/system-skilled-bots/scripts/bot-check.cjs` | Script | Prints the `workflow`, `workflow-steps` and `workflow-chain` lines |
| `.skilled/bin/bots.cjs` | Script | The `workflow check` and `workflow approve` verbs and the bot child refusal |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/tests/workflow.vitest.ts` | Vitest | The file shape, the needs refusals and the `workflow check` verb |
| `.skilled/skills/system-skilled-bots/backend/tests/chain.vitest.ts` | Vitest | The drain following an approved chain under the step cap |
| `.skilled/skills/system-skilled-bots/backend/tests/bot-check.vitest.ts` | Vitest | One defect fixture per `workflow.*` invariant |
| `.skilled/skills/system-skilled-bots/scripts/fixtures/workflow-clean` | Fixture | A clean repository with two bots and one workflow file |
| `.skilled/skills/system-skilled-bots/scripts/fixtures/workflow-needs-cycle` | Fixture | A defect fixture for the cycle refusal |
| `.skilled/skills/system-skilled-bots/skilled-bot-creation/manual-testing-playbook/bot-authoring/workflow-file-check.md` | Manual playbook | BOT-261 A workflow file passes and a cycle is refused |

---

## 4. SOURCE METADATA

- Group: Definition
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `definition/workflow-file.md`

Related references:
- [definition-checker.md](definition-checker.md) - the read-only audit that prints the workflow lines
- [bot-definition-contract.md](bot-definition-contract.md) - the BOT.md each step names
