---
title: "skilled-bot-scheduling: Manual Testing Playbook"
description: "Operator index for the skilled-bot-scheduling mode: previewing, installing, holding and removing a schedule, the routine block, and the switches that pause or disable a bot."
version: 1.0.7.0
---

# skilled-bot-scheduling: Manual Testing Playbook

> **EXECUTION POLICY**: Every scenario runs for real. The one stand-in is the model: the shipped test executor, `backend/tests/fixtures/stub-executor`, stands first on PATH, so the real installer, runner and switches run and no model is called. The only verdicts are `PASS`, `FAIL` or `SKIP`, and every `SKIP` names its blocker.

<!-- MANUAL_PLAYBOOK_RESULT_PERSISTENCE_CONTRACT -->
> **COMPLETION**: A scenario run is complete only after its `PASS`, `FAIL` or `SKIP` outcome and reason are recorded into `.skilled/skills/system-skilled-bots/manual-testing-playbook/z_benchmark/reports/<dated-run-label>/` by the recorder command in `.skilled/skills/system-skilled-bots/manual-testing-playbook/z_benchmark/README.md` section 4, with `--playbook .skilled/skills/system-skilled-bots/skilled-bot-scheduling/manual-testing-playbook`. The command passes `--grader` and `--evidence-class` so the record names who judged it and whether it ran on a stub or on a live model. A run never edits this corpus.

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
- BOT-290 through BOT-297 also load the stand-in scheduler intercept, `backend/tests/fixtures/launchctl-intercept.cjs`, with node's `--require`, so their install verbs answer through it and touch no real launchd or systemd. BOT-294 puts a small world-local wrapper in front of that intercept to seed a metered key.
- `records` prints one line per run record under the world's state root: run id, bot id, exit reason, exit class, delivery entries, worktree path and worktree evidence, separated by ` | `.
- `echo "exit=$?"` after a command shows its exit status: 0 completed, 1 run failure, 2 usage, 3 recursion guard, 4 refused before dispatch, 5 awaiting decision, 6 a chat message that waits for a busy bot or its provider, 7 host too busy for a backup, 70 internal error.

---

## 5. REVIEW PROTOCOL AND RELEASE READINESS

- A scenario passes only when every expected signal appears, every exit matches and the record, folder or status evidence agrees with the printed lines.
- A `SKIP` names its blocker: the platform, a missing tool, a missing login or an executor word in the environment.
- The mode is ready only when no scenario is `FAIL` and BOT-021, BOT-036 and BOT-038 show their job file and label gone after uninstall. A `SKIP` of one of the three still runs its removal step if an install happened.

---

## 6. SUB-AGENT ORCHESTRATION AND WAVE PLANNING

- BOT-020, BOT-035, BOT-037, BOT-039, BOT-181, BOT-208 and BOT-290 through BOT-297 build their own temp world, so they can run side by side.
- BOT-021, BOT-036 and BOT-038 run one at a time and after all others, because each writes into the account's launchd domain. BOT-036 holds that domain for minutes while it waits for its slot. Confirm every removal step ran before the wave ends.
- No wave may run from inside an AI runtime session.

---

## 7. SCHEDULE LIFECYCLE (`BOT-020..BOT-021`, `BOT-181`, `BOT-208`, `BOT-290..BOT-297`, `BOT-367`)

Thirteen scenarios on stopping and scheduling a bot, BOT-181 through the Linux systemd seams. BOT-367 runs a server update that proves itself or puts the old version back, with stand-ins for docker and systemctl. BOT-208 loses a host and comes back on another one from an encrypted backup. BOT-021 writes into the account's launchd domain, and it ends by removing what it installed. BOT-036 and BOT-038 install launchd jobs too, and the wave plan runs all three one at a time. BOT-290 through BOT-297 preview a schedule, install the reserved-id jobs held, refuse a bad channel, a bad provider, a taken port, a metered key and a missing host tool, install with and without `--full-access`, and pause a weekday schedule in a conversation. They load the stand-in scheduler intercept, so they touch no real scheduler.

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

### BOT-290 | A schedule previews its next fire times and refuses a start that is not cron

#### Description
Verify a preview prints the phrase, the cron and the next five fire times, and that a manual start and the drain id are refused.

#### Scenario Contract
Prompt: `Show me when my weekday bot would fire, and why my manual bot cannot be scheduled.`

Expected signals: `bots: pb-weekday fires weekdays 09:00 (0 9 * * 1-5) in <zone>` then five `<time>` lines with `exit=0`, `bots: schedule-not-cron: pb-manual has a manual start, so it has no schedule to preview` and `bots: schedule-not-cron: drain has no bot schedule`, each with `exit=4`, `calls: none`, and both counts `0`.

#### Test Execution
> **Feature File:** [BOT-290](schedule-lifecycle/schedule-preview-and-not-cron-refusal.md)

### BOT-291 | A listener job installs held and a bad channel is refused

#### Description
Verify a listener job installs held on first install with its channel in the job arguments, and that a channel no listener job runs is refused.

#### Scenario Contract
Prompt: `Keep my Telegram listener alive, and tell me why my made-up channel cannot have one.`

Expected signals: `bots: installed com.skilled.bots.local_2fbots-playbook.listen-telegram at <job file>` then `bots: held disabled (first-install); nothing fires until: bots enable listen:telegram` with `exit=0`, the job arguments naming `channel`, `listen` and `telegram`, the record printing `"hold": "first-install"`, and `bots: listen-channel-invalid: expected telegram, slack, signal, whatsapp, ntfy, discord, teams, webpush, imessage, sms, email, matrix` with `exit=4` and both counts `0`.

#### Test Execution
> **Feature File:** [BOT-291](schedule-lifecycle/listener-job-held-and-bad-channel.md)

### BOT-292 | An intake job installs held and a bad provider is refused

#### Description
Verify an intake job installs held on first install with its provider and default port in the job arguments, and that a provider the intake does not serve is refused.

#### Scenario Contract
Prompt: `Keep the GitHub intake listener alive, and tell me why my made-up provider cannot have one.`

Expected signals: `bots: installed com.skilled.bots.local_2fbots-playbook.intake-github at <job file>` then `bots: held disabled (first-install); nothing fires until: bots enable intake:github` with `exit=0`, the job arguments naming `intake`, `listen`, `github`, `--port` and `47800`, the record printing `"agent": "intake"`, and `bots: intake-provider-invalid: expected clickup, github, linear` with `exit=4` and both counts `0`.

#### Test Execution
> **Feature File:** [BOT-292](schedule-lifecycle/intake-job-held-and-bad-provider.md)

### BOT-293 | A taken intake port is refused

#### Description
Verify a port another installed intake job holds is refused, so is a port one of the hub's own service jobs binds, and a free port installs.

#### Scenario Contract
Prompt: `Give my second intake job the same port as the first, and give my third the Signal daemon's port.`

Expected signals: the first install held with `exit=0`, `bots: intake-port-taken: port 47800 is held by local/bots-playbook intake:github; pick another with --port; nothing changed` and `bots: intake-port-taken: port 8080 is held by the Signal daemon; pick another with --port; nothing changed`, each with `exit=4`, the refused counts `0` with the record count `1`, and the free-port install held with `exit=0` and the record count `2`.

#### Test Execution
> **Feature File:** [BOT-293](schedule-lifecycle/intake-port-taken-refusal.md)

### BOT-294 | A metered key in the scheduler's environment is refused

#### Description
Verify an install is refused when the scheduler's environment names a metered provider key, and that `--metered` installs anyway.

#### Scenario Contract
Prompt: `Install my bot while this machine's scheduler holds a metered API key.`

Expected signals: `bots: metered-key-in-unit: the job's environment names MISTRAL_API_KEY, which bills an API budget; remove it from the scheduler's environment, or pass --metered to choose metered billing. Nothing changed` with `exit=4` and a job file count of `0`, then the `--metered` install held with `exit=0`, and the call log holding one `["--user","show-environment"]` line from the refused install.

#### Test Execution
> **Feature File:** [BOT-294](schedule-lifecycle/metered-key-refusal.md)

### BOT-295 | A host tool that is not on the path is refused

#### Description
Verify a daemon job whose host tool is not on PATH is refused, and that the same install succeeds once the tool is on PATH and is pinned by its absolute path.

#### Scenario Contract
Prompt: `Install the Signal daemon job on this machine.`

Expected signals: `bots: tool-path-invalid: daemon:signal needs its host tool on PATH or an absolute path to it: run bots setup channel signal; nothing changed` with `exit=4` and a job file count of `0`, then the second install held with `exit=0` and the grep printing the stand-in tool's absolute path inside the world.

#### Test Execution
> **Feature File:** [BOT-295](schedule-lifecycle/tool-path-refusal.md)

### BOT-296 | An install with and without --full-access

#### Description
Verify an install without the flag records no grant and writes no marker, the flag without a tty is refused, and the flag under a tty records the grant and writes the marker.

#### Scenario Contract
Prompt: `Install my bot with full access, and then without it.`

Expected signals: the first install held with `exit=0`, `record` printing `"fullAccess": false` and `marker` printing `0` with `grep-exit=1`, the uninstall printing `bots: removed com.skilled.bots.local_2fbots-playbook.pb-full.0` with `exit=0`, the flag without a tty printing `bots: --full-access needs a tty` with `exit=2` and a job file count of `0`, and the install under the tty held with `exit=0`, `record` printing `"fullAccess": true` and `marker` printing `1` with `grep-exit=0`.

#### Test Execution
> **Feature File:** [BOT-296](schedule-lifecycle/full-access-grant.md)

### BOT-297 | A person asks for a weekday schedule and pauses it

#### Description
Verify a conversation that asks for a weekday schedule ends with the job installed held, and that a later pause refuses the run and leaves its switch file.

#### Scenario Contract
Prompt: `Put my bot on a weekday schedule, but do not let it fire yet. Then pause it for now.`

Expected signals: the preview printing `bots: pb-weekday fires weekdays 09:00 (0 9 * * 1-5) in <zone>` with `exit=0`, the install held with `exit=0`, the pause printing `bots: pb-weekday paused` with `exit=0`, the run printing `bots: pb-weekday refused before dispatch (paused)` with `exit=4`, the find printing the switch file ending in switches/pb-weekday.paused.json, and the record grep printing `"hold": "first-install"`.

#### Test Execution
> **Feature File:** [BOT-297](schedule-lifecycle/weekday-schedule-conversation-pause.md)

### BOT-367 | A server update proves itself or puts the old version back

#### Description
Verify a server update is confirmed when its three proofs hold, and that a window that ends without them puts the old version back in order.

#### Scenario Contract
Prompt: `Update the server and put the old version back by itself if the new one does not prove itself.`

Expected signals: the record stands before the first container change, the first update is confirmed, the second one runs its way back in order, the report names the missing proof and the state data stays byte for byte.

#### Test Execution
> **Feature File:** [BOT-367](schedule-lifecycle/self-undoing-update.md)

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
| `.skilled/skills/system-skilled-bots/backend/tests/switches.vitest.ts` | Pause and disable switches | BOT-020, BOT-297 |
| `.skilled/skills/system-skilled-bots/backend/tests/installer.vitest.ts` | Install, hold, uninstall and the preflight refusals | BOT-021, BOT-291, BOT-292, BOT-293, BOT-294, BOT-295, BOT-296 |
| `.skilled/skills/system-skilled-bots/backend/tests/cli-run.vitest.ts` | The schedule preview, its refusals and the no-tty `--full-access` refusal | BOT-290, BOT-296 |
| `.skilled/skills/system-skilled-bots/backend/tests/cron-translator.vitest.ts` | The preview's fire times | BOT-290 |
| `.skilled/skills/system-skilled-bots/backend/tests/event-intake.vitest.ts` | The intake providers and their ports | BOT-292, BOT-293 |
| `$REPO_ROOT/.skilled/skills/system-skilled-bots/backend/tests/routine.vitest.ts` | Routine blocks, cron slots, until and the floor | BOT-035, BOT-036, BOT-037, BOT-038 |
| `$REPO_ROOT/.skilled/skills/system-skilled-bots/backend/tests/routine-state.vitest.ts` | Fatigue and the routine switches | BOT-039 |
| `.skilled/skills/system-skilled-bots/backend/tests/systemd-backend.vitest.ts` | Golden systemd units and the install transaction through the Linux seams | BOT-181, BOT-294 |
| `.skilled/skills/system-skilled-bots/backend/tests/server-update.vitest.ts` | The proofs, the pauses and the way back of a server update | BOT-367 |

---

## 10. FEATURE CATALOG CROSS-REFERENCE INDEX

The feature inventory of this mode lives in [`../references/feature-catalog/feature-catalog.md`](../references/feature-catalog/feature-catalog.md). Every row names the catalog entry its scenario exercises most directly. An entry that serves several modes stands in the hub catalog.

| Feature ID | Feature Name | Category | Feature File | Catalog Entry |
|---|---|---|---|---|
| BOT-020 | Pause and disable stop a bot's runs until lifted | Schedule Lifecycle | [BOT-020](schedule-lifecycle/pause-and-disable-switches.md) | [stop-switches](../references/feature-catalog/features--schedules.md#stop-switches) |
| BOT-021 | A schedule installs held disabled and uninstalls cleanly | Schedule Lifecycle | [BOT-021](schedule-lifecycle/schedule-install-held-and-removed.md) | [launchd-installer](../references/feature-catalog/features--schedules.md#launchd-installer) |
| BOT-035 | A routine block renders on the routines verb and its conflicts are refused | Routines | [BOT-035](routines/routine-block-renders.md) | [routine-layer](../references/feature-catalog/features--routines.md#routine-layer) |
| BOT-036 | A cron start fires at the slot computed from the current clock | Routines | [BOT-036](routines/cron-start-fires-at-computed-slot.md) | [routine-layer](../references/feature-catalog/features--routines.md#routine-layer) |
| BOT-037 | An until check sets completed only when it exits zero | Routines | [BOT-037](routines/until-outcome-completes.md) | [routine-layer](../references/feature-catalog/features--routines.md#routine-layer) |
| BOT-038 | A cron under fifteen minutes is refused by the checker and by the install | Routines | [BOT-038](routines/floor-fifteen-minutes.md) | [routine-layer](../references/feature-catalog/features--routines.md#routine-layer) |
| BOT-039 | Ten consecutive failures fatigue a bot and one enable brings it back | Routines | [BOT-039](routines/fatigue-after-ten-failures.md) | [routine-layer](../references/feature-catalog/features--routines.md#routine-layer) |
| BOT-181 | A schedule installed through the Linux seams writes a persistent systemd timer, fires its service command and is removed | Schedule Lifecycle | [BOT-181](schedule-lifecycle/systemd-timer-backend.md) | [launchd-installer](../references/feature-catalog/features--schedules.md#launchd-installer) |
| BOT-208 | Lose a host and come back on another one | Schedule Lifecycle | [BOT-208](schedule-lifecycle/host-backup-restore.md) | [launchd-installer](../references/feature-catalog/features--schedules.md#launchd-installer) |
| BOT-290 | A schedule previews its next fire times and refuses a start that is not cron | Schedule Lifecycle | [BOT-290](schedule-lifecycle/schedule-preview-and-not-cron-refusal.md) | [launchd-installer](../references/feature-catalog/features--schedules.md#launchd-installer) |
| BOT-291 | A listener job installs held and a bad channel is refused | Schedule Lifecycle | [BOT-291](schedule-lifecycle/listener-job-held-and-bad-channel.md) | [launchd-installer](../references/feature-catalog/features--schedules.md#launchd-installer) |
| BOT-292 | An intake job installs held and a bad provider is refused | Schedule Lifecycle | [BOT-292](schedule-lifecycle/intake-job-held-and-bad-provider.md) | [launchd-installer](../references/feature-catalog/features--schedules.md#launchd-installer) |
| BOT-293 | A taken intake port is refused | Schedule Lifecycle | [BOT-293](schedule-lifecycle/intake-port-taken-refusal.md) | [launchd-installer](../references/feature-catalog/features--schedules.md#launchd-installer) |
| BOT-294 | A metered key in the scheduler's environment is refused | Schedule Lifecycle | [BOT-294](schedule-lifecycle/metered-key-refusal.md) | [launchd-installer](../references/feature-catalog/features--schedules.md#launchd-installer) |
| BOT-295 | A host tool that is not on the path is refused | Schedule Lifecycle | [BOT-295](schedule-lifecycle/tool-path-refusal.md) | [launchd-installer](../references/feature-catalog/features--schedules.md#launchd-installer) |
| BOT-296 | An install with and without --full-access | Schedule Lifecycle | [BOT-296](schedule-lifecycle/full-access-grant.md) | [launchd-installer](../references/feature-catalog/features--schedules.md#launchd-installer) |
| BOT-297 | A person asks for a weekday schedule and pauses it | Schedule Lifecycle | [BOT-297](schedule-lifecycle/weekday-schedule-conversation-pause.md) | [stop-switches](../references/feature-catalog/features--schedules.md#stop-switches) |
| BOT-367 | A server update proves itself or puts the old version back | Schedule Lifecycle | [BOT-367](schedule-lifecycle/self-undoing-update.md) | [self-undoing-update](../references/feature-catalog/features--schedules.md#self-undoing-update) |
