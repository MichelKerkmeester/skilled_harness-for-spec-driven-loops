---
title: "skilled-bot-status: Manual Testing Playbook"
description: "Operator index for the skilled-bot-status mode: reading the list, a timeline, status, the inbox and activity, in text and in JSON."
version: 1.0.5.0
---

# skilled-bot-status: Manual Testing Playbook

> **EXECUTION POLICY**: Every scenario runs for real. The one stand-in is the model: the shipped test executor, `backend/tests/fixtures/stub-executor`, stands first on PATH, so the real records and reads run and no model is called. The only verdicts are `PASS`, `FAIL` or `SKIP`, and every `SKIP` names its blocker.

<!-- MANUAL_PLAYBOOK_RESULT_PERSISTENCE_CONTRACT -->
> **COMPLETION**: A scenario run is complete only after its `PASS`, `FAIL` or `SKIP` outcome and reason are recorded into `.skilled/skills/system-skilled-bots/manual-testing-playbook/z_benchmark/reports/<dated-run-label>/` by the recorder command in `.skilled/skills/system-skilled-bots/manual-testing-playbook/z_benchmark/README.md` section 4, with `--playbook .skilled/skills/system-skilled-bots/skilled-bot-status/manual-testing-playbook`. The command passes `--grader` and `--evidence-class` so the record names who judged it and whether it ran on a stub or on a live model. A run never edits this corpus.

This is the operator index for reading the list, a timeline, status, the inbox and activity, in text and in JSON. The routing scenarios of this mode and the scenarios of the terminal screen stand in the [hub playbook](../../manual-testing-playbook/manual-testing-playbook.md).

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
- Runtime scenarios need macOS, node, git and the installed dependencies under `.skilled/skills/system-skilled-bots/backend/node_modules`. BOT-195 and BOT-196 need `pnpm` but no interactive terminal, and each of their commands sets `SKILLED_BOTS_STATE_ROOT` inside its temporary folder.
- BOT-149 to BOT-151 run once with the stub executor and once with `VARIANT=external`, which needs the `pi` CLI logged in to opencode-go and network access.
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
- `echo "exit=$?"` after a command shows its exit status: 0 completed, 1 run failure, 2 usage, 3 recursion guard, 4 refused before dispatch, 5 awaiting decision, 6 a chat message that waits for a busy bot or its provider, 7 host too busy for a backup, 70 internal error.

---

## 5. REVIEW PROTOCOL AND RELEASE READINESS

- A scenario passes only when every expected signal appears, every exit matches and the record, folder or status evidence agrees with the printed lines.
- A `SKIP` names its blocker: the platform, a missing tool, a missing login or an executor word in the environment.
- The mode is ready only when no scenario is `FAIL`.

---

## 6. SUB-AGENT ORCHESTRATION AND WAVE PLANNING

- Each stub run builds its own temp world, so they can run side by side. The `VARIANT=external` runs go one at a time, because each calls a real model.
- No wave may run from inside an AI runtime session.

---

## 7. STATUS AND INBOX (`BOT-022..BOT-023`, `BOT-149..BOT-151`, `BOT-195..BOT-196`, `BOT-219..BOT-220`, `BOT-330..BOT-333`)

These read what the bots did and what they need: the grouped `bots list`, the `bots show` timeline with `--follow`, `bots activity --explain`, `bots runs show`, the count of questions waiting in other repositories, the open item in status and inbox, a stale index and its rebuild, a failed intake note and the retention of done requests. BOT-149 to BOT-151 each run once with the stub executor and once with `VARIANT=external` on pi DeepSeek V4.1 Flash. BOT-330 to BOT-333 cover the joined inbox read with its refusals, the run history newest first, the follow refused inside a bot run and a conversation that answers what the bots need without a write.

### BOT-022 | Status says when its index is stale and a rebuild catches up

#### Description
Verify status flags a stale index after a newer run and a rebuild shows that run.

#### Scenario Contract
Prompt: `Show me what my bot did last, and tell me if that answer is out of date.`

Expected signals: the first status shows `index built ...` and a `pb-status` row with `last <first run id> converged`. The read after the needs-you path becomes a file shows a line starting `stale:` that ends with `run bots status --rebuild` and still names the first run. The rebuild prints `bots: rebuilt <index path>: 2 run row(s), 0 item row(s)` and a row with `last <second run id> converged`, with no `stale:` line.

#### Test Execution
> **Feature File:** [BOT-022](status-and-inbox/status-stale-and-rebuild.md)

### BOT-023 | Status and the inbox agree on an open needs-you item

#### Description
Verify text status, JSON status and the inbox all report the parked item under one id.

#### Scenario Contract
Prompt: `What do my bots need from me right now? Give it to me as JSON too.`

Expected signals: the run exits 5 and names an item id. Text status prints a `needs-you` line with that item id ending `see bots inbox` and appends `delivery slack:queued`. The JSON parses and holds the item id. The inbox lists the same id as `open`.

#### Test Execution
> **Feature File:** [BOT-023](status-and-inbox/status-json-open-item.md)

### BOT-149 | bots activity --explain prints why each of a bot's rows is where it is

#### Description
Verify every activity row carries `reason`, `detail` and `progress`, and `--explain` prints the reason as a sentence.

#### Scenario Contract
Prompt: `Why did my bot fail? Just tell me.`

Expected signals: JSON rows with the three keys, an explain line naming the failure and its class, and the no-activity line for the idle bot.

#### Test Execution
> **Feature File:** [BOT-149](status-and-inbox/activity-explains-each-row.md)

### BOT-150 | bots runs show prints what one run did, its answer included

#### Description
Verify `runs show` prints a run's exit and answer in text and JSON, and refuses an unknown id.

#### Scenario Contract
Prompt: `What did my bot answer in its last run?`

Expected signals: `run <run id>`, `exit converged`, an `answer:` block, the same in JSON, and `run-unknown` with exit 4.

#### Test Execution
> **Feature File:** [BOT-150](status-and-inbox/runs-show-one-run.md)

### BOT-151 | bots status --json counts the questions waiting in other repositories without naming them

#### Description
Verify the status payload counts the other identity's open item and carries none of its text.

#### Scenario Contract
Prompt: `Does any of my other repositories have a bot waiting on me?`

Expected signals: `waitingElsewhere: [{"identity":"local/bots-other","waiting":1,"checkout":"$W/other"}]` and no question text.

#### Test Execution
> **Feature File:** [BOT-151](status-and-inbox/status-counts-items-elsewhere.md)

### BOT-195 | Status names a failed intake's last exit

#### Description
Verify status names a loaded intake and its last non-zero exit code.

#### Scenario Contract
Prompt: `Tell me why the loaded ClickUp intake is not running cleanly.`

Expected signals: status prints `note: intake:clickup is loaded and its last run exited with code 4` and the focused test exits 0.

#### Test Execution
> **Feature File:** [BOT-195](status-and-inbox/intake-failure-note.md)

### BOT-196 | Rebuild keeps only the newest done requests

#### Description
Verify status index rebuild retains only the newest done requests within its bound.

#### Scenario Contract
Prompt: `Keep the newest completed requests and preserve anything still in another queue state.`

Expected signals: done requests `rq-b.json` and `rq-c.json` remain. `rq-a.json` is removed. Claimed, seen and quarantine fixtures remain. The focused test exits 0.

#### Test Execution
> **Feature File:** [BOT-196](status-and-inbox/done-request-retention.md)

### BOT-219 | bots list shows every bot once in its most urgent group

#### Description

Verify `bots list` places every bot once in its most urgent group in text and in JSON and under `--state`.

#### Scenario Contract
Prompt summary: `Show me every bot once in its most urgent group.`

Expected signals: five JSON rows with distinct ids in group order and `unique true` and `--state needs_you` with only the parked bot and `--state urgent` with exit 2.

#### Test Execution
> **Feature File:** [BOT-219](status-and-inbox/bots-list-groups.md)

### BOT-220 | bots show prints one timeline and --follow prints steps as they happen

#### Description

Verify `bots show` joins one bot messages and runs and items into one timeline and `--follow` prints a run steps as they land.

#### Scenario Contract
Prompt summary: `Show me the whole story of my bot and follow its next run live.`

Expected signals: A text timeline with the human message and one open item and JSON summaries that add the answered item only under `--answered` and a follow log with the run heading and the task before the run ends.

#### Test Execution
> **Feature File:** [BOT-220](status-and-inbox/bots-show-timeline.md)

### BOT-330 | bots inbox --json --with joins reads and refuses a bad form

#### Description

Verify the joined read answers the inbox and the named reads in one process, each part byte for byte its own verb's call, and refuses five bad forms at exit 2.

#### Scenario Contract
Prompt: `Show me my inbox with the status, the activity and the routines in one call.`

Expected signals: the joined call exits 0 with parts `inbox,status,activity,routines`, each matching its own verb's call byte for byte, the unknown-bot call exits 0 with the failing codes inside its parts, and five bad forms exit 2 with their refusal.

#### Test Execution
> **Feature File:** [BOT-330](status-and-inbox/inbox-with-joins-reads.md)

### BOT-331 | bots runs lists the history, newest first

#### Description

Verify `bots runs` prints the empty read, lists two runs newest first in text and in JSON, names a record that does not read, and stays open inside a bot run.

#### Scenario Contract
Prompt: `Show me every run my bots have made, newest first.`

Expected signals: `bots: no runs recorded` with exit 0, the second run above the first in both forms, the broken record named on stderr and left out, and the marked read exit 0.

#### Test Execution
> **Feature File:** [BOT-331](status-and-inbox/runs-lists-history.md)

### BOT-332 | bots show --follow is refused inside a bot run

#### Description

Verify the follow is refused with `child-read-refused` and exit 2 under both bot-run markers, while the unmarked follow reaches run selection and the plain timeline read stays open.

#### Scenario Contract
Prompt: `Show me what happens when a bot run tries to follow a run's steps.`

Expected signals: `bots: no-runs: pb-calm` with exit 4 unmarked, the `child-read-refused` line with exit 2 under both markers, and `bots: nothing yet for pb-calm` with exit 0 for the marked plain read.

#### Test Execution
> **Feature File:** [BOT-332](status-and-inbox/follow-refused-in-bot-run.md)

### BOT-333 | A person asks what the bots need and gets an answer without a write

#### Description

Verify a person gets an answer about what the bots need from the read verbs alone, and that the reads leave the state root and the checkout byte for byte unchanged.

#### Scenario Contract
Prompt: `What do my bots need from me right now?`

Expected signals: the reads print the parked item and its question with exit 0, and the block prints `state unchanged: true` and `checkout changes: 0`.

#### Test Execution
> **Feature File:** [BOT-333](status-and-inbox/ask-what-bots-need.md)

---

## 8. ACTIVITY (`BOT-040..BOT-042`)

Three scenarios on the grouped activity view, the JSON inbox fields and the actor on the answer and the record.

### BOT-040 | Activity prints its rows under the seven ids in one fixed order

#### Description
Verify activity prints its rows under the seven ids in one fixed order.

#### Scenario Contract
Prompt: `Show me everything my bots are doing, grouped, and in the same order every time.`

Expected signals: the plain output carries the groups `needs_you`, `done`, `stopped` and `failed` in that order with no `working`, `scheduled` or `recurring` heading, and the JSON output carries the same four groups with `id`, `title` and `rows`, each row carrying `botId`, `identity`, `state`, `at`, `actor`, `runId`, `schedule`, `reason`, `detail` and `progress`.

#### Test Execution
> **Feature File:** [BOT-040](activity/activity-groups-seven-ids.md)

### BOT-041 | The JSON inbox carries 27 fields and hides an answered item until all is asked

#### Description
Verify the JSON inbox carries 27 fields and hides an answered item until all is asked.

#### Scenario Contract
Prompt: `Show me my open questions as JSON, then show me the one I answered, then show me one that timed out.`

Expected signals: the first read carries one row with 27 fields, the second carries no row, the third carries the answered row with its answer, and the fourth carries the copied row reading `expired`.

#### Test Execution
> **Feature File:** [BOT-041](activity/inbox-json-item-fields.md)

### BOT-042 | The actor rides on the run record and the answer names its approver

#### Description
Verify the actor rides on the run record and the answer names its approver.

#### Scenario Contract
Prompt: `Show me who asked for each run and who approved it, and show me a script cannot pretend to be someone else.`

Expected signals: the first record's `actor` is the OS user, the foreign `--as` exits 2 with `bots: --as needs a tty`, the self `--as` exits 0, the resumed record carries `actor` and `answeredBy`, and the activity row prints the actor.

#### Test Execution
> **Feature File:** [BOT-042](activity/actor-on-answer-and-record.md)

---

## 9. AUTOMATED TEST CROSS-REFERENCE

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

---

## 10. FEATURE CATALOG CROSS-REFERENCE INDEX

The feature inventory of this mode lives in [`../references/feature-catalog/feature-catalog.md`](../references/feature-catalog/feature-catalog.md). Every row names the catalog entry its scenario exercises most directly. An entry that serves several modes stands in the hub catalog.

| Feature ID | Feature Name | Category | Feature File | Catalog Entry |
|---|---|---|---|---|
| BOT-022 | Status says when its index is stale and a rebuild catches up | Status And Inbox | [BOT-022](status-and-inbox/status-stale-and-rebuild.md) | [status-index](../references/feature-catalog/features.md#status-index) |
| BOT-023 | Status and the inbox agree on an open needs-you item | Status And Inbox | [BOT-023](status-and-inbox/status-json-open-item.md) | [status-and-inbox-report](../references/feature-catalog/features.md#status-and-inbox-report) |
| BOT-040 | Activity prints its rows under the seven ids in one fixed order | Activity | [BOT-040](activity/activity-groups-seven-ids.md) | [activity-report](../references/feature-catalog/feature-catalog.md#activity-report) |
| BOT-041 | The JSON inbox carries 27 fields and hides an answered item until all is asked | Activity | [BOT-041](activity/inbox-json-item-fields.md) | [activity-report](../references/feature-catalog/feature-catalog.md#activity-report) |
| BOT-042 | The actor rides on the run record and the answer names its approver | Activity | [BOT-042](activity/actor-on-answer-and-record.md) | [activity-report](../references/feature-catalog/feature-catalog.md#activity-report) |
| BOT-149 | bots activity --explain prints why each of a bot's rows is where it is | Status And Inbox | [BOT-149](status-and-inbox/activity-explains-each-row.md) | [run-control-and-recovery](../../skilled-bot-execution/references/feature-catalog/features--run-control-and-results.md#run-control-and-recovery) |
| BOT-150 | bots runs show prints what one run did, its answer included | Status And Inbox | [BOT-150](status-and-inbox/runs-show-one-run.md) | [run-control-and-recovery](../../skilled-bot-execution/references/feature-catalog/features--run-control-and-results.md#run-control-and-recovery) |
| BOT-151 | bots status --json counts the questions waiting in other repositories without naming them | Status And Inbox | [BOT-151](status-and-inbox/status-counts-items-elsewhere.md) | [run-control-and-recovery](../../skilled-bot-execution/references/feature-catalog/features--run-control-and-results.md#run-control-and-recovery) |
| BOT-195 | Status names a failed intake's last exit | Status And Inbox | [BOT-195](status-and-inbox/intake-failure-note.md) | [status-and-inbox-report](../references/feature-catalog/features.md#status-and-inbox-report) |
| BOT-196 | Rebuild keeps only the newest done requests | Status And Inbox | [BOT-196](status-and-inbox/done-request-retention.md) | [status-index](../references/feature-catalog/features.md#status-index) |
| BOT-219 | bots list shows every bot once in its most urgent group | Status And Inbox | [BOT-219](status-and-inbox/bots-list-groups.md) | [bot-list-and-timeline](../references/feature-catalog/features.md#bot-list-and-timeline) |
| BOT-220 | bots show prints one timeline and --follow prints steps as they happen | Status And Inbox | [BOT-220](status-and-inbox/bots-show-timeline.md) | [bot-list-and-timeline](../references/feature-catalog/features.md#bot-list-and-timeline) |
| BOT-330 | bots inbox --json --with joins reads and refuses a bad form | Status And Inbox | [BOT-330](status-and-inbox/inbox-with-joins-reads.md) | [inbox-joined-read](../references/feature-catalog/features.md#inbox-joined-read) |
| BOT-331 | bots runs lists the history, newest first | Status And Inbox | [BOT-331](status-and-inbox/runs-lists-history.md) | [status-and-inbox-report](../references/feature-catalog/features.md#status-and-inbox-report) |
| BOT-332 | bots show --follow is refused inside a bot run | Status And Inbox | [BOT-332](status-and-inbox/follow-refused-in-bot-run.md) | [bot-list-and-timeline](../references/feature-catalog/features.md#bot-list-and-timeline) |
| BOT-333 | A person asks what the bots need and gets an answer without a write | Status And Inbox | [BOT-333](status-and-inbox/ask-what-bots-need.md) | [status-and-inbox-report](../references/feature-catalog/features.md#status-and-inbox-report) |
