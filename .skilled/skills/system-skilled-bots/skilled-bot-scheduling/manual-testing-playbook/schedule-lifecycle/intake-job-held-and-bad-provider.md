---
title: "BOT-292 -- An intake job installs held and a bad provider is refused"
description: "This scenario validates the kept-alive event intake job for `BOT-292`. It focuses on a first install of `intake:<provider>` held disabled and the refusal of a provider the intake does not serve."
version: 1.0.0.0
---

# BOT-292 -- An intake job installs held and a bad provider is refused

This document captures the realistic user-testing contract, current behavior, execution flow, source anchors and metadata for `BOT-292`.

---

## 1. OVERVIEW

The operator asks to keep one provider's event intake alive. The install writes the job file, holds it disabled and says so. The job runs `bots intake listen <provider>` on its own port and holds no secret value. The operator then asks for a provider the intake does not serve. The install refuses it with `intake-provider-invalid` and exit 4, and nothing is written.

### Why This Matters

An intake job receives webhooks from outside the machine. A first install that fired before the operator enabled it would answer requests nobody expected. A provider name that installed anyway would leave a job that listens for events no adapter can read.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for `BOT-292` and confirm the expected signals without contradictory evidence.

- Objective: Prove a first `intake:<provider>` install is held disabled with exit 0, that its job runs `bots intake listen <provider>` with its port, and that a bad provider is refused `intake-provider-invalid` with exit 4 and nothing written.
- Real user request: `Keep the GitHub intake listener alive, and tell me why my made-up provider cannot have one.`
- Prompt: `Keep the GitHub intake listener alive, and tell me why my made-up provider cannot have one.`
- Expected execution process: build the world, install `intake:github`, read the job arguments and the install record, install `intake:bogus`, check that nothing was written for it, then remove the world.
- Expected signals: the install prints `bots: installed com.skilled.bots.<identity key>.intake-github at <job file>` and `bots: held disabled (first-install); nothing fires until: bots enable intake:github` with exit 0. The job arguments name `intake`, `listen`, `github`, `--port` and `47800`. The record names the agent `intake`. The bad provider prints `bots: intake-provider-invalid: expected clickup, github, linear` with exit 4, and no job file or record exists for it.
- Desired user-visible outcome: the operator sees the intake job in place but off, and sees the exact list of providers the intake serves.
- Pass/fail: PASS if the install is held with exit 0, the job names the provider and its port, and the bad provider is refused with exit 4 and nothing written. FAIL if the install fires enabled, the refusal is missing, or anything is written for the bad provider.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Keep the GitHub intake listener alive, and tell me why my made-up provider cannot have one.`

> **Stand-in.** `pbots` loads the shipped intercept with `--require`, so every launchctl, systemctl and loginctl call is answered inside the world and logged. The account home is the world's own. No real scheduler is reached. A held first install writes no unit and loads nothing. The job binds no port here, because nothing starts it.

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
# 3. Install the intake job, then read its job arguments and its install record.
pbots schedule install intake:github; echo "exit=$?"
JOB="$(find "$W/acct" -name '*intake-github.plist' | head -1)"
grep -A10 ProgramArguments "$JOB" | grep -E 'intake|listen|github|port|47800'
find "$W/state" -path '*installs/intake.github.json' -exec grep -o '"agent": "[a-z]*"' {} \;
# 4. Refuse a provider the intake does not serve, and prove nothing was written for it.
pbots schedule install intake:bogus; echo "exit=$?"
find "$W/acct" -name '*intake-bogus*' | wc -l
find "$W/state" -path '*installs/intake.bogus.json' | wc -l
# Last. Remove the throwaway world.
rm -rf "$W" && unset -f pbots
```

### Expected

- The install prints its steps, then `bots: installed com.skilled.bots.local_2fbots-playbook.intake-github at <job file>`, then `bots: held disabled (first-install); nothing fires until: bots enable intake:github`, then `bots: next fire: UNKNOWN` and `bots: check: ok`. Then `exit=0`.
- The job arguments name `intake`, `listen`, `github`, `--port` and `47800`, beside the interpreter, the runner and the `--repo` and `--skilled-tree` paths. A first install with no `--port` binds the default port 47800.
- The install record prints `"agent": "intake"`.
- `bots: intake-provider-invalid: expected clickup, github, linear` with `exit=4`.
- Both counts for the bad provider are `0`. No job file and no record was written for it.

### Evidence

The install output with its exit, the job argument lines, the record's agent line, the refusal line with its exit, and the two zero counts.

### Pass / Fail

- **Pass**: the intake install is held with exit 0, the job runs `bots intake listen github` on port 47800, the record names the agent `intake`, and the bad provider is refused with exit 4 and nothing written.
- **Fail**: the install reports enabled, the job names another provider or no port, the refusal is missing or names another reason, an exit differs, or a file exists for the bad provider.
- **Skip**: only when node or git is unavailable, naming that blocker.

### Failure Triage

1. The bad provider installs: the label grammar in `.skilled/skills/system-skilled-bots/backend/lib/label.ts` must refuse a provider outside the served list.
2. The install reports enabled: the hold step in `.skilled/skills/system-skilled-bots/backend/lib/installer.ts` must run before the job file lands.
3. The job arguments name no port: read `intakeProgramArguments` and `resolveIntakePort` in `.skilled/skills/system-skilled-bots/backend/lib/plist-render.ts` and `.skilled/skills/system-skilled-bots/backend/lib/installer.ts`.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `schedule-lifecycle/intake-job-held-and-bad-provider.md` | Canonical per-feature execution contract |
| [../../feature-catalog/scheduling/launchd-installer.md](../../feature-catalog/scheduling/launchd-installer.md) | Feature-catalog source describing the implementation contract |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-skilled-bots/backend/lib/installer.ts` | The intake agent, the port resolution and the install record |
| `.skilled/skills/system-skilled-bots/backend/lib/label.ts` | `buildIntakeLabel` and the `intake-provider-invalid` refusal |
| `.skilled/skills/system-skilled-bots/backend/lib/plist-render.ts` | `renderIntakePlist` and the job arguments |
| `.skilled/skills/system-skilled-bots/backend/lib/event-adapters.ts` | The served provider list |
| `.skilled/skills/system-skilled-bots/backend/tests/installer.vitest.ts` | Automated coverage of the event intake job |
| `.skilled/skills/system-skilled-bots/backend/tests/event-intake.vitest.ts` | Automated coverage of the `intake-provider-invalid` refusal |
| `.skilled/skills/system-skilled-bots/backend/tests/fixtures/launchctl-intercept.cjs` | The stand-in that answers every scheduler call |

---

## 5. SOURCE METADATA

- Group: Schedule Lifecycle
- Playbook ID: BOT-292
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `schedule-lifecycle/intake-job-held-and-bad-provider.md`
