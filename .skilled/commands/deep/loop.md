---
description: "Build and run a bounded, verified loop in its packet, in chat or detached. Modes :auto, :confirm."
argument-hint: "<situation> [:auto|:confirm] [--spec-folder=PATH] [--max-iterations=N] [--review-executor=<cli kind>] [--review-model=<name>] [--no-review] [--detached] [--lead=one|fresh] [--lead-model=<id>] [--board=live|local|none]"
allowed-tools: Read, Write, Edit, Bash, Grep, Glob, Task
---

# Deep Loop

Thin router for building and running a bounded, verified loop in its owning packet.

### MANDATORY INPUT GATE

- Read `$ARGUMENTS` with any `:auto` or `:confirm` suffix and every `--` flag removed. When nothing is left, `<situation>` is missing.
- `--detached` binds a detached run beside this chat. `--lead=one|fresh` binds the form of its lead with default `one`. `--lead-model=<id>` binds the model that lead runs. `--lead` and `--lead-model` apply only with `--detached` and are a usage error without it.
- A situation that names things the agent cannot read in the workspace is missing. A report, a decision, a list of findings, a file path or a prior result that is not there counts as missing even when the sentence reads clearly, so ask for it instead of inferring it.
- When `<situation>` is missing and the `:auto` suffix is attached, stop before mode routing and asset loading. Ask: "What should this loop finish? Reply with one sentence naming the work and how each item is checked." Wait for the reply.
- When `<situation>` is missing and `:confirm` or no suffix is attached, ask nothing here. Mode routing shows the consolidated setup prompt, which asks for the situation, the folder and the mode in one reply.
- Name the missing reference in the question when a situation arrived but its subject cannot be read, so the operator can supply it or correct it.
- A new loop needs a round cap from the operator. `--max-iterations=N`, a positive integer, binds `round_cap = N`. Without it, setup asks for the cap, `:auto` included, and never lets the drafter pick one. A resume needs no cap, because the recorded Loop row carries it.
- Use only `$ARGUMENTS` or the operator's reply as `<situation>`. Never infer it from context, conversation history or open files. A resume binds no new situation: the recorded `goal.md` Loop row and `loop.md` carry the work.
- `--board=live|local|none` answers the loop progress artifact question in advance, so the run never asks it. Without the flag, `node .skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs ask --packet <dir> --starting loop` decides whether a new loop asks, and a resume never asks. A packet without a folder yet has no stored answer, so the question is asked, and the answer is stored once the folder exists. The answer is stored with `node .skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs set --answer live|local|none --packet <dir>`. A missing script means no artifact and no question. The question and its three choices stand in `.skilled/skills/sk-design/sk-design-loop-artifact/references/progress-board.md`.

## 1. ROUTER CONTRACT

- Bind `<situation>` through the mandatory input gate before anything else runs.
- Resume a recorded loop before drafting a new one. When `goal.md` carries the Loop row, `loop.md` exists, `loop-state.jsonl` exists and holds a `rebind` row, and `loop.cjs status` exits 0, drafting and the confirmation gate are skipped. Only a `rebind` row approves a contract, so a log that holds review, baseline or work rows and no pin is not a resume.
- Resolve the owning spec folder in this command's setup. Treat `--spec-folder` as the candidate path when supplied and let the setup folder question bind the folder when none is bound.
- The owning folder is always a child phase of a phase parent. Pass the candidate to `node .skilled/skills/system-deep-loop/runtime/scripts/phased-folder.cjs resolve --mode loop --candidate '<path>' --topic '<situation>' --resume --apply` and bind the printed `runFolder`. `--resume` keeps a folder that already records a loop on that loop, because a recorded loop resumes before a new one is drafted. Exit 2 (`refuse` or `needs-folder`) binds nothing: in `:auto` stop and print the reason, and in `:confirm` ask the folder question again with that reason. A track gets a new phase parent, a phase parent or one of its children gets the next child, and a plain packet is refused. When the loop stops, the workflow appends the follow-up phases its result calls for.
- Keep `goal.md`, `loop.md` and `loop-state.jsonl` in that owning packet.
- Bind the run location from the flags or the setup answer. `--detached` or answer B to the run-location question binds a detached run beside this chat. Without them the loop runs here in this chat. `--lead` binds the lead form with default `one`. `--lead-model` binds the model the lead runs. The detached lead runs `claude-code` in this version.
- One lead per packet. When the owning folder records a detached run and `detached.cjs status --packet <folder>` reports it alive, show the Detached Run Status display and stop: this chat starts no second lead and dispatches no item. A detached run starts only after the pin, through `detached.cjs start`, with the operator's yes to run without permission prompts as `--allow-unattended` in the operator's own words. `:auto` with `--detached` and no recorded yes stops and asks for it once and never invents one.
- The AI dispatches ready items for a run led in this chat. Never use `loop.cjs` as the executor or worker dispatcher.
- OpenCode, Pi and Vibe items launch through `.skilled/skills/system-deep-loop/runtime/scripts/quota-failover-run.cjs`, which applies `DEEP_LOOP_CONTEXT_BUDGET` from the environment or `.skilled/hooks/hook-flags.env`. With neither set they get no budget, because the config template default and the `--context-budget` flag belong to `/deep:research` and `/deep:review`. Codex, Claude Code and native items always run with their executor's own defaults.
- Do not load the workflow until the situation, owner folder, round cap and execution mode are resolved. A resume needs the owner folder and the mode only, because the recorded contract already names the work and its cap.

---

## 2. OWNED ASSETS

| Purpose | Asset |
|---------|-------|
| Packet route map | `.skilled/skills/system-deep-loop/deep-loop/ROUTER.md` |
| Packet loop contract | `.skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md` |
| Loop runner | `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` |
| Detached runner | `.skilled/skills/system-deep-loop/deep-loop/scripts/detached.cjs` |
| Presentation | `.skilled/commands/deep/assets/deep-loop-presentation.txt` |
| Workflow | `.skilled/commands/deep/assets/deep-loop.yaml` |

---

## 3. MODE ROUTING

1. Parse an attached `:auto` or `:confirm` suffix and bind the remaining arguments as workflow inputs.
2. Check the resolved owner folder for a recorded loop to resume. When `goal.md` has the Loop row, `loop.md` and `loop-state.jsonl` are both present, `loop-state.jsonl` holds a `rebind` row, and `loop.cjs status --packet <folder>` exits 0, skip the setup prompt and the confirmation gate, then load the workflow and continue at `step_get_next`. On that resume, when `<folder>/.detached/driver.json` exists, first read `detached.cjs status --packet <folder>`: a live detached run shows the Detached Run Status display and stops the invocation, because this chat starts no second lead. When the invocation carries `--detached` and the run is not alive, route to step_start_detached, which reads the phase of the dead run before it starts. A phase that names no end starts the lead again. A phase that names an end shows the Detached Run Ended display with the status and the reason and starts only after the operator confirms that he wants to begin again after this end, while `:auto` shows the status and stops. Without `--detached` the resume continues in this chat. When no driver.json exists and the invocation carries `--detached`, the resume routes to step_start_detached and starts a detached lead for a packet that never ran detached.
3. With `:confirm` or no suffix and no resumable state, show the consolidated setup prompt from `.skilled/commands/deep/assets/deep-loop-presentation.txt` and wait for the choice. The prompt asks where the loop should run. For a detached run it also asks the form of the lead and its model.
4. Load `.skilled/skills/system-deep-loop/SKILL.md`, then `.skilled/skills/system-deep-loop/deep-loop/SKILL.md`.
5. Follow the packet's `ROUTER.md` and load its `references/loop-contract.md` leaf on every invocation.
6. Load `.skilled/commands/deep/assets/deep-loop.yaml` and follow its steps with the resolved inputs, including the run location, the lead form, the lead model and the unattended yes when a detached run is bound.
7. Stop and report a missing resource or unresolved owner folder. Do not substitute another workflow and do not draft over recorded state. A `status` refusal that names a changed contract is reported as Contract refused, never as a resume.

---

## 4. EXECUTION TARGETS

| Mode | Target |
|------|--------|
| `:auto` | `.skilled/commands/deep/assets/deep-loop.yaml` with `execution_mode: auto` |
| `:confirm` | `.skilled/commands/deep/assets/deep-loop.yaml` with `execution_mode: confirm` |

A detached run loads the same workflow with the run location bound to `detached`. The workflow pins the contract, starts the lead through `detached.cjs start` and ends there. This chat enters the dispatch phase only for a run led in this chat. `:auto` runs attached unless `--detached` was given.

---

## 5. PRESENTATION BOUNDARY

The following content lives only in `.skilled/commands/deep/assets/deep-loop-presentation.txt`:

- the consolidated setup prompt and the auto fail-fast display
- the run-location question with its follow-ups on the lead form and the lead model
- the `:confirm` approval display of the drafted Loop row, complete `loop.md` and its `protected:` paths
- the unattended yes the approval display asks for a detached run
- the verify-change rebind approval, the baseline-passed display, the failure-cap stop display and the verify review stops
- the Contract refused display and the Item failed display, which stay separate
- the round line, the other result displays, the examples and the next-step suggestions
- the Detached Run Started display with the state, how to look and how to stop
- the Detached Run Status display on a resume whose detached run is alive
- the Unattended Yes question and the Detached Start Refused display

Read that asset before showing any prompt or result. In `:auto`, a passing `loop.cjs check` is not enough to start. A loop with a mutating item reaches round one after a second executor's verify review passes and the pin records that verdict, or after an operator yes to a review that stopped the run, pinned with a plain rebind once the real gaps are fixed. A loop with no mutating item needs no reviewer. In `:auto` a first `fail` is repaired once, then checked and reviewed once more, but only for gaps honest unfinished work could fall through. When the reviewer named no such gap, or on a second `fail`, the run stops before round one under the Verify Review Failed display. That stop names the reviewer's flaws and asks the operator once whether to start after the real gaps are fixed. An `unavailable` verdict stops the run before round one. When no reviewer was given, that stop names `--review-executor`, `--no-review` and `:confirm`. `--no-review` skips the review, pins with `rebind --no-review` so the row records `review_opt_out: true`, and stops any verify swap with `verify change needs approval`. With `--no-review` beside `--review-executor`, stop with a usage error. Stop after three failed `:auto` contract checks and report Contract refused instead of drafting a fourth version.

---

## 6. WORKFLOW SUMMARY

The workflow resumes a packet whose recorded state still matches its contract. Otherwise it drafts and checks the loop, then applies the confirmation gate when selected. New and edited contracts run `step_verify_review` after `step_check_contract` and before `step_pin_contract`, and a verify change runs it again inside `gate_rebind_approval`. The draft may list `protected: <path>, <path>` files relative to the project root, `baseline: skip <id> because <reason>` lines with a non-empty reason and an optional positive integer `failure cap: <n>`, which defaults to 3. `loop.cjs check` refuses empty or always-true verify commands. Before offering a ready mutating item, `next` appends a `kind: "baseline"` row unless that item has a baseline skip. A `record --run` that would verify an item whose baseline exited zero is refused with `verified is refused because the baseline already passed for <item>`.

Each approved `protected:` file is pinned in the contract's `protected_sha256` field. A changed protected file or a repaired verify command that differs from the `loop.md` cell requires an operator-approved `rebind`. The latter refusal is `repair verify for <id> differs from loop.md; edit the verify cell in loop.md, then run rebind`. The failure cap counts `failed` rows per item, or per item and area for repeat work. Reaching it returns `stop: no_progress` with a reason naming the unit and count. The orchestrator reports `stop`, `reason`, `open_items` and `findings` as printed, keeps Contract refused apart from Item failed and takes the goal.md Loop row's no-progress exit when open P0 or P1 findings remain.

A run bound to `--detached` or to answer B of the run-location question starts its lead through `detached.cjs start` after the pin and does not enter the dispatch phase in this chat. The lead runs the loop beside this chat and goes on after a handover. The start needs the operator's yes to run without permission prompts in the operator's own words. `:auto` asks for it once when no yes is recorded. A resume whose detached run is alive shows its status and starts no second lead. Stop writes the packet's STOP file and ends the lead's own process group. A worker the lead started in a session of its own is not in that group. It watches that file through `DEEP_LOOP_STOP_FILE` and ends itself.
