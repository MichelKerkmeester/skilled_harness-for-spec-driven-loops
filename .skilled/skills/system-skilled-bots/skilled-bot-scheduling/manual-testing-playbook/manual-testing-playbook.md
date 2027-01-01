---
title: "skilled-bot-scheduling: Manual Testing Playbook"
description: "Operator index for the skilled-bot-scheduling mode: previewing, installing, holding and removing a schedule, the routine block, and the switches that pause or disable a bot."
version: 1.0.8.0
---

# skilled-bot-scheduling: Manual Testing Playbook

> **EXECUTION POLICY**: Every scenario runs for real. The one stand-in is the model: the shipped test executor, `backend/tests/fixtures/stub-executor`, stands first on PATH, so the real installer, runner and switches run and no model is called. The only verdicts are `PASS`, `FAIL` or `SKIP`, and every `SKIP` names its blocker.

This is the operator index for previewing, installing, holding and removing a schedule, the routine block, and the switches that pause or disable a bot. The routing scenarios of this mode and the scenarios of the terminal screen stand in the [hub playbook](../../manual-testing-playbook/manual-testing-playbook.md).

<!-- playbook-index:start, written by playbook.cjs sync -->
| Category | ID | Name | What it checks | Style |
| --- | --- | --- | --- | --- |
| schedule-lifecycle | BOT-020 | [Pause and disable stop a bot's runs until lifted](schedule-lifecycle/pause-and-disable-switches.md) | A paused or disabled bot being refused before dispatch, and a lifted switch letting the next run complete. | single |
| schedule-lifecycle | BOT-021 | [A schedule installs held disabled and uninstalls cleanly](schedule-lifecycle/schedule-install-held-and-removed.md) | A first install landing a linted job file that is held disabled, showing in status, and being removed by uninstall. | single |
| schedule-lifecycle | BOT-181 | [A schedule installed through the Linux seams writes a persistent systemd timer, fires its service command and is removed](schedule-lifecycle/systemd-timer-backend.md) | A Linux schedule install writes a persistent systemd timer through `systemctl --user`, fires the bot and removes the units. | single |
| schedule-lifecycle | BOT-208 | [Lose a host and come back on another one](schedule-lifecycle/host-backup-restore.md) | An encrypted backup from one state root restoring into another one as standby with waiting work set aside. | single |
| schedule-lifecycle | BOT-290 | [A schedule previews its next fire times and refuses a start that is not cron](schedule-lifecycle/schedule-preview-and-not-cron-refusal.md) | The next five fire times of a cron bot and the refusal of a start that is not cron. | single |
| schedule-lifecycle | BOT-291 | [A listener job installs held and a bad channel is refused](schedule-lifecycle/listener-job-held-and-bad-channel.md) | A first install of `listen:<channel>` held disabled and the refusal of a channel no listener job runs. | single |
| schedule-lifecycle | BOT-292 | [An intake job installs held and a bad provider is refused](schedule-lifecycle/intake-job-held-and-bad-provider.md) | A first install of `intake:<provider>` held disabled and the refusal of a provider the intake does not serve. | single |
| schedule-lifecycle | BOT-293 | [A taken intake port is refused](schedule-lifecycle/intake-port-taken-refusal.md) | The refusal of a port another installed intake job holds and of a port one of the hub's own service jobs binds. | single |
| schedule-lifecycle | BOT-294 | [A metered key in the scheduler's environment is refused](schedule-lifecycle/metered-key-refusal.md) | The refusal of an install whose job would start with a metered provider key from the scheduler's own environment, and the install that `--metered` allows. | single |
| schedule-lifecycle | BOT-295 | [A host tool that is not on the path is refused](schedule-lifecycle/tool-path-refusal.md) | The refusal of a service job install when its host tool is not on the path, and the install that succeeds once a stand-in tool is on the path. | single |
| schedule-lifecycle | BOT-296 | [An install with and without --full-access](schedule-lifecycle/full-access-grant.md) | `--full-access` is refused without a tty, and that an install with the flag records the grant and marks the job file. | single |
| schedule-lifecycle | BOT-297 | [A person asks for a weekday schedule and pauses it](schedule-lifecycle/weekday-schedule-conversation-pause.md) | The schedule conversation for `BOT-297`. It follows a person who asks for a weekday schedule and then pauses it, and proves the end state with one block. | single |
| schedule-lifecycle | BOT-367 | [A server update proves itself or puts the old version back](schedule-lifecycle/self-undoing-update.md) | A server update is confirmed only when its three proofs hold, and a window without them restores the old version and names the missing proof. | single |
| routines | BOT-035 | [A routine block renders on the routines verb and its conflicts are refused](routines/routine-block-renders.md) | `bots routines` lists every routine block with its parsed fields, and that a routine beside a trigger is refused by name. | single |
| routines | BOT-036 | [A cron start fires at the slot computed from the current clock](routines/cron-start-fires-at-computed-slot.md) | A cron start two minutes out installs as a held launchd job, fires once at its slot, writes a run record, and a sub-900-second cron is refused. | single |
| routines | BOT-037 | [An until check sets completed only when it exits zero](routines/until-outcome-completes.md) | `until_check` sets `untilMetAt` and `completed` on zero, records `met: false` on non-zero, and refuses later runs. | single |
| routines | BOT-038 | [A cron under fifteen minutes is refused by the checker and by the install](routines/floor-fifteen-minutes.md) | A cron under 900 seconds is refused with `routine-floor-15-minutes` by the checker and by the install, and a fifteen-minute cron is accepted. | single |
| routines | BOT-039 | [Ten consecutive failures fatigue a bot and one enable brings it back](routines/fatigue-after-ten-failures.md) | Ten failed runs fatigue the bot, and that `bots enable` answers the item, clears the record and restarts the count. | single |

Scenarios: 18 across 2 categories. Next free ID: BOT-368.
<!-- playbook-index:end -->

## How to run

Each scenario stands in one file with its prompt, its commands and its expected signals. A scenario id is unique across the hub playbook and all five mode playbooks, so a new scenario takes the next free number of the hub.

### Realistic Test Model

1. An operator phrases a request the way a user would.
2. The operator runs the commands of the scenario and records each command, its output and its exit status.
3. The scenario passes only when every expected signal appears and nothing contradicts it.

### Command notation

- Each scenario gives one bash block, run in order in one shell. A block that builds a throwaway world removes it in its last step.
- `pbots <verb> ...` runs `.skilled/bin/bots.cjs` with HOME inside the world, PATH starting at the stub executor and `--repo` pointing into the world. The block defines it.
- BOT-290 through BOT-297 also load the stand-in scheduler intercept, `backend/tests/fixtures/launchctl-intercept.cjs`, with node's `--require`, so their install verbs answer through it and touch no real launchd or systemd. BOT-294 puts a small world-local wrapper in front of that intercept to seed a metered key.
- `records` prints one line per run record under the world's state root: run id, bot id, exit reason, exit class, delivery entries, worktree path and worktree evidence, separated by ` | `.
- `echo "exit=$?"` after a command shows its exit status: 0 completed, 1 run failure, 2 usage, 3 recursion guard, 4 refused before dispatch, 5 awaiting decision, 6 a chat message that waits for a busy bot or its provider, 7 host too busy for a backup, 70 internal error.

### Run order

- BOT-020, BOT-035, BOT-037, BOT-039, BOT-181, BOT-208 and BOT-290 through BOT-297 build their own temp world, so they can run side by side.
- BOT-021, BOT-036 and BOT-038 run one at a time and after all others, because each writes into the account's launchd domain. BOT-036 holds that domain for minutes while it waits for its slot. Confirm every removal step ran before the wave ends.
- No wave may run from inside an AI runtime session.

### Result persistence

<!-- MANUAL_PLAYBOOK_RESULT_PERSISTENCE_CONTRACT -->
> **COMPLETION**: A scenario run is complete only after its `PASS`, `FAIL` or `SKIP` outcome and reason are recorded into `.skilled/skills/system-skilled-bots/manual-testing-playbook/z_benchmark/reports/<dated-run-label>/` by the recorder command in `.skilled/skills/system-skilled-bots/manual-testing-playbook/z_benchmark/README.md` section 4, with `--playbook .skilled/skills/system-skilled-bots/skilled-bot-scheduling/manual-testing-playbook`. The command passes `--grader` and `--evidence-class` so the record names who judged it and whether it ran on a stub or on a live model. A run never edits this corpus.

## Rules

### Preconditions

- The working directory is the repository root.
- Runtime scenarios need macOS, node, git and the installed dependencies under `.skilled/skills/system-skilled-bots/backend/node_modules`. BOT-021, BOT-036 and BOT-038 also need the user launchd domain. BOT-208 needs `age` and `age-keygen` on PATH.
- Three scenarios write outside their temp folder: BOT-021, BOT-036 and BOT-038 each install a launchd job into the account's `~/Library/LaunchAgents`. BOT-021 never enables its job and its last step removes it. BOT-036 enables its job so it can fire at the computed slot, and BOT-038 installs a fifteen-minute job. Both remove what they installed.
- Run the runtime scenarios from a plain terminal, never from inside an AI runtime session. The CLI refuses `run`, `drain` and `answer` from a bot child with `bots: child-write-refused` and exit 2, and the recursion guard refuses a dispatch whose ancestry names an executor. That is a setup `SKIP`, not a product `FAIL`.
- Neither the repository path nor any temp path may contain an executor word: `claude`, `codex`, `opencode` or `vibe`.
- Every scenario with a throwaway world uses the identity `local/bots-playbook`, a `pb-` bot id and a state root inside its own temp folder, so it never touches a real bot's state.

### Evidence

- The full terminal transcript of the scenario's command block, with every `exit=` line.
- Whatever the scenario's Evidence section names, such as a `records` line, a folder listing or a status output.

### Review

- A scenario passes only when every expected signal appears, every exit matches and the record, folder or status evidence agrees with the printed lines.
- A `SKIP` names its blocker: the platform, a missing tool, a missing login or an executor word in the environment.

## Release

- The mode is ready only when no scenario is `FAIL` and BOT-021, BOT-036 and BOT-038 show their job file and label gone after uninstall. A `SKIP` of one of the three still runs its removal step if an install happened.

## Automated test cross-reference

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

## Feature catalog

The feature inventory of this mode lives in [`../references/feature-catalog/feature-catalog.md`](../references/feature-catalog/feature-catalog.md). Every scenario file names the catalog entry its scenario exercises most directly. An entry that serves several modes stands in the hub catalog.
