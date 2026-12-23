---
description: Folder README creation, general or code-folder, with sk-doc quality standards. Modes :auto, :confirm.
argument-hint: "<target> [--type <project|component|feature|skill>] [--output <path>] [:auto|:confirm]"
allowed-tools: Read, Write, Edit, Bash, Glob, Grep, TodoWrite
---

# /create:readme Router

This command is a thin router. It separates execution routing from user-facing presentation.

## 1. ROUTER CONTRACT

Route /create:readme to its presentation contract and workflow YAML for creating folder READMEs with sk-doc quality standards.

- Do not dispatch agents from this router.
- Do not edit workflow YAML while executing this command.

---

## 2. OWNED ASSETS

| Purpose | Asset |
|---------|-------|
| Presentation contract | `.skilled/commands/create/assets/create-readme-presentation.txt` |
| Workflow (both execution modes) | `.skilled/commands/create/assets/create-readme.yaml` |

---

## 3. MODE ROUTING

- If any referenced asset is missing, stop and report the missing path.
- The YAML owns workflow behavior; the presentation Markdown owns user-visible wording and layout.

1. Read `.skilled/commands/create/assets/create-readme-presentation.txt`.
2. Run the presentation contract's Phase 0 verification and setup resolution.
3. Resolve execution mode from `$ARGUMENTS` or the setup answer: `:auto` or `:confirm`.
4. Load the workflow YAML and bind `execution_mode` to the resolved mode, as the EXECUTION TARGETS table below states.
5. Execute the selected YAML step by step.
6. Use the presentation contract, not this router, for user prompts, setup/status dashboards, and final result display.

---

## 4. EXECUTION TARGETS

| Mode | Target |
|------|--------|
| `:auto` | `.skilled/commands/create/assets/create-readme.yaml` with `execution_mode` auto: every `applies_to: confirm` block is skipped |
| `:confirm` or omitted mode | `.skilled/commands/create/assets/create-readme.yaml` with `execution_mode` confirm: every `applies_to: confirm` block runs, every `applies_to: auto` block is skipped and the `mode_overrides.confirm` values apply |

---

## 5. PRESENTATION BOUNDARY

The following content lives only in `.skilled/commands/create/assets/create-readme-presentation.txt`:

- Startup questions, Phase 0 verification, setup dashboard, the README display contract, status display, completion templates, and next-step text.

The router must not invent visible wording for those surfaces; it only resolves execution mode and workflow selection.

---

## 6. WORKFLOW SUMMARY

The bound workflow YAML (`create-readme.yaml`, with `execution_mode` auto for `:auto` and confirm for `:confirm` or an omitted mode) runs the README workflow step by step after Phase 0 verification and setup resolution, creating folder READMEs with sk-doc quality standards.
`:auto` executes autonomously.
`:confirm` runs the same steps as an interactive checkpointed workflow.
All user-facing prompts, setup/status dashboards, and result display come from the presentation contract, not this router.

