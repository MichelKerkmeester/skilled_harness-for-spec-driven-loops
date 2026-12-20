---
title: "Research prompt pack contract"
description: "The research prompt pack lists a conditional allowed write for the run's research/research.md and names the Recommended Next Focus heading the reducer parses."
trigger_phrases:
  - "research prompt pack contract"
  - "research.md allowed write"
  - "Recommended Next Focus heading"
  - "research prompt pack"
version: 1.0.5.0
---

# Research prompt pack contract

## 1. OVERVIEW

The research prompt pack is the rendered per-iteration instruction set for research runs. It matches the research agent definition on two points: a conditional allowed write for the run's `research/research.md`, and the `Recommended Next Focus` heading that the reducer parses to choose the next focus. A third contract point ties the pack to the strategy the reducer writes: one CONSTRAINTS line sends the leaf to the strategy's `SOURCES ALREADY READ` and `CONFIRMED CLAIMS` sections before it reads a source again or re-proves a claim.

---

## 2. HOW IT WORKS

### Conditional research.md Write

The pack's allowed-write list carries the run's `research/research.md` as one conditional entry, worded relative to the `iterations/` directory. The pack renders the entry the same way the agent definition states the rule.

### Recommended Next Focus Heading

The pack names the `Recommended Next Focus` heading, the heading the reducer reads from the latest leaf when it derives the next focus. The heading is part of the contract the reducer depends on.

### Sources And Claims Constraint

One CONSTRAINTS line tells the leaf to check `SOURCES ALREADY READ` and `CONFIRMED CLAIMS` in the strategy file before it re-reads a source or re-proves a claim, and to skip work an earlier iteration already covered unless the current focus needs a different part of it. The reducer writes both sections, so the line stops the leaf repeating a read or a confirmation the run already holds.

### Read And Log Rules And Reducer Summary

Two more CONSTRAINTS lines bound what an iteration reads. The read and log rules tell the leaf to find with `rg -n` first, read at most 80 lines around a hit with `sed -n`, never read a file of more than 300 lines whole, not reread a file it already read unless it edited it or needs a range it has not seen, send test and gate output to a log file, print the failure count, then `tail -40` the log. The reducer summary rule tells the leaf to read the reducer's summary in the strategy and dashboard files plus the last 50 rows of the state log (`tail -n 50`) instead of the whole log, keeping open questions verbatim and consulting, never editing, the strategy's reducer-built SOURCES ALREADY READ section. The review pack carries the same two lines with the machine-owned FILES UNDER REVIEW table in that place, since review has no sources list, and the fan-out CLI output contract in `runtime/scripts/fanout-run.cjs` repeats them for detached executors, so native agents and CLI leaves read under the same budget.

### Rendering

`runtime/lib/deep-loop/prompt-pack.ts` renders the pack by token substitution and throws on a missing variable. The research `render_prompt_pack` step in `.skilled/commands/deep/assets/deep-research.yaml` passes an `options.budget` for the `## STATE` section. Under the budget the render is byte-identical to a render with no budget. Over it, the renderer drops whole lines from the end of the `last_3_summaries`, `carried_forward_open_questions` and `state_summary` variables in that order, never a line that starts with a must-keep marker, and ends the section with one `[prompt budget]` line that names the byte change, the line count and the cut variables, adding the whole-prompt note when the whole render is still over its own budget. That line is the record of the trimmed content and the only trace a cut leaves in the prompt file. The conditional entry is carried in the template text, so the command YAMLs need no new render variable.

---

## 3. SOURCE FILES

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-research/assets/prompt-pack-iteration.md.tmpl` | Template | Carries the conditional allowed-write entry for `research.md`, the sources-and-claims constraint line, and the read-and-log and reducer-summary constraint lines. |
| `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/prompt-pack.ts` | Shared | Renders the pack by token substitution and trims the budgeted `## STATE` section. |
| `.skilled/commands/deep/assets/deep-research.yaml` | Command workflow | The `render_prompt_pack` step's `budget` block, passed to the renderer as `options.budget`. |
| `.skilled/agents/deep-research.md` | Agent contract | The rule the rendered pack must match. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/runtime/tests/unit/prompt-pack.vitest.ts` | Vitest | Rendered-pack case for the research write entry, the agent and pack lockstep case, and the prompt budget cases. |
| `.skilled/skills/system-deep-loop/runtime/manual-testing-playbook/prompt-rendering/research-prompt-pack-contract.md` | Manual playbook | DLR-060: the conditional research.md write path and the Recommended Next Focus heading. |

---

## 4. SOURCE METADATA

- Group: Prompt rendering
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `prompt-rendering/research-prompt-pack-contract.md`

Related references:
- [prompt-pack.md](prompt-pack.md) - Prompt pack rendering
