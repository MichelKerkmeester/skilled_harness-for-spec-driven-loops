---
description: "Build and run a bounded, verified loop nested in its packet: list, rotation or graph. Modes :auto, :confirm."
argument-hint: "<situation> [:auto|:confirm] [--spec-folder=PATH] [--max-iterations=N] [--review-executor=<cli kind>] [--review-model=<name>] [--no-review]"
allowed-tools: Read, Write, Edit, Bash, Grep, Glob, Task
---

# Deep Loop

Thin router for building and running a bounded, verified loop in its owning packet.

### MANDATORY INPUT GATE

- Read `$ARGUMENTS` with any `:auto` or `:confirm` suffix and every `--` flag removed. When nothing is left, `<situation>` is missing.
- A situation that names things the agent cannot read in the workspace is missing. A report, a decision, a list of findings, a file path or a prior result that is not there counts as missing even when the sentence reads clearly, so ask for it instead of inferring it.
- When `<situation>` is missing and the `:auto` suffix is attached, stop before mode routing and asset loading. Ask: "What should this loop finish? Reply with one sentence naming the work and how each item is checked." Wait for the reply.
- When `<situation>` is missing and `:confirm` or no suffix is attached, ask nothing here. Mode routing shows the consolidated setup prompt, which asks for the situation, the folder and the mode in one reply.
- Name the missing reference in the question when a situation arrived but its subject cannot be read, so the operator can supply it or correct it.
- A new loop needs a round cap from the operator. `--max-iterations=N`, a positive integer, binds `round_cap = N`. Without it, setup asks for the cap, `:auto` included, and never lets the drafter pick one. A resume needs no cap, because the recorded Loop row carries it.
- Use only `$ARGUMENTS` or the operator's reply as `<situation>`. Never infer it from context, conversation history or open files. A resume binds no new situation: the recorded `goal.md` Loop row and `loop.md` carry the work.

## 1. ROUTER CONTRACT

- Bind `<situation>` through the mandatory input gate before anything else runs.
- Resume a recorded loop before drafting a new one. When `goal.md` carries the Loop row, `loop.md` exists, `loop-state.jsonl` exists and holds a `rebind` row, and `loop.cjs status` exits 0, drafting and the confirmation gate are skipped. Only a `rebind` row approves a contract, so a log that holds review, baseline or work rows and no pin is not a resume.
- Resolve the owning spec folder in this command's setup. Treat `--spec-folder` as the candidate path when supplied and let the setup folder question bind the folder when none is bound.
- The owning folder is always a child phase of a phase parent. Pass the candidate to `node .skilled/skills/system-deep-loop/runtime/scripts/phased-folder.cjs resolve --mode loop --candidate '<path>' --topic '<situation>' --resume --apply` and bind the printed `runFolder`. `--resume` keeps a folder that already records a loop on that loop, because a recorded loop resumes before a new one is drafted. Exit 2 (`refuse` or `needs-folder`) binds nothing: in `:auto` stop and print the reason, and in `:confirm` ask the folder question again with that reason. A track gets a new phase parent, a phase parent or one of its children gets the next child, and a plain packet is refused. When the loop stops, the workflow appends the follow-up phases its result calls for.
- Keep `goal.md`, `loop.md` and `loop-state.jsonl` in that owning packet.
- The AI dispatches ready items. Never use `loop.cjs` as the executor or worker dispatcher.
- OpenCode, Pi and Vibe items launch through `.skilled/skills/system-deep-loop/runtime/scripts/quota-failover-run.cjs`, which applies `DEEP_LOOP_CONTEXT_BUDGET` from the environment or `.skilled/hooks/hook-flags.env`. With neither set they get no budget, because the config template default and the `--context-budget` flag belong to `/deep:research` and `/deep:review`. Codex, Claude Code and native items always run with their executor's own defaults.
- Do not load the workflow until the situation, owner folder, round cap and execution mode are resolved. A resume needs the owner folder and the mode only, because the recorded contract already names the work and its cap.

---

## 2. OWNED ASSETS

| Purpose | Asset |
|---------|-------|
| Packet route map | `.skilled/skills/system-deep-loop/deep-loop/ROUTER.md` |
| Packet loop contract | `.skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md` |
| Loop runner | `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` |
| Presentation | `.skilled/commands/deep/assets/deep-loop-presentation.txt` |
| Workflow | `.skilled/commands/deep/assets/deep-loop.yaml` |

---

## 3. MODE ROUTING

1. Parse an attached `:auto` or `:confirm` suffix and bind the remaining arguments as workflow inputs.
2. Check the resolved owner folder for a recorded loop to resume. When `goal.md` has the Loop row, `loop.md` and `loop-state.jsonl` are both present, `loop-state.jsonl` holds a `rebind` row, and `loop.cjs status --packet <folder>` exits 0, skip the setup prompt and the confirmation gate, then load the workflow and continue at `step_get_next`.
3. With `:confirm` or no suffix and no resumable state, show the consolidated setup prompt from `.skilled/commands/deep/assets/deep-loop-presentation.txt` and wait for the choice.
4. Load `.skilled/skills/system-deep-loop/SKILL.md`, then `.skilled/skills/system-deep-loop/deep-loop/SKILL.md`.
5. Follow the packet's `ROUTER.md` and load its `references/loop-contract.md` leaf on every invocation.
6. Load `.skilled/commands/deep/assets/deep-loop.yaml` and follow its steps with the resolved inputs.
7. Stop and report a missing resource or unresolved owner folder. Do not substitute another workflow and do not draft over recorded state. A `status` refusal that names a changed contract is reported as Contract refused, never as a resume.

---

## 4. EXECUTION TARGETS

| Mode | Target |
|------|--------|
| `:auto` | `.skilled/commands/deep/assets/deep-loop.yaml` with `execution_mode: auto` |
| `:confirm` | `.skilled/commands/deep/assets/deep-loop.yaml` with `execution_mode: confirm` |

---

## 5. PRESENTATION BOUNDARY

The following content lives only in `.skilled/commands/deep/assets/deep-loop-presentation.txt`:

- the consolidated setup prompt and the auto fail-fast display
- the `:confirm` approval display of the drafted Loop row, complete `loop.md` and its `protected:` paths
- the verify-change rebind approval, the baseline-passed display, the failure-cap stop display and the verify review stops
- the Contract refused display and the Item failed display, which stay separate
- the round line, the other result displays, the examples and the next-step suggestions

Read that asset before showing any prompt or result. In `:auto`, a passing `loop.cjs check` is not enough to start. A loop with a mutating item reaches round one only after a second executor's verify review passes and the pin records that verdict; a loop with no mutating item needs no reviewer. A `fail` or `unavailable` verdict stops the run before round one and names the reviewer's flaws; when no reviewer was given, the stop names `--review-executor`, `--no-review` and `:confirm`. `--no-review` skips the review, pins with `rebind --no-review` so the row records `review_opt_out: true`, and stops any verify swap with `verify change needs approval`. With `--no-review` beside `--review-executor`, stop with a usage error. Stop after three failed `:auto` contract checks and report Contract refused instead of drafting a fourth version.

---

## 6. WORKFLOW SUMMARY

The workflow resumes a packet whose recorded state still matches its contract. Otherwise it drafts and checks the loop, then applies the confirmation gate when selected. New and edited contracts run `step_verify_review` after `step_check_contract` and before `step_pin_contract`, and a verify change runs it again inside `gate_rebind_approval`. The draft may list `protected: <path>, <path>` files relative to the project root, `baseline: skip <id> because <reason>` lines with a non-empty reason and an optional positive integer `failure cap: <n>`, which defaults to 3. `loop.cjs check` refuses empty or always-true verify commands. Before offering a ready mutating item, `next` appends a `kind: "baseline"` row unless that item has a baseline skip. A `record --run` that would verify an item whose baseline exited zero is refused with `verified is refused because the baseline already passed for <item>`.

Each approved `protected:` file is pinned in the contract's `protected_sha256` field. A changed protected file or a repaired verify command that differs from the `loop.md` cell requires an operator-approved `rebind`. The latter refusal is `repair verify for <id> differs from loop.md; edit the verify cell in loop.md, then run rebind`. The failure cap counts `failed` rows per item, or per item and area for repeat work. Reaching it returns `stop: no_progress` with a reason naming the unit and count. The orchestrator reports `stop`, `reason`, `open_items` and `findings` as printed, keeps Contract refused apart from Item failed and takes the goal.md Loop row's no-progress exit when open P0 or P1 findings remain.
