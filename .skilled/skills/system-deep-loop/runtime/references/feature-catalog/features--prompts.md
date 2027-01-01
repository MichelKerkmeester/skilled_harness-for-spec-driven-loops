---
title: "runtime/: Prompts"
description: "Feature catalog for prompt rendering."
version: 1.4.13.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "prompt pack"
  - "prompt-pack.ts"
  - "render prompt"
  - "template token extraction"
  - "prompt placeholder variables"
  - "research prompt pack contract"
  - "research.md allowed write"
  - "Recommended Next Focus heading"
  - "research prompt pack"
---

# runtime/: Prompts

[All features](feature-catalog.md) · [Prompt pack](#prompt-pack) · [Research pack contract](#research-prompt-pack-contract)

---

## Prompt pack

Renders a prompt-pack template by substituting its placeholder variables, and can trim a section over its byte budget. It is a prompt rendering group feature, F004 in the `runtime/` inventory.

### How it works

- Template token extraction, strict variable names, missing-token failures and render output.
- `renderPromptPack` takes an optional third `options` argument. When `options.budget` is a `PromptBudget`, the renderer measures the bytes between the named section heading and the next `## ` heading.
- At or under `maxSectionBytes`, and for every caller that passes no budget, the render is byte-identical to plain substitution.
- Over the budget, `applyPromptBudget` drops whole lines from the end of one `cutOrder` variable at a time, in cut order.
- It stops when the section with its report line fits or nothing cuttable is left.
- The section then ends with one visible `[prompt budget] <section> <before> -> <after> bytes, budget <maxSectionBytes>, cut <n> lines from <variables>` line, which adds `, over whole-prompt budget <maxPromptBytes>` when the whole prompt is still over.
- `renderPromptPack`, the pure `applyPromptBudget(template, variables, budget)`, the `PromptPackVariables`, `PromptBudget` and `PromptPackRenderOptions` types, `PromptPackError`, and `validatePromptPackTemplate` for present, missing and extra variables.

Source-backed, with runtime-owned tests under `.skilled/skills/system-deep-loop/runtime/tests/`. Shipped behavior, not a roadmap claim.

### Limits

- A line that starts with a `mustKeep` marker is never dropped, and a variable outside `cutOrder` is never touched.

### Source

| File | Type | Role |
|---|---|---|
| `lib/deep-loop/prompt-pack.ts` | Code | Template token extraction, strict variable names, missing-token failures, render output and the optional section byte budget. |
| `tests/unit/prompt-pack.vitest.ts` | Test | Primary regression coverage for Prompt pack, including the byte-budget cut, must-keep and report-line cases. |
| `.skilled/skills/system-deep-loop/runtime/manual-testing-playbook/prompt-rendering/research-prompt-pack-contract.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-deep-loop/runtime/manual-testing-playbook/prompt-rendering/prompt-pack.md` | Playbook | Scenario that names this feature |

### Related

- [Research prompt pack contract](#research-prompt-pack-contract)

---

## Research prompt pack contract

This is the contract between the rendered research prompt pack, the research agent definition and the reducer.

### How it works

- The research prompt pack is the rendered per-iteration instruction set for research runs.
- It matches the research agent definition on two points: a conditional allowed write for the run's `research/research.md`, and the `Recommended Next Focus` heading the reducer parses to choose the next focus.
- A third contract point ties the pack to the strategy the reducer writes: one CONSTRAINTS line sends the leaf to the strategy's `SOURCES ALREADY READ` and `CONFIRMED CLAIMS` sections before it reads a source again or re-proves a claim.

#### Write path and focus heading

- The pack's allowed-write list carries the run's `research/research.md` as one conditional entry, worded relative to the `iterations/` directory.
- The pack renders the entry the same way the agent definition states the rule.
- The pack names the `Recommended Next Focus` heading, which the reducer reads from the latest leaf to derive the next focus. The heading is part of the contract the reducer depends on.

#### Reading constraints

- One CONSTRAINTS line tells the leaf to check `SOURCES ALREADY READ` and `CONFIRMED CLAIMS` in the strategy file before it re-reads a source or re-proves a claim.
- It also tells the leaf to skip work an earlier iteration already covered unless the current focus needs a different part of it.
- The reducer writes both sections, so the line stops the leaf repeating a read or a confirmation the run already holds.
- Two more CONSTRAINTS lines bound what an iteration reads.
- The read rules tell the leaf to find with `rg -n` first, read at most 80 lines around a hit with `sed -n`, never read a file of more than 300 lines whole, and not reread a file it already read unless it edited it or needs a range it has not seen.
- The log rules tell the leaf to send test and gate output to a log file, print the failure count, then `tail -40` the log.
- The reducer summary rule tells the leaf to read the reducer's summary in the strategy and dashboard files plus the last 50 rows of the state log (`tail -n 50`) instead of the whole log.
- The leaf keeps open questions verbatim. It consults the strategy's reducer-built SOURCES ALREADY READ section and never edits it.
- The review pack carries the same two lines with the machine-owned FILES UNDER REVIEW table in that place, since review has no sources list.
- The fan-out CLI output contract in `runtime/scripts/fanout-run.cjs` repeats them for detached executors, so native agents and CLI leaves read under the same budget.

#### Rendering

- `runtime/lib/deep-loop/prompt-pack.ts` renders the pack by token substitution.
- The research `render_prompt_pack` step in `.skilled/commands/deep/assets/deep-research.yaml` passes an `options.budget` for the `## STATE` section.
- Under the budget the render is byte-identical to a render with no budget.
- Over it, the renderer drops whole lines from the end of the `last_3_summaries`, `carried_forward_open_questions` and `state_summary` variables in that order.
- The section ends with one `[prompt budget]` line that names the byte change, the line count and the cut variables, adding the whole-prompt note when the whole render is still over budget.
- That line is the record of the trimmed content and the only trace a cut leaves in the prompt file.
- The conditional entry is carried in the template text, so the command YAMLs need no new render variable.

### Limits

- The renderer throws on a missing variable.
- Over the budget, a line that starts with a must-keep marker is never dropped.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-research/assets/prompt-pack-iteration.md.tmpl` | Code | Carries the conditional allowed-write entry for `research.md`, the sources-and-claims line, and the read-and-log and reducer-summary lines. |
| `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/prompt-pack.ts` | Code | Renders the pack by token substitution and trims the budgeted `## STATE` section. |
| `.skilled/commands/deep/assets/deep-research.yaml` | Config | The `render_prompt_pack` step's `budget` block, passed to the renderer as `options.budget`. |
| `.skilled/agents/deep-research.md` | Document | The rule the rendered pack must match. |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/prompt-pack.vitest.ts` | Test | Rendered-pack case for the research write entry, the agent and pack lockstep case, and the prompt budget cases. |
| `.skilled/skills/system-deep-loop/runtime/manual-testing-playbook/prompt-rendering/research-prompt-pack-contract.md` | Playbook | DLR-060: the conditional research.md write path and the Recommended Next Focus heading. |

### Related

- [Prompt pack](#prompt-pack)
