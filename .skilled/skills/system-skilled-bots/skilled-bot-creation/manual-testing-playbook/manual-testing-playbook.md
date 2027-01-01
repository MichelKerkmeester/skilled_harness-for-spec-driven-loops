---
title: "skilled-bot-creation: Manual Testing Playbook"
description: "Operator index for the skilled-bot-creation mode: writing a BOT.md and the files beside it and proving them with the definition checker before anything runs it."
version: 1.0.6.0
---

# skilled-bot-creation: Manual Testing Playbook

> **EXECUTION POLICY**: Every scenario runs for real. The one stand-in is the model: the shipped test executor, `backend/tests/fixtures/stub-executor`, stands first on PATH, so no model is called. The only verdicts are `PASS`, `FAIL` or `SKIP`, and every `SKIP` names its blocker.

<!-- MANUAL_PLAYBOOK_RESULT_PERSISTENCE_CONTRACT -->
> **COMPLETION**: A scenario run is complete only after its `PASS`, `FAIL` or `SKIP` outcome and reason are recorded into `.skilled/skills/system-skilled-bots/manual-testing-playbook/z_benchmark/reports/<dated-run-label>/` by the recorder command in `.skilled/skills/system-skilled-bots/manual-testing-playbook/z_benchmark/README.md` section 4, with `--playbook .skilled/skills/system-skilled-bots/skilled-bot-creation/manual-testing-playbook`. The command passes `--grader` and `--evidence-class` so the record names who judged it and whether it ran on a stub or on a live model. A run never edits this corpus.

This is the operator index for writing a `BOT.md` and proving it with the definition checker before anything runs it. The routing scenarios of this mode and the scenarios of the terminal screen stand in the [hub playbook](../../manual-testing-playbook/manual-testing-playbook.md).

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
- Runtime scenarios need macOS, node, git and the installed dependencies under `.skilled/skills/system-skilled-bots/backend/node_modules`.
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

- Each scenario builds its own temp world, so they can run side by side, and each one runs its block in a single shell from start to finish.
- No wave may run from inside an AI runtime session.

---

## 7. BOT AUTHORING (`BOT-009..BOT-011`, `BOT-260..BOT-263`)

Seven scenarios on writing a `BOT.md` and the files beside it, and proving them with the definition checker before anything runs them.

### BOT-009 | New bot from the template passes the definition checker

#### Description
Verify the shipped template fails the checker as written and passes once its id and isolation are filled in.

#### Scenario Contract
Prompt: `Start a new bot from the template and tell me whether the checker accepts it.`

Expected signals: the first check exits 1 on `definition.id-invalid`, the second exits 0 with no `FAIL:` line.

#### Test Execution
> **Feature File:** [BOT-009](bot-authoring/author-and-check-bot.md)

### BOT-010 | Definition checker fails each defect by name, a folder mismatch included

#### Description
Verify the checker fails two field defects and a folder mismatch by id, and that `--strict` changes nothing.

#### Scenario Contract
Prompt: `Check my bots folder and tell me exactly which fields are wrong.`

Expected signals: `FAIL: folder-id-mismatch`, `FAIL: budget.timeoutSeconds-out-of-bounds` and `FAIL: isolation-undeclared` with `exit=1`, then `FAIL: folder-id-mismatch` and `exit=1` both without and with `--strict`.

#### Test Execution
> **Feature File:** [BOT-010](bot-authoring/checker-reports-defects.md)

### BOT-011 | A bot left on the native runtime is refused before dispatch

#### Description
Verify a native-runtime bot fails the checker and is refused by `bots run` with exit 4 before any executor starts.

#### Scenario Contract
Prompt: `I set the runtime to native. Check the bot, run it and tell me what happens.`

Expected signals: the checker prints `FAIL: executor-kind-native` with `exit=1`, and the run prints `refused before dispatch (posture-refused): executor-kind-native` with `exit=4`, with no stub receipt.

#### Test Execution
> **Feature File:** [BOT-011](bot-authoring/native-runtime-refused.md)

### BOT-260 | An acceptance.json with a bad outcome is refused

#### Description
Verify the checker passes a stub that reads and refuses a stub whose outcome is outside the three.

#### Scenario Contract
Prompt: `I wrote an acceptance.json for my bot. Check it and tell me whether it reads.`

Expected signals: the first check exits 0 with `PASS: acceptance: bots/pb-acc/acceptance.json states what one run of pb-acc should produce`, the second exits 1 with `FAIL: acceptance-invalid: bots/pb-acc/acceptance.json: expect.outcome must be completed, awaiting-decision or refused`.

#### Test Execution
> **Feature File:** [BOT-260](bot-authoring/acceptance-bad-outcome-refused.md)

### BOT-261 | A workflow file passes the checker and a cycle is refused

#### Description
Verify the checker passes a workflow file whose steps name parsed bots, and refuses one whose needs form a cycle.

#### Scenario Contract
Prompt: `I wrote a workflow file that runs two bots in order. Check it and tell me whether the drain can follow it.`

Expected signals: the first check exits 0 with the `workflow`, `workflow-steps` and `workflow-chain` pass lines, the second exits 1 with `FAIL: workflow.needs-cycle: bots/pb-pair.workflow.yaml: needs-cycle (one -> two -> one)`.

#### Test Execution
> **Feature File:** [BOT-261](bot-authoring/workflow-file-check.md)

### BOT-262 | The create mode writes a bot and names /doctor:bots

#### Description
Verify a conversation in which the mode writes a `BOT.md` from the template and hands the check to `/doctor:bots`, because it runs no checker itself.

#### Scenario Contract
Prompt: `Make me a bot called note-digest that sums up the notes folder.`

Expected signals: the conversation names `/doctor:bots` as the next step and runs no checker. The block writes the same file and the checker passes with `exit=0` and no `FAIL:` line.

#### Test Execution
> **Feature File:** [BOT-262](bot-authoring/create-writes-bot-and-names-doctor.md)

### BOT-263 | The forgotten-promises recipe fills clean and its precheck marks what was seen

#### Description
Verify the recipe fills into a clean bot and that its precheck stays silent only when the report is newer than every thread.

#### Scenario Contract
Prompt: `Check the forgotten-promises recipe without starting a model run.`

Expected signals: the fill exits 0 with `WROTE:`, `PASS:` and `COMMAND:` lines, both guard sentences stand once in the filled bot, cases 1 and 3 print nothing and cases 2 and 4 print `[SILENT]`, each with exit 0.

#### Test Execution
> **Feature File:** [BOT-263](bot-authoring/forgotten-promises-recipe.md)

---

## 8. AUTOMATED TEST CROSS-REFERENCE

The runtime's automated suites cover the same behavior with stubbed hosts.

| Test Module | Coverage | Playbook Overlap |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/tests/bot-check.vitest.ts` | Definition checker invariants | BOT-009, BOT-010, BOT-260, BOT-261 |
| `.skilled/skills/system-skilled-bots/backend/tests/posture.vitest.ts` | Posture refusals | BOT-011 |
| `.skilled/skills/system-skilled-bots/backend/tests/acceptance.vitest.ts` | Acceptance stub reader and judge | BOT-260 |
| `.skilled/skills/system-skilled-bots/backend/tests/workflow.vitest.ts` | Workflow file shape and refusals | BOT-261 |
| `.skilled/skills/system-skilled-bots/backend/tests/recipe-gate.vitest.ts` | Recipe fills, their check and the precheck of `forgotten-promises` | BOT-263 |

---

## 9. FEATURE CATALOG CROSS-REFERENCE INDEX

The feature inventory of this mode lives in [`../references/feature-catalog/feature-catalog.md`](../references/feature-catalog/feature-catalog.md). Every row names the catalog entry its scenario exercises most directly. An entry that serves several modes stands in the hub catalog.

| Feature ID | Feature Name | Category | Feature File | Catalog Entry |
|---|---|---|---|---|
| BOT-009 | New bot from the template passes the definition checker | Bot Authoring | [BOT-009](bot-authoring/author-and-check-bot.md) | [bot-definition-contract](../references/feature-catalog/definition.md#botmd-definition-contract) |
| BOT-010 | Definition checker fails each defect by name | Bot Authoring | [BOT-010](bot-authoring/checker-reports-defects.md) | [definition-checker](../references/feature-catalog/definition.md#definition-checker) |
| BOT-011 | A bot left on the native runtime is refused before dispatch | Bot Authoring | [BOT-011](bot-authoring/native-runtime-refused.md) | [executor-posture-and-secret-guard](../../skilled-bot-execution/references/feature-catalog/running-a-bot.md#executor-posture-and-secret-guard) |
| BOT-260 | An acceptance.json with a bad outcome is refused | Bot Authoring | [BOT-260](bot-authoring/acceptance-bad-outcome-refused.md) | [acceptance-stub](../references/feature-catalog/definition.md#acceptance-stub) |
| BOT-261 | A workflow file passes the checker and a cycle is refused | Bot Authoring | [BOT-261](bot-authoring/workflow-file-check.md) | [workflow-file](../references/feature-catalog/definition.md#workflow-file) |
| BOT-262 | The create mode writes a bot and names /doctor:bots | Bot Authoring | [BOT-262](bot-authoring/create-writes-bot-and-names-doctor.md) | [bot-definition-contract](../references/feature-catalog/definition.md#botmd-definition-contract) |
| BOT-263 | The forgotten-promises recipe fills clean and its precheck marks what was seen | Bot Authoring | [BOT-263](bot-authoring/forgotten-promises-recipe.md) | [recipe-gallery](../references/feature-catalog/definition.md#recipe-gallery) |
