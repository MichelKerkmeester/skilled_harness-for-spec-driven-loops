---
title: "Heavy-run queue"
description: "Runs one test suite, build, benchmark or render at a time on a machine, in order of arrival across every session and repository."
trigger_phrases:
  - "heavy-run queue"
  - "heavy-run status"
  - "one test suite at a time on this machine"
  - "machine-wide test lock"
version: 1.0.0.0
---

# Heavy-run queue

## 1. OVERVIEW

Several sessions on one machine used to start full test suites at the same moment. The machine slowed down and time-limited tests failed on good code. `.skilled/bin/heavy-run` puts those commands in one queue, so they run one after the other.

When to run a suite at all is a separate rule. [Test timing](../../../sk-code/shared/references/universal/evidence-and-proof.md) owns it.

---

## 2. HOW IT WORKS

### One Slot For The Machine

`heavy-run run -- <command>` joins the queue and waits for the slot. Every session and repository of one user shares that slot, because the state sits in `~/.local/share/heavy-run` or in `HEAVY_RUN_STATE`. The command runs at low CPU priority in its own process group, and `heavy-run` returns its exit code. While it waits, it names the running command once a minute.

A nested call starts directly, so a script may use `heavy-run` inside another run. A GitHub Actions job also starts directly.

### Limits

A run stops after 45 minutes, counted from the moment the command starts, and exits 124. `--limit <minutes>` changes that. `--never-stop` protects an install: no limit, stop signal or later run ever signals its command.

When a `heavy-run` is killed, its command keeps its turn. The next run waits for it and stops it only past its own limit.

### Queue Control

`status` shows the running command, the queue and a pause. `pause [minutes]` holds new runs back for 60 minutes by default, and `resume` ends the pause. A running command continues during a pause.

### The Optional Guard

The `heavy-run-guard` hook refuses a shell command that starts a full suite or build outside the queue. It is off until `SYSTEM_HEAVY_RUN_GUARD_ENABLED` is set. A script file that starts a suite stays out of its reach.

### Limits Of The Platform

The script needs Python 3 and the `fcntl` module, which exists on macOS and Linux only.

---

## 3. SOURCE FILES

### Implementation

| File | Layer | Role |
|------|-------|------|
| `.skilled/bin/heavy-run` | Script | Holds the queue, the limits and the leftover handling |
| `.skilled/hooks/cli-dispatch/lib/heavy-run-required.mjs` | Hook library | Names the suite or build a command would start outside the queue |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `.skilled/bin/tests/heavy-run.test.cjs` | Automated test | Covers the queue order, the limits, a killed wrapper, never-stop commands, pause and nesting |
| `.skilled/hooks/cli-dispatch/lib/heavy-run-required.test.mjs` | Automated test | Covers refused and allowed commands |
| `.skilled/skills/system-spec-kit/manual-testing-playbook/tooling-and-scripts/heavy-run-queue.md` | Manual playbook | Scenario 498, two runs that take turns |

---

## 4. SOURCE METADATA

- Group: Tooling and Scripts
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `tooling-and-scripts/heavy-run-queue.md`
