---
title: "BOT-293 -- A taken intake port is refused"
description: "This scenario validates the intake port check for `BOT-293`. It focuses on the refusal of a port another installed intake job holds and of a port one of the hub's own service jobs binds."
version: 1.0.0.0
---

# BOT-293 -- A taken intake port is refused

This document captures the realistic user-testing contract, current behavior, execution flow, source anchors and metadata for `BOT-293`.

---

## 1. OVERVIEW

The operator installs a first intake job, which binds the default port 47800. A second intake job that names the same port is refused with `intake-port-taken` and exit 4. A third that names a port one of the hub's own service jobs binds is refused the same way. A second job on a free port installs. Nothing is written for a refused install.

### Why This Matters

Two intake jobs on one port would leave the second restarting every minute, and an intake on a service port would fight the service that owns it. The refusal must arrive before any file is written, and it must name the job that holds the port so the operator can pick another.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for `BOT-293` and confirm the expected signals without contradictory evidence.

- Objective: Prove a port held by another installed intake job is refused `intake-port-taken` with exit 4, a port held by one of the hub's service jobs is refused the same way, and a free port installs.
- Real user request: `Give my second intake job the same port as the first, and give my third the Signal daemon's port.`
- Prompt: `Give my second intake job the same port as the first, and give my third the Signal daemon's port.`
- Expected execution process: build the world, install `intake:github` on the default port, install `intake:linear` on the same port, install `intake:clickup` on the Signal daemon's port, install `intake:linear` on a free port, check what was written, then remove the world.
- Expected signals: the first install exits 0 and is held. The same-port install prints `bots: intake-port-taken: port 47800 is held by local/bots-playbook intake:github; pick another with --port; nothing changed` with exit 4. The service-port install prints `bots: intake-port-taken: port 8080 is held by the Signal daemon; pick another with --port; nothing changed` with exit 4. The free-port install exits 0 and is held. No job file or record exists for either refused install.
- Desired user-visible outcome: the operator sees which job holds the port and can pick another one.
- Pass/fail: PASS if both taken ports are refused with exit 4 and nothing written, and the free port installs with exit 0. FAIL if a taken port installs, a refusal names another reason, or a refused install leaves a file.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Give my second intake job the same port as the first, and give my third the Signal daemon's port.`

> **Stand-in.** `pbots` loads the shipped intercept with `--require`, so every launchctl, systemctl and loginctl call is answered inside the world and logged. The account home is the world's own. No real scheduler is reached. No job starts here, so no port is really bound. The port check reads the install records under the world's state root.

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
# 3. Install the first intake job on the default port.
pbots schedule install intake:github; echo "exit=$?"
# 4. Refuse a second job on the same port, and a third on the Signal daemon's port.
pbots schedule install intake:linear --port 47800; echo "exit=$?"
pbots schedule install intake:clickup --port 8080; echo "exit=$?"
# 5. Prove the refusals wrote nothing, then install the second job on a free port.
find "$W/acct" -name '*intake-linear*' -o -name '*intake-clickup*' | wc -l
find "$W/state" -path '*installs/intake.*' -name '*.json' | wc -l
pbots schedule install intake:linear --port 47801; echo "exit=$?"
find "$W/state" -path '*installs/intake.*' -name '*.json' | wc -l
# Last. Remove the throwaway world.
rm -rf "$W" && unset -f pbots
```

### Expected

- The first install prints `bots: installed com.skilled.bots.local_2fbots-playbook.intake-github at <job file>` and `bots: held disabled (first-install); nothing fires until: bots enable intake:github`, with `exit=0`.
- `bots: intake-port-taken: port 47800 is held by local/bots-playbook intake:github; pick another with --port; nothing changed` with `exit=4`.
- `bots: intake-port-taken: port 8080 is held by the Signal daemon; pick another with --port; nothing changed` with `exit=4`.
- The count of job files for the two refused ids is `0`, and the install record count is `1`. Only the first job exists.
- The free-port install prints `bots: installed com.skilled.bots.local_2fbots-playbook.intake-linear at <job file>` and `bots: held disabled (first-install); nothing fires until: bots enable intake:linear`, with `exit=0`. The install record count is now `2`.

### Evidence

The first install output, both refusal lines with their exits, the zero and one counts, the free-port install output, and the final count of two.

### Pass / Fail

- **Pass**: both taken ports are refused `intake-port-taken` with exit 4 and nothing written, and the free port installs held with exit 0.
- **Fail**: a taken port installs, a refusal names another reason or another exit, a refused install leaves a job file or record, or the free port is refused.
- **Skip**: only when node or git is unavailable, naming that blocker.

### Failure Triage

1. The same-port install succeeds: read `intakePortHolder` in `.skilled/skills/system-skilled-bots/backend/lib/installer.ts`. It reads every identity's install records under the state root.
2. The service-port install succeeds: read `RESERVED_INTAKE_PORTS` and `resolveIntakePort` in `.skilled/skills/system-skilled-bots/backend/lib/installer.ts`.
3. The refusal names no holder: the detail is built in `installSchedule` in `.skilled/skills/system-skilled-bots/backend/lib/installer.ts`.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `schedule-lifecycle/intake-port-taken-refusal.md` | Canonical per-feature execution contract |
| [../../feature-catalog/scheduling/launchd-installer.md](../../feature-catalog/scheduling/launchd-installer.md) | Feature-catalog source describing the implementation contract |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-skilled-bots/backend/lib/installer.ts` | `resolveIntakePort`, `intakePortHolder`, the reserved service ports and the refusal |
| `.skilled/bin/bots.cjs` | The `--port` option rules of `schedule install` |
| `.skilled/skills/system-skilled-bots/backend/tests/installer.vitest.ts` | Automated coverage of the port refusals |
| `.skilled/skills/system-skilled-bots/backend/tests/fixtures/launchctl-intercept.cjs` | The stand-in that answers every scheduler call |

---

## 5. SOURCE METADATA

- Group: Schedule Lifecycle
- Playbook ID: BOT-293
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `schedule-lifecycle/intake-port-taken-refusal.md`
