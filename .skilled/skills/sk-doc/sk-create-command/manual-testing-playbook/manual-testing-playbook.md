---
title: "create-command: Manual Testing Playbook"
description: "Operator-facing reference for authoring, routing and validating OpenCode slash commands in the create-command workflow."
version: 1.0.3.0
---

# create-command: Manual Testing Playbook

> **EXECUTION POLICY**: Validate the command surface, input gates and owned assets before a slash command is published. Every scenario MUST be executed for real. Acceptable verdicts are PASS, FAIL, or SKIP with a named sandbox or runtime blocker.

This playbook covers the operator-visible contract of the `sk-create-command` workflow. It tests component choice, path resolution, argument handling, mode completeness and router ownership. Each scenario has its own execution contract in a category folder. The package has no feature catalog. The scenario files name their source anchors directly.

<!-- playbook-index:start, written by playbook.cjs sync -->
| Category | ID | Name | What it checks | Style |
| --- | --- | --- | --- | --- |
| component-and-path | CMD-001 | [Repeatable slash command](component-and-path/repeatable-slash-command.md) | Selecting a repeatable user-triggered workflow as a slash command with a valid namespace path. | single |
| component-and-path | CMD-002 | [Reference guidance stays a skill](component-and-path/reference-guidance-stays-a-skill.md) | Reusable guidance without a slash invocation is left to a skill or reference instead of becoming a command. | single |
| input-and-modes | CMI-001 | [Required argument gate](input-and-modes/required-argument-gate.md) | The mandatory input gate for a required command argument and its ban on inferred context. | single |
| input-and-modes | CMI-002 | [Complete auto and confirm modes](input-and-modes/complete-auto-and-confirm-modes.md) | Advertised auto and confirm modes have complete targets and the correct execution pace. | single |
| router-contract | CMR-001 | [Thin router and presentation boundary](router-contract/thin-router-presentation-boundary.md) | The router and presentation ownership boundary for a split command without changing its behavior. | single |
| router-contract | CMR-002 | [Direct dispatch without YAML](router-contract/direct-dispatch-without-yaml.md) | A direct-dispatch command does not receive unused workflow YAML assets. | single |

Scenarios: 6 across 3 categories. Next free ID: CMD-003.
<!-- playbook-index:end -->

## How to run

1. Give the operator a repeatable workflow request or a command draft.
2. Read the command contract and the reference that owns the behavior.
3. Inspect the path, frontmatter, gate or owned asset boundary.
4. Run the named validator and compare its output with the expected result.

The scenarios run in three waves. Run `COMPONENT AND PATH` (`CMD-001..CMD-002`) first because it decides whether a command should exist and where it lives. Run `INPUT AND MODES` (`CMI-001..CMI-002`) second because gates and mode targets shape the command contract. Run `ROUTER CONTRACT` (`CMR-001..CMR-002`) last because ownership checks depend on the selected command type. Keep the negative scenario beside its positive pair so the boundary is reviewed together. Record the worker, scenario ID and evidence path for each run.

Command notation: Bash commands use `bash: <command>`. Agent actions use `agent: <instruction>`. `->` separates sequential steps. Paths are repository-relative. A fixture path must be recorded before a write and removed after the scenario.

## Rules

### Preconditions

1. Run commands from the repository root.
2. Confirm the requested artifact is an OpenCode slash command before drafting.
3. Use an isolated fixture for any scenario that writes a command or owned asset. Recovery removes the fixture after validation.
4. Confirm `python3` and `node` are available before running shared checks.
5. Keep existing commands and packet files unchanged during every scenario.

### Evidence

- The user request as typed
- The resolved command path and invocation
- The mode or reference section read
- The frontmatter, gate or asset decision under review
- The exact validation commands and exit status
- The observed validator output
- The final `PASS`, `FAIL` or `SKIP` verdict with its reason

### Review

A scenario is PASS only when every acceptance check is true. `PASS` means every acceptance check is true. `FAIL` means a required behavior is missing or a check fails. `SKIP` is allowed only for a named sandbox or runtime blocker. A correct answer without a source read or validation command is a `FAIL`.

1. The scenario uses the prompt and commands exactly as written.
2. The command type and output path are explicit.
3. Required inputs have a gate before workflow steps.
4. Advertised modes resolve to complete targets.
5. Router text does not duplicate presentation-owned wording.
6. The validator output and exit status are captured.

Positive scenarios check behavior the mode must handle. Negative scenarios check requests that belong to a skill or a different command variant and must be left alone.

The root owns shared evidence, review and recovery policy. Scenario files own prompts, commands, expected signals and feature-specific triage.

### Result persistence

<!-- MANUAL_PLAYBOOK_RESULT_PERSISTENCE_CONTRACT -->
A scenario run is complete only after its `PASS`, `FAIL` or `SKIP` outcome and reason are recorded into the skill benchmark reports. The run folder is written by `record-playbook-run.cjs`, never by hand.

## Release

The package is ready for operator use when every scenario has an exact prompt, a source-backed expected result, a validation command and a binary verdict rule. The root index must link to every scenario exactly once.

Feature verdict rules: `PASS` when both scenarios in the category pass. `FAIL` when any scenario in the category fails. `SKIP` when both scenarios name the same sandbox or runtime blocker.

## Automated test cross-reference

| Test Module | Coverage | Playbook Overlap |
|---|---|---|
| `shared/scripts/validate_document.py` | Command frontmatter, gates and sections | CMD-001, CMI-001, CMI-002, CMR-001 |
| `shared/scripts/check_authored_name_kebab.py` | Command and namespace name shape | CMD-001, CMI-001 |
| `assets/command-contract.json` | Command family topology and owned asset rules | CMR-001, CMR-002 |

These checks validate a command draft. They do not decide whether reusable prose needs a command or whether a direct-dispatch family needs workflow YAML. Those boundaries remain manual checks.
