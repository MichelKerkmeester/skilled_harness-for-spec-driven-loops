---
title: "Run delivery"
description: "Announces each run's outcome to its declared targets at most once, after the terminal record is written."
trigger_phrases:
  - "run delivery"
  - "bot delivery targets"
  - "bot desktop notice"
  - "delivery at most once"
version: 1.0.7.0
---

# Run delivery

## 1. OVERVIEW

Announces each run's outcome to its declared targets at most once, after the terminal record is written.

An unattended run that fails is silent until someone reads the state root, so every run tells its declared targets what happened. A failed run tells them only on the first failure in a row, because a streak of the same failure is one thing to report, and a local-only bot's first failure lands in the inbox instead. A duplicate notice costs more than a lost one, so a send whose result is uncertain is never retried.

---

## 2. HOW IT WORKS

A bot with `delivery: local-only` sends nothing to a channel and its first failure in a row lands in the inbox as a `failure-notice` item. Otherwise its targets receive the notice. A failed run uses the separate failure targets when the definition names them. A failed run tells its declared targets on the first failure in a row. Later failures of the same streak send nothing except the failure that reaches `fatigueThreshold`, which still sends its stop notice as the runtime disables the bot. A success or `bots enable` starts a new streak. If the first notice failed to send, the next failure sends again. A refusal never counts toward the streak and a classed refusal is never quiet. A refusal that is not a failure (a held lease, a skipped precheck or a disabled bot) tells nobody. A run that parked a question sends a notice for its needs-you item. A target on an unknown channel is recorded `not-attempted` with the evidence `channel-unsupported`.

The shipped channels are `desktop` plus every network channel in `CHANNEL_NAMES` (every entry except `terminal`). `local-only` is a delivery mode that sends nothing, not a channel. Only the desktop channel sends from here, and nothing acknowledges its notice, so it can claim `attempted` and never `delivered`. A chat channel queues its notice on the send queue that `bots channel drain` sends, so a bot can reach a linked chat. A message carries the bot id, run id, outcome, evidence pointers, a kept worktree's path and branch and a parked run's question. It never carries a command line or an environment value, and a body that holds a known secret literal is withheld rather than sent.

A desktop send is claimed before it is made, by creating a claim file exclusively and recording the entry as claimed, so no pass sends the same notice twice. A chat notice is keyed by its run and channel, so one run queues at most one notice per chat channel. An uncertain result is recorded `unknown`. Delivery starts only after the run's terminal record exists and only ever changes the record's delivery entries, so a failed send never changes the run's outcome.

`quietHours` holds a completed-run notice to the declared targets. Its entries stay `queued` and its marker file sits under the identity state root, named by the run id and holding no settings. The first delivery pass at or after the window end sends the notice through the normal claimed path. A pass inside the window holds it again. No periodic job is added. An absent `timeZone` uses the host time zone. A release pass runs at a run end, on a drain pass and on a listener tick. It reads the run record for the bot id and the current `BOT.md` for the windows. A run record that is gone loses its marker. A bot whose `BOT.md` is gone has no window in force, so its notice sends. A `BOT.md` that does not parse keeps its marker.

`repeatWindow` sends the same news once inside its duration. The check uses the bot id, outcome word, exit reason and pull request URL. It excludes the kept-worktree line and the answer text. The notice carries no answer text. A later copy reads `not-attempted` with evidence `repeat-window`. Questions, approvals, failed runs and replies to a person pass both windows. A reply never starts or checks the repeat window.

---

## 3. SOURCE FILES

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/lib/delivery.ts` | Shared | Target resolution, the failure-streak gate, the failure notice, the desktop sender, message build and claimed delivery |
| `.skilled/skills/system-skilled-bots/backend/lib/run-record.ts` | Shared | The delivery states each entry records |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/tests/delivery.vitest.ts` | Vitest | Target resolution, one notice per failure streak and the threshold notice sent to failure targets |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/worktree-and-delivery/fatigue-stop-notice.md` | Manual playbook | A failure at the fatigue threshold still sends a stop notice to the configured target |
| `.skilled/skills/system-skilled-bots/scripts/fixtures/delivery-channel-unknown` | Fixture | A definition with a delivery channel the checker must refuse |

---

## 4. SOURCE METADATA

- Group: Operator loop
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `operator-loop/run-delivery.md`

Related references:
- [needs-you-items.md](needs-you-items.md) - the parked runs whose question a notice carries
- [../../../skilled-bot-scheduling/feature-catalog/operator-loop/stop-switches.md](../../../skilled-bot-scheduling/feature-catalog/operator-loop/stop-switches.md) - disabled runs that send no notice
