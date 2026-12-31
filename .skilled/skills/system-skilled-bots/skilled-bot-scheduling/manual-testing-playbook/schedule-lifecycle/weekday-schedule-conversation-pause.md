---
title: "BOT-297 -- A person asks for a weekday schedule and pauses it"
description: "This scenario validates the schedule conversation for `BOT-297`. It follows a person who asks for a weekday schedule and then pauses it, and proves the end state with one block."
version: 1.0.0.0
---

# BOT-297 -- A person asks for a weekday schedule and pauses it

This document captures the realistic conversation contract, current behavior, execution flow, source anchors and metadata for `BOT-297`.

---

## 1. OVERVIEW

A person asks for a weekday schedule for their bot. The agent previews the fire times, installs the schedule and tells the person it is held. The person then asks to pause the bot. The agent sets the pause switch and tells the person a run is now refused. The block in section 3 replays the agent's commands and proves the end state: a held install, a set pause switch, and a run refused before dispatch.

### Why This Matters

This is the conversation the schedule mode exists for. The person must hear that a first install fires nothing until they enable it. The pause must stop runs even while the schedule stands. Both promises are kept by switches and holds the run cannot reach.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for `BOT-297` and confirm the expected signals without contradictory evidence.

- Objective: Prove the turn-by-turn conversation ends with a held weekday install and a set pause switch, and that a run is refused before dispatch with exit 4.
- Real user request: `Put my bot on a weekday schedule, but do not let it fire yet. Then pause it for now.`
- Prompt: `Put my bot on a weekday schedule, but do not let it fire yet. Then pause it for now.`
- Expected execution process: read the conversation turns, replay the agent's commands in the block, attempt one run to prove the pause, read the switch file and the install record, then remove the world.
- Expected signals: the preview lists five fire times. The install prints `bots: held disabled (first-install); nothing fires until: bots enable pb-weekday` with exit 0. The pause prints `bots: pb-weekday paused` with exit 0. The run prints `bots: pb-weekday refused before dispatch (paused)` with exit 4. The pause switch file exists under the world's state root, and the install record holds `"hold": "first-install"`.
- Desired user-visible outcome: the person hears the fire times, hears that nothing fires until they enable the bot, and hears that the pause stops runs now.
- Pass/fail: PASS if every turn's command exits as expected, the run is refused with the paused cause and exit 4, and the switch file and the held record exist. FAIL if the install fires enabled, the pause is missing, the run dispatches, or a refusal names another cause.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Put my bot on a weekday schedule, but do not let it fire yet. Then pause it for now.`

### Conversation

Turn 1. The person says: `Put my bot on a weekday schedule, but do not let it fire yet.`
The agent runs `bots schedule preview pb-weekday` and reads the five fire times to the person. The agent then runs `bots schedule install pb-weekday`. The install is held. The agent tells the person: the schedule is installed, it is held disabled, and nothing fires until `bots enable pb-weekday`.

Turn 2. The person says: `Pause it for now.`
The agent runs `bots pause pb-weekday`. The agent tells the person: the bot is paused, and a run is now refused before dispatch until `bots resume pb-weekday`.

The block below replays the agent's commands and then attempts one run. The run proves the pause. It is refused before dispatch, so no executor starts and no model is called.

> **Stand-in.** `pbots` loads the shipped intercept with `--require`, so every launchctl, systemctl and loginctl call is answered inside the world and logged. The account home is the world's own. No real scheduler is reached. The stub executor stands first on the path, so even an unrefused run would call no model.

> **Recursion guard.** Run the block from a plain terminal, not from inside an AI runtime session. Inside such a session the run verb is refused, which is a setup Skip, not a product Fail.

### Commands

Run from the repository root in a POSIX shell. One block.

```bash
# 1. Build a throwaway world: a checkout, a home, a state root and a run tree, all under one temp folder.
REPO_ROOT="$(git rev-parse --show-toplevel)"
NODE="$(command -v node)"
BOTS_CLI="$REPO_ROOT/.skilled/bin/bots.cjs"
RT="$REPO_ROOT/.skilled/skills/system-skilled-bots/backend"
INTERCEPT="$RT/tests/fixtures/launchctl-intercept.cjs"
STUB_DIR="$RT/tests/fixtures/stub-executor"
W="$(d="$(mktemp -d)" && cd "$d" && pwd -P)" && test -n "$W" && echo "world: $W" || { echo "mktemp failed, no world made" >&2; exit 1; }
mkdir -p "$W/checkout/bots/pb-weekday" "$W/acct" "$W/state" "$W/skilled/.skilled/skills/.state"
git -C "$W/checkout" init -q && git -C "$W/skilled" init -q
printf '.skilled/skills/.state/*/*\n' > "$W/skilled/.gitignore"
ln -s "$REPO_ROOT/.skilled" "$W/checkout/.skilled"
printf '{"identity": "local/bots-playbook", "stateRoot": "%s"}\n' "$W/state" > "$W/checkout/bots/config.json"
printf -- '---\nid: pb-weekday\ntrigger: {kind: cron, expression: "0 9 * * 1-5"}\nruntime: {kind: cli-codex}\nisolation: shared\ndelivery: local-only\n---\nSummarize the commits merged since the last run.\n' > "$W/checkout/bots/pb-weekday/BOT.md"
# 2. Commit the world and define the helper. The intercept answers every scheduler call inside the world.
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook add -A
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook commit -q --no-verify -m "bot world"
pbots() { HOME="$W/acct" BOTS_TEST_LAUNCHCTL_LOG="$W/calls.jsonl" BOTS_TEST_ACCOUNT_HOME="$W/acct" PATH="$STUB_DIR:$(dirname "$NODE"):/usr/bin:/bin" "$NODE" --require "$INTERCEPT" "$BOTS_CLI" "$@" --repo "$W/checkout" --skilled-tree "$W/skilled"; }
# 3. Turn 1: the agent previews the fire times, then installs the schedule held.
pbots schedule preview pb-weekday; echo "exit=$?"
pbots schedule install pb-weekday; echo "exit=$?"
# 4. Turn 2: the agent pauses the bot.
pbots pause pb-weekday; echo "exit=$?"
# 5. Prove the end state: one run is refused before dispatch, the switch file exists, and the record holds the first-install hold.
pbots run pb-weekday; echo "exit=$?"
find "$W/state" -name 'pb-weekday.paused.json'
find "$W/state" -path '*installs/pb-weekday.json' -exec grep -o '"hold": "[a-z-]*"' {} \;
# Last. Remove the throwaway world.
rm -rf "$W" && unset -f pbots
```

### Expected

- The preview prints `bots: pb-weekday fires weekdays 09:00 (0 9 * * 1-5) in <zone>` and five `  <time>` lines, with `exit=0`.
- The install prints `bots: installed com.skilled.bots.local_2fbots-playbook.pb-weekday.0 at <job file>` and `bots: held disabled (first-install); nothing fires until: bots enable pb-weekday`, with `exit=0`.
- The pause prints `bots: pb-weekday paused` with `exit=0`.
- The run prints `bots: pb-weekday refused before dispatch (paused)` with `exit=4`.
- The find prints the pause switch file under the world's state root, ending in switches/pb-weekday.paused.json.
- The record grep prints `"hold": "first-install"`.

### Evidence

The conversation turns, the preview and install outputs with their exits, the pause output with its exit, the run refusal with its exit, the switch file path, and the record's hold line.

### Pass / Fail

- **Pass**: every command exits as expected, the run is refused with the cause `paused` and exit 4, the switch file exists, and the record holds `first-install`.
- **Fail**: the install reports enabled, the pause output is missing, the run dispatches or is refused with another cause, an exit differs, or the switch file or held record is missing.
- **Skip**: only when node or git is unavailable, or when the block runs inside an AI runtime session that refuses the run verb, naming that blocker.

### Failure Triage

1. The run dispatches while paused: read the switch order in `.skilled/skills/system-skilled-bots/backend/lib/runner.ts`. Pause is read after the lease.
2. The run is refused with another cause: list the switch files under the world's state root and read `.skilled/skills/system-skilled-bots/backend/lib/switches.ts`.
3. The install reports enabled: read the hold step in `.skilled/skills/system-skilled-bots/backend/lib/installer.ts`.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `schedule-lifecycle/weekday-schedule-conversation-pause.md` | Canonical per-feature execution contract |
| [../../feature-catalog/scheduling/launchd-installer.md](../../feature-catalog/scheduling/launchd-installer.md) | Feature-catalog source for the install |
| [../../feature-catalog/operator-loop/stop-switches.md](../../feature-catalog/operator-loop/stop-switches.md) | Feature-catalog source for the pause switch |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/bin/bots.cjs` | The `schedule`, `pause` and `run` verbs |
| `.skilled/skills/system-skilled-bots/backend/lib/installer.ts` | The held first install |
| `.skilled/skills/system-skilled-bots/backend/lib/switches.ts` | The pause switch file |
| `.skilled/skills/system-skilled-bots/backend/lib/runner.ts` | The refusal before dispatch |
| `.skilled/skills/system-skilled-bots/backend/tests/switches.vitest.ts` | Automated coverage of the pause switch |
| `.skilled/skills/system-skilled-bots/backend/tests/fixtures/launchctl-intercept.cjs` | The stand-in that answers every scheduler call |

---

## 5. SOURCE METADATA

- Group: Schedule Lifecycle
- Playbook ID: BOT-297
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `schedule-lifecycle/weekday-schedule-conversation-pause.md`
