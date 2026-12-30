---
title: "Cloud agent work"
description: "Runs a normal Claude Code task on the server in its own agents container, follows the job and fetches its commits under refs/cloud/<job> for review on the Mac."
trigger_phrases:
  - "cloud agent work"
  - "bots cloud"
  - "run this task on the server"
  - "fetch the job from the server"
version: 1.0.2.0
---

# Cloud agent work

## 1. OVERVIEW

Runs a normal Claude Code task on the server in its own `agents` container, follows the job and fetches its commits under `refs/cloud/<job>` for review on the Mac.

A bot is written as a `BOT.md` and repeats on a schedule or an event. The cloud mode runs one ordinary task without a `BOT.md`. The container `agents` uses the same image as `bots`, has its own home and work folder and mounts no bot data. The server has no GitHub login, so landing and pushing happen on the Mac.

---

## 2. HOW IT WORKS

The `agents` service in `docker/compose.yaml` runs from the same image as `bots` under `docker/start-agents.sh`. It joins its own bridge network `agents-net`, opens no port, drops every capability, keeps the call filter and mounts no Docker socket. In the plain form its home and work folder are the named volumes `agents-home` and `agents-work`. In the vault form they are the five folders `agents-home`, `agents-work`, `agents-tmp`, `agents-var-tmp` and `agents-logs` in `docker/compose.vault.yaml`. The memory limit is 12 GiB, set by `mem_limit: 12g` in `docker/compose.yaml`. `docker/check-image.sh` proves the wall between the two containers.

On the Mac, `bots cloud setup [--check] [--server <user@host>] [--key <file>]` stores the ssh target in one owner-only settings file at `~/.local/share/bots-cloud/server.json`. The check reports the settings, the connection, the vault, the container and both logins. A missing OpenCode Go login is a warning and a missing Claude login blocks. The task and follow-up text reach the server on standard input, never as a shell argument.

`backend/lib/cloud.ts` owns the verbs on the Mac and `backend/scripts/cloud-server.cjs` is the program that runs in the container for each call. The Mac sends the program text to `node -e` through `ssh` and `docker exec`, so standard input stays free for the task or the package. The verbs are `setup`, `start`, `list`, `show`, `tell`, `open`, `stop`, `fetch`, `remove` and `app on|off|status`. Every form is refused inside a bot run.

`start` packs the current commit of the Mac as one shallow pack and sends it to the container. The server keeps one bare repository per project under `/srv/agents/repos/<project>.git`, makes one copy per job under `/srv/agents/jobs/<job>/` with no remote and records it under `/srv/agents/records/<job>.json`. Each job copy starts at that one commit and sees no older history. It gets the project MCP servers only when the copy setup passed and `.mcp.json` is present. Every start passes `--strict-mcp-config`. Uncommitted files stay on the Mac. The folder is trusted in `~/.claude.json`, and `claude --bg` starts in the copy with the permission mode `auto` and the background isolation setting that keeps the work in the copy.

`list` reads the job records and `claude agents --json --all`, marks each job with one state and marks work the Mac does not have yet. `show` reads the record, the copy, the session and the last answers from the conversation file. `tell` stops a finished session, resumes the same full session id without flags and refuses a job that still works or asks a question. `open` attaches the session to the operator's terminal. `stop` ends the session and keeps its copy and conversation. A restart of the server stops a running session, and `list` shows the job as stopped. The next `tell` continues it with its conversation.

`fetch` bundles the commits from the job base to its head, streams the bundle to the Mac, verifies it and writes only the git ref `refs/cloud/<job>`. It changes no branch and no file of the Mac checkout. It names the changed instruction files, hooks, settings and package scripts that can act on the Mac. Fetched commits stay untrusted until a person reads them and lands them on the Mac through `sk-git`. A job with no commits says there is nothing to fetch, names uncommitted files on the server and exits 0. A broken transfer writes no ref, and a second try works.

`remove` stops the session and proves it ended, then compares a fingerprint of every ref, stash, worktree and changed or ignored file. Work the Mac does not have is named first and needs a clear yes, or fails closed in an agent shell. It removes the job copy, its trust entry, its record and its bare refs.

The Claude app switch is off after setup and opens no port. The file `/srv/agents/app-on` controls it. While the file exists, `docker/start-agents.sh` runs `claude remote-control --name server --spawn session --permission-mode auto` in the reserved job `app` and starts it again 30 seconds after it ends. The switch needs a full Claude login and a `setup-token` login does not turn it on. With the switch on, the conversation runs through the servers of Anthropic and whoever holds the Claude account can start work on the server.

The `skilled-bot-cloud` mode packet and `/bots:cloud` command carry this work to an AI session. The mnemonic route keywords and aliases are narrow server-job phrases so a bot request still reaches the bot modes. `backend/scripts/server-vault.sh` creates the five agent folders in an existing vault on unlock and starts both services with both compose files. The `agents` container and its folders are removed alone without touching any bot volume.

---

## 3. SOURCE FILES

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/docker/compose.yaml` | Shared | The `agents` service, its plain volumes, its own network and its 12 GiB memory limit |
| `.skilled/skills/system-skilled-bots/docker/compose.vault.yaml` | Shared | The five agent volumes bound to folders in the encrypted vault |
| `.skilled/skills/system-skilled-bots/docker/Dockerfile` | Shared | Copies `start-agents.sh` into the image |
| `.skilled/skills/system-skilled-bots/docker/start-agents.sh` | Script | Creates the work folders and runs the Claude app switch process while its file exists |
| `.skilled/skills/system-skilled-bots/docker/check-image.sh` | Script | Proves the wall between the `agents` and `bots` containers |
| `.skilled/skills/system-skilled-bots/backend/scripts/server-vault.sh` | Script | Creates the five agent folders on unlock and starts both services |
| `.skilled/skills/system-skilled-bots/backend/lib/cloud.ts` | Library | The verbs on the Mac, the settings file, the ssh call and the checked fetch |
| `.skilled/skills/system-skilled-bots/backend/scripts/cloud-server.cjs` | Script | The program each call runs in the container: copies, records, locks and sessions |
| `.skilled/bin/bots.cjs` | CLI | Parses `bots cloud` and refuses it inside a bot run |
| `.skilled/commands/bots/cloud.md` | Handler | The `/bots:cloud` command router |
| `.skilled/skills/system-skilled-bots/skilled-bot-cloud/SKILL.md` | Handler | The cloud mode contract and workflow |
| `.skilled/skills/system-skilled-bots/skilled-bot-cloud/references/cloud-jobs.md` | Reference | The verbs, flags, states and Claude app switch |
| `.skilled/skills/system-skilled-bots/skilled-bot-cloud/references/fetched-commits.md` | Reference | `refs/cloud/<job>`, the untrusted review and landing through `sk-git` |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/tests/cloud.vitest.ts` | Vitest | Every verb with stand-ins for ssh, docker and claude, cut starts, locks and removal |
| `.skilled/skills/system-skilled-bots/backend/tests/docker-agents.vitest.ts` | Vitest | The agents service shape, its mounts, memory and wall, and the start script |
| `.skilled/skills/system-skilled-bots/backend/tests/server-vault.vitest.ts` | Vitest | Vault setup, unlock, the five new folders and both services started together |
| `.skilled/skills/system-skilled-bots/backend/tests/command-assets.vitest.ts` | Vitest | The `/bots:cloud` command assets against the CLI parser |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/hub-routing/cloud-request-routes-to-cloud.md` | Manual playbook | A server task request routes to `skilled-bot-cloud` |

---

## 4. SOURCE METADATA

- Group: Cloud
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `cloud/cloud-agent-work.md`

Related references:
- [../../../feature-catalog/hub-routing/four-mode-hub-routing.md](../../../feature-catalog/hub-routing/four-mode-hub-routing.md) - the five-mode hub routing that reaches this mode
- [../../../docker/README.md](../../../docker/README.md) - the container, its volumes, logins and removal
- [../../../INSTALL-GUIDE.md](../../../INSTALL-GUIDE.md) - setup in section 3.17 and removal in section 7
