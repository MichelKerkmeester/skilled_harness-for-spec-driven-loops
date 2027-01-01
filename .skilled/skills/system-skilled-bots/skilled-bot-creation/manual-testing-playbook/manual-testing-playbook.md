---
title: "skilled-bot-creation: Manual Testing Playbook"
description: "Operator index for the skilled-bot-creation mode: writing a BOT.md and the files beside it and proving them with the definition checker before anything runs it."
version: 1.0.8.0
---

# skilled-bot-creation: Manual Testing Playbook

> **EXECUTION POLICY**: Every scenario runs for real. The one stand-in is the model: the shipped test executor, `backend/tests/fixtures/stub-executor`, stands first on PATH, so no model is called. The only verdicts are `PASS`, `FAIL` or `SKIP`, and every `SKIP` names its blocker.

This is the operator index for writing a `BOT.md` and proving it with the definition checker before anything runs it. Each scenario stands in one file with its prompt, its commands and its expected signals. The routing scenarios of this mode and the scenarios of the terminal screen stand in the [hub playbook](../../manual-testing-playbook/manual-testing-playbook.md).

<!-- playbook-index:start, written by playbook.cjs sync -->
| Category | ID | Name | What it checks | Style |
| --- | --- | --- | --- | --- |
| bot-authoring | BOT-009 | [New bot from the template passes the definition checker](bot-authoring/author-and-check-bot.md) | The shipped template failing the checker as written and passing once its id and isolation are filled in. | single |
| bot-authoring | BOT-010 | [Definition checker fails each defect by name, a folder mismatch included](bot-authoring/checker-reports-defects.md) | The checker failing two field defects and a folder mismatch by name, with `--strict` changing nothing. | single |
| bot-authoring | BOT-011 | [A bot left on the native runtime is refused before dispatch](bot-authoring/native-runtime-refused.md) | A native runtime failing the checker and still being refused by the runner with exit 4. | single |
| bot-authoring | BOT-260 | [An acceptance.json with a bad outcome is refused](bot-authoring/acceptance-bad-outcome-refused.md) | The checker passing a stub that reads and failing a stub whose outcome is outside the three. | single |
| bot-authoring | BOT-261 | [A workflow file passes the checker and a cycle is refused](bot-authoring/workflow-file-check.md) | The checker passing a workflow file whose steps name parsed bots, and refusing one whose needs form a cycle. | single |
| bot-authoring | BOT-262 | [The create mode writes a bot and names /doctor:bots](bot-authoring/create-writes-bot-and-names-doctor.md) | A conversation in which the create mode writes a BOT.md from the template and hands the check to /doctor:bots, because it runs no checker itself. | single |
| bot-authoring | BOT-263 | [The forgotten-promises recipe fills clean and its precheck marks what was seen](bot-authoring/forgotten-promises-recipe.md) | The forgotten-promises recipe fills into a clean bot and its precheck prints [SILENT] only when no thread file is newer than the report. | single |

Scenarios: 7 across 1 categories. Next free ID: BOT-264.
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

- Each scenario builds its own temp world, so they can run side by side, and each one runs its block in a single shell from start to finish.
- No wave may run from inside an AI runtime session.
- A scenario id is unique across the hub playbook and all five mode playbooks, so a new scenario takes the next free number of the hub.

### Result persistence

<!-- MANUAL_PLAYBOOK_RESULT_PERSISTENCE_CONTRACT -->
> **COMPLETION**: A scenario run is complete only after its `PASS`, `FAIL` or `SKIP` outcome and reason are recorded into `.skilled/skills/system-skilled-bots/manual-testing-playbook/z_benchmark/reports/<dated-run-label>/` by the recorder command in `.skilled/skills/system-skilled-bots/manual-testing-playbook/z_benchmark/README.md` section 4, with `--playbook .skilled/skills/system-skilled-bots/skilled-bot-creation/manual-testing-playbook`. The command passes `--grader` and `--evidence-class` so the record names who judged it and whether it ran on a stub or on a live model. A run never edits this corpus.

## Rules

### Preconditions

- The working directory is the repository root.
- Runtime scenarios need macOS, node, git and the installed dependencies under `.skilled/skills/system-skilled-bots/backend/node_modules`.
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

- The mode is ready only when no scenario is `FAIL`.

## Automated test cross-reference

The runtime's automated suites cover the same behavior with stubbed hosts.

| Test Module | Coverage | Playbook Overlap |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/tests/bot-check.vitest.ts` | Definition checker invariants | BOT-009, BOT-010, BOT-260, BOT-261 |
| `.skilled/skills/system-skilled-bots/backend/tests/posture.vitest.ts` | Posture refusals | BOT-011 |
| `.skilled/skills/system-skilled-bots/backend/tests/acceptance.vitest.ts` | Acceptance stub reader and judge | BOT-260 |
| `.skilled/skills/system-skilled-bots/backend/tests/workflow.vitest.ts` | Workflow file shape and refusals | BOT-261 |
| `.skilled/skills/system-skilled-bots/backend/tests/recipe-gate.vitest.ts` | Recipe fills, their check and the precheck of `forgotten-promises` | BOT-263 |
