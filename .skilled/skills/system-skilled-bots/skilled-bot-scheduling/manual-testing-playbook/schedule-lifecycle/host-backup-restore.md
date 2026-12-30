---
title: "BOT-208 -- Lose a host and come back on another one"
description: "This scenario validates the host backup and restore verbs for `BOT-208`. It focuses on an encrypted backup from one state root restoring into another one as standby with waiting work set aside."
version: 1.0.3.0
---

# BOT-208 -- Lose a host and come back on another one

This document captures the realistic user-testing contract, current behavior, execution flow, source anchors and metadata for `BOT-208`.

---

## 1. OVERVIEW

The operator stands the old host down. The operator writes an encrypted backup with an age public key. The operator then restores the backup into the empty state root of a second host. The restored host reads standby. A waiting request sits in quarantine. A waiting message sits in the dead letter list. A drain on the restored host refuses with `host-not-active`. No executor starts on the restored host.

### Why This Matters

A server loss must not lose the questions and the conversations and the memory. A restore must also never repeat an action. The standby role plus the set-aside waiting work give both halves of that promise.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for `BOT-208` and confirm the expected signals without contradictory evidence.

- Objective: Prove a backup from one state root restores into another one. Prove the restored host is standby with waiting work held aside.
- Real user request: `My server died. Bring my bots back on this machine from the backup.`
- Prompt: `My server died. Bring my bots back on this machine from the backup.`
- Expected execution process: build the world, seed the source state, stand the source host down, write the backup, stand the target host down, restore the backup, read the status, try a drain, list the dead letters, count the planted secret in the backup file, then remove the world.
- Expected signals: `bots: host old-host role standby` with `exit=0`. The backup line `bots: backup written to <file> (<n> bytes, <n> files)` with `exit=0`. The restore first line `bots: restored <file> as standby` with `exit=0`. A waiting request line naming the seeded request. A waiting message line naming the seeded message. `bots: host old-host role standby` again from the target status. The drain refusal `host-not-active` with `exit=4`. The planted secret count in the backup file is `0`.
- Desired user-visible outcome: the operator gets the bot data back on the new host with nothing running by itself.
- Pass/fail: PASS if the backup and the restore both exit 0, the target status reads standby, the drain refuses and the planted secret count prints 0. FAIL if a request runs or a message sends on the restored host or the backup file holds the planted secret.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `My server died. Bring my bots back on this machine from the backup.`

> **Recursion guard.** The command line of `bots run` and `bots drain` must never contain an executor word: `claude`, `codex`, `opencode` or `vibe`. Keep those words out of bot ids and temp paths and arguments. Start the commands from a plain terminal, not from inside an AI runtime session.

> **A real age.** This scenario uses the real `age` and `age-keygen` programs. No model runs in it. The stub executor stands first on PATH only because the shared helper puts it there.

### Commands

Run from the repository root in a POSIX shell.

```bash
# 1. Build a throwaway world: a checkout, a home, a source state root and a target state root.
REPO_ROOT="$(git rev-parse --show-toplevel)"
NODE="$(command -v node)"
BOTS_CLI="$REPO_ROOT/.skilled/bin/bots.cjs"
STUB_DIR="$REPO_ROOT/.skilled/skills/system-skilled-bots/backend/tests/fixtures/stub-executor"
W="$(mktemp -d)"
echo "world: $W"
mkdir -p "$W/checkout/bots/pb-backup" "$W/acct" "$W/src" "$W/dst" "$W/skilled/.skilled/skills/.state"
git -C "$W/checkout" init -q
git -C "$W/skilled" init -q
printf '.skilled/skills/.state/*/*\n' > "$W/skilled/.gitignore"
printf '{"identity": "local/bots-playbook"}\n' > "$W/checkout/bots/config.json"
printf -- '---\nid: pb-backup\ntrigger: {kind: manual}\nruntime: {kind: cli-codex}\nisolation: shared\ndelivery: local-only\n---\nTidy the notes folder.\n' > "$W/checkout/bots/pb-backup/BOT.md"
# 2. Commit the world and define the helpers. Each helper pins one state root.
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook add -A
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook commit -q --no-verify -m "bot world"
pbots() { HOME="$W/acct" PATH="$STUB_DIR:$(dirname "$NODE"):/usr/bin:/bin" "$NODE" "$BOTS_CLI" "$@" --repo "$W/checkout" --skilled-tree "$W/skilled"; }
pbsrc() { SKILLED_BOTS_STATE_ROOT="$W/src" pbots "$@"; }
pbdst() { SKILLED_BOTS_STATE_ROOT="$W/dst" pbots "$@"; }
IDKEY="local%2Fbots-playbook"
# 3. Make the age key pair and keep the private key in the world folder only.
age-keygen -o "$W/key.age" 2> "$W/keygen.txt"
PUB="$(grep -o 'age1[0-9a-z]*' "$W/keygen.txt" | head -n 1)"
test -n "$PUB" && echo "public key made"
# 4. Stand the source host down. Seed waiting work and one conversation.
pbsrc host role standby
echo "exit=$?"
mkdir -p "$W/src/$IDKEY/conversations" "$W/src/$IDKEY/requests/inbox" "$W/src/$IDKEY/channels/queue"
printf '{"role":"human","text":"planted-secret-208"}\n' > "$W/src/$IDKEY/conversations/pb-backup.jsonl"
printf '{"id":"req-208"}\n' > "$W/src/$IDKEY/requests/inbox/req-208.json"
printf '{"schemaVersion":2,"idempotencyKey":"msg-208","channel":"telegram","conversationId":"chat-1","text":"queued words","itemId":null,"runId":null,"threadRunId":null,"editMessageId":null,"editSuffix":null,"editForm":null,"parts":[{"text":"queued words","state":"queued","platformMessageIds":[]}],"platformMessageIds":[],"state":"queued","attempts":0,"nextAttemptAt":"2026-01-01T00:00:00.000Z","enqueuedAt":"2026-01-01T00:00:00.000Z","updatedAt":"2026-01-01T00:00:00.000Z","error":null}\n' > "$W/src/$IDKEY/channels/queue/msg-208.json"
# 5. Back up. Stand the target host down. Restore into the target.
pbsrc host backup "$W/backup.age" --recipient "$PUB"
echo "exit=$?"
grep -a -c "planted-secret-208" "$W/backup.age" || true
pbdst host role standby
echo "exit=$?"
pbdst host restore "$W/backup.age" --private-key "$W/key.age"
echo "exit=$?"
# 6. Read the restored host. A drain must refuse. The dead letter must list.
pbdst host status
echo "exit=$?"
pbdst drain
echo "exit=$?"
pbdst channel dead
echo "exit=$?"
ls "$W/dst/$IDKEY/requests/quarantine"
# Last. Remove the throwaway world.
rm -rf "$W"
unset -f pbots pbsrc pbdst
```

### Expected

- `bots: host <hostname> role standby` with `exit=0` twice. The source host name comes from the machine. The target status reads the name the backup held.
- The backup line `bots: backup written to <file> (<n> bytes, <n> files)` with `exit=0`.
- The planted secret count prints `0`.
- The restore lines `bots: restored <file> as standby`, one waiting request line for `req-208` and one waiting message line for `msg-208`, with `exit=0`.
- `bots: host <hostname> role standby` from the target status with `exit=0`.
- The drain prints a `host-not-active` refusal with `exit=4`.
- The dead letter list names `msg-208`.
- The quarantine folder lists `req-208.json` with its reason file.

### Evidence

Every command output with its exit and the planted secret count.

### Pass / Fail

- **Pass**: both verbs exit 0, the target reads standby, the drain refuses, the dead letter names the seeded message and the planted secret count is 0.
- **Fail**: a refusal or a wrong key answer on either verb, an active restored host, a drained request or a planted secret found in the backup file.
- **Skip**: only when `age` or `age-keygen` is missing from PATH with that missing tool as the blocker.

### Failure Triage

1. A backup refusal naming the active host: stand the source host down again with `bots host role standby` and check `bots host status` before the backup.
2. A restore refusal naming a key: check the private key file path and the public key the backup was made for. A wrong key changes nothing on the target.
3. A drain that does not refuse: read the host file under the target state root. The role must read standby.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `schedule-lifecycle/host-backup-restore.md` | Canonical per-feature execution contract |
| [../../feature-catalog/scheduling/launchd-installer.md](../../feature-catalog/scheduling/launchd-installer.md) | Feature-catalog source describing the implementation contract |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/bin/bots.cjs` | The `host backup` and `host restore` verbs and the typed yes on `host role active` |
| `.skilled/skills/system-skilled-bots/backend/lib/host-backup.ts` | The pack and encrypt steps and the restore rules and report |
| `.skilled/skills/system-skilled-bots/backend/lib/state-root.ts` | The state paths and the paths a backup leaves out |
| `.skilled/skills/system-skilled-bots/backend/tests/host-backup.vitest.ts` | Automated backup and restore coverage |

---

## 5. SOURCE METADATA

- Group: Schedule Lifecycle
- Playbook ID: BOT-208
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `schedule-lifecycle/host-backup-restore.md`
