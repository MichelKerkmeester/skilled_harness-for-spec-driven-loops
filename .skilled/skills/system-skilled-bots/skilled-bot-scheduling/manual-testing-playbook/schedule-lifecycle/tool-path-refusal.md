---
title: "BOT-295 -- A host tool that is not on the path is refused"
description: "This scenario validates the tool path check for `BOT-295`. It focuses on the refusal of a service job install when its host tool is not on the path, and the install that succeeds once a stand-in tool is on the path."
version: 1.0.0.0
---

# BOT-295 -- A host tool that is not on the path is refused

This document captures the realistic user-testing contract, current behavior, execution flow, source anchors and metadata for `BOT-295`.

---

## 1. OVERVIEW

The operator installs the Signal daemon job on a machine where `signal-cli` is not on the path. The install is refused with `tool-path-invalid` and exit 4, because a scheduler starts a job with a bare path and a bare tool name would resolve nothing. The operator puts a stand-in tool on the path and installs again. That install is held and exits 0, and the job file pins the tool by its absolute path.

### Why This Matters

A service job runs one host tool and nothing else. If the tool is not pinned by absolute path, a fired job would run a different version or nothing at all. The refusal must arrive before any file is written, and it must name the fix.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for `BOT-295` and confirm the expected signals without contradictory evidence.

- Objective: Prove a daemon job install is refused `tool-path-invalid` with exit 4 when its host tool is not on the path, that nothing is written, and that the install is held with exit 0 once a stand-in tool is on the path, with the job file pinning that tool's absolute path.
- Real user request: `Install the Signal daemon job on this machine.`
- Prompt: `Install the Signal daemon job on this machine.`
- Expected execution process: build the world, install `daemon:signal` with no tool on the path, check that nothing was written, put a stand-in `signal-cli` on the path, install again, read the pinned path in the job file, then remove the world.
- Expected signals: the first install prints `bots: tool-path-invalid: daemon:signal needs its host tool on PATH or an absolute path to it: run bots setup channel signal; nothing changed` with exit 4, and no job file exists. The second install prints `bots: installed com.skilled.bots.<identity key>.daemon-signal at <job file>` and `bots: held disabled (first-install); nothing fires until: bots enable daemon:signal` with exit 0. The job file names the stand-in tool by its absolute path inside the world.
- Desired user-visible outcome: the operator sees the missing tool named, the fix named, and a held install once the tool exists.
- Pass/fail: PASS if the missing tool is refused with exit 4 and nothing written, and the install with the stand-in tool is held with exit 0 and pins the tool path. FAIL if the install proceeds without a tool, the refusal names another reason, or the job file names a bare tool name.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Install the Signal daemon job on this machine.`

> **Stand-in.** `pbots` loads the shipped intercept with `--require`, so every launchctl, systemctl and loginctl call is answered inside the world and logged. The account home is the world's own. No real scheduler is reached. The stand-in `signal-cli` is a shell script inside the world that exits 0. It is never started here, because a held install loads nothing.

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
mkdir -p "$W/checkout/bots" "$W/acct" "$W/state" "$W/skilled/.skilled/skills/.state" "$W/fake-bin"
git -C "$W/checkout" init -q && git -C "$W/skilled" init -q
printf '.skilled/skills/.state/*/*\n' > "$W/skilled/.gitignore"
ln -s "$REPO_ROOT/.skilled" "$W/checkout/.skilled"
printf '{"identity": "local/bots-playbook", "stateRoot": "%s"}\n' "$W/state" > "$W/checkout/bots/config.json"
# 2. Commit the world and define the helper. The intercept answers every scheduler call inside the world.
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook add -A
git -C "$W/checkout" -c user.email=playbook@example.invalid -c user.name=playbook commit -q --no-verify -m "bot world"
PB_PATH="$STUB_DIR:$(dirname "$NODE"):/usr/bin:/bin"
pbots() { HOME="$W/acct" BOTS_TEST_LAUNCHCTL_LOG="$W/calls.jsonl" BOTS_TEST_ACCOUNT_HOME="$W/acct" PATH="$PB_PATH" "$NODE" --require "$INTERCEPT" "$BOTS_CLI" "$@" --repo "$W/checkout" --skilled-tree "$W/skilled"; }
# 3. Install with no signal-cli on the path. The install is refused before anything is written.
pbots schedule install daemon:signal; echo "exit=$?"
find "$W/acct" -name '*daemon-signal*' | wc -l
# 4. Put a stand-in tool on the path and install again. The job file pins its absolute path.
printf '#!/bin/sh\nexit 0\n' > "$W/fake-bin/signal-cli" && chmod +x "$W/fake-bin/signal-cli"
PB_PATH="$W/fake-bin:$PB_PATH"
pbots schedule install daemon:signal; echo "exit=$?"
JOB="$(find "$W/acct" -name '*daemon-signal.plist' | head -1)"
grep -o "$W/fake-bin/signal-cli" "$JOB"
# Last. Remove the throwaway world.
rm -rf "$W" && unset -f pbots
```

### Expected

- `bots: tool-path-invalid: daemon:signal needs its host tool on PATH or an absolute path to it: run bots setup channel signal; nothing changed` with `exit=4`.
- The job file count for `daemon-signal` is `0`. The refused install wrote nothing.
- The second install prints its steps, then `bots: installed com.skilled.bots.local_2fbots-playbook.daemon-signal at <job file>`, then `bots: held disabled (first-install); nothing fires until: bots enable daemon:signal`, then `bots: next fire: UNKNOWN` and `bots: check: ok`. Then `exit=0`.
- The grep prints the stand-in tool's absolute path inside the world. The job file names the tool by that path, not by a bare name.

### Evidence

The refusal line with its exit, the zero count, the second install output with its exit, and the pinned tool path lines.

### Pass / Fail

- **Pass**: the missing tool is refused `tool-path-invalid` with exit 4 and nothing written, and the install with the stand-in tool is held with exit 0 and pins the tool's absolute path.
- **Fail**: the install proceeds with no tool, the refusal names another reason or another exit, a job file exists for the refused install, or the job file names a bare tool name.
- **Skip**: only when node or git is unavailable, naming that blocker.

### Failure Triage

1. The install proceeds with no tool: read the tool path check in `installSchedule` in `.skilled/skills/system-skilled-bots/backend/lib/installer.ts` and `findOnPath` in `.skilled/skills/system-skilled-bots/backend/lib/host-tools.ts`.
2. The refusal names another fix: the detail is built in `installSchedule` in `.skilled/skills/system-skilled-bots/backend/lib/installer.ts`.
3. The job file names a bare tool name: read `renderDaemonPlist` in `.skilled/skills/system-skilled-bots/backend/lib/plist-render.ts`.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and scenario summary |
| `schedule-lifecycle/tool-path-refusal.md` | Canonical per-feature execution contract |
| [../../feature-catalog/scheduling/launchd-installer.md](../../feature-catalog/scheduling/launchd-installer.md) | Feature-catalog source describing the implementation contract |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-skilled-bots/backend/lib/installer.ts` | The tool path check and the `tool-path-invalid` refusal |
| `.skilled/skills/system-skilled-bots/backend/lib/host-tools.ts` | `HOST_TOOLS` and `findOnPath` |
| `.skilled/skills/system-skilled-bots/backend/lib/plist-render.ts` | `renderDaemonPlist` and the pinned tool path |
| `.skilled/skills/system-skilled-bots/backend/tests/installer.vitest.ts` | Automated coverage of the tool path refusal |
| `.skilled/skills/system-skilled-bots/backend/tests/fixtures/launchctl-intercept.cjs` | The stand-in that answers every scheduler call |

---

## 5. SOURCE METADATA

- Group: Schedule Lifecycle
- Playbook ID: BOT-295
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `schedule-lifecycle/tool-path-refusal.md`
