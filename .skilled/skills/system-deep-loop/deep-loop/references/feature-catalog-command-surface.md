---
title: "deep-loop: COMMAND SURFACE"
description: "Feature catalog for the COMMAND SURFACE category of the deep-loop skill."
version: 1.0.3.0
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
---

# deep-loop: COMMAND SURFACE

These entries cover the `/deep:loop` entry point, the difference between autonomous and approval-gated execution, and the lines an operator sees during setup and close.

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
- [Verify review gate](feature-catalog-safety-guards.md#verify-review-gate) - The review that decides whether `:auto` pins.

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
