---
title: "Detached Runs"
description: "Runs a loop under a process of its own that goes on after the chat that started it hands over or closes."
trigger_phrases:
  - "detached loop run"
  - "run a loop detached"
  - "detached run files"
  - "loop lead forms"
  - "detached run stop guard"
importance_tier: important
contextType: reference
version: 1.0.1.0
---

# Detached Runs

A detached run is a loop of `/deep:loop` led by a process of its own. It runs in parallel with the chat that started it and it goes on when that chat hands over to a new session or closes. The user can start it, see it, stop it and find it again. This reference defines the lead, the command line, the files, the end phases and the handover.

---

## 1. OVERVIEW

### Purpose

Read this before you start, stop or resume a detached run and before you write a worker that a detached lead dispatches. The loop contract in [the loop contract](./loop-contract.md) still owns the goal row, the `loop.md` table and the state log. A detached run changes who leads the loop, never what the loop records.

### When to Use

Use a detached run when the loop outlives one chat. A long rotation, a loop that waits on a slow suite or a loop the operator wants to watch from a second session all fit. Use the attached form when the work needs the chat that drafted it.

---

## 2. WHY THE LEAD IS A PROCESS OF ITS OWN

A subagent, a Workflow run and a background task of the session cannot lead a detached loop. The Stop hook parks the handover while one of them runs, so the chat cannot hand over cleanly. Each of them also dies with the session process, so the loop dies at the first handover or close.

A process started with its own session and group, from a foreground call that returns, does not park the handover and survives the exit of the parent. That process is the lead. The CLI starts it detached and returns at once, so the chat that asked for the run keeps its own turn.

Two facts the lead rests on, tested on 24 December 2026:

- A pid alone does not prove identity. The operating system hands a dead process's pid to a later process. Every liveness read compares the start time of the process under the recorded pid with the start time the run recorded. The rule is the one `processStartToken` uses in `runtime/lib/deep-loop/loop-lock.ts`: `ps -o lstart= -p <pid>` with `PATH=/bin:/usr/bin LC_ALL=C TZ=UTC` and the spaces collapsed.
- `claude -p` ends background work after a while unless `CLAUDE_CODE_PRINT_BG_WAIT_CEILING_MS=0`. The driver sets that variable on every wake.

A child also inherits `SKILLED_LOOP_*`, `CLAUDE_PID`, `CLAUDE_CODE_SESSION_ID`, the messaging socket and token and `CLAUDECODE` from its parent. The driver therefore starts each wake with an allow list of variables instead of the inherited environment.

---

## 3. THE TWO FORMS OF THE LEAD

| `--lead` | Meaning | When |
|---|---|---|
| `one` (default) | One conversation leads the whole loop. The driver starts it once with a fixed session id and wakes the same conversation when its turn ends before the loop has ended | The work needs a memory of what was tried |
| `fresh` | A new conversation for each round. All it knows stands in the packet | Long loops with independent rounds |

The lead kinds are `one` and `fresh`. Another kind is refused with exit 2 and a message that says so. The items of the loop keep their own executors from `loop.md`, any kind. The lead form changes the conversation that runs the rounds, not the executor an item names.

---

## 4. THE COMMAND LINE

The CLI is `deep-loop/scripts/detached.cjs`. It is CommonJS and uses only Node built-ins. JSON goes to standard output like `loop.cjs` and messages for people go to standard error. Exit codes: 0 done, 1 refused, 2 wrong use.

### Start

```bash
node .skilled/skills/system-deep-loop/deep-loop/scripts/detached.cjs start --packet <dir> --model <id> --allow-unattended "<the operator's words>" [--lead one|fresh] [--effort <level>] [--max-hours <n>]
```

`start` refuses with exit 1 when any of these holds:

- `loop.cjs status` for the packet does not exit 0.
- Its stop is not `continue`.
- The state log has no `rebind` row.
- A detached run for this packet is alive already.
- `STOP` exists.

`--allow-unattended` is required. The lead runs without permission prompts, so the operator has to say yes to that. The words go into `driver.json`. A missing or empty value exits 2 with the reason. `--max-hours` defaults to 48. The round cap is the one the loop has recorded, never a second one.

A start prints `{ok, pid, startToken, packet, lead, model, statusFile, noteLine}` and returns at once. The command writes a provisional `driver.json` with pid, pgid and start token at once after the spawn. The driver completes that record and takes `driver.claim` as its first action, so a reader right after a start never sees a gap, even when the starter dies before the record is written.

### Status

```bash
node .skilled/skills/system-deep-loop/deep-loop/scripts/detached.cjs status --packet <dir>
```

`status` prints `{state, pid, phase, wake, heartbeatAgeSeconds, loopStop, reason, startedAt, lead, model, session, wakeGroup}`. `state` is `alive`, `dead`, `reused`, `unverified` or `none`. `alive` means the recorded process still leads the run and its identity is proven. `dead` means it is gone. `reused` means the pid now belongs to a process that started at another time, so signalling it would hit an unrelated process. `unverified` means the pid lives but the start token or pgid does not verify, so nothing may be signalled. A start refuses while it lives and names the file to remove when you are sure no run is alive. `none` means no run was ever recorded. `wakeGroup` names a recorded wake group that may still run after the driver is gone. Its state is `running`, `gone`, `reused` or `unverified`. It is null when none is recorded. The exit code is 0 for each of these states.

### Stop

```bash
node .skilled/skills/system-deep-loop/deep-loop/scripts/detached.cjs stop --packet <dir> [--grace-seconds <n>]
```

`stop` takes the start lock first and waits up to the ready timeout for a live owner. When it cannot get the lock it writes `STOP` and exits 1 with the reason. It then makes `STOP`, waits up to the grace (default 60 seconds), then sends TERM to the process group, only when the start time still matches. A record that cannot be verified is never signalled. The stop writes `STOP` so a real driver ends by itself, says it cannot verify the process, names the file to remove when no run is alive and exits 1. A recorded wake group that still runs after the driver is gone is ended after the same identity check. It never searches for a process by name. It prints how the run ended. The exit code is 0 when the run no longer runs.

### Note line

```bash
node .skilled/skills/system-deep-loop/deep-loop/scripts/detached.cjs note-line --packet <dir>
```

`note-line` prints one plain line. It is the exact entry for `Running workers:` of a handoff note: `pid <pid> log <absolute path of driver.log> collect node <absolute path of detached.cjs> status --packet <dir> (start <token>). Alive: go on and read it at each check. Reused or dead: read status.json and the end of the log, start it again only when phase names no end`. The line carries no ` | ` inside, because a pipe separates entries in the note. A path is single-quoted when it holds anything beyond letters, digits and `._/-`, so the collect command can be pasted as it stands. The exit code is 1 when no run is recorded. The log the line names is `driver.log`, which holds the driver's own output only. A wake's output lives in the wake files that section 5 names.

---

## 5. THE FILES

A detached run keeps its records under `<packet>/.detached/`:

| File | What it holds |
|---|---|
| `.gitignore` | `*` so nothing of a run is committed |
| `driver.json` | `pid`, `pgid`, `startToken`, `lead`, `model`, `effort`, `session`, `startedAt`, `maxHours`, `allowUnattended`, `wakes`, `wakeGroup` |
| `start.lock` | The start lock. It guards against two starts at once |
| `driver.claim` | The driver's own claim. pid and start token, taken as its first action and held for its whole life |
| `driver.log` | The driver's own output. A wake's output lives in the wake files below |
| `status.json` | The phase, the wake count, the loop stop and the reason, rewritten every 20 seconds |
| `heartbeat` | The last heartbeat time, rewritten every 20 seconds |
| `STOP` | The stop request. Its presence ends the run |
| `wakes/<NNN>.jsonl` | The streamed output of one wake attempt. Attempts are numbered, so a retry after a usage limit gets the next number |
| `wakes/<NNN>.err` | The error output of the same attempt |

The shared reads live in one place, `deep-loop/scripts/detached-state.cjs`, so the CLI, the driver and the `loop.cjs status` block never carry a second copy of the pid rule.

---

## 6. THE DRIVER

The driver is `deep-loop/scripts/detached-driver.cjs`. `start` spawns it with `spawn(process.execPath, [...], {detached: true, stdio: [ignore, log, log]})` and `unref`. It passes only `HOME USER LOGNAME PATH SHELL TMPDIR LANG` from the parent.

One wake runs:

```bash
claude -p <short prompt> --model <id> [--effort <level>] --permission-mode bypassPermissions --permission-prompts none --disallowedTools AskUserQuestion --output-format stream-json --verbose
```

With lead `one` the first wake adds `--session-id <uuid>` and every later wake adds `--resume <uuid>`. With lead `fresh` every wake adds a new `--session-id`. Each wake sets `AI_SESSION_CHILD=1`, `CLAUDE_CODE_PRINT_BG_WAIT_CEILING_MS=0` and `DEEP_LOOP_STOP_FILE=<path of STOP>`. Output goes to a file, never to a pipe.

The prompt names the packet and says: read the recorded loop, follow `deep-loop/SKILL.md` "Run the Loop", record only through `loop.cjs`, end the turn when `loop.cjs status` shows a stop, no person answers.

After each wake the driver reads `loop.cjs status`. The waits can be shortened for tests by environment variables that start with `DEEP_LOOP_DETACHED_TEST_`. A test puts a fake `claude` first in `PATH`. No test calls a model.

---

## 7. THE END PHASES

`status.json` carries one phase. While the driver lives the phase is `starting`, `working`, `between` or `waiting-limit`. The end phases are:

| Phase | When the driver takes it |
|---|---|
| `done` | `loop.cjs status` reports `done` |
| `capped` | `loop.cjs status` reports `capped` |
| `no_progress` | `loop.cjs status` reports `no_progress` |
| `stuck` | Three wakes in a row add no row to `loop-state.jsonl` |
| `needs-sign-in` | A wake ends on a sign-in error |
| `wrong-model` | The first init line of a wake names a model other than the asked one |
| `stopped` | `STOP` exists or the driver takes TERM |
| `timeout` | The run reaches `--max-hours`, counted in running time |

A usage limit waits 20 minutes and tries again, at most 40 times, under the phase `waiting-limit`. A wake whose output is quiet for 60 minutes is ended and woken again. The hour cap and the quiet timeout both count running time, so a machine sleep or a clock step counts almost nothing. Heartbeat and `status.json` are rewritten every 20 seconds.

On TERM or STOP the driver ends its own child group first.

---

## 8. THE YES TO RUN WITHOUT PERMISSION PROMPTS

The lead runs with `--permission-mode bypassPermissions` and `--permission-prompts none`. `AskUserQuestion` is disallowed. No person answers inside the run. Every question the lead would ask stays unanswered, so the loop must be able to end its turn on its own.

That is why `--allow-unattended` is required and why its words are recorded in `driver.json`. The operator says yes to running without permission prompts in their own words. The approval display of `/deep:loop` names what that yes means before it records it. `:auto` never invents the yes: with `--detached` and no recorded yes it stops and asks for it once.

---

## 9. WORKERS IN A SESSION OF THEIR OWN

On TERM or STOP the driver ends its own child group first. A worker that the lead started in a session of its own is not in that group. The signal never reaches it.

Such a worker must watch `DEEP_LOOP_STOP_FILE`. The driver sets that variable to the path of `STOP` on every wake. A worker that inherits it reads the file at each check. When the file exists the worker ends its own work and exits. A worker that does not watch the file keeps running after the run has ended, so every session-of-their-own worker watches it.

---

## 10. THE COMMAND SURFACE

`/deep:loop` takes the flags `--detached`, `--lead=one|fresh` and `--lead-model=<id>`.

`:confirm` asks in the setup prompt: "Where should this loop run? A) here, in this chat (Recommended for short loops) B) on its own beside this chat, it goes on after a handover". With B it asks the form of the lead and its model. The approval display asks for the yes to run without permission prompts, naming what that means.

`:auto` runs attached, always, unless `--detached` was given. With `--detached` and no recorded yes it stops and asks for it once, it never invents one.

After a start the chat prints the state, how to look and how to stop. It does not dispatch items itself: one lead per packet. A resume of a packet whose detached run is alive shows the status and does not start a second lead.

`/deep:research` and `/deep:review` do not support a detached run in this version, because their fan-out runner ends with its parent.

---

## 11. HANDOVER

The `Running workers:` entry of `note-line` is the way a next session finds the run. The receiver compares the start time when the entry carries one and treats a mismatch as dead. It starts a dead run again only when its status names no end phase.

The handoff command and protocol name the detached form beside the existing worker form. Nothing in the parser of `prepare` changes: `pid <digits>` stays the only thing it needs.

---

## 12. THE STATUS BLOCK IN LOOP.CJS

`loop.cjs status` gains a block `detached` with the output of the status read when `<packet>/.detached/driver.json` exists. It is unchanged when that file does not exist. The block carries the same fields `detached.cjs status` prints, so one read answers both what the loop is doing and who leads it.
