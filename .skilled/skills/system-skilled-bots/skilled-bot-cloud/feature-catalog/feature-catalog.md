---
title: "skilled-bot-cloud: Feature Catalog"
description: "Current-state inventory of the skilled-bot-cloud mode: running a normal task on the server with bots cloud: the connection, the job, its commits and the Claude app switch."
trigger_phrases:
  - "skilled-bot-cloud feature catalog"
  - "cloud agent work features"
  - "cloud agent work inventory"
version: 1.0.0.0
---

# skilled-bot-cloud: Feature Catalog

This document is the current feature inventory for running a normal task on the server with `bots cloud`: the connection, the job, its commits and the Claude app switch. Each entry summarizes one shipped capability and links to a per-feature reference that carries its source files and tests. The shared foundations, the hub routing, the terminal screen and the software factory stand in the [hub catalog](../../feature-catalog/feature-catalog.md).

---

## 1. OVERVIEW

A cloud job runs a normal task on the operator's own server and needs no `BOT.md`. The Mac holds the connection settings and sends each command over ssh. The server holds the copy of the repository, the session and the commits until they are fetched here.

---

## 2. CLOUD AGENT WORK

### Cloud agent work

#### Description

Runs a normal Claude Code task on the server in its own `agents` container, follows the job and fetches its commits under `refs/cloud/<job>` for review on the Mac.

#### Current Reality

`bots cloud` starts a task from standard input through a quoted heredoc or with `--file <path>`, lists and shows jobs, sends a follow-up with `tell`, opens a session with `open`, stops it with `stop`, fetches its commits with `fetch` and removes its copy with `remove`. The `agents` service in `docker/compose.yaml` uses the same image as `bots`, keeps its own home and work folder, joins its own bridge network, opens no port and has a 12 GiB memory limit. Its source lives in `backend/lib/cloud.ts` on the Mac and `backend/scripts/cloud-server.cjs` in the container. An agent sees one commit and no older history. It gets the project `.mcp.json` servers only when its copy setup passed and that file is present. It has no GitHub login. `fetch` writes only `refs/cloud/<job>` and changes no branch and no file of the Mac checkout. Landing and pushing happen on the Mac after the commits are read. The Claude app switch is off after setup, opens no port, works on the reserved job `app` and needs a full Claude login.

#### Source Files

See [`cloud/cloud-agent-work.md`](cloud/cloud-agent-work.md) for the container, the verbs, the transfer and the tests, with full implementation and test file listings.

---

### Connection setup

#### Description

Stores the server connection in one owner-only settings file and reports each part of the connection in order with the next step for a missing part.

#### Current Reality

`bots cloud setup --server <user@host>` stores the target in `~/.local/share/bots-cloud/server.json` at mode 0600. `bots cloud setup --check` changes nothing and reports settings and connection and vault and container and both logins in order. A missing Claude login blocks with exit 1. A missing OpenCode Go login warns only.

#### Source Files

See [`cloud/connection-setup.md`](cloud/connection-setup.md) for the settings file and each check part and exit, with full implementation and test file listings.

---

### Fetch and remove

#### Description

Fetches a job's commits under refs/cloud/<job> after a bundle check and removes a job copy only after naming work this Mac does not have.

#### Current Reality

`bots cloud fetch <job>` checks the bundle and writes only `refs/cloud/<job>`. It names each changed path that can act on this Mac. `bots cloud remove <job>` names work this Mac does not have on stderr first. When such work exists, `--yes` is absent and there is no terminal it exits 2 and deletes nothing. The server recomputes a sha256 fingerprint at deletion time and refuses when the job changed.

#### Source Files

See [`cloud/fetch-and-remove.md`](cloud/fetch-and-remove.md) for the bundle check and risky paths and loss naming and fingerprint, with full implementation and test file listings.

---

### Claude app switch

#### Description

Switches the Claude app server on the reserved job app with app on and app off and reports the switch with app status.

#### Current Reality

`bots cloud app status` prints `app on.` or `app off.` plus the process state. `bots cloud app on` needs a full Claude login and writes `/srv/agents/app-on`. The start script then runs the remote control process in the reserved copy `app` and restarts it after it ends, by default 30 seconds later. `bots cloud app off` clears the file and the copy stays.

#### Source Files

See [`cloud/claude-app-switch.md`](cloud/claude-app-switch.md) for the switch file and reserved job and login limits, with full implementation and test file listings.

