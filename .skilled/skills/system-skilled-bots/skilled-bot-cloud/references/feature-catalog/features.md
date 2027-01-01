---
title: "skilled-bot-cloud: Cloud agent work"
description: "Feature catalog for the cloud agent work category of the skilled-bot-cloud skill."
version: 1.0.6.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "cloud agent work"
  - "bots cloud"
  - "run this task on the server"
  - "fetch the job from the server"
  - "connection setup"
  - "bots cloud setup"
  - "bots cloud setup --check"
  - "stored server settings"
  - "fetch and remove"
  - "bots cloud fetch"
  - "bots cloud remove"
  - "refs/cloud"
  - "claude app switch"
  - "bots cloud app"
  - "bots cloud app on"
  - "bots cloud app status"
  - "reserved job app"
  - "Cloud verbs refused in a bot run"
  - "bots cloud inside a bot run"
  - "child-write-refused cloud"
  - "cloud verb refused in a bot run"
  - "Project setup script"
  - "bots cloud setup script"
  - ".bots-cloud-setup.sh"
  - "setup of the copy failed"
  - "Throwaway list"
  - "bots cloud throwaway"
  - ".bots-cloud-throwaway"
  - "remove loss naming throwaway"
---

# skilled-bot-cloud: Cloud agent work

[All features](feature-catalog.md) · [Cloud agent work](#cloud-agent-work) · [Connection setup](#connection-setup) · [Fetch and remove](#fetch-and-remove) · [Claude app switch](#claude-app-switch) · [Cloud verbs refused in a bot run](#cloud-verbs-refused-in-a-bot-run) · [Project setup script](#project-setup-script) · [Throwaway list](#throwaway-list)

---

## Cloud agent work

A bot is written as a `BOT.md` and repeats on a schedule or an event. This mode runs one ordinary Claude Code task without a `BOT.md` on your own server. You follow the job from this Mac and fetch its commits back for review.

### How it works

#### The container

- The `agents` service in `docker/compose.yaml` runs from the same image as `bots` under `docker/start-agents.sh`.
- It has its own home and work folder and mounts no bot data.
- It joins its own bridge network `agents-net`, opens no port, drops every capability, keeps the call filter and mounts no Docker socket.
- In the plain form its home and work folder are the named volumes `agents-home` and `agents-work`.
- In the vault form they are the five folders `agents-home`, `agents-work`, `agents-tmp`, `agents-var-tmp` and `agents-logs` in `docker/compose.vault.yaml`.
- The memory limit is 12 GiB, set by `mem_limit: 12g` in `docker/compose.yaml`.
- `docker/check-image.sh` proves the wall between the two containers.

#### The connection on the Mac

- On the Mac, `bots cloud setup [--check] [--server <user@host>] [--key <file>]` stores the ssh target in one owner-only settings file at `~/.local/share/bots-cloud/server.json`.
- The check reports the settings, the connection, the vault, the container and both logins. A missing OpenCode Go login is a warning and a missing Claude login blocks.
- The task and follow-up text reach the server on standard input, never as a shell argument. `start` reads the task through a quoted heredoc or with `--file <path>`.

#### The verbs

- `backend/lib/cloud.ts` owns the verbs on the Mac and `backend/scripts/cloud-server.cjs` is the program that runs in the container for each call.
- The Mac sends the program text to `node -e` through `ssh` and `docker exec`, so standard input stays free for the task or the package.
- The verbs are `setup`, `start`, `list`, `show`, `tell`, `open`, `stop`, `fetch`, `remove` and `app on|off|status`.

#### The job copy

- `start` packs the current commit of the Mac as one shallow pack and sends it to the container.
- The server keeps one bare repository per project under `/srv/agents/repos/<project>.git`, makes one copy per job under `/srv/agents/jobs/<job>/` with no remote and records it under `/srv/agents/records/<job>.json`.
- Each job copy starts at that one commit and sees no older history.
- It gets the project MCP servers only when the copy setup passed and `.mcp.json` is present. Every start passes `--strict-mcp-config`.
- The folder is trusted in `~/.claude.json` and `claude --bg` starts in the copy with the permission mode `auto` and the background isolation setting that keeps the work in the copy.

#### Following a job

- `list` reads the job records and `claude agents --json --all`, marks each job with one state and marks work the Mac does not have yet.
- `show` reads the record, the copy, the session and the last answers from the conversation file.
- `tell` stops a finished session, resumes the same full session id without flags and refuses a job that still works or asks a question.
- `open` attaches the session to the operator's terminal.
- `stop` ends the session and keeps its copy and conversation.
- A restart of the server stops a running session and `list` shows the job as stopped. The next `tell` continues it with its conversation.

#### Fetch

- `fetch` bundles the commits from the job base to its head, streams the bundle to the Mac, verifies it and writes only the git ref `refs/cloud/<job>`.
- It names the changed instruction files, hooks, settings and package scripts that can act on the Mac.
- A job with no commits says there is nothing to fetch, names uncommitted files on the server and exits 0.
- A broken transfer writes no ref and a second try works.

#### Remove

- `remove` stops the session and proves it ended, then compares a fingerprint of every ref, stash, worktree and changed or ignored file.
- Work the Mac does not have is named first and needs a clear yes or fails closed in an agent shell.
- It removes the job copy, its trust entry, its record and its bare refs.

#### The app switch

- The Claude app switch is off after setup and opens no port. The file `/srv/agents/app-on` controls it.
- While the file exists, `docker/start-agents.sh` runs `claude remote-control --name server --spawn session --permission-mode auto` in the reserved job `app` and starts it again 30 seconds after it ends.
- The switch needs a full Claude login and a `setup-token` login does not turn it on.
- With the switch on, the conversation runs through the servers of Anthropic and whoever holds the Claude account can start work on the server.

#### Routing and the vault

- The `skilled-bot-cloud` mode packet and `/bots:cloud` command carry this work to an AI session.
- The mnemonic route keywords and aliases are narrow server-job phrases so a bot request still reaches the bot modes.
- `backend/scripts/server-vault.sh` creates the five agent folders in an existing vault on unlock and starts both services with both compose files.
- The `agents` container and its folders are removed alone without touching any bot volume.

### Limits

- Every form is refused inside a bot run.
- Uncommitted files stay on the Mac.
- The server has no GitHub login, so landing and pushing happen on the Mac.
- Fetch changes no branch and no file of the Mac checkout.
- Fetched commits stay untrusted until a person reads them and lands them on the Mac through `sk-git`.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/docker/compose.yaml` | Config | The `agents` service, its plain volumes, its own network and its 12 GiB memory limit |
| `.skilled/skills/system-skilled-bots/docker/compose.vault.yaml` | Config | The five agent volumes bound to folders in the encrypted vault |
| `.skilled/skills/system-skilled-bots/docker/Dockerfile` | Code | Copies `start-agents.sh` into the image |
| `.skilled/skills/system-skilled-bots/docker/start-agents.sh` | Code | Creates the work folders and runs the Claude app switch process while its file exists |
| `.skilled/skills/system-skilled-bots/docker/check-image.sh` | Code | Proves the wall between the `agents` and `bots` containers |
| `.skilled/skills/system-skilled-bots/backend/scripts/server-vault.sh` | Code | Creates the five agent folders on unlock and starts both services |
| `.skilled/skills/system-skilled-bots/backend/lib/cloud.ts` | Code | The verbs on the Mac, the settings file, the ssh call and the checked fetch |
| `.skilled/skills/system-skilled-bots/backend/scripts/cloud-server.cjs` | Code | The program each call runs in the container: copies, records, locks and sessions |
| `.skilled/bin/bots.cjs` | Code | Parses `bots cloud` and refuses it inside a bot run |
| `.skilled/commands/bots/cloud.md` | Document | The `/bots:cloud` command router |
| `.skilled/skills/system-skilled-bots/skilled-bot-cloud/SKILL.md` | Document | The cloud mode contract and workflow |
| `.skilled/skills/system-skilled-bots/skilled-bot-cloud/references/cloud-jobs.md` | Document | The verbs, flags, states and Claude app switch |
| `.skilled/skills/system-skilled-bots/skilled-bot-cloud/references/fetched-commits.md` | Document | `refs/cloud/<job>`, the untrusted review and landing through `sk-git` |
| `.skilled/skills/system-skilled-bots/backend/tests/cloud.vitest.ts` | Test | Every verb with stand-ins for ssh, docker and claude, cut starts, locks and removal |
| `.skilled/skills/system-skilled-bots/backend/tests/docker-agents.vitest.ts` | Test | The agents service shape, its mounts, memory and wall, and the start script |
| `.skilled/skills/system-skilled-bots/backend/tests/server-vault.vitest.ts` | Test | Vault setup, unlock, the five new folders and both services started together |
| `.skilled/skills/system-skilled-bots/backend/tests/command-assets.vitest.ts` | Test | The `/bots:cloud` command assets against the CLI parser |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/hub-routing/cloud-request-routes-to-cloud.md` | Playbook | A server task request routes to `skilled-bot-cloud` |
| `.skilled/skills/system-skilled-bots/skilled-bot-cloud/manual-testing-playbook/cloud-work/whole-job-path-on-stand-ins.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/skilled-bot-cloud/manual-testing-playbook/cloud-work/stop-keeps-the-copy.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/skilled-bot-cloud/manual-testing-playbook/cloud-work/start-and-follow-a-job.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/skilled-bot-cloud/manual-testing-playbook/cloud-work/open-and-leave-a-job.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/skilled-bot-cloud/manual-testing-playbook/cloud-work/follow-up-to-working-job-refused.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/skilled-bot-cloud/manual-testing-playbook/cloud-work/follow-up-to-a-finished-job.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/skilled-bot-cloud/manual-testing-playbook/cloud-work/conversation-hands-task-to-server.md` | Playbook | Scenario that names this feature |

### Related

- [Five-mode hub routing](../../../references/feature-catalog/features--foundations.md#five-mode-hub-routing) - the routing that reaches this mode
- [Container volumes, logins and removal](../../../docker/README.md)
- [Install guide](../../../INSTALL-GUIDE.md) - setup in section 3.17 and removal in section 7

---

## Connection setup

Use this to point this Mac at your server and to prove the connection works. The setup stores the target in one settings file and the check reports each part in order.

**Example:**

```bash
bots cloud setup --server user@host
bots cloud setup --check
```

### How it works

#### The settings file

- The settings file sits at `~/.local/share/bots-cloud/server.json` under the Mac home. Its folder holds mode 0700 and the file holds mode 0600.
- The file holds the target word and the key path or null.
- The ssh target and the optional key file live in that one file on this Mac. They never stand in a tracked file.
- Setup stores the file only with `bots cloud setup --server <user@host>` and without `--check` and with a key file that exists when `--key` is given.

#### The check

The check reads parts in a fixed order and prints one line per part.

1. Settings first. `ok settings: <target>` means a stored target stands ready. With no stored server it prints `missing settings: no server is stored. Run bots cloud setup --server user@host.` and exits 1.
2. Connection next. `ok connection: <target>` means the server answered. When ssh cannot reach it the line is `missing connection: could not reach <target>. Check the address and that the server is up, then run bots cloud setup --check again.` and the exit is 1.
3. Vault and container next. `ok vault: open` means the encrypted folder stands mounted. `ok container: agents is running` means the agents container runs.
4. Logins come last. `ok Claude login: present` means a Claude login exists in the agents container. `ok OpenCode Go login: present` means an OpenCode Go login exists.

- When the container is down the line is `missing container: the connection works but the agents container does not run. Start the agents container on the server, then run bots cloud setup --check again.` and the exit is 1.
- When the folder is locked the line ends with `the encrypted folder on the server is locked. Run mac-unlock.sh unlock, then run this command again.` instead.
- When the server answered but the check could not finish the line is `missing container: the server answered but the check could not finish. <server line>`.
- `missing Claude login: log in on the server in the agents container, then run bots cloud setup --check again.` blocks the check and the exit is 1.
- `warning OpenCode Go login: not found on the server. It is optional. Log in on the server if sessions should use it.` warns only and the exit stays 0 when every other part passes.
- Every job verb needs the stored settings. With none stored it exits 2 with `bots cloud: no server is stored. Run bots cloud setup --server user@host first.` With unreadable stored settings it exits 2 with `bots cloud: the stored server settings cannot be read. Run bots cloud setup --server user@host again.`

### Limits

- The check changes nothing and names the first missing part in order.
- A bad server word exits 2 on stderr with `bots cloud setup --server takes a user and host like user@host. Run bots cloud setup --server user@host.`
- A missing key file does not store and the check prints `missing settings: that key file does not exist. Point --key at the private key file.`
- A file that cannot be written prints `missing settings: the settings file could not be written at <path>. Check the folder permissions, then run the setup again.` and exits 1.
- The check reads only whether each login exists. It never reads or prints a login or a token.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/lib/cloud.ts` | Code | The settings file and the setup check in order |
| `.skilled/skills/system-skilled-bots/backend/scripts/cloud-server.cjs` | Code | The check verb and the login answers from the container |
| `.skilled/bin/bots.cjs` | Code | Parses `cloud setup` flags and refuses them inside a bot run |
| `.skilled/skills/system-skilled-bots/skilled-bot-cloud/references/cloud-jobs.md` | Document | The setup row with flags and order |
| `.skilled/skills/system-skilled-bots/backend/tests/cloud.vitest.ts` | Test | Settings storage and modes and each check part and exit |
| `.skilled/skills/system-skilled-bots/skilled-bot-cloud/manual-testing-playbook/cloud-work/setup-check-names-each-part.md` | Playbook | BOT-210 names each check part on a live connection |

### Related

- [Cloud agent work](#cloud-agent-work) - the full cloud surface in one entry
- [Fetch and remove](#fetch-and-remove) - fetch and removal after the connection works
- [Claude app switch](#claude-app-switch) - the app switch on the same connection
- [Cloud jobs reference](../cloud-jobs.md) - verbs and states for the cloud mode

---

## Fetch and remove

Use this to pull a job's commits back to this Mac and to delete the job copy on the server when you are done. Fetch writes one git ref and remove names any work this Mac does not have before it deletes.

### How it works

#### Fetch

- `bots cloud fetch <job>` first reads job facts from the server. The facts hold the base commit and the tip commit and uncommitted files and other branches with commits outside the job head.
- When the tip matches the base or a commit is missing it prints `nothing to fetch for <job>.` and exits 0.
- Uncommitted files then print as `uncommitted files on the server: <paths>`. Each other branch prints `other branch <branch> in the server copy has commits that are not in this job.`
- With new commits the server packs base to head into one bundle. The bundle streams into a temp file on this Mac and the folder is deleted after the call.
- A bundle past the size limit exits 1 with `the package from <job> is <bytes> bytes and over the <limit> byte limit. Nothing was written.`
- The Mac runs a bundle verify and reads the bundle heads and requires the tip among them. It then unbundles into objects only and writes the one ref with an update-ref call.
- A failed check exits 1 with `the package from <job> did not check out. Nothing was written. Run bots cloud fetch <job> again.` and writes no ref so a second try can work.
- Success prints `fetched <job> to refs/cloud/<job> (<count> commits).` and `git diff --name-only <base>..refs/cloud/<job>` and `<n> changed files in all.`

#### Risky changed paths

- Risky changed paths print one warning each. The line is `warning: <file> can act on this Mac. Read it before you land these commits.`
- Folder names match without case. Risky folders are `.claude` and `.codex` and `.opencode` and `.pi` and `.vibe` and `.githooks`.
- Risky folders also include `.github` and `hooks` and `.husky` and `.cursor` and `.vscode` and `.devcontainer`.
- Risky base names are `agents.md` and `claude.md` and `.mcp.json` and `package.json`.
- Risky base names also include `claude.local.md` and `agents.override.md` and `bot.md`.
- Any path under a risky folder counts as risky.

#### Remove

- `bots cloud remove <job>` reads facts from the server before it deletes. The facts hold every ref and stash and linked worktree and head and dirty file and ignored entry. Their canonical form hashes to one fingerprint with sha256.
- The Mac compares each ref tip and stash and worktree head with its local objects. Missing work prints on stderr under `removing <job> would lose work this Mac does not have:` as `lost <label>` lines.
- Labels name a branch or tag or ref at a short commit. Labels also name a detached commit and a stash and a linked worktree and an uncommitted file and an ignored file and an ignored folder with a file count.
- Past twenty items the last line is `lost and <n> more`.
- Files the copy setup made and files under a throwaway list the project tracks do not count as loss.
- With loss and without `--yes` it asks `Type yes to remove <job> anyway: ` only on a terminal. With no terminal or with an answer other than yes it exits 2 with `bots cloud: nothing was removed. Run bots cloud remove <job> --yes to remove it anyway.` and removes nothing.
- With a yes the server stops the session and proves it ended and recomputes the fingerprint. A changed job exits 2 with `bots cloud: the job changed on the server. Nothing was removed. Run bots cloud list and try again.`
- A matching fingerprint deletes the session entries and the job copy and its trust entry and its record and the bare refs for the job. Success prints `removed <job>.` and exits 0.

### Limits

- Fetch changes no branch and no file on this Mac.
- Remove names any loss first and deletes only after a typed yes or `--yes`.
- Fetched commits stay untrusted until a person reads them.
- Landing stays a separate human choice on this Mac through `sk-git`. The cloud mode never merges and never lands and never pushes fetched commits.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/lib/cloud.ts` | Code | The fetch check and ref write and the remove naming |
| `.skilled/skills/system-skilled-bots/backend/scripts/cloud-server.cjs` | Code | Fetch facts and bundle pack and removal fingerprint and delete |
| `.skilled/bin/bots.cjs` | Code | Parses `cloud fetch` and `cloud remove` and refuses them inside a bot run |
| `.skilled/skills/system-skilled-bots/skilled-bot-cloud/references/fetched-commits.md` | Document | The ref and the untrusted review and landing path |
| `.skilled/skills/system-skilled-bots/skilled-bot-cloud/references/cloud-jobs.md` | Document | The fetch and remove contract |
| `.skilled/skills/system-skilled-bots/backend/tests/cloud.vitest.ts` | Test | Ref limits and cut packages and loss naming and fingerprint races |
| `.skilled/skills/system-skilled-bots/skilled-bot-cloud/manual-testing-playbook/cloud-work/fetch-writes-only-its-ref.md` | Playbook | BOT-215 proves the ref limit and the empty fetch |
| `.skilled/skills/system-skilled-bots/skilled-bot-cloud/manual-testing-playbook/cloud-work/remove-names-unfetched-work.md` | Playbook | BOT-216 proves naming first and the closed refusal |
| `.skilled/skills/system-skilled-bots/skilled-bot-cloud/manual-testing-playbook/cloud-work/package-over-byte-limit.md` | Playbook | Scenario that names this feature |

### Related

- [Cloud agent work](#cloud-agent-work) - the full cloud surface in one entry
- [Connection setup](#connection-setup) - the settings file and check before any fetch
- [Claude app switch](#claude-app-switch) - the reserved app job on the same verbs
- [Fetched commits review](../fetched-commits.md) - review and landing for fetched commits

---

## Claude app switch

Use this to drive the Claude app on your server from this Mac. The switch runs on one reserved job and needs a full Claude login on the server.

**Example:**

```bash
bots cloud app status
bots cloud app on
bots cloud app off
```

### How it works

#### The switch file

- One plain file holds the switch state at `/srv/agents/app-on` in the agents root. The start script reads that file in its loop.
- The file counts only when it is a regular file and not a link and the `app` copy folder exists.
- While it counts the script runs `claude remote-control --name server --spawn session --permission-mode auto` inside the copy.
- Output lands in `/srv/agents/app.log` with a 10 MiB rotation.
- When the process ends the script waits 30 seconds by default and starts it again while the file still counts.
- When the file goes away the script stops the child process group and stays idle.

#### The Mac verbs

- The Mac verbs read and change that file through the server program.
- Status prints `app on.` or `app off.` from file presence. It then prints `process running.` or `process not running.` It then prints at most ten tail lines from the app log.
- On checks the Claude login first. Words with token or api never count as full. A full login shows as a claude.ai or subscription or oauth login or a subscription type or a full login flag.
- With no full login on exits 1 with `bots cloud: the Claude login on the server is not a full login. Log in on the server with a full login, then run bots cloud app on again.` and writes no switch file.
- With a full login on makes the reserved copy at the current Mac commit when it is missing and starts no session in it. It marks the project MCP servers of that copy as disabled in the trust entry. It writes the switch file with mode 0600.
- It then looks at the process once a second. After ten looks in a row that see it running, it prints `note: with the Claude app switch on, the conversation runs through the servers of Anthropic and whoever holds the Claude account can start work on this server.` and then `app on.`
- When the process ends before that or never shows in 40 looks, on removes the switch file, prints the last log lines and exits 1 with the command that answers the one-time Remote Control question of Claude Code.
- Off removes the switch file and prints `app off.` The reserved copy stays after off.

#### The reserved name

- The name `app` stays reserved. A start with `--name app` exits 2 with `bots cloud: app is a reserved job name. Run bots cloud app on to switch the Claude app server on.`
- Fetch and remove treat `app` like any other job. Remove of `app` also deletes the switch file along with the copy and record and trust entry and bare refs.

### Limits

- The switch is off after setup and opens no port.
- It works on one reserved job named `app` with a copy like any other job. It needs a full Claude login on the server.
- With the switch on the conversation runs through the servers of Anthropic. Whoever holds the Claude account can start work on this server through that connection.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/lib/cloud.ts` | Code | The app verbs and the full login gate and each printed line |
| `.skilled/skills/system-skilled-bots/backend/scripts/cloud-server.cjs` | Code | The switch file and login rule and MCP disable for the app copy |
| `.skilled/skills/system-skilled-bots/docker/start-agents.sh` | Code | The remote control loop and restart delay and app log |
| `.skilled/bin/bots.cjs` | Code | Parses `cloud app` forms and refuses them inside a bot run |
| `.skilled/skills/system-skilled-bots/skilled-bot-cloud/references/cloud-jobs.md` | Document | The switch section and the reserved job rule |
| `.skilled/skills/system-skilled-bots/backend/tests/cloud.vitest.ts` | Test | Refusal with a token login and on and status and off. The switch goes off again when the process ends or never starts |
| `.skilled/skills/system-skilled-bots/backend/tests/docker-agents.vitest.ts` | Test | The start script loop with the switch file present and absent |
| `.skilled/skills/system-skilled-bots/skilled-bot-cloud/manual-testing-playbook/cloud-work/claude-app-switch.md` | Playbook | BOT-217 runs status and on and off on a live server |
| `.skilled/skills/system-skilled-bots/skilled-bot-cloud/manual-testing-playbook/cloud-work/app-switch-without-full-login.md` | Playbook | Scenario that names this feature |

### Related

- [Cloud agent work](#cloud-agent-work) - the full cloud surface in one entry
- [Connection setup](#connection-setup) - the settings file and check before any switch
- [Fetch and remove](#fetch-and-remove) - fetch and remove on the reserved job
- [Cloud jobs reference](../cloud-jobs.md) - the switch contract for the cloud mode

---

## Cloud verbs refused in a bot run

A bot run must neither start server work nor read the server state its operator left behind. Every `bots cloud` word is refused inside a bot run before the parser runs.

**Example:**

```bash
# The bar needs no server and no stand-in. It runs before the parser.
# Run from the repository root.
BOTS=".skilled/bin/bots.cjs"
AI_SESSION_CHILD=1 node "$BOTS" cloud list
echo "exit=$?"
SKILLED_BOT_RUN_ID=run-1 node "$BOTS" cloud setup --check
echo "exit=$?"
AI_SESSION_CHILD=1 node "$BOTS" cloud bogus --weird
echo "exit=$?"
```

### How it works

- The bar sits in the CLI, so no cloud form reaches the parser or the cloud module from a bot child. It runs in `.skilled/bin/bots.cjs` before the argument parser.
- It reads two markers from the environment. A non-empty `SKILLED_BOT_RUN_ID` marks a bot's own child. `AI_SESSION_CHILD=1` marks a dispatched session child.
- Either marker makes the process a bot child, because a child runs as the same OS user as the operator.
- When the first word after the script name is `cloud`, the bar answers at once. The answer is one line on stderr, `bots: child-write-refused: cloud runs no command inside a bot run` and exit 2.
- Every form is refused this way. Setup is refused. A made-up verb is refused. A valid verb with valid flags is refused.
- The parser never runs, so no option is checked and no settings file is read.
- Outside a bot run nothing changes. The same command reaches the parser and the cloud module and answers by its own rules.

### Limits

- The bar is a guard against the ordinary case, not an authentication. A child that clears the marker is not stopped by it.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/bin/bots.cjs` | Code | The bot child markers, the cloud bar before the parser and the refusal line |
| `.skilled/skills/system-skilled-bots/backend/lib/cloud.ts` | Code | The verbs the bar keeps a bot run from reaching |
| `.skilled/skills/system-skilled-bots/skilled-bot-cloud/references/cloud-jobs.md` | Document | The rule that every form is refused inside a bot run |
| `.skilled/skills/system-skilled-bots/skilled-bot-cloud/SKILL.md` | Document | The cloud mode contract that names the refusal |
| `.skilled/skills/system-skilled-bots/backend/tests/cloud.vitest.ts` | Test | The refusal of every form inside a bot run, before the parser |
| `.skilled/skills/system-skilled-bots/skilled-bot-cloud/manual-testing-playbook/cloud-work/cloud-verb-inside-bot-run.md` | Playbook | BOT-236 proves the refusal and the normal run beside it |

### Related

- [Cloud agent work](#cloud-agent-work) - the full cloud surface the bar guards
- [Connection setup](#connection-setup) - the setup verb the bar also refuses
- [Cloud jobs reference](../cloud-jobs.md) - the verbs and states for the cloud mode

---

## Project setup script

A project can track a setup script at its root. Every new job copy runs it before the session starts. Use this to install packages, git hooks, plugins and extensions on the server.

### How it works

#### The run

- The file `.bots-cloud-setup.sh` must be a regular file at the root of the committed state. The server runs it with `bash` inside the new copy, before the session starts.
- Its output goes to a log file beside the job record.
- The run stops after ten minutes at most. Everything the script started is killed when the wait ends.
- After the run the server records the ignored files the script made. A removal leaves those files out of the loss naming. A file that appears in one of those folders later is named. Anything under a `node_modules` folder the setup made is left out as well.

#### MCP servers

- A setup that passed also lets the project MCP servers of `.mcp.json` in, when that file is present in the copy.

#### A failed setup

- A failed setup does not stop the job. `start` prints `note: the setup of the copy failed, so packages or extensions can be missing. Run bots cloud show <job> to read why.` before the started line.
- `list` shows the job with `(setup failed)` after its state.
- `show` prints `reason setup failed` and then `last lines of the setup:` with the tail of the setup log. Report that to the operator, because packages or extensions can be missing.

#### Try it on the stand-ins

```bash
# The stand-in wiring, from backend/tests/cloud.vitest.ts. Run from the repository root.
set -u
ROOT="$(pwd)"
W="$(mktemp -d)"
FIX="$ROOT/.skilled/skills/system-skilled-bots/backend/tests/fixtures"
mkdir -p "$W/mac" "$W/server" "$W/agents" "$W/bin" "$W/e2e" "$W/repo"
cp "$FIX/cloud-fake-ssh.cjs" "$W/e2e/ssh"
cp "$FIX/cloud-fake-docker.cjs" "$W/e2e/docker"
cp "$FIX/cloud-fake-claude.cjs" "$W/bin/claude"
chmod +x "$W/e2e/ssh" "$W/e2e/docker" "$W/bin/claude"
echo full > "$W/server/.claude-login"
cd "$W/repo"
git init -q .
git config user.name "Test Op"
git config user.email "test@example.com"
printf 'setup-state/\n' > .gitignore
printf '#!/bin/bash\nmkdir -p setup-state\necho ok > setup-state/ran.txt\n' > .bots-cloud-setup.sh
echo one > README.md
git add .
git commit -q -m one
cd "$ROOT"
export PATH="$W/e2e:$W/bin:$PATH"
export HOME="$W/mac"
export GIT_CONFIG_NOSYSTEM=1
export SKILLED_BOTS_CLOUD_AGENTS_ROOT="$W/agents"
export SKILLED_BOTS_CLOUD_HOME="$W/server"
BOTS="$ROOT/.skilled/bin/bots.cjs"
printf 'fake key\n' > "$W/key"
node "$BOTS" cloud setup --server operator@server.example --key "$W/key"
echo "exit=$?"
cd "$W/repo"
node "$BOTS" cloud start --name demo-job <<'TASK'
Reply with exactly the word ready.
TASK
echo "exit=$?"
test -f "$W/agents/jobs/demo-job/setup-state/ran.txt" && echo "setup marker: present"
test -f "$W/agents/records/demo-job.setup-made.txt" && echo "setup-made record: present"
node "$BOTS" cloud remove demo-job < /dev/null
echo "exit=$?"
cd "$ROOT"
rm -rf "$W"
echo "world removed"
```

### Limits

- A link or a folder with that name is not run and counts as failed.
- Without the setup file or after a failed setup the job has no project MCP servers, because nobody on the server could approve them.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/scripts/cloud-server.cjs` | Code | `runSetup` runs the file in the copy, keeps the log and records what it made |
| `.skilled/skills/system-skilled-bots/backend/lib/cloud.ts` | Code | `pushAndStart` prints the failed setup note, `verbList` and `verbShow` name it |
| `.skilled/skills/system-skilled-bots/skilled-bot-cloud/references/cloud-jobs.md` | Document | The setup file contract and the failed setup naming |
| `.skilled/skills/system-skilled-bots/backend/tests/cloud.vitest.ts` | Test | The setup run, its limit, its made files and the failed setup naming |
| `.skilled/skills/system-skilled-bots/skilled-bot-cloud/manual-testing-playbook/cloud-work/setup-script-runs-on-start.md` | Playbook | BOT-231 proves a passing and a failed setup on the stand-ins |

### Related

- [Cloud agent work](#cloud-agent-work) - the job copy the setup runs in
- [Throwaway list](#throwaway-list) - the separate list a removal reads
- [Cloud jobs reference](../cloud-jobs.md) - the verbs and states for the cloud mode

---

## Throwaway list

Use this when a project's hooks write state files that a removal should not count as loss. The project tracks the list at its root.

### How it works

#### The list

- The file is `.bots-cloud-throwaway` at the project root, in the form of a `.gitignore`. It lists the state files its hooks write.
- `bots cloud remove` reads the list from the base commit of the job. That is the commit the job started at, so a session cannot widen it.
- Empty lines and lines that start with `#` are skipped. Each remaining line is a gitignore pattern.

#### What stays out

- Only ignored files take part. A single ignored file goes when it matches a pattern. An ignored folder goes only when every file in it matches.
- The files the copy setup made are left out on their own rule and so is anything under a `node_modules` folder the setup made. The throwaway list is separate from that rule. A new file in another folder of the setup is named.
- When every loss is left out, the first `remove` call deletes the job. When a loss stays, the call names it on stderr and exits 2 in an agent shell and nothing is removed.

#### Try it on the stand-ins

```bash
# The stand-in wiring, from backend/tests/cloud.vitest.ts. Run from the repository root.
set -u
ROOT="$(pwd)"
W="$(mktemp -d)"
FIX="$ROOT/.skilled/skills/system-skilled-bots/backend/tests/fixtures"
mkdir -p "$W/mac" "$W/server" "$W/agents" "$W/bin" "$W/e2e" "$W/repo"
cp "$FIX/cloud-fake-ssh.cjs" "$W/e2e/ssh"
cp "$FIX/cloud-fake-docker.cjs" "$W/e2e/docker"
cp "$FIX/cloud-fake-claude.cjs" "$W/bin/claude"
chmod +x "$W/e2e/ssh" "$W/e2e/docker" "$W/bin/claude"
echo full > "$W/server/.claude-login"
cd "$W/repo"
git init -q .
git config user.name "Test Op"
git config user.email "test@example.com"
printf '.hook-state/\n.other-state/\n' > .gitignore
printf '.hook-state/\n' > .bots-cloud-throwaway
echo one > README.md
git add .
git commit -q -m one
cd "$ROOT"
export PATH="$W/e2e:$W/bin:$PATH"
export HOME="$W/mac"
export GIT_CONFIG_NOSYSTEM=1
export SKILLED_BOTS_CLOUD_AGENTS_ROOT="$W/agents"
export SKILLED_BOTS_CLOUD_HOME="$W/server"
BOTS="$ROOT/.skilled/bin/bots.cjs"
printf 'fake key\n' > "$W/key"
node "$BOTS" cloud setup --server operator@server.example --key "$W/key"
echo "exit=$?"
cd "$W/repo"
node "$BOTS" cloud start --name demo-job <<'TASK'
Reply with exactly the word ready.
TASK
echo "exit=$?"
cd "$W/agents/jobs/demo-job"
mkdir -p .hook-state .other-state
echo state > .hook-state/last.json
echo other > .other-state/note.txt
cd "$W/repo"
node "$BOTS" cloud remove demo-job < /dev/null
echo "exit=$?"
if node "$BOTS" cloud remove demo-job < /dev/null 2>&1 | grep -q "hook-state"
then
  echo "hook-state named: yes"
else
  echo "hook-state named: no"
fi
cd "$ROOT"
rm -rf "$W"
echo "world removed"
```

### Limits

- A tracked file and an untracked file are never left out, whatever the list says.
- A file that came in between the read of the list and the walk keeps its folder named.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/scripts/cloud-server.cjs` | Code | `withoutThrowaway` reads the list from the base commit and filters the ignored entries |
| `.skilled/skills/system-skilled-bots/backend/lib/cloud.ts` | Code | `verbRemove` names the loss that stays and refuses with exit 2 |
| `.skilled/skills/system-skilled-bots/skilled-bot-cloud/references/cloud-jobs.md` | Document | The throwaway list contract beside the removal contract |
| `.skilled/skills/system-skilled-bots/backend/tests/cloud.vitest.ts` | Test | The throwaway filter and the loss naming of a removal |
| `.skilled/skills/system-skilled-bots/skilled-bot-cloud/manual-testing-playbook/cloud-work/throwaway-list-keeps-files-out.md` | Playbook | BOT-232 proves the listed files stay out of the naming on the stand-ins |

### Related

- [Fetch and remove](#fetch-and-remove) - the removal that reads this list
- [Project setup script](#project-setup-script) - the separate rule for files the setup made
- [Cloud jobs reference](../cloud-jobs.md) - the verbs and states for the cloud mode
