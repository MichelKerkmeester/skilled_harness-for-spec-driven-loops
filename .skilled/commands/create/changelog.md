---
description: Create a global changelog entry. Topology-aware, optional GitHub release. :auto/:confirm.
argument-hint: "<spec-folder-or-component> [--bump <major|minor|patch|build|auto>] [--release] [:auto|:confirm]"
allowed-tools: Read, Write, Edit, Bash, Glob, Grep
---

# /create:changelog Router

This command is a thin router. It separates execution routing from user-facing presentation.

## 1. ROUTER CONTRACT

Route /create:changelog to its presentation contract and workflow YAML for creating global changelog entries under `.skilled/changelog/` with topology-aware release options.

- A spec folder is a source only. Spec folders no longer get changelogs, and `--nested` is recognised only to refuse before anything is written.
- Do not dispatch agents from this router.
- Do not edit workflow YAML while executing this command.

---

## 2. OWNED ASSETS

| Purpose | Asset |
|---------|-------|
| Presentation contract | `.skilled/commands/create/assets/create-changelog-presentation.txt` |
| Workflow (both execution modes) | `.skilled/commands/create/assets/create-changelog.yaml` |

---

## 3. MODE ROUTING

- If any referenced asset is missing, stop and report the missing path.
- The YAML owns workflow behavior; the presentation Markdown owns user-visible wording and layout.

1. Read `.skilled/commands/create/assets/create-changelog-presentation.txt`.
2. If `$ARGUMENTS` contains `--nested`, show the presentation contract's `--nested` refusal and stop. Ask no setup question and load no YAML.
3. Run the presentation contract's Phase 0 verification and setup resolution.
4. Resolve execution mode from `$ARGUMENTS` or the setup answer: `:auto` or `:confirm`.
5. Load the workflow YAML and bind `execution_mode` to the resolved mode, as the EXECUTION TARGETS table below states.
6. Execute the selected YAML step by step.
7. Use the presentation contract, not this router, for user prompts, setup/status dashboards, release-option display, and final result display.

---

## 4. EXECUTION TARGETS

| Mode | Target |
|------|--------|
| `:auto` | `.skilled/commands/create/assets/create-changelog.yaml` with `execution_mode` auto: every `applies_to: confirm` block is skipped |
| `:confirm` or omitted mode | `.skilled/commands/create/assets/create-changelog.yaml` with `execution_mode` confirm: every `applies_to: confirm` block runs, every `applies_to: auto` block is skipped and the `mode_overrides.confirm` values apply |

---

## 5. PRESENTATION BOUNDARY

The following content lives only in `.skilled/commands/create/assets/create-changelog-presentation.txt`:

- Startup questions, Phase 0 verification, setup dashboard, release prompt layout, status display, completion display, and next-step text.

The router must not invent visible wording for those surfaces; it only selects the workflow YAML and execution mode.

---

## 6. WORKFLOW SUMMARY

The bound workflow YAML (`create-changelog.yaml`, with `execution_mode` auto for `:auto` and confirm for `:confirm` or an omitted mode) runs the changelog workflow step by step after Phase 0 verification and setup resolution, producing global changelog entries with topology-aware release options.
`:auto` executes autonomously, and `:confirm` runs the same steps as an interactive checkpointed workflow.
All user-facing prompts, setup/status dashboards, release-option display and result display come from the presentation contract, not this router.

