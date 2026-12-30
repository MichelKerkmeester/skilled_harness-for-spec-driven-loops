---
title: Steer a running bot
description: Sends one operator message to a bot run in flight with bots steer and queues it for the next run when the tool takes no live message.
trigger_phrases:
  - 'Steer a running bot'
  - 'bots steer'
  - 'message a bot while it runs'
  - 'steer a live run'
version: 1.0.1.0
---

# Steer a running bot (bots steer)

## 1. OVERVIEW

Sends one operator message to a bot run in flight with `bots steer` and queues it for the next run when the tool takes no live message.

The message lands in a named conversation first. A steer line beside the lease of the picked run then carries the text to the runner. Only one kind of run can take that text while it works. Every other run keeps the message safe by queueing it as a chat request for its next run.

---

## 2. HOW IT WORKS

### The message and the run it picks

`bots steer <bot> --message <text>` takes `--run-id <id>` and `--follow-up` and `--conversation <name>` and `--json`. The text `-` reads from stdin. The run is picked first from the live leases of the bot in this checkout. With no run id named exactly one live run may match. The message is then prepared as a human message. A text that addresses another bot by `@<bot>` is refused with `steer-address-mismatch` and names the bot to steer instead. An accepted message appends one human line to the conversation file. The conversation id defaults to the bot id.

The printed line is `bots: <bot> run <run id> steered: <message id>`. With `--json` it prints one document with `version` and `ok` and `botId` and `runId` and `messageId` and `mode` and `conversationId` and `queuedForNextRun`. The mode is `steer` by default and `followUp` with `--follow-up`.

### Refusals before anything is written

A steer with no live run exits 4 with `bots: no-live-run: <bot> has no run in flight; use bots chat <bot> --message <text> instead`. Several live runs with no run id exit 4 with `bots: <bot> has several runs in flight (<run ids>); name one with --run-id`. Twenty unacknowledged steer lines for one run fill the pending cap. The next steer exits 4 with `steer-queue-full` and sends the operator to a chat send instead. A text that holds a stored secret value is refused `body-secret` and writes nothing. A secret store that cannot be read refuses the steer the same way. An empty text is a usage exit 2 with `steer needs a message`. A steer inside a bot run exits 2 with `bots: child-write-refused`.

### Live delivery

Only a `cli-pi` run that shows its steps can take a steer live. The run must also use a read-only sandbox and run on the host path with no sandbox wrapper. The dispatch then rewrites the print command to the Pi RPC form and holds stdin open. A forwarded line goes to the child as one RPC command whose id is the message id. The text `steer` lands before the next model call and the text `followUp` goes as the Pi `follow_up` command. A text that starts with `/` is never forwarded live because Pi would read it as a command.

A delivery is credited only when the response to that command id has no refusal and a user start with the same text follows the opening prompt start. The settled line closes stdin. One last poll at that line can still forward a late line. It counts only when its user start was seen before the settled line.

### What the run records

One JSON line per steer sits beside the lease in a file named from the lease path with `.steer.jsonl`. It holds `runId` and `messageId` and `mode` and `text` and `conversationId` and `at`. Acknowledgments sit beside it in the matching `.steer-ack.jsonl` file. A delivered steer gets an ack with state `delivered`. A refused steer gets an ack with state `refused` and a reason such as `body-secret` or `steer-fallback-failed`. The ack never holds the message text.

A run with no steer channel open reads its steer lines on every control tick and forwards none of them. The lines stay unacknowledged. When the run ends the runner sweeps them from the start of the steer file and queues one chat request per message. The request carries the message id as its event id and the key `chat:<message id>` so a repeat sweep queues nothing new. The run writes one observability event named `steer-fallback` with status `queued` and the request id or with status `refused` and the words `Send the message again with bots chat`. A run that ends between the pick and the steer line gets the same queued fallback from the verb itself and prints `ended before the steer landed` with exit 0.

---

## 3. SOURCE FILES

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/bin/bots.cjs` | CLI | Parses the steer flags and runs `steerVerb` and its refusals |
| `.skilled/skills/system-skilled-bots/backend/lib/run-control.ts` | Library | `selectSteerRun` picks one live run and `appendSteerRequest` writes one line beside its lease |
| `.skilled/skills/system-skilled-bots/backend/lib/runner.ts` | Library | Polls steer lines on each control tick and sweeps undelivered lines into queued chat requests |
| `.skilled/skills/system-skilled-bots/backend/lib/dispatch.ts` | Library | Forwards a steer line to a Pi run over RPC stdin and credits a delivery after its user start |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/tests/cli-steer.vitest.ts` | Vitest | The CLI cases for an accepted steer and the refusals that write nothing |
| `.skilled/skills/system-skilled-bots/backend/tests/steer.vitest.ts` | Vitest | Pi stand-in delivery and the fallback queue for a steer no run took in |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/run-control/steer-a-running-bot.md` | Manual playbook | BOT-218 a steer lands beside a live stub run and both texts queue for the next run |

---

## 4. SOURCE METADATA

- Group: Runs
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `runs/steer-a-running-bot.md`

Related references:
- [run-control-and-recovery.md](run-control-and-recovery.md) - the stop verb and the other reads that explain a run
- [bot-runner.md](bot-runner.md) - the run path that reads steer lines on its control timer
