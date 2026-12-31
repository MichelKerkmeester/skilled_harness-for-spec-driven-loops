---
title: "Watch check"
description: "Runs one reading command against one rule file and starts a bot run only when the reading crosses a threshold for long enough."
trigger_phrases:
  - "watch check"
  - "bots watch check"
  - "watch rule"
  - "threshold precheck"
version: 1.0.0.0
---

# Watch check (bots watch check)

## 1. OVERVIEW

Runs one reading command against one rule file and starts a bot run only when the reading crosses a threshold for long enough.

The verb is a precheck. A bot declares `bots watch check <rule file>` as its `precheck`, and the runner starts it like any other precheck. A quiet check prints `[SILENT]` and the run is refused as `precheck-silent`. A firing check prints one line and the run dispatches.

---

## 2. HOW IT WORKS

### Rule File

The rule file is one JSON object with the keys `id`, `command`, `direction`, `fire_at`, `clear_at`, `lasting_seconds`, `cooling_seconds` and an optional `record`. A missing file exits 4 with `bots: watch-rule-missing`, and an invalid one exits 4 with `bots: watch-rule-invalid` and a reason. No state is written on either refusal. Both durations are whole seconds from 1 to 2592000. `above` needs `clear_at` below `fire_at`, and `below` needs `clear_at` above `fire_at`. Both thresholds are inclusive.

### States And Transitions

One rule keeps one state file at `<state root>/<identity>/watches/<rule id>.json`, mode 0600, written whole through the shared atomic writer. The states are `armed`, `lasting`, `fired` and `cooling`. A firing reading moves `armed` to `lasting`. A firing reading that has lasted `lasting_seconds` moves `lasting` to `fired` and prints `watch <id> fired: <reading>`. The next good check moves `fired` to `cooling` for `cooling_seconds`. After cooling a firing reading starts a new `lasting` period and a clearing reading returns to `armed`. A missing or damaged state file reads as `armed` and is rewritten on the next good check. A changed rule goes on from its stored state. Removing the state file starts the rule over. The transition is one pure function of rule, state, reading and instant.

With `"record": true` a check always stays silent and `armed`, and it stores the newest reading and its observation time. The recipe starts in this mode so an operator can watch real values before any run depends on them. A rule that leaves record mode needs its whole lasting time before it can fire.

### Reading Command

The reading command runs through the same process-group bound the runner gives a precheck, with a 30 second limit. A timeout ends the process group of the command. A command that starts a session of its own is outside that group. A nonzero exit, a timeout, empty output and anything but one finite JSON number are a missing reading. A missing reading leaves the state file bytes and its mtime unchanged. The command may print a secret, so its stderr and error text are discarded. Only the rule id, the state and the parsed number reach a screen, a record or a file.

### Runner Wiring

The main precheck receives exactly two more environment names, `SKILLED_BOTS_STATE_ROOT` and `SKILLED_BOTS_IDENTITY`, with the values the run resolved. A normal run carries no bot child marker, because `bots run` is refused inside a bot child, so the runner's own `bots watch check` is not refused as a child write. A direct call from a bot child carries the markers and is refused with `bots: child-write-refused` and exit 2. A bot without a precheck pays nothing. No lock guards the state file, because the runner holds one bot's lease across its precheck. Two bots can name one rule file, so each bot needs a rule id of its own. A hand-run check beside a scheduled fire can at worst delay or repeat a fire.

---

## 3. SOURCE FILES

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/lib/watch.ts` | Shared | Rule validation, the pure transition, the state read and the one check |
| `.skilled/skills/system-skilled-bots/backend/lib/runner.ts` | Shared | `runPrecheck`, the process-group bound and the two state pins on the main precheck |
| `.skilled/skills/system-skilled-bots/backend/lib/state-root.ts` | Shared | The `watches` folder and the atomic owner-only state writer |
| `.skilled/bin/bots.cjs` | Handler | The `watch check` verb, its output lines and the child refusal |
| `.skilled/skills/system-skilled-bots/assets/recipes/watch-check/` | Recipe | The record-only starter rule and its bot |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/tests/watch.vitest.ts` | Vitest | Rule validation, the transition table, record mode, missing readings that hold a secret, the injected timeout with a grandchild, damaged state and concurrent whole-file writes |
| `.skilled/skills/system-skilled-bots/backend/tests/cli-watch.vitest.ts` | Vitest | The exit codes 0, 2 and 4 proved in own processes. The runner precheck with exactly the two pins, a quiet refusal and a firing dispatch |
| `.skilled/skills/system-skilled-bots/backend/tests/state-root.vitest.ts` | Vitest | The `watches` folder in the identity layout |
| `.skilled/skills/system-skilled-bots/backend/tests/recipe-smoke.vitest.ts` | Vitest | The record-only recipe refuses its run as `precheck-silent` |

---

## 4. SOURCE METADATA

- Group: Runs
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `runs/watch-check.md`

Related references:
- [bot-runner.md](bot-runner.md) - the precheck order this verb plugs into
- [state-layout.md](../../../feature-catalog/foundations/state-layout.md) - the state root and the `watches` folder
