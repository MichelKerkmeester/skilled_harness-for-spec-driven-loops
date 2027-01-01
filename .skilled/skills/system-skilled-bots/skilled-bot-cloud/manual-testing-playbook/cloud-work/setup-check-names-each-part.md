---
title: "BOT-210 -- Setup check names each part"
description: "This scenario validates `bots cloud setup --check` for `BOT-210`. It focuses on one line per part with stored settings. It also covers the refusal with no settings file."
version: 1.0.4.0
---

# BOT-210 -- Setup check names each part

This document captures the realistic user-testing contract, current behavior, execution flow, source anchors and metadata for `BOT-210`.

---

## 1. OVERVIEW

`bots cloud setup --check` reads the stored server settings on this Mac. It then asks the server for the rest of the check. It prints one line for the settings. It prints one line for the connection. It prints one line for the vault. It prints one line for the container. It prints one line for each login. A missing OpenCode Go login prints a warning. A missing Claude login blocks the check. With no settings file the check prints `missing settings` and exits 1. It writes no settings file.

### Why This Matters

An operator needs to see which part fails before changing anything. A check that writes settings would hide the state it should report.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for `BOT-210` and confirm the expected signals without contradictory evidence.

- Objective: Prove the check names each part. Prove the check with no settings file refuses and writes nothing.
- Real user request: `Is my server ready for cloud jobs?`
- Prompt: `Is my server ready for cloud jobs?`
- Expected execution process: Run the check once with HOME in an empty folder. Confirm no settings file stands in that folder. Run the check again with the stored settings of this Mac. Compare the settings file checksum from before the check with the checksum from after the check.
- Expected signals: The first run prints `missing settings: no server is stored. Run bots cloud setup --server user@host.` with exit 1. No settings file stands in the empty home. The second run prints `ok settings`. It prints `ok connection`. It prints `ok vault`. It prints `ok container`. It prints `ok Claude login`. It prints one OpenCode Go line. It exits 0. The two checksum lines match.
- Desired user-visible outcome: The operator sees each part by name. A missing part names its next step.
- Pass/fail: PASS if the empty-home run refuses with exit 1 and writes nothing. PASS if the stored run prints every part line with exit 0 and the checksums match. FAIL if a part line is absent or a checksum changes.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Is my server ready for cloud jobs?`

> **Plain terminal.** Run every `bots cloud` command from a plain terminal in the repository root. Every cloud form refuses inside a bot run with `bots: child-write-refused: cloud runs no command inside a bot run` and exit 2.

> **Server contact.** Step 1 runs on this Mac alone. Step 2 contacts your server over `ssh`. It runs a read-only check in the `agents` container. It changes no setting and no job.

### Commands

Run from the repository root in bash. The block has two steps.

```bash
# 1. No settings file. This step stays on this Mac.
W="$(mktemp -d)"
echo "world: $W"
HOME="$W" node .skilled/bin/bots.cjs cloud setup --check
echo "exit=$?"
test ! -e "$W/.local/share/bots-cloud/server.json" && echo "settings file: absent"
rm -rf "$W"

# 2. Stored settings on this Mac. This step contacts the server over ssh.
# It changes nothing. Run this step only when a settings file already stands on this Mac.
SETTINGS="$HOME/.local/share/bots-cloud/server.json"
shasum -a 256 "$SETTINGS"
node .skilled/bin/bots.cjs cloud setup --check
echo "exit=$?"
shasum -a 256 "$SETTINGS"
```

### Expected

- Step 1 prints `missing settings: no server is stored. Run bots cloud setup --server user@host.` then `exit=1`. Then it prints `settings file: absent`.
- Step 2 prints `ok settings: <target>` then `ok connection: <target>`.
- Step 2 prints `ok vault: open` then `ok container: agents is running` then `ok Claude login: present`.
- Step 2 prints `ok OpenCode Go login: present` or the warning line `warning OpenCode Go login: not found on the server. It is optional. Log in on the server if sessions should use it.`
- Step 2 ends with `exit=0`. The checksum line from before the check matches the checksum line from after the check.

### Evidence

Both check runs with their exit lines. The `settings file: absent` line. The two checksum lines.

### Pass / Fail

- **Pass**: Step 1 refuses with exit 1 and writes no file. Step 2 prints the settings line. It prints the connection line. It prints the vault line. It prints the container line. It prints the Claude login line. It exits 0 with matching checksums.
- **Fail**: Step 1 writes a settings file. A part line is absent in step 2. An exit code differs. A checksum changes.
- **Skip**: Only when no settings file stands on this Mac for step 2, naming that blocker. Only when step 2 prints a `missing connection` line, naming the unreachable server as the blocker.

### Failure Triage

1. Step 2 prints `missing container` after `ok connection`. Start the `agents` container on the server. Run the check again. Read `verbSetup` in `backend/lib/cloud.ts` for the order of the lines.
2. Step 2 prints `missing Claude login`. The login step belongs to the operator on the server. This scenario makes no login. Run the check again after the login stands.
3. Step 1 prints a stored target. The HOME override did not apply to the node process. Read `homeDirFor` and `cloudSettingsPath` in `backend/lib/cloud.ts`.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `cloud-work/setup-check-names-each-part.md` | Canonical per-feature execution contract |
| [Connection setup](../../references/feature-catalog/features.md#connection-setup) | Feature-catalog source for the settings file and each check part |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/bin/bots.cjs` | The cloud parser and the bot-run refusal for every cloud form |
| `.skilled/skills/system-skilled-bots/backend/lib/cloud.ts` | `verbSetup` and `readSettings` |
| `.skilled/skills/system-skilled-bots/backend/scripts/cloud-server.cjs` | `verbCheck` answers the container and login facts |
| `.skilled/skills/system-skilled-bots/skilled-bot-cloud/references/cloud-jobs.md` | The setup check contract |
| `.skilled/skills/system-skilled-bots/backend/tests/cloud.vitest.ts` | Automated setup check coverage |

---

## 5. SOURCE METADATA

- Group: Cloud Work
- Playbook ID: BOT-210
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `cloud-work/setup-check-names-each-part.md`
