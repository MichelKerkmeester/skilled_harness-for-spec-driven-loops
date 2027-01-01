---
title: "skilled-bot-status: Manual Testing Playbook"
description: "Operator index for the skilled-bot-status mode: reading the list, a timeline, status, the inbox and activity, in text and in JSON."
version: 1.0.7.0
---

# skilled-bot-status: Manual Testing Playbook

> **EXECUTION POLICY**: Every scenario runs for real. The one stand-in is the model: the shipped test executor, `backend/tests/fixtures/stub-executor`, stands first on PATH, so the real records and reads run and no model is called. The only verdicts are `PASS`, `FAIL` or `SKIP`, and every `SKIP` names its blocker.

<!-- MANUAL_PLAYBOOK_RESULT_PERSISTENCE_CONTRACT -->
> **COMPLETION**: A scenario run is complete only after its `PASS`, `FAIL` or `SKIP` outcome and reason are recorded into `.skilled/skills/system-skilled-bots/manual-testing-playbook/z_benchmark/reports/<dated-run-label>/` by the recorder command in `.skilled/skills/system-skilled-bots/manual-testing-playbook/z_benchmark/README.md` section 4, with `--playbook .skilled/skills/system-skilled-bots/skilled-bot-status/manual-testing-playbook`. The command passes `--grader` and `--evidence-class` so the record names who judged it and whether it ran on a stub or on a live model. A run never edits this corpus.

This is the operator index for reading the list, a timeline, status, the inbox and activity, in text and in JSON. The routing scenarios of this mode and the scenarios of the terminal screen stand in the [hub playbook](../../manual-testing-playbook/manual-testing-playbook.md). Each scenario stands in one file with its prompt, its commands and its expected signals. A scenario id is unique across the hub playbook and all five mode playbooks, so a new scenario takes the next free number of the hub.

<!-- playbook-index:start, written by playbook.cjs sync -->
| Category | ID | Name | What it checks | Style |
| --- | --- | --- | --- | --- |
| status-and-inbox | BOT-022 | [Status says when its index is stale and a rebuild catches up](status-and-inbox/status-stale-and-rebuild.md) | Status builds its index on first read, refreshes it later, says it is stale when refresh fails and shows the newer run after a rebuild. | single |
| status-and-inbox | BOT-023 | [Status and the inbox agree on an open needs-you item](status-and-inbox/status-json-open-item.md) | A parked run's item showing in text status, in `--json` status and in the inbox under the same item id. | single |
| status-and-inbox | BOT-149 | [bots activity --explain prints why each of a bot's rows is where it is](status-and-inbox/activity-explains-each-row.md) | The `reason` and `detail` fields on every activity row and the `--explain <bot>` form that prints them as sentences. | single |
| status-and-inbox | BOT-150 | [bots runs show prints what one run did, its answer included](status-and-inbox/runs-show-one-run.md) | `bots runs show` prints a run's exit, delivery, worktree and redacted answer, stays in the checkout and is refused inside a bot run. | single |
| status-and-inbox | BOT-151 | [bots status --json counts the questions waiting in other repositories without naming them](status-and-inbox/status-counts-items-elsewhere.md) | `checkout.waitingElsewhere` in the status payload counting open items per other identity of the same state root. | single |
| status-and-inbox | BOT-195 | [Status names a failed intake's last exit](status-and-inbox/intake-failure-note.md) | This scenario runs the focused status test for the note an installed intake adds after a non-zero launchd exit. | single |
| status-and-inbox | BOT-196 | [Rebuild keeps only the newest done requests](status-and-inbox/done-request-retention.md) | This scenario runs the focused retention test for done requests and confirms claimed, seen and quarantined requests remain untouched. | single |
| status-and-inbox | BOT-219 | [bots list shows every bot once in its most urgent group](status-and-inbox/bots-list-groups.md) | `bots list` placing every bot once in its most urgent group and on its `--json` and `--state` reads. | single |
| status-and-inbox | BOT-220 | [bots show prints one timeline and --follow prints steps as they happen](status-and-inbox/bots-show-timeline.md) | `bots show <bot>` printing one timeline in text and in JSON with `--answered` and on `--follow` printing the steps of a run as they land. | single |
| status-and-inbox | BOT-330 | [bots inbox --json --with joins reads and refuses a bad form](status-and-inbox/inbox-with-joins-reads.md) | `bots inbox --json --with` answering the inbox and several other reads in one process and on the refusals of a mistyped form. | single |
| status-and-inbox | BOT-331 | [bots runs lists the history, newest first](status-and-inbox/runs-lists-history.md) | `bots runs` listing every run record under the state root, newest first, in text and in JSON, and on the record that does not read. | single |
| status-and-inbox | BOT-332 | [bots show --follow is refused inside a bot run](status-and-inbox/follow-refused-in-bot-run.md) | `bots show <bot> --follow` being refused with `child-read-refused` and exit 2 inside a bot run, while the plain timeline read stays open. | single |
| status-and-inbox | BOT-333 | [A person asks what the bots need and gets an answer without a write](status-and-inbox/ask-what-bots-need.md) | A person asking what the bots need, the status mode answering from its read verbs turn by turn, and a block that proves the reads write nothing. | single |
| activity | BOT-040 | [Activity prints its rows under the seven ids in one fixed order](activity/activity-groups-seven-ids.md) | `bots activity` prints rows under seven ids in fixed order and `--json` prints the same groups with their rows. | single |
| activity | BOT-041 | [The JSON inbox carries 27 fields and hides an answered item until all is asked](activity/inbox-json-item-fields.md) | `bots inbox --json` prints each item with 27 fields, hides answered items until `--all` and reads expired items as `expired`. | single |
| activity | BOT-042 | [The actor rides on the run record and the answer names its approver](activity/actor-on-answer-and-record.md) | Every run record carries `actor`, `--as` is refused outside a tty, the OS user is accepted and `bots activity` prints the actor. | single |

Scenarios: 16 across 2 categories. Next free ID: BOT-334.
<!-- playbook-index:end -->

## How to run

### Realistic Test Model

1. An operator phrases a request the way a user would.
2. The operator runs the commands of the scenario and records each command, its output and its exit status.
3. The scenario passes only when every expected signal appears and nothing contradicts it.

### Command notation

- Each scenario gives one bash block, run in order in one shell. A block that builds a throwaway world removes it in its last step.
- `pbots <verb> ...` runs `.skilled/bin/bots.cjs` with HOME inside the world, PATH starting at the stub executor and `--repo` pointing into the world. The block defines it.
- `records` prints one line per run record under the world's state root: run id, bot id, exit reason, exit class, delivery entries, worktree path and worktree evidence, separated by ` | `.
- `echo "exit=$?"` after a command shows its exit status: 0 completed, 1 run failure, 2 usage, 3 recursion guard, 4 refused before dispatch, 5 awaiting decision, 6 a chat message that waits for a busy bot or its provider, 7 host too busy for a backup, 70 internal error.

### Run order

Each stub run builds its own temp world, so they can run side by side. The `VARIANT=external` runs go one at a time, because each calls a real model. No wave may run from inside an AI runtime session.

## Rules

### Preconditions

- The working directory is the repository root.
- Runtime scenarios need macOS, node, git and the installed dependencies under `.skilled/skills/system-skilled-bots/backend/node_modules`. BOT-195 and BOT-196 need `pnpm` but no interactive terminal, and each of their commands sets `SKILLED_BOTS_STATE_ROOT` inside its temporary folder.
- BOT-149 to BOT-151 run once with the stub executor and once with `VARIANT=external`, which needs the `pi` CLI logged in to opencode-go and network access.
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

The mode is ready only when no scenario is `FAIL`.

## Automated test cross-reference

The runtime's automated suites cover the same behavior with stubbed hosts.

| Test Module | Coverage | Playbook Overlap |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/tests/status.vitest.ts` | Status rows and staleness | BOT-022, BOT-023 |
| `$REPO_ROOT/.skilled/skills/system-skilled-bots/backend/tests/activity.vitest.ts` | Activity groups and the JSON inbox | BOT-040, BOT-041 |
| `$REPO_ROOT/.skilled/skills/system-skilled-bots/backend/tests/actor.vitest.ts` | The actor on the record and the answer | BOT-042 |
| `.skilled/skills/system-skilled-bots/backend/tests/status.vitest.ts` | The loaded intake note and its last non-zero exit | BOT-195 |
| `.skilled/skills/system-skilled-bots/backend/tests/status-index.vitest.ts` | The done-request retention bound | BOT-196 |
| `.skilled/skills/system-skilled-bots/backend/tests/board.vitest.ts` | Group precedence and each bot once | BOT-219 |
| `.skilled/skills/system-skilled-bots/backend/tests/timeline.vitest.ts` | The timeline and answered reads | BOT-220 |
| `.skilled/skills/system-skilled-bots/backend/tests/cli-follow.vitest.ts` | Following live and finished runs and the refusal inside a bot run | BOT-220, BOT-332 |
| `.skilled/skills/system-skilled-bots/backend/tests/cli-run.vitest.ts` | The joined inbox read, its parts and its refusals | BOT-330 |
| `.skilled/skills/system-skilled-bots/backend/tests/run-history.vitest.ts` | The run history listing, newest first, and the skipped record names | BOT-331 |

## Feature catalog

The feature inventory of this mode lives in [`../references/feature-catalog/feature-catalog.md`](../references/feature-catalog/feature-catalog.md). Every scenario exercises the catalog entry its per-scenario file names in Playbook Sources. An entry that serves several modes stands in the hub catalog.
