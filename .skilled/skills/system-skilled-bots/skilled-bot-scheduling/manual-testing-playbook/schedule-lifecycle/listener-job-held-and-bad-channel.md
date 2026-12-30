---
title: "BOT-291 -- A listener job installs held and a bad channel is refused"
description: "This scenario validates the kept-alive listener job for `BOT-291`. It focuses on a first install of `listen:<channel>` held disabled and the refusal of a channel no listener job runs."
version: 1.0.0.0
---

# BOT-291 -- A listener job installs held and a bad channel is refused

This document captures the realistic user-testing contract, current behavior, execution flow, source anchors and metadata for `BOT-291`.

---

## 1. OVERVIEW

The operator asks to keep one channel's listener alive. The install writes the job file, holds it disabled and says so. The job runs `bots channel listen <channel>` and starts at load. The operator then asks for a channel name no listener job runs. The install refuses it with `listen-channel-invalid` and exit 4, and nothing is written.

### Why This Matters

A listener job is an unattended process that never exits on its own. A first install that fired before the operator enabled it would start talking to a channel nobody asked about. A bad channel name that installed anyway would leave a job no verb can reach.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for `BOT-291` and confirm the expected signals without contradictory evidence.

- Objective: Prove a first `listen:<channel>` install is held disabled with exit 0, that its job runs `bots channel listen <channel>`, and that a bad channel is refused `listen-channel-invalid` with exit 4 and nothing written.
- Real user request: `Keep my Telegram listener alive, and tell me why my made-up channel cannot have one.`
- Prompt: `Keep my Telegram listener alive, and tell me why my made-up channel cannot have one.`
- Expected execution process: build the world, install `listen:telegram`, read the job arguments and the install record, install `listen:bogus`, check that nothing was written for it, then remove the world.
- Expected signals: the install prints `bots: installed com.skilled.bots.<identity key>.listen-telegram at <job file>` and `bots: held disabled (first-install); nothing fires until: bots enable listen:telegram` with exit 0. The job arguments name `channel`, `listen`, `telegram`. The record holds `"hold": "first-install"`. The bad channel prints `bots: listen-channel-invalid: expected telegram, slack, signal, whatsapp, ntfy, discord, teams, webpush, imessage, sms, email, matrix` with exit 4, and no job file or record exists for it.
- Desired user-visible outcome: the operator sees the listener job in place but off, and sees the exact list of channels a listener job can run.
- Pass/fail: PASS if the install is held with exit 0, the job names the channel, and the bad channel is refused with exit 4 and nothing written. FAIL if the install fires enabled, the refusal is missing, or anything is written for the bad channel.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Keep my Telegram listener alive, and tell me why my made-up channel cannot have one.`

> **Stand-in.** `pbots` loads the shipped intercept with `--require`, so every launchctl, systemctl and loginctl call is answered inside the world and logged. The account home is the world's own. No real scheduler is reached. A held first install writes no unit and loads nothing.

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
mkdir -p "$W/checkout/bots" "$W/acct" "$W/state" "$W/skilled/.skilled/skills/.state"
git -C "$W/checkout" init -q && git -C "$W/skilled" init -q
printf '.skilled/skills/.state/*/*\n' > "$W/skilled/.gitignore"
ln -s "$REPO_ROOT/.skilled" "$W/checkout/.skilled"
printf '{"identity": "local/bots-playbook", "stateRoot": "%s"}\n' "$W/state" > "$W/checkout/bots/config.json"
# 2. Commit the world and define the helper. The intercept answers every scheduler call inside the world.
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook add -A
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook commit -q --no-verify -m "bot world"
pbots() { HOME="$W/acct" BOTS_TEST_LAUNCHCTL_LOG="$W/calls.jsonl" BOTS_TEST_ACCOUNT_HOME="$W/acct" PATH="$STUB_DIR:$(dirname "$NODE"):/usr/bin:/bin" "$NODE" --require "$INTERCEPT" "$BOTS_CLI" "$@" --repo "$W/checkout" --skilled-tree "$W/skilled"; }
# 3. Install the listener job, then read its job arguments and its install record.
pbots schedule install listen:telegram; echo "exit=$?"
JOB="$(find "$W/acct" -name '*listen-telegram.plist' | head -1)"
grep -A6 ProgramArguments "$JOB" | grep -E 'channel|listen|telegram'
find "$W/state" -path '*installs/listen.telegram.json' -exec grep -o '"hold": "[a-z-]*"' {} \;
# 4. Refuse a channel no listener job runs, and prove nothing was written for it.
pbots schedule install listen:bogus; echo "exit=$?"
find "$W/acct" -name '*listen-bogus*' | wc -l
find "$W/state" -path '*installs/listen.bogus.json' | wc -l
# Last. Remove the throwaway world.
rm -rf "$W" && unset -f pbots
```

### Expected

- The install prints its steps, then `bots: installed com.skilled.bots.local_2fbots-playbook.listen-telegram at <job file>`, then `bots: held disabled (first-install); nothing fires until: bots enable listen:telegram`, then `bots: next fire: UNKNOWN` and `bots: check: ok`. Then `exit=0`.
- The job arguments name `channel`, `listen` and `telegram`, beside the interpreter, the runner and the `--repo` and `--skilled-tree` paths.
- The install record prints `"hold": "first-install"`.
- `bots: listen-channel-invalid: expected telegram, slack, signal, whatsapp, ntfy, discord, teams, webpush, imessage, sms, email, matrix` with `exit=4`.
- Both counts for the bad channel are `0`. No job file and no record was written for it.

### Evidence

The install output with its exit, the job argument lines, the record's hold line, the refusal line with its exit, and the two zero counts.

### Pass / Fail

- **Pass**: the listener install is held with exit 0, the job runs `bots channel listen telegram`, the record holds `first-install`, and the bad channel is refused with exit 4 and nothing written.
- **Fail**: the install reports enabled, the job names another channel, the refusal is missing or names another reason, an exit differs, or a file exists for the bad channel.
- **Skip**: only when node or git is unavailable, naming that blocker.

### Failure Triage

1. The bad channel installs: the label grammar in `.skilled/skills/system-skilled-bots/backend/lib/label.ts` must refuse a channel outside the configured list.
2. The install reports enabled: the hold step in `.skilled/skills/system-skilled-bots/backend/lib/installer.ts` must run before the job file lands.
3. The job arguments name no channel: read `listenProgramArguments` in `.skilled/skills/system-skilled-bots/backend/lib/plist-render.ts`.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `schedule-lifecycle/listener-job-held-and-bad-channel.md` | Canonical per-feature execution contract |
| [../../feature-catalog/scheduling/launchd-installer.md](../../feature-catalog/scheduling/launchd-installer.md) | Feature-catalog source describing the implementation contract |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-skilled-bots/backend/lib/installer.ts` | The listen agent, the hold and the install record |
| `.skilled/skills/system-skilled-bots/backend/lib/label.ts` | `buildListenLabel` and the `listen-channel-invalid` refusal |
| `.skilled/skills/system-skilled-bots/backend/lib/plist-render.ts` | `renderListenPlist` and the job arguments |
| `.skilled/skills/system-skilled-bots/backend/tests/installer.vitest.ts` | Automated coverage of the kept-alive listener job |
| `.skilled/skills/system-skilled-bots/backend/tests/fixtures/launchctl-intercept.cjs` | The stand-in that answers every scheduler call |

---

## 5. SOURCE METADATA

- Group: Schedule Lifecycle
- Playbook ID: BOT-291
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `schedule-lifecycle/listener-job-held-and-bad-channel.md`
