---
title: Connection setup
description: Stores the server connection in one owner-only settings file and reports each part of the connection in order with the next step for a missing part.
trigger_phrases:
  - connection setup
  - bots cloud setup
  - bots cloud setup --check
  - stored server settings
version: 1.0.0.0
---

# Connection setup

## 1. OVERVIEW

Stores the server connection in one owner-only settings file and reports each part of the connection in order with the next step for a missing part.

The ssh target and the optional key file live in that one file on this Mac. They never stand in a tracked file. The check changes nothing and names the first missing part in order.

---

## 2. HOW IT WORKS

The settings file sits at `~/.local/share/bots-cloud/server.json` under the Mac home. Its folder holds mode 0700 and the file holds mode 0600. The file holds the target word and the key path or null. Setup stores the file only with `--server <user@host>` and without `--check` and with a key file that exists when `--key` is given. A bad server word exits 2 on stderr with `bots cloud setup --server takes a user and host like user@host. Run bots cloud setup --server user@host.` A missing key file does not store and the check prints `missing settings: that key file does not exist. Point --key at the private key file.` A file that cannot be written prints `missing settings: the settings file could not be written at <path>. Check the folder permissions, then run the setup again.` and exits 1.

The check reads parts in a fixed order and prints one line per part. Settings first. `ok settings: <target>` means a stored target stands ready. With no stored server it prints `missing settings: no server is stored. Run bots cloud setup --server user@host.` and exits 1. Connection next. `ok connection: <target>` means the server answered. When ssh cannot reach it the line is `missing connection: could not reach <target>. Check the address and that the server is up, then run bots cloud setup --check again.` and the exit is 1. Vault and container next. `ok vault: open` means the encrypted folder stands mounted. `ok container: agents is running` means the agents container runs. When the container is down the line is `missing container: the connection works but the agents container does not run. Start the agents container on the server, then run bots cloud setup --check again.` and the exit is 1. When the folder is locked the line ends with `the encrypted folder on the server is locked. Run mac-unlock.sh unlock, then run this command again.` instead. When the server answered but the check could not finish the line is `missing container: the server answered but the check could not finish. <server line>`.

Logins come last. `ok Claude login: present` means a Claude login exists in the agents container. `missing Claude login: log in on the server in the agents container, then run bots cloud setup --check again.` blocks the check and the exit is 1. `ok OpenCode Go login: present` means an OpenCode Go login exists. `warning OpenCode Go login: not found on the server. It is optional. Log in on the server if sessions should use it.` warns only and the exit stays 0 when every other part passes. The check reads only whether each login exists. It never reads or prints a login or a token. Every job verb needs the stored settings. With none stored it exits 2 with `bots cloud: no server is stored. Run bots cloud setup --server user@host first.` With unreadable stored settings it exits 2 with `bots cloud: the stored server settings cannot be read. Run bots cloud setup --server user@host again.`

---

## 3. SOURCE FILES

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/lib/cloud.ts` | Library | The settings file and the setup check in order |
| `.skilled/skills/system-skilled-bots/backend/scripts/cloud-server.cjs` | Script | The check verb and the login answers from the container |
| `.skilled/bin/bots.cjs` | CLI | Parses `cloud setup` flags and refuses them inside a bot run |
| `.skilled/skills/system-skilled-bots/skilled-bot-cloud/references/cloud-jobs.md` | Reference | The setup row with flags and order |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/tests/cloud.vitest.ts` | Vitest | Settings storage and modes and each check part and exit |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/cloud-work/setup-check-names-each-part.md` | Manual playbook | BOT-210 names each check part on a live connection |

---

## 4. SOURCE METADATA

- Group: Cloud
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `cloud/connection-setup.md`

Related references:
- [cloud-agent-work.md](cloud-agent-work.md) - the full cloud surface in one entry
- [fetch-and-remove.md](fetch-and-remove.md) - fetch and removal after the connection works
- [claude-app-switch.md](claude-app-switch.md) - the app switch on the same connection
- [../../skilled-bot-cloud/references/cloud-jobs.md](../../skilled-bot-cloud/references/cloud-jobs.md) - verbs and states for the cloud mode
