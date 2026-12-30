---
title: "skilled-bot-scheduling: Manual Testing Playbook"
description: "Operator index for the skilled-bot-scheduling mode: previewing, installing, holding and removing a schedule, the routine block, and the switches that pause or disable a bot."
version: 1.0.0.0
---

# skilled-bot-scheduling: Manual Testing Playbook

> **EXECUTION POLICY**: Every scenario runs for real. The one stand-in is the model: the shipped test executor, `backend/tests/fixtures/stub-executor`, stands first on PATH, so the real installer, runner and switches run and no model is called. The only verdicts are `PASS`, `FAIL` or `SKIP`, and every `SKIP` names its blocker.

<!-- MANUAL_PLAYBOOK_RESULT_PERSISTENCE_CONTRACT -->
> **COMPLETION**: A scenario run is complete only after its `PASS`, `FAIL` or `SKIP` outcome and reason are recorded into `.skilled/skills/system-skilled-bots/benchmark/reports/<dated-run-label>/` by the recorder command in `.skilled/skills/system-skilled-bots/benchmark/README.md` section 4, with `--playbook .skilled/skills/system-skilled-bots/skilled-bot-scheduling/manual-testing-playbook`. The command passes `--grader` and `--evidence-class` so the record names who judged it and whether it ran on a stub or on a live model. A run never edits this corpus.

This is the operator index for previewing, installing, holding and removing a schedule, the routine block, and the switches that pause or disable a bot. The routing scenarios of this mode and the scenarios of the terminal screen stand in the [hub playbook](../../manual-testing-playbook/manual-testing-playbook.md).

---

## 1. OVERVIEW

Each scenario stands in one file with its prompt, its commands and its expected signals. A scenario id is unique across the hub playbook and all five mode playbooks, so a new scenario takes the next free number of the hub.

### Realistic Test Model

1. An operator phrases a request the way a user would.
2. The operator runs the commands of the scenario and records each command, its output and its exit status.
3. The scenario passes only when every expected signal appears and nothing contradicts it.

---

## 2. GLOBAL PRECONDITIONS

- The working directory is the repository root.
- Runtime scenarios need macOS, node, git and the installed dependencies under `.skilled/skills/system-skilled-bots/backend/node_modules`. BOT-021, BOT-036 and BOT-038 also need the user launchd domain. BOT-208 needs `age` and `age-keygen` on PATH.
- Three scenarios write outside their temp folder: BOT-021, BOT-036 and BOT-038 each install a launchd job into the account's `~/Library/LaunchAgents`. BOT-021 never enables its job and its last step removes it. BOT-036 enables its job so it can fire at the computed slot, and BOT-038 installs a fifteen-minute job. Both remove what they installed.
- Run the runtime scenarios from a plain terminal, never from inside an AI runtime session. The CLI refuses `run`, `drain` and `answer` from a bot child with `bots: child-write-refused` and exit 2, and the recursion guard refuses a dispatch whose ancestry names an executor. That is a setup `SKIP`, not a product `FAIL`.
- Neither the repository path nor any temp path may contain an executor word: `claude`, `codex`, `opencode` or `vibe`.
- Every scenario with a throwaway world uses the identity `local/bots-playbook`, a `pb-` bot id and a state root inside its own temp folder, so it never touches a real bot's state.

---

## 3. GLOBAL EVIDENCE REQUIREMENTS

- The full terminal transcript of the scenario's command block, with every `exit=` line.
- Whatever the scenario's Evidence section names, such as a `records` line, a folder listing or a status output.

---

## 4. DETERMINISTIC COMMAND NOTATION

- Each scenario gives one bash block, run in order in one shell. A block that builds a throwaway world removes it in its last step.
- `pbots <verb> ...` runs `.skilled/bin/bots.cjs` with HOME inside the world, PATH starting at the stub executor and `--repo` pointing into the world. The block defines it.
- `records` prints one line per run record under the world's state root: run id, bot id, exit reason, exit class, delivery entries, worktree path and worktree evidence, separated by ` | `.
- `echo "exit=$?"` after a command shows its exit status: 0 completed, 1 run failure, 2 usage, 3 recursion guard, 4 refused before dispatch, 5 awaiting decision, 6 a chat message that waits for a busy bot or its provider, 70 internal error.

---

## 5. REVIEW PROTOCOL AND RELEASE READINESS

- A scenario passes only when every expected signal appears, every exit matches and the record, folder or status evidence agrees with the printed lines.
- A `SKIP` names its blocker: the platform, a missing tool, a missing login or an executor word in the environment.
- The mode is ready only when no scenario is `FAIL` and BOT-021, BOT-036 and BOT-038 show their job file and label gone after uninstall. A `SKIP` of one of the three still runs its removal step if an install happened.

---

## 6. SUB-AGENT ORCHESTRATION AND WAVE PLANNING

- BOT-020, BOT-035, BOT-037, BOT-039, BOT-181 and BOT-208 build their own temp world, so they can run side by side.
- BOT-021, BOT-036 and BOT-038 run one at a time and after all others, because each writes into the account's launchd domain. BOT-036 holds that domain for minutes while it waits for its slot. Confirm every removal step ran before the wave ends.
- No wave may run from inside an AI runtime session.

---

## 7. SCHEDULE LIFECYCLE (`BOT-020..BOT-021`, `BOT-181`, `BOT-208`)

Four scenarios on stopping and scheduling a bot, BOT-181 through the Linux systemd seams. BOT-208 loses a host and comes back on another one from an encrypted backup. BOT-021 writes into the account's launchd domain, and it ends by removing what it installed. BOT-036 and BOT-038 install launchd jobs too, and the wave plan runs all three one at a time.

### BOT-020 | Pause and disable stop a bot's runs until lifted

#### Description
Verify pause and disable each refuse a run with their own cause, and lifting both lets a run complete.

#### Scenario Contract
Prompt: `Stop my bot from running for now, then let it run again.`

Expected signals: `refused before dispatch (paused)` and `refused before dispatch (disabled)`, each with exit 4, then a completed run.

#### Test Execution
> **Feature File:** [BOT-020](schedule-lifecycle/pause-and-disable-switches.md)

### BOT-021 | A schedule installs held disabled and uninstalls cleanly

#### Description
Verify a first install is linted, held disabled and visible in status, and that uninstall leaves no job file and no loaded label.

#### Scenario Contract
Prompt: `Put my bot on a weekday schedule, but do not let it fire yet. Then take the schedule off again.`

Expected signals: `bots schedule install drain --repo <checkout without .skilled>` prints `bots: runner-unresolved: <path> is missing; install Skilled in that checkout or link its .skilled folder, then run this again` with `exit=4`, and `bots schedule preview <missing bot>` prints `bots: read failed: <bot> BOT.md: definition-missing` with `exit=4`. Both checks happen before the normal held install. Install exits 0 and prints `bots: installed <label> at <plist path>`, `bots: held disabled (...); nothing fires until: bots enable pb-weekday` and `bots: next fire: ...`. The label starts with `com.skilled.bots.`. Uninstall exits 0 and prints `bots: removed <label>`.

#### Test Execution
> **Feature File:** [BOT-021](schedule-lifecycle/schedule-install-held-and-removed.md)

### BOT-181 | A schedule installed through the Linux seams writes a persistent systemd timer, fires its service command and is removed

#### Description
Verify the installer's systemd seams hold a first install with no unit, write a service and a persistent timer on enable through `systemctl --user`, run the bot when the service command starts, and remove the units and the job file, against a stand-in `systemctl`.

#### Scenario Contract
Prompt: `Run my bot on a schedule on my Linux box.`

Expected signals: `hold: first-install loaded: false units: none`, the `.service` and `.timer` after enable, `Persistent=true`, `both days: Mon *-*-* 09:00:00 / *-*-01 09:00:00`, `interval timer persistent: no`, `newline in a path: systemd-job-invalid WorkingDirectory`, `fire: bots: pb-timer run <run id> completed exit=0`, `units: none` after disable and `job file: gone`.

#### Test Execution
> **Feature File:** [BOT-181](schedule-lifecycle/systemd-timer-backend.md)

### BOT-208 | Lose a host and come back on another one

#### Description
Verify an encrypted backup from one state root restores into another one as standby, with a waiting request in quarantine and a waiting message in the dead letter list and no drain running.

#### Scenario Contract
Prompt: `My server died. Bring my bots back on this machine from the backup.`

Expected signals: `bots: backup written to <file> (<n> bytes, <n> files)` with `exit=0`, the planted secret count `0` in the backup file, `bots: restored <file> as standby` with waiting lines for the seeded request and message, `host-not-active` with `exit=4` from the drain, and `msg-208` in the dead letter list.

#### Test Execution
> **Feature File:** [BOT-208](schedule-lifecycle/host-backup-restore.md)

---

## 8. ROUTINES (`BOT-035..BOT-039`)

Five scenarios on the routine block, the cron slot computed from the current clock, the until check, the fifteen-minute floor and fatigue after ten failures.

### BOT-035 | A routine block renders on the routines verb and its conflicts are refused

#### Description
Verify a routine block renders on the routines verb and its conflicts are refused.

#### Scenario Contract
Prompt: `Show me every routine in this repo with what it does and when it runs, then tell me why these two bots are rejected.`

Expected signals: the empty list exits 0, the valid bot renders one row with its what, its summary, `act` and its until, the JSON object carries all twelve fields and the two conflicts exit 4 with `definition-malformed` naming `routine-trigger-conflict` and `routine-tell-with-targets`.

#### Test Execution
> **Feature File:** [BOT-035](routines/routine-block-renders.md)

### BOT-036 | A cron start fires at the slot computed from the current clock

#### Description
Verify a cron start fires at the slot computed from the current clock.

#### Scenario Contract
Prompt: `Set my bot to run two minutes from now, wait for it, and show me it actually ran. Then show me why a one-minute schedule is rejected.`

Expected signals: the summary names the computed hour and minute, the install holds the job disabled and prints a next-fire line reading `UNKNOWN`, one run record exists after the slot and the one-minute cron is refused `routine-floor-15-minutes` by the checker with exit 1 and by the install with exit 4.

#### Test Execution
> **Feature File:** [BOT-036](routines/cron-start-fires-at-computed-slot.md)

### BOT-037 | An until check sets completed only when it exits zero

#### Description
Verify an until check sets completed only when it exits zero.

#### Scenario Contract
Prompt: `My bot should stop once its summary exists. Run it until that happens, then show me it refuses to run again.`

Expected signals: the first record carries `until.met` false, the second carries true with `untilMetAt` stamped, the routine row reads `completed`, the next run exits 4 with `routine-completed` and the prose-only bot exits 0 and stays enabled and the two malformed bots exit 4 with `definition-malformed` naming their own reason.

#### Test Execution
> **Feature File:** [BOT-037](routines/until-outcome-completes.md)

### BOT-038 | A cron under fifteen minutes is refused by the checker and by the install

#### Description
Verify a cron under fifteen minutes is refused by the checker and by the install.

#### Scenario Contract
Prompt: `Show me the shortest schedule my bot is allowed to have, and that anything faster is rejected before it is installed.`

Expected signals: the checker prints `FAIL: routine-floor-15-minutes` for the five-minute and fourteen-minute bots and exits 1, the installer exits 4 with `routine-floor-15-minutes` for both, the fifteen-minute bot installs with exit 0 and the list holds one row.

#### Test Execution
> **Feature File:** [BOT-038](routines/floor-fifteen-minutes.md)

### BOT-039 | Ten consecutive failures fatigue a bot and one enable brings it back

#### Description
Verify ten consecutive failures fatigue a bot and one enable brings it back.

#### Scenario Contract
Prompt: `My bot keeps failing. Show me it stops after ten tries, then turn it back on and show me it runs again.`

Expected signals: the tenth run sets `switch` to `fatigued` with `failureStreak` reading `10`, the inbox lists the first failure's notice and the tenth run's fatigue item under `pb-fail`, the next run exits 4 with `routine-fatigued`, the enable exits 0 and answers the fatigue item, and the row returns to `enabled` with a zero streak.

#### Test Execution
> **Feature File:** [BOT-039](routines/fatigue-after-ten-failures.md)

---

## 9. AUTOMATED TEST CROSS-REFERENCE

The runtime's automated suites cover the same behavior with stubbed hosts.

| Test Module | Coverage | Playbook Overlap |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/tests/runner.vitest.ts` | Manual runs and records | BOT-020 |
| `.skilled/skills/system-skilled-bots/backend/tests/switches.vitest.ts` | Pause and disable switches | BOT-020 |
| `.skilled/skills/system-skilled-bots/backend/tests/installer.vitest.ts` | Install, hold and uninstall | BOT-021 |
| `$REPO_ROOT/.skilled/skills/system-skilled-bots/backend/tests/routine.vitest.ts` | Routine blocks, cron slots, until and the floor | BOT-035, BOT-036, BOT-037, BOT-038 |
| `$REPO_ROOT/.skilled/skills/system-skilled-bots/backend/tests/routine-state.vitest.ts` | Fatigue and the routine switches | BOT-039 |
| `.skilled/skills/system-skilled-bots/backend/tests/systemd-backend.vitest.ts` | Golden systemd units and the install transaction through the Linux seams | BOT-181 |

---

## 10. FEATURE CATALOG CROSS-REFERENCE INDEX

The feature inventory of this mode lives in [`../feature-catalog/feature-catalog.md`](../feature-catalog/feature-catalog.md). Every row names the catalog entry its scenario exercises most directly. An entry that serves several modes stands in the hub catalog.

| Feature ID | Feature Name | Category | Feature File | Catalog Entry |
|---|---|---|---|---|
| BOT-020 | Pause and disable stop a bot's runs until lifted | Schedule Lifecycle | [BOT-020](schedule-lifecycle/pause-and-disable-switches.md) | [stop-switches](../feature-catalog/operator-loop/stop-switches.md) |
| BOT-021 | A schedule installs held disabled and uninstalls cleanly | Schedule Lifecycle | [BOT-021](schedule-lifecycle/schedule-install-held-and-removed.md) | [launchd-installer](../feature-catalog/scheduling/launchd-installer.md) |
| BOT-035 | A routine block renders on the routines verb and its conflicts are refused | Routines | [BOT-035](routines/routine-block-renders.md) | [routine-layer](../feature-catalog/routines/routine-layer.md) |
| BOT-036 | A cron start fires at the slot computed from the current clock | Routines | [BOT-036](routines/cron-start-fires-at-computed-slot.md) | [routine-layer](../feature-catalog/routines/routine-layer.md) |
| BOT-037 | An until check sets completed only when it exits zero | Routines | [BOT-037](routines/until-outcome-completes.md) | [routine-layer](../feature-catalog/routines/routine-layer.md) |
| BOT-038 | A cron under fifteen minutes is refused by the checker and by the install | Routines | [BOT-038](routines/floor-fifteen-minutes.md) | [routine-layer](../feature-catalog/routines/routine-layer.md) |
| BOT-039 | Ten consecutive failures fatigue a bot and one enable brings it back | Routines | [BOT-039](routines/fatigue-after-ten-failures.md) | [routine-layer](../feature-catalog/routines/routine-layer.md) |
| BOT-181 | A schedule installed through the Linux seams writes a persistent systemd timer, fires its service command and is removed | Schedule Lifecycle | [BOT-181](schedule-lifecycle/systemd-timer-backend.md) | [launchd-installer](../feature-catalog/scheduling/launchd-installer.md) |
| BOT-208 | Lose a host and come back on another one | Schedule Lifecycle | [BOT-208](schedule-lifecycle/host-backup-restore.md) | [launchd-installer](../feature-catalog/scheduling/launchd-installer.md) |
