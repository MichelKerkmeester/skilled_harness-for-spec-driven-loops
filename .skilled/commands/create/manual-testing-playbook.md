---
description: Create or update manual testing playbook packages via one unified command. Modes :auto, :confirm.
argument-hint: "<skill-name> [create|update] [--path <dir>] [:auto|:confirm]"
allowed-tools: Read, Write, Edit, Bash, Glob, Grep, TodoWrite
---

# /create:manual-testing-playbook Router

This command is a thin router. It separates execution routing from user-facing presentation.

## 1. ROUTER CONTRACT

Route /create:manual-testing-playbook to its presentation contract and workflow YAML for creating or updating manual testing playbook packages.

- Do not split behavior across legacy or sidecar-doc playbook commands.
- Do not edit workflow YAML while executing this command.

---

## 2. OWNED ASSETS

| Purpose | Asset |
|---------|-------|
| Presentation contract | `.skilled/commands/create/assets/create-manual-testing-playbook-presentation.txt` |
| Workflow (both execution modes) | `.skilled/commands/create/assets/create-manual-testing-playbook.yaml` |

---

## 3. MODE ROUTING

- If any referenced asset is missing, stop and report the missing path.
- The YAML owns workflow behavior; the presentation Markdown owns user-visible wording and layout.

1. Read `.skilled/commands/create/assets/create-manual-testing-playbook-presentation.txt`.
2. Run the presentation contract's Phase 0 verification and setup resolution.
3. Resolve operation from setup: `create` or `update`.
4. Resolve execution mode from `$ARGUMENTS` or the setup answer: `:auto` or `:confirm`.
5. Load the workflow YAML and bind `execution_mode` to the resolved mode, as the EXECUTION TARGETS table below states.
6. Execute the selected YAML step by step and route to the resolved operation branch.
7. Use the presentation contract, not this router, for user prompts, setup/status dashboards, and final result display.

---

## 4. EXECUTION TARGETS

| Mode | Target |
|------|--------|
| `:auto` | `.skilled/commands/create/assets/create-manual-testing-playbook.yaml` with `execution_mode` auto: every `applies_to: confirm` block is skipped |
| `:confirm` or omitted mode | `.skilled/commands/create/assets/create-manual-testing-playbook.yaml` with `execution_mode` confirm: every `applies_to: confirm` block runs, every `applies_to: auto` block is skipped and the `mode_overrides.confirm` values apply |

---

## 5. PRESENTATION BOUNDARY

The following content lives only in `.skilled/commands/create/assets/create-manual-testing-playbook-presentation.txt`:

- Startup questions, Phase 0 verification, setup dashboard, operation display, status display, completion template, and next-step text.

The router must not invent visible wording for those surfaces; it only resolves operation, execution mode, and workflow selection.

---

## 6. WORKFLOW SUMMARY

The bound workflow YAML (`create-manual-testing-playbook.yaml`, with `execution_mode` auto for `:auto` and confirm for `:confirm` or an omitted mode) runs the testing-playbook workflow step by step after Phase 0 verification and setup resolution, then routes to the resolved `create` or `update` operation branch to create or update manual testing playbook packages.
`:auto` executes autonomously.
`:confirm` runs the same steps as an interactive checkpointed workflow.
All user-facing prompts, setup/status dashboards, and result display come from the presentation contract, not this router.

---

## 7. TOOLS THIS COMMAND CALLS

Run `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/playbook.cjs <command>` from the repository root. The tool holds the playbook rules; this text holds only what a tool cannot know. Every command takes `--repo-root` and `--skills-root`, and `--path <dir>` is a second name of `--skills-root`.

- `check <skill>... | --all | --staged [--new] [--json]`: report every fault, one line each. `--staged` selects the packages with a staged file. `--new` works only together with `--staged` and reports only the faults the staged change adds.
- `sync <skill> [--write] [--index]`: repair the computed parts, the generated index included with `--index`.
- `add <skill> --category <name> --name <name> [--style single|conversation] [--feature <link>]`: write a scenario skeleton.
- `drift <skill> | --all [--strict]`: report coverage and staleness.
- `facts <skill> --against <rev> [--accepted <file>]`: prove no fact left the package.
- `run [--scenario <file>] [--runtime <ids>] [--scratch <dir>] [--out <dir>] [--seed <n>] [--overwrite] [--no-sandbox] [--remove-home] [--reports <dir>]`: play a scenario into each runtime.
- `record [--playbook <path>] [--results <file>] [--runner-out <dir>] --label <text> [--date <day>] [--executor <text>] [--grader <text>] [--evidence-class <text>] [--base <rev>] [--reports <dir>] [--dry-run]`: record a run as evidence.
- `benchmark <skill> --family mcp-promotion|behavior [--date YYYY-MM-DD]`: write a benchmark skeleton. `--date` is an option of this entry point and names the run day.

The workflow YAML names the step that runs each command. /create:benchmark calls the same entry point with `benchmark`.

