---
description: Author or update family-keyed benchmark packages. Modes :auto, :confirm.
argument-hint: "<skill-or-mode> <spec-packet> [create|update] --family=<family> [--date YYYY-MM-DD] [--path <dir>] [:auto|:confirm]"
allowed-tools: Read, Write, Edit, Bash, Glob, Grep, TodoWrite
---

# /create:benchmark Router

This command is a thin router. It separates execution routing from user-facing presentation.

## 1. ROUTER CONTRACT

Route /create:benchmark to its presentation contract and workflow YAML for family-keyed benchmark authoring. The `mcp_promotion` route is the command-bound authoring branch.

- Do not split behavior across legacy or ad-hoc benchmark commands.
- Do not edit workflow YAML while executing this command.

---

## 2. OWNED ASSETS

| Purpose | Asset |
|---------|-------|
| Presentation contract | `.skilled/commands/create/assets/create-benchmark-presentation.txt` |
| Workflow (both execution modes) | `.skilled/commands/create/assets/create-benchmark.yaml` |

---

## 3. MODE ROUTING

- If any referenced asset is missing, stop and report the missing path.
- The YAML owns workflow behavior; the presentation Markdown owns user-visible wording and layout.

1. Read `.skilled/commands/create/assets/create-benchmark-presentation.txt`.
2. Run the presentation contract's Phase 0 verification and setup resolution.
3. Resolve `benchmark_family` from `--family=<FAMILIES-key>` or the single consolidated setup prompt.
4. Resolve execution mode from `$ARGUMENTS` or the setup answer: `:auto` or `:confirm`.
5. Resolve operation and family-specific target fields from setup.
6. Load the workflow YAML and bind `execution_mode` to the resolved mode, as the EXECUTION TARGETS table below states.
7. Execute the selected YAML step by step and route first by family, then by operation.
8. Use the presentation contract, not this router, for user prompts, setup/status dashboards, and final result display.

---

## 4. EXECUTION TARGETS

| Mode | Target |
|------|--------|
| `:auto` | `.skilled/commands/create/assets/create-benchmark.yaml` with `execution_mode` auto: every `applies_to: confirm` block is skipped |
| `:confirm` or omitted mode | `.skilled/commands/create/assets/create-benchmark.yaml` with `execution_mode` confirm: every `applies_to: confirm` block runs, every `applies_to: auto` block is skipped and the `mode_overrides.confirm` values apply |

---

## 5. PRESENTATION BOUNDARY

The following content lives only in `.skilled/commands/create/assets/create-benchmark-presentation.txt`:

- Startup questions, Phase 0 verification, family and operation display, setup/status dashboards, completion template, and next-step text.

The router must not invent visible wording for those surfaces; it only resolves operation, execution mode, and workflow selection.

---

## 6. WORKFLOW SUMMARY

The bound workflow YAML (`create-benchmark.yaml`, with `execution_mode` auto for `:auto` and confirm for `:confirm` or an omitted mode) routes `mcp_promotion` through the existing benchmark-folder workflow. `:auto` executes autonomously; `:confirm` runs the same branch with checkpoints. All user-facing prompts, setup/status dashboards, and result display come from the presentation contract.

---

## 7. TOOLS THIS COMMAND CALLS

This command calls the same entry point as /create:manual-testing-playbook: `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/playbook.cjs`. Its authoring branch is `benchmark <skill> --family mcp-promotion|behavior [--date YYYY-MM-DD]`, and every command takes `--repo-root` and `--skills-root`, with `--path <dir>` as a second name of `--skills-root`. The full option list of the entry point stands in the TOOLS section of `manual-testing-playbook.md`. The tool holds the benchmark rules; this text holds only what a tool cannot know.

