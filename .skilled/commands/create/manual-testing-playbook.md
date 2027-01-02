---
description: Create or update manual testing playbook and benchmark packages via one unified command. Modes :auto, :confirm.
argument-hint: "<skill-name> [create|update] [--path <dir>] [:auto|:confirm] | <skill-or-mode> benchmark <spec-packet> [create|update] --family=<family> [--date YYYY-MM-DD] [--path <dir>] [:auto|:confirm]"
allowed-tools: Read, Write, Edit, Bash, Glob, Grep, TodoWrite
---

# /create:manual-testing-playbook Router

This command is a thin router. It separates execution routing from user-facing presentation.

## 1. ROUTER CONTRACT

Route /create:manual-testing-playbook to the presentation contract and workflow YAML for the selected package type: manual testing playbook packages or family-keyed benchmark packages. The `mcp_promotion` route is the command-bound benchmark authoring branch.

- Do not split behavior across legacy or ad-hoc playbook or benchmark commands.
- Do not edit workflow YAML while executing this command.

---

## 2. OWNED ASSETS

| Purpose | Asset |
|---------|-------|
| Playbook presentation contract | `.skilled/commands/create/assets/create-manual-testing-playbook-presentation.txt` |
| Playbook workflow (both execution modes) | `.skilled/commands/create/assets/create-manual-testing-playbook.yaml` |
| Benchmark presentation contract | `.skilled/commands/create/assets/create-manual-testing-playbook-benchmark-presentation.txt` |
| Benchmark workflow (both execution modes) | `.skilled/commands/create/assets/create-manual-testing-playbook-benchmark.yaml` |

---

## 3. MODE ROUTING

- If any referenced asset is missing, stop and report the missing path.
- The YAML owns workflow behavior; the presentation Markdown owns user-visible wording and layout.

First resolve the pair. When the second positional token is `benchmark`, the pair is the benchmark presentation `.skilled/commands/create/assets/create-manual-testing-playbook-benchmark-presentation.txt` and the benchmark workflow `.skilled/commands/create/assets/create-manual-testing-playbook-benchmark.yaml`; the playbook pair stays untouched. Otherwise the pair is the playbook presentation `.skilled/commands/create/assets/create-manual-testing-playbook-presentation.txt` and the playbook workflow `.skilled/commands/create/assets/create-manual-testing-playbook.yaml`; the benchmark pair stays untouched. An unknown or missing second token follows the playbook pair, whose setup asks for the operation.

1. Read the presentation contract of the resolved pair and run its Phase 0 verification and setup resolution.
2. For the benchmark pair, resolve `benchmark_family` from `--family=<FAMILIES-key>` or the single consolidated setup prompt, then the package action and family-specific target fields from setup. For the playbook pair, resolve the package action from setup: `create` or `update`.
3. Resolve execution mode from `$ARGUMENTS` or the setup answer: `:auto` or `:confirm`.
4. Load the workflow YAML of the resolved pair and bind `execution_mode` to the resolved mode, as the EXECUTION TARGETS table below states.
5. Execute the selected YAML step by step. For the benchmark pair, route first by family, then by package action. For the playbook pair, route to the resolved package action branch.
6. Use the presentation contract of the resolved pair, not this router, for user prompts, setup/status dashboards, and final result display.

---

## 4. EXECUTION TARGETS

| Mode | Target |
|------|--------|
| `:auto` | The workflow of the resolved pair, `.skilled/commands/create/assets/create-manual-testing-playbook.yaml` or `.skilled/commands/create/assets/create-manual-testing-playbook-benchmark.yaml`, with `execution_mode` auto: every `applies_to: confirm` block is skipped |
| `:confirm` or omitted mode | The workflow of the resolved pair, one of the same two files, with `execution_mode` confirm: every `applies_to: confirm` block runs, every `applies_to: auto` block is skipped and the `mode_overrides.confirm` values apply |

---

## 5. PRESENTATION BOUNDARY

The following content lives only in the presentation contract of the resolved pair, either `.skilled/commands/create/assets/create-manual-testing-playbook-presentation.txt` or `.skilled/commands/create/assets/create-manual-testing-playbook-benchmark-presentation.txt`:

- Startup questions, Phase 0 verification, setup dashboard, operation display, status display, completion template, and next-step text.

The router must not invent visible wording for those surfaces; it only resolves the pair, the package action, the execution mode, and workflow selection.

---

## 6. WORKFLOW SUMMARY

The bound workflow YAML of the resolved pair runs step by step after Phase 0 verification and setup resolution. The playbook workflow (`create-manual-testing-playbook.yaml`) routes to the resolved `create` or `update` package action branch to create or update manual testing playbook packages. The benchmark workflow (`create-manual-testing-playbook-benchmark.yaml`) routes `mcp_promotion` through the existing benchmark-folder workflow, first by family, then by the `create` or `update` package action.
`:auto` executes autonomously.
`:confirm` runs the same steps as an interactive checkpointed workflow.
All user-facing prompts, setup/status dashboards, and result display come from the presentation contract of the resolved pair, not this router.

---

## 7. TOOLS THIS COMMAND CALLS

Run `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/playbook.cjs <command>` from the repository root. The tool holds the playbook and benchmark rules; this text holds only what a tool cannot know. Every command takes `--repo-root` and `--skills-root`, and `--path <dir>` is a second name of `--skills-root`.

- `check <skill>... | --all | --staged [--new] [--json]`: report every fault, one line each. `--staged` selects the packages with a staged file. `--new` works only together with `--staged` and reports only the faults the staged change adds.
- `sync <skill> [--write] [--index]`: repair the computed parts, the generated index included with `--index`.
- `add <skill> --category <name> --name <name> [--style single|conversation] [--feature <link>]`: write a scenario skeleton.
- `drift <skill> | --all [--strict]`: report coverage and staleness.
- `facts <skill> --against <rev> [--accepted <file>]`: prove no fact left the package.
- `run [--scenario <file>] [--runtime <ids>] [--scratch <dir>] [--out <dir>] [--seed <n>] [--overwrite] [--no-sandbox] [--remove-home] [--reports <dir>]`: play a scenario into each runtime.
- `record [--playbook <path>] [--results <file>] [--runner-out <dir>] --label <text> [--date <day>] [--executor <text>] [--grader <text>] [--evidence-class <text>] [--base <rev>] [--reports <dir>] [--dry-run]`: record a run as evidence.
- `benchmark <skill> --family mcp-promotion|behavior [--date YYYY-MM-DD]`: write a benchmark skeleton. `--date` is an option of this entry point and names the run day. The command-bound family is `mcp_promotion`.

The workflow YAML names the step that runs each command.
