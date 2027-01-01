---
title: BOT-217 -- Claude app switch status on off and the full login refusal
description: This scenario validates the Claude app switch for `BOT-217`. It focuses on status and on and off and the refusal with no full Claude login.
version: 1.0.5.0
---

# BOT-217 -- Claude app switch status on off and the full login refusal

This document captures the realistic user-testing contract, current behavior, execution flow, source anchors and metadata for `BOT-217`.

---

## 1. OVERVIEW

`bots cloud app status` prints the switch that lives on the reserved job `app`. `bots cloud app on` writes the switch file `/srv/agents/app-on` on the server. The agents start script then runs the remote control process in that copy while the file exists. `bots cloud app off` removes the switch file. Turning the switch on needs a full Claude login on the server.

### Why This Matters

A token login can run jobs but it cannot hold the app connection. The switch must refuse there instead of pretending to be on. With a full login the account holder gains a way to start work on the server so the operator must see and accept that effect first.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for `BOT-217` and confirm the expected signals without contradictory evidence.

- Objective: Prove status reads the switch and on refuses with no full login and on and off round-trip with a full login.
- Real user request: `Check the Claude app switch on my server and switch it on and then off.`
- Prompt: `Check the Claude app switch on my server and switch it on and then off.`
- Expected execution process: Read status first and stop if the switch is already on. Run on and read status again. Run off and read status last.
- Expected signals: Status prints `app off.` and `process not running.` at the start. With no full login on exits 1 with the not a full login line and status stays off. With a full login on prints the Anthropic note and `app on.` and off restores `app off.`
- Desired user-visible outcome: The operator sees the true switch state and a refused or clean round trip with the switch off at the end.
- Pass/fail: PASS if one login path holds end to end and the switch ends off. FAIL if on succeeds with no full login or the switch ends on.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Check the Claude app switch on my server and switch it on and then off.`

> **Cost and effect.** Status only reads server state over ssh. Off only clears one switch file on the server. On needs a full Claude login in the agents container. A token login is refused. With a full login the first on makes the reserved copy `app` at the current Mac commit with no session. The start script then runs `claude remote-control --name server --spawn session --permission-mode auto` in that copy. It starts the process again 30 seconds after it ends while the switch file exists. With the switch on the conversation runs through the servers of Anthropic and whoever holds the Claude account can start work on this server. Run on only when the operator accepts that effect. The block ends with off so the switch returns to the off state the scenario found. The reserved copy stays on the server by design.

### Commands

Run from the repository root in bash. One block.

```bash
node .skilled/bin/bots.cjs cloud setup --check
echo exit=$?
node .skilled/bin/bots.cjs cloud app status
echo exit=$?
node .skilled/bin/bots.cjs cloud app on
echo exit=$?
node .skilled/bin/bots.cjs cloud app status
echo exit=$?
node .skilled/bin/bots.cjs cloud app off
echo exit=$?
node .skilled/bin/bots.cjs cloud app status
echo exit=$?
```

### Expected

- If the first status prints `app on.` stop here and record SKIP. Leave the switch alone.
- With the switch off the first status prints `app off.` and `process not running.` Exit is 0.
- No full login path: on exits 1. Stderr prints `bots cloud: the Claude login on the server is not a full login. Log in on the server with a full login, then run bots cloud app on again.` The next status still prints `app off.` Off prints `app off.` and exits 0.
- Full login path: on prints `note: with the Claude app switch on, the conversation runs through the servers of Anthropic and whoever holds the Claude account can start work on this server.` and then `app on.` Exit is 0. The next status prints `app on.` and `process running.` and at most ten log lines from the app log. Off prints `app off.` and exits 0. The last status prints `app off.`
- Full login path without the one-time yes to Remote Control: on exits 1, prints the log line with `got no answer` and names the command that asks the question at a terminal. The next status prints `app off.`

### Evidence

Each status output with exit. The on output with exit on stdout and stderr kept apart. The off output with exit. The final status output.

### Pass / Fail

- **Pass**: The refusal path holds with exit 1 and the exact line and the switch stays off. Or on exits 1 without the yes to Remote Control and the switch ends off. Or the full login path holds with the note and `app on.` and `app off.` in order and the switch ends off.
- **Fail**: On succeeds with a token login. The refusal line differs. Status claims on while no process runs after one minute. The switch ends on.
- **Skip**: Only when no settings are stored or when the server or container is down or when the switch is already on at the start or when the operator declines the on effect. Name the blocker.

### Failure Triage

1. On exits 1 with `not a full login` on a server believed to hold a full login: read `claudeAuth` in `backend/scripts/cloud-server.cjs`. Login words with token or api never count as full.
2. On exits 1 with `did not keep running`: run the command it names in a terminal on the server, answer `y` and run on again.
3. Status prints `app on.` with `process not running.` after one minute: read the log tail lines printed by status. Then read the loop in `docker/start-agents.sh`.
4. On printed the note but status stayed off: the switch file or the reserved copy is missing. Status needs a plain switch file and the `app` copy folder. Read `verbApp` in `backend/lib/cloud.ts`.
5. `child-write-refused`: the shell sits inside a bot run. Rerun from a plain terminal outside bot runs.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `cloud-work/claude-app-switch.md` | Canonical per-feature execution contract |
| [Claude app switch](../../references/feature-catalog/features.md#claude-app-switch) | Feature-catalog source for the Claude app switch |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/bin/bots.cjs` | Parses `cloud app` forms and refuses them inside a bot run |
| `.skilled/skills/system-skilled-bots/backend/lib/cloud.ts` | `verbApp` gates on, off and status and prints each line |
| `.skilled/skills/system-skilled-bots/backend/scripts/cloud-server.cjs` | `claudeAuth` and `verbApp` hold the full login rule and the switch file |
| `.skilled/skills/system-skilled-bots/docker/start-agents.sh` | Runs the remote control process while the switch file exists |
| `.skilled/skills/system-skilled-bots/backend/tests/cloud.vitest.ts` | Automated coverage for the app switch |

---

## 5. SOURCE METADATA

- Group: Cloud Work
- Playbook ID: BOT-217
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `cloud-work/claude-app-switch.md`
