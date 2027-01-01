---
title: "deep-loop: COMMANDS CONTRACT AND ROUTING"
description: "Feature catalog for COMMAND SURFACE, LOOP CONTRACT and ROUTING."
version: 1.0.4.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "Deep loop command"
  - "/deep:loop"
  - "deep loop router"
  - "bounded loop request"
  - "Execution modes"
  - "auto mode"
  - "confirm mode"
  - "approval gate"
  - "Setup and result presentation"
  - "deep loop setup prompt"
  - "deep loop result display"
  - "round line"
  - "Goal Loop decision"
  - "Loop decision row"
  - "loop cap grammar"
  - "no-progress exit"
  - "Loop table"
  - "loop.md format"
  - "loop item table"
  - "verify command column"
  - "Loop shapes"
  - "list loop"
  - "rotation loop"
  - "graph loop"
  - "Advisor routing"
  - "loop advisor identity"
  - "metadata routing class"
  - "system-deep-loop advisor"
  - "Hub and mode routing"
  - "system-deep-loop hub"
  - "loop workflow mode"
  - "deep-loop packet"
---

# deep-loop: COMMANDS CONTRACT AND ROUTING

**COMMAND SURFACE**

These entries cover the `/deep:loop` entry point, the difference between autonomous and approval-gated execution, and the lines an operator sees during setup and close.

**LOOP CONTRACT**

These entries define the packet files that declare a loop. The runner validates all three parts before it reads or writes state.

**ROUTING**

These entries describe how the loop mode is discovered and selected. The hub keeps one advisor identity and routes by `workflowMode` through the mode registry.

## Deep loop command

**Deep loop command (/deep:loop)**

Routes a bounded loop request from /deep:loop into the packet that owns the work.

The command is a thin router. It binds the situation, resolves the owning spec folder and selects the execution mode before it loads the mode skill and the loop workflow. The loop files live beside the goal that owns the work, not in a separate loop directory.

### How It Works

#### Mandatory Input Gate

The command reads `$ARGUMENTS` with the mode suffix and every `--` flag removed. When nothing remains, the situation is missing. In `:auto`, the command stops before mode routing and asks one targeted question that names the work and how each item is checked. In `:confirm` or with no suffix, the consolidated setup prompt asks for the situation, the owner folder and the mode in one reply. The command never infers the situation from context, conversation history or open files.

#### Owner And File Placement

The owning spec folder is resolved through the repository's Gate 3 process. A `--spec-folder` value is treated as the candidate path. `goal.md`, `loop.md` and `loop-state.jsonl` stay in that owning packet. The router does not load the workflow until the situation, owner folder and execution mode are resolved.

#### Resume

Before it drafts, the router looks for a recorded loop. When `goal.md` carries the Loop row, `loop.md` and `loop-state.jsonl` are both present, the log holds a `rebind` row, and `loop.cjs status` exits 0, the run resumes at `next` and skips the setup prompt, the draft step, the contract check and the approval gate. Only a `rebind` row approves a contract, so a log that holds work rows and no pin is not a resume. A resume writes no packet file and binds no new situation, because the recorded Loop row and `loop.md` already name the work. A `status` refusal that names a changed contract, or a different packet or worktree, is reported as Contract refused and never as a resume, and its repair is a `rebind` after the operator approves the edit or the move. In `:auto`, three failed contract checks stop the run as Contract refused instead of drafting a fourth version.

#### Dispatch Boundary

The AI dispatches ready items. The router never uses `loop.cjs` as the executor or worker dispatcher. The runner checks the plan, selects ready work, runs an item's declared verify when it records that item and reports status, while the orchestrator performs the dispatch and reads the resulting diff. The workflow never reports an exit code it did not observe and never records a self-reported success.

#### Asset Loading

The command loads `.skilled/skills/system-deep-loop/SKILL.md`, then `.skilled/skills/system-deep-loop/deep-loop/SKILL.md`. It follows the packet `ROUTER.md` and loads `references/loop-contract.md` on every invocation. It then loads the deep-loop workflow YAML and follows its steps with the resolved inputs. A missing resource or an unresolved owner folder stops the run and is reported instead of being replaced with another workflow.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/commands/deep/loop.md` | Command | Defines the mandatory input gate, mode routing and owned assets for `/deep:loop`. |
| `.skilled/commands/deep/assets/deep-loop.yaml` | Workflow | Owns the resume check, the draft, check, pin, dispatch, record and close steps the command runs. |
| `.skilled/commands/deep/assets/deep-loop-presentation.txt` | Presentation | Owns the setup prompt, approval display and result lines the operator sees. |
| `.skilled/skills/system-deep-loop/deep-loop/SKILL.md` | Skill contract | Defines how the assistant builds and runs the loop. |
| `.skilled/skills/system-deep-loop/deep-loop/ROUTER.md` | Router | Maps a loop intent to the loop contract leaf. |
| `.skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md` | Contract | Defines the goal row, work table, state log, runner commands and stop conditions. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` | Automated test | Exercises the workflow record --run command and the runner error exits the command relies on. |
| `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/contract-validation/check-contract-shapes.md` | Manual playbook | Checks that the command reaches a valid contract before work starts. |

### Related

- [Execution modes](#execution-modes) - Autonomous and approval-gated execution.
- [Setup and result presentation](#setup-and-result-presentation) - Setup prompt and result displays.

## Execution modes

**Execution modes (:auto and :confirm)**

Runs the loop setup and dispatch as an autonomous or approval-gated execution.

The mode suffix decides whether the run asks for approval before round one. Both modes share the same contract, the same runner commands and the same stop rules. They differ in when the operator sees the setup prompt and whether the drafted loop waits for approval.

### How It Works

#### Autonomous Execution

`:auto` shows no setup prompt. The command resolves the situation, the owner folder and the mode from the arguments and the presentation table. It asks a targeted question only for a field the table cannot fill, then stops with the auto fail-fast display when a required field stays unresolved. After the contract check exits 0, `step_verify_review` has a second executor review every mutating verify, and the pin is `rebind --require-review`, so the workflow pins the approved contract and proceeds directly to the loop phase only on a passing review. A `fail` or `unavailable` verdict stops before round one with the reviewer's flaws named, or with `--review-executor`, `--no-review` and `:confirm` named when no reviewer was given. `--no-review` opts out: the review is skipped and the pin is `rebind --no-review`, whose row carries `review_opt_out: true`. Three failed checks stop the run as Contract refused instead of drafting a fourth version.

#### Approval-Gated Execution

`:confirm` or no suffix shows the consolidated setup prompt and waits for the situation, owner folder and mode. After the contract check passes, the workflow runs `step_verify_review`, and the approval gate displays the drafted `Loop:` row from `goal.md`, the complete `loop.md` and the review verdict with the reviewer's flaws, then asks whether to start round one, edit the loop first or cancel. On approval the workflow pins the contract with `rebind` before round one, so an edit made after the approval is refused instead of entering the state log. An edit returns to the draft step and the gate appears again after the next check. A cancellation ends the run before round one with status `CANCELLED`.

A packet whose recorded loop still matches its contract resumes at `next`, so neither mode shows its setup step for it.

#### Command Targets

The command routes both modes to `.skilled/commands/deep/assets/deep-loop.yaml`. `:auto` runs it with `execution_mode: auto` and `:confirm` runs it with `execution_mode: confirm`. The workflow owns the branch behavior, so the mode suffix never changes the contract rules or the runner commands.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/commands/deep/loop.md` | Command | Parses the mode suffix and selects the workflow execution mode. |
| `.skilled/commands/deep/assets/deep-loop.yaml` | Workflow | Defines the confirm approval gate, the verify review step, the auto ready step and the contract pin that follows both. |
| `.skilled/commands/deep/assets/deep-loop-presentation.txt` | Presentation | Defines the auto resolution table, the consolidated prompt and the approval display, including the review verdict. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` | Automated test | Exercises the workflow path both modes run after setup, including the review gate. |
| `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/contract-validation/check-contract-shapes.md` | Manual playbook | Confirms a valid contract passes before either mode enters its first round. |

### Related

- [Deep loop command](#deep-loop-command) - The command and its mandatory input gate.
- [Setup and result presentation](#setup-and-result-presentation) - The setup prompt and approval display.
- [Verify review gate](features--safety-guards.md#verify-review-gate) - The review that decides whether `:auto` pins.

## Setup and result presentation

Defines the setup prompt, approval display and result lines an operator sees.

The presentation contract is the source of truth for visible wording. The command router owns mode selection and asset loading, and the workflow owns execution. The presentation file owns the prompts, the approval display and the result lines an operator reads.

### How It Works

#### Setup Prompt

For `:confirm` or no suffix, the consolidated prompt asks for the situation, the owning spec folder and the execution mode in one reply. A loop lives in a packet, so the folder question has no skip option. The situation question is omitted when the input gate already bound it, and the mode question is omitted when a suffix is attached. A packet whose recorded loop still matches its contract is resumed before any prompt is shown, so no setup question and no approval display appear for it.

For `:auto`, no prompt is shown. The presentation table resolves the situation, folder and mode, and a targeted question appears only for a field the table cannot fill. An unresolved field prints the auto fail-fast display with the missing field name.

#### Approval And Round Display

In `:confirm`, the approval display shows the drafted `Loop:` row, the complete `loop.md` and the approve, edit or cancel question. When a verify review ran, it also shows the verdict with the reviewer and model, one line per mutating item with its `independent`, `covers` and `fails_on_wrong` answers and flaw, and one line per entry in the row's `flaws` list. A rebind approval shows the same verdict lines for the review of the edited contract. Approval is followed by the contract pin, so the digests on screen are the ones later records are checked against. After each `next` call, the round line prints the round number, the count of ready items and the stop value exactly as the runner returned them.

#### Result Displays

The result displays follow the stop and the refusal the runner returned. A `done` stop prints the success display. A `no_progress` or `capped` stop with open P0 or P1 findings and a reason that does not name the failure cap prints the stopped-with-open-findings display and names the no-progress exit the goal row declares. A `no_progress` stop whose reason names the failure cap prints the failure-cap display, unless the reason also names the final verify, which prints the final-verify-failed display first. Contract refused covers a runner exit 1 that wrote no row, whether the contract, the binding or the stop state was refused, and it names the repair. Item failed covers an existing row whose verify did not pass, and it prints the exit code and output tail the runner observed with the recovery path. A baseline refusal from `record --run` prints the baseline row's exit and output tail because the refused command wrote no verified row. A verify review that recorded `fail` prints the verify-review-failed display with every per-item flaw and every entry in `flaws`, and one that recorded `unavailable` prints the verify-review-unavailable display with its reason. A cancellation before round one prints the cancelled display. The workflow never derives or rounds a value the runner printed, and it never merges the two failure displays.

#### Next Steps

The next-step table suggests `/speckit:save` after a `done` stop, a new `:confirm` loop with the open findings as its situation after a stopped-with-findings close and a repaired `:confirm` loop when the runner refused the contract. An Item failed close suggests `record --run` once the fix is in, because that record is what clears the failed row. An interactive run ends with one next-step prompt.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/commands/deep/assets/deep-loop-presentation.txt` | Presentation | Owns the setup prompt, approval display, result displays and next-step suggestions. |
| `.skilled/commands/deep/assets/deep-loop.yaml` | Workflow | Supplies the values the result displays print. |
| `.skilled/commands/deep/loop.md` | Command | Routes visible output to the presentation contract. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` | Automated test | Exercises the runner output values the presentation displays. |
| `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/stop-and-status/status-stop-values.md` | Manual playbook | Produces the done and no-progress status values the result displays render. |

### Related

- [Deep loop command](#deep-loop-command) - The command and its owned assets.
- [Execution modes](#execution-modes) - The mode that decides which displays appear.

## Goal Loop decision

Declares the loop shape, cap and no-progress exit in the owning goal.md.

The decision is one row in the `Decisions` table of the goal that owns the work. It names the shape, bounds the repeat and states what the loop does when it stops making progress. The runner refuses a missing or unreadable decision before it reads state.

### How It Works

#### Row Discovery

The runner finds the `Decisions` heading and reads the pipe tables below it. A row qualifies when it contains `Loop:` followed by `list`, `rotation` or `graph`. Backtick and double-quote contents are masked before the row is read, so a quoted mention does not declare a shape. The packet must contain exactly one qualifying row.

#### Shape And Cap

The shape is the first `Loop:` word. The cap is a repeat count, not an iteration budget. The grammar reads a number in digits or supported number words, followed by `rounds`, `rotations`, `cycles`, `passes`, `generations`, `re-runs` or `re-reviews`, optionally with `review` before the unit. Bound phrases such as `at most` or `up to` may precede the number. The form `round 3 is the last` also declares a cap.

A `Cap:` or `Round cap:` key takes priority. The first key's count is the cap whatever else the row says, and a first key with no readable count refuses the row even when a later key has one. Without a key, the first count in `rounds`, `rotations`, `cycles` or `generations` is the cap. A count in `passes`, `re-runs` or `re-reviews` is the cap only when the row names no round-type unit outside the `Loop:` shape word. A count used to size one round after `per`, `each`, `every`, `a`, `the`, `last`, `first` or a slash is not a repeat count. A round-type unit with a count the grammar cannot read, such as `1'000 rounds` or `two (2) rounds`, refuses the row instead of letting a later count stand in.

#### No-Progress Exit

The row must name a no-progress exit. The accepted wording includes `no-progress`, `stall`, `follow-up`, a phrase where the loop stops or halts and asks, escalates or reports, a phrase where remaining findings are reported or recorded, and `the review stops`. The exit describes what the operator receives when the loop cannot continue.

#### Example

`Loop: rotation. Cap: at most 3 rotations. No-progress exit: stop after one full rotation with no fix and report open findings as follow-ups.` declares a rotation loop with a cap of three and a no-progress exit that reports the open findings.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md` | Contract | Documents the goal row, cap forms and no-progress exit. |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` | Script | Finds the Decisions row and validates the shape, cap and exit. |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/loop-patterns.cjs` | Script | Implements the cap grammar and the no-progress exit pattern. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop-patterns.test.cjs` | Automated test | Covers cap units, number forms, bound phrases and unreadable counts. |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` | Automated test | Covers missing rows, missing caps, missing exits and valid goal rows. |
| `.skilled/skills/system-deep-loop/manual-testing-playbook/loop-mode/check-contract-shape.md` | Manual playbook | Exercises a valid goal row against the runner. |

### Related

- [Loop table](#loop-table) - The work table the decision must agree with.
- [Loop shapes](#loop-shapes) - The shape rules the decision selects.

## Loop table

Defines ordered work in loop.md with six columns, dependencies and one verify command per row.

`loop.md` is the work plan beside `goal.md`. It opens with a frontmatter block and then carries one table that names each item, its dependencies, who runs it, whether it mutates files, the evidence bar it answers and the command that checks that bar.

### How It Works

#### Frontmatter And Table Boundary

The file starts with a frontmatter block before the table. Every packet markdown file needs frontmatter for strict spec validation. The runner treats any line containing `|` as table text and any line that starts with `repeat` as a repeat line, so frontmatter values must not contain `|` and no frontmatter line may start with `repeat`.

The file contains exactly one markdown table. The header must read `id`, `after`, `executor`, `mutates`, `evidence bar` and `verify` in that order, followed by a six-column separator row. Every data row must contain six cells.

#### Item Rules

Each `id` is unique kebab-case and matches `^[a-z0-9][a-z0-9-]*$`. The `after` cell is empty or a comma-separated list of item ids in the same table. Each dependency must exist and the edges must not form a cycle. The `mutates` cell is exactly `yes` or `no`. The `executor`, `evidence bar` and `verify` cells must contain text.

The `verify` cell is one shell command that the AI runs exactly as written. It must exit nonzero when the evidence bar is unmet. A test suite that passes whether or not the row's work was done is not a verify for that row. Write the evidence bar as the yes or no question the row answers. An item done by hand gets a verify that checks what the operator left behind. Write a pipe inside a cell as `\|`.

#### Repeat Line

An optional single line can name repeated items and their areas in the form `repeat: <id>, <id> over <area>, <area>`. Every named id must exist, each id and area must appear once, and the area list must contain at least one non-empty area. The shape rules that decide whether a repeat line is allowed are covered in the loop shapes entry.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md` | Contract | Documents the frontmatter, columns, item rules and verify requirement. |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` | Script | Parses the table, validates columns, ids, dependencies, cycles and repeat lines. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` | Automated test | Covers frontmatter, duplicate ids, unknown edges, cycles, empty cells and wrong columns. |
| `.skilled/skills/system-deep-loop/manual-testing-playbook/loop-mode/check-contract-shape.md` | Manual playbook | Exercises a valid table with dependencies and a repeat line. |

### Related

- [Goal Loop decision](#goal-loop-decision) - The goal row the table must agree with.
- [Loop shapes](#loop-shapes) - The repeat line and shape rules.

## Loop shapes

Matches the work table to a list, rotation or graph plan.

The shape word in the goal row decides how the runner reads the table. Lists and graphs are one-pass shapes. `next` scans items in table order and considers an item ready when its `after` dependencies have verified records. If any ready item mutates, `next` returns only the first ready mutating item. Otherwise, it returns all ready items together in table order. Table order therefore determines selection order among ready items, but does not make a list run one item at a time. In a one-pass shape the cap counts attempts per item. Each work row an item records is one attempt, `round` reports the most attempts any item has made, or 1 before any attempt, and an item still not verified after the cap's attempts stops the loop as `capped` with the reason `<item> used <count> attempts without verifying, reaching the round cap of <cap>`. A rotation repeats a set of items over declared areas until a round is clean or the cap is reached. The table rules are the same for every shape, and each shape adds one structural requirement.

### How It Works

#### List

A list shape runs each item once and must not contain a repeat line. The loop is done when every item has a verified record. A list is the smallest shape and fits work whose items are known up front.

#### Rotation

A rotation shape requires exactly one repeat line. The line names the repeated items and the ordered areas. A round completes when every repeated item has a verified record for every declared area in that round. The runner picks the first declared area that still has repeat work and applies the `after` dependencies within that area. A non-repeat item can sit in the same table and must also be verified before a clean rotation can stop as `done`.

The rotation close uses the findings from the last completed round. A clean round with every non-repeat item verified stops as `done`. A round that leaves P0 or P1 findings and fixes none stops as `no_progress`. A rotation that reaches its cap with findings still open stops as `capped`.

#### Graph

A graph shape runs each item once and must not contain a repeat line. An item becomes ready only when every dependency has a verified record. With no edges, the items are independent and are offered under the same `next` rules as a list. The loop is done when every item is verified.

#### Repeat Line

The repeat line has the form `repeat: <id>, <id> over <area>, <area>`. The ids must exist in the table, each id and area must appear once, and the area list must contain at least one non-empty area. A duplicated id or area counts as a separate unit while one row satisfies every copy, so a duplicate can report `done` after one unit ran. That is why the contract asks for unique ids and areas.

#### Nested Cycles

When one item hides its own repeated cycle, such as a review that repeats over several areas until it is clean, make that cycle a child loop. The child gets its own folder with its own `goal.md`, `loop.md` and cap. The parent row's verify can run `loop.cjs status` against the child and require the child stop to be `done`.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md` | Contract | Documents the list, rotation and graph examples and the repeat line. |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` | Script | Applies the shape rules and repeat-line validation. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` | Automated test | Covers list, rotation and graph acceptance, repeat-line refusals and dependency edges. |
| `.skilled/skills/system-deep-loop/manual-testing-playbook/loop-mode/check-contract-shape.md` | Manual playbook | Checks a valid rotation and a list contract with a repeat line. |

### Related

- [Goal Loop decision](#goal-loop-decision) - The shape word and cap in the goal row.
- [Loop table](#loop-table) - The table columns and item rules.

## Advisor routing

Publishes the loop mode under the single system-deep-loop advisor identity.

The deep-loop family exposes one advisor skill identity and three workflow modes. The loop mode does not add its own advisor entry. It is resolved by skill membership under `system-deep-loop`, and its vocabulary is published through the hub's single metadata file.

### How It Works

#### Registry Contract

The mode registry entry for `loop` sets `workflowMode` to `loop`, `runtimeLoopType` to `null` and `backendKind` to `custom`. Its `advisorRouting.routingClass` is `metadata`, which the registry defines as resolution by skill membership with no advisor map entry. The loop carries no legacy advisor id and no lexical alias set in the advisor projection maps.

The registry also lists the mode aliases `dynamic loop`, `loop mode`, `bounded loop` and `loop contract`. It names `deep-loop` as the packet, `/deep:loop` as the command and `null` as the agent.

#### Single Identity

The `system-deep-loop` hub carries the only `graph-metadata.json` for the family. Its skill id is `system-deep-loop`, its family is `deep-loop` and its intent signals include `/deep:loop`, `dynamic loop`, `loop mode`, `bounded loop`, `loop contract`, `loop.md`, `build a loop`, `rotation loop`, `graph loop` and `verified loop`. A mode packet carries no graph metadata, so the advisor discovers one identity rather than one per mode.

#### Projection Drift Guard

The advisor keeps hardcoded projection maps and does not read the registry at runtime. A CI drift guard asserts that each projection map equals the registry projection. Because the loop routing class is `metadata`, the guard requires no loop entry in the lexical maps, and the loop remains reachable through the shared identity.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/mode-registry.json` | Registry | Declares the loop mode, aliases and metadata routing class. |
| `.skilled/skills/system-deep-loop/graph-metadata.json` | Metadata | Publishes the single advisor identity and the loop intent signals. |
| `.skilled/skills/system-deep-loop/SKILL.md` | Skill contract | States that the advisor routes every deep-loop query to the single identity. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-advisor/runtime/tests/routing-registry-drift-guard.vitest.ts` | Vitest | Asserts the advisor projection maps match the mode registry projection. |
| `.skilled/bin/tests/compiled-route-admission.test.cjs` | Automated test | Exercises the compiled route admission path for a hub. |

### Related

- [Hub and mode routing](#hub-and-mode-routing) - The hub route that selects the loop mode.

## Hub and mode routing

Routes a loop request through the system-deep-loop hub to the deep-loop packet and its contract.

The hub classifies a request, resolves one `workflowMode` and loads the matching packet. A loop request resolves to the `deep-loop` packet, and that packet's router loads the loop contract on every invocation. The hub stays free of per-mode logic.

### How It Works

#### Stage One Classification

The hub router scores the `loop` mode from its loop aliases, which include `deep loop mode`, `/deep:loop`, `dynamic loop`, `loop mode`, `bounded loop`, `loop contract`, `loop.md`, `build a loop`, `deep loop with a verification command`, `on the fly loop`, `rotation loop`, `graph loop`, `verified loop`, `verification command and a clear stop condition`, `verification command and clear stop condition` and `verification command and stop condition`. The tie-break order is research, review and loop. The router policy leaves `defaultMode` as `null` and treats the `defaultResource` list as a defer-time suggestion, so an unclear deep-loop intent asks for disambiguation instead of guessing.

The compiled route is resolved with `node .skilled/bin/compiled-route.cjs --hub system-deep-loop --prompt-file <task-file>`. A `route` outcome carries its targets, a `clarify` or `defer` outcome asks the operator and a `reject` outcome refuses.

#### Mode Registry

The mode registry names the loop entry with `workflowMode` set to `loop`, `runtimeLoopType` set to `null` and `backendKind` set to `custom`. The explicit null matters because the loop does not use the runtime convergence backend. The registry also names `deep-loop` as the packet, `deep-loop` as the packet skill name, `/deep:loop` as the command and `null` as the agent.

#### Stage Two Packet Routing

The packet `ROUTER.md` is the stage-two router. It has one leaf, `references/loop-contract.md`, and loads it on every loop invocation. Its `LOOP_MODE` intent has weight 4 and fires on `/deep:loop`, `bounded verified loop`, `dynamic loop mode` or `create a loop in a packet`. When none of those signals match, it returns `UNKNOWN_FALLBACK` with a checklist that asks for the owning goal and the result the loop should deliver. The contract still loads because it is the always-on leaf.

#### Boundary

The hub owns classification and packet selection only. The loop packet owns the goal row, work table, state log, runner commands and stop conditions. The command surface `/deep:loop` reaches the same packet, so the hub route and the command stay complementary rather than forking the contract.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/hub-router.json` | Registry | Declares the loop vocabulary class, mode resources and tie-break order. |
| `.skilled/skills/system-deep-loop/mode-registry.json` | Registry | Declares the loop workflow mode, packet, command and backend kind. |
| `.skilled/skills/system-deep-loop/SKILL.md` | Skill contract | Describes stage-one and stage-two routing and the compiled route command. |
| `.skilled/skills/system-deep-loop/deep-loop/ROUTER.md` | Router | Maps a loop intent to the loop contract leaf. |
| `.skilled/skills/system-deep-loop/deep-loop/SKILL.md` | Skill contract | Defines the loop mode and its required contract load. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/bin/tests/compiled-route-admission.test.cjs` | Automated test | Exercises compiled route admission for a hub. |
| `.skilled/skills/system-skilled-advisor/runtime/tests/routing-registry-drift-guard.vitest.ts` | Vitest | Keeps the registry projection and the advisor maps aligned. |

### Related

- [Advisor routing](#advisor-routing) - The advisor identity behind the hub route.
