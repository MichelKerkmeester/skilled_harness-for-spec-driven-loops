---
description: Create or update feature catalog packages via one unified command. Modes :auto, :confirm.
argument-hint: "<skill-name> [create|update] [--path <dir>] [:auto|:confirm]"
allowed-tools: Read, Write, Edit, Bash, Glob, Grep, TodoWrite
---

# /create:feature-catalog Router

This command is a thin router. It separates execution routing from user-facing presentation.

## 1. ROUTER CONTRACT

Route /create:feature-catalog to its presentation contract and workflow YAML for creating or updating feature catalog packages.

- Do not split behavior across legacy or ad-hoc catalog commands.
- Do not edit workflow YAML while executing this command.

---

## 2. OWNED ASSETS

| Purpose | Asset |
|---------|-------|
| Presentation contract | `.skilled/commands/create/assets/create-feature-catalog-presentation.txt` |
| Workflow (both execution modes) | `.skilled/commands/create/assets/create-feature-catalog.yaml` |

---

## 3. MODE ROUTING

- If any referenced asset is missing, stop and report the missing path.
- The YAML owns workflow behavior; the presentation Markdown owns user-visible wording and layout.

1. Read `.skilled/commands/create/assets/create-feature-catalog-presentation.txt`.
2. Run the presentation contract's Phase 0 verification and setup resolution.
3. Resolve execution mode from `$ARGUMENTS` or the setup answer: `:auto` or `:confirm`.
4. Resolve operation from setup: `create` or `update`.
5. Load the workflow YAML and bind `execution_mode` to the resolved mode, as the EXECUTION TARGETS table below states.
6. Execute the selected YAML step by step and route to the resolved operation branch.
7. Use the presentation contract, not this router, for user prompts, setup/status dashboards, and final result display.

---

## 4. EXECUTION TARGETS

| Mode | Target |
|------|--------|
| `:auto` | `.skilled/commands/create/assets/create-feature-catalog.yaml` with `execution_mode` auto: every `applies_to: confirm` block is skipped |
| `:confirm` or omitted mode | `.skilled/commands/create/assets/create-feature-catalog.yaml` with `execution_mode` confirm: every `applies_to: confirm` block runs, every `applies_to: auto` block is skipped and the `mode_overrides.confirm` values apply |

---

## 5. PRESENTATION BOUNDARY

The following content lives only in `.skilled/commands/create/assets/create-feature-catalog-presentation.txt`:

- Startup questions, Phase 0 verification, setup dashboard, operation display, status display, completion template, and next-step text.

The router must not invent visible wording for those surfaces; it only resolves operation, execution mode, and workflow selection.

---

## 6. WORKFLOW SUMMARY

The bound workflow YAML (`create-feature-catalog.yaml`, with `execution_mode` auto for `:auto` and confirm for `:confirm` or an omitted mode) runs the feature-catalog workflow step by step after Phase 0 verification and setup resolution, then routes to the resolved `create` or `update` operation branch to create or update feature catalog packages.
`:auto` executes autonomously.
`:confirm` runs the same steps as an interactive checkpointed workflow.
All user-facing prompts, setup/status dashboards, and result display come from the presentation contract, not this router.

---

## 7. TOOLS THIS COMMAND CALLS

Run `python3 .skilled/skills/sk-doc/sk-create-skill/scripts/catalog.py <command>` from the repository root. The tool holds the catalog rules; this text holds only what a tool cannot know. Every command takes `--repo-root` and `--skills-root`, and `--path <dir>` is a second name of `--skills-root`.

- `check [skills...] | --all | --staged [--new] [--json]`: report every fault, one line each. `--staged` selects the packages with a staged file. `--new` works only together with `--staged` and reports only the faults the staged change adds.
- `sync <skill> [--write]`: repair the computed parts. Without `--write` the run only reports.
- `add <skill> --category <name> --feature <name> [--file <path>] [--source <path>]`: write a skeleton for a new feature, then sync.
- `drift [skill] | --all [--strict]`: report what moved after its section. `--strict` exits 1 when the list is not empty.
- `facts <skill> --against <rev> [--accepted <file>]`: list the facts a rewrite lost.
- `convert <skill>`: run the existing converters.

The workflow YAML names the step that runs each command.

