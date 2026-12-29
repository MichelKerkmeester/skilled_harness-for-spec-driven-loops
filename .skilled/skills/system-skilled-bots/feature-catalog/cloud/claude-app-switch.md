---
title: Claude app switch
description: Switches the Claude app server on the reserved job app with app on and app off and reports the switch with app status.
trigger_phrases:
  - claude app switch
  - bots cloud app
  - bots cloud app on
  - bots cloud app status
  - reserved job app
version: 1.0.1.0
---

# Claude app switch

## 1. OVERVIEW

Switches the Claude app server on the reserved job app with app on and app off and reports the switch with app status.

The switch is off after setup and opens no port. It works on one reserved job named `app` with a copy like any other job. It needs a full Claude login on the server.

---

## 2. HOW IT WORKS

One plain file holds the switch state at `/srv/agents/app-on` in the agents root. The start script reads that file in its loop. The file counts only when it is a regular file and not a link and the `app` copy folder exists. While it counts the script runs `claude remote-control --name server --spawn session --permission-mode auto` inside the copy. Output lands in `/srv/agents/app.log` with a 10 MiB rotation. When the process ends the script waits 30 seconds by default and starts it again while the file still counts. When the file goes away the script stops the child process group and stays idle.

The Mac verbs read and change that file through the server program. Status prints `app on.` or `app off.` from file presence. It then prints `process running.` or `process not running.` It then prints at most ten tail lines from the app log. On checks the Claude login first. Words with token or api never count as full. A full login shows as a claude.ai or subscription or oauth login or a subscription type or a full login flag. With no full login on exits 1 with `bots cloud: the Claude login on the server is not a full login. Log in on the server with a full login, then run bots cloud app on again.` and writes no switch file. With a full login on makes the reserved copy at the current Mac commit when it is missing and starts no session in it. It marks the project MCP servers of that copy as disabled in the trust entry. It writes the switch file with mode 0600. It then looks at the process once a second. After ten looks in a row that see it running, it prints `note: with the Claude app switch on, the conversation runs through the servers of Anthropic and whoever holds the Claude account can start work on this server.` and then `app on.` When the process ends before that, or never shows in 40 looks, on removes the switch file, prints the last log lines and exits 1 with the command that answers the one-time Remote Control question of Claude Code. Off removes the switch file and prints `app off.` The reserved copy stays after off.

The name `app` stays reserved. A start with `--name app` exits 2 with `bots cloud: app is a reserved job name. Run bots cloud app on to switch the Claude app server on.` Fetch and remove treat `app` like any other job. Remove of `app` also deletes the switch file along with the copy and record and trust entry and bare refs. With the switch on the conversation runs through the servers of Anthropic. Whoever holds the Claude account can start work on this server through that connection.

---

## 3. SOURCE FILES

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/lib/cloud.ts` | Library | The app verbs and the full login gate and each printed line |
| `.skilled/skills/system-skilled-bots/backend/scripts/cloud-server.cjs` | Script | The switch file and login rule and MCP disable for the app copy |
| `.skilled/skills/system-skilled-bots/docker/start-agents.sh` | Script | The remote control loop and restart delay and app log |
| `.skilled/bin/bots.cjs` | CLI | Parses `cloud app` forms and refuses them inside a bot run |
| `.skilled/skills/system-skilled-bots/skilled-bot-cloud/references/cloud-jobs.md` | Reference | The switch section and the reserved job rule |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/tests/cloud.vitest.ts` | Vitest | Refusal with a token login and on and status and off. The switch goes off again when the process ends or never starts |
| `.skilled/skills/system-skilled-bots/backend/tests/docker-agents.vitest.ts` | Vitest | The start script loop with the switch file present and absent |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/cloud-work/claude-app-switch.md` | Manual playbook | BOT-217 runs status and on and off on a live server |

---

## 4. SOURCE METADATA

- Group: Cloud
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `cloud/claude-app-switch.md`

Related references:
- [cloud-agent-work.md](cloud-agent-work.md) - the full cloud surface in one entry
- [connection-setup.md](connection-setup.md) - the settings file and check before any switch
- [fetch-and-remove.md](fetch-and-remove.md) - fetch and remove on the reserved job
- [../../skilled-bot-cloud/references/cloud-jobs.md](../../skilled-bot-cloud/references/cloud-jobs.md) - the switch contract for the cloud mode
