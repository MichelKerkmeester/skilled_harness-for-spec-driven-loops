---
title: "create-readme: Manual Testing Playbook"
description: "Operator-facing reference for routing, authoring and validating READMEs in the create-readme workflow."
version: 1.1.3.0
---

# create-readme: Manual Testing Playbook

> Validate the artifact type, local evidence and reader path before a README is published.

This playbook covers the operator-visible contract of the `sk-create-readme` workflow. It tests README routing, current-state evidence and code-folder navigation. Each scenario has its own execution contract in a category folder.

The package has no feature catalog. The scenario files name their source anchors directly.

<!-- playbook-index:start, written by playbook.cjs sync -->
| Category | ID | Name | What it checks | Style |
| --- | --- | --- | --- | --- |
| artifact-routing | RMR-001 | [Skill README](artifact-routing/skill-readme.md) | Routing a skill folder to the skill README template with orientation first and evidence-backed reference detail. | single |
| artifact-routing | RMR-002 | [Self-explanatory folder stays unchanged](artifact-routing/self-explanatory-folder-stays-unchanged.md) | Leaving a self-explanatory folder without a redundant README when parent documentation already serves its readers. | single |
| evidence-and-shape | RME-001 | [Evidence-first current-state README](evidence-and-shape/evidence-first-current-state.md) | Reading local evidence before documenting current files, commands, features and expected output. | single |
| evidence-and-shape | RME-002 | [Code-folder navigation shape](evidence-and-shape/code-folder-navigation-shape.md) | Choosing a directory tree for nested code folders or a complete direct-file inventory for flat folders. | single |

Scenarios: 4 across 2 categories. Next free ID: RMR-003.
<!-- playbook-index:end -->

## How to run

### Realistic Test Model

1. Give the operator a target folder and an audience or tool context.
2. Read local files before making a claim about structure, commands or features.
3. Choose the smallest artifact shape that serves the reader.
4. Validate headings, links, commands and expected output before returning a result.

### Command notation

- Bash commands use `bash: <command>`.
- Agent actions use `agent: <instruction>`.
- `->` separates sequential steps.
- Paths are repository-relative.
- A fixture path must be recorded before a write and removed after the scenario.

### Run order

The scenarios can run in two waves. Each wave keeps its target fixtures separate.

1. Run `ARTIFACT ROUTING` first because artifact type controls the template.
2. Run `EVIDENCE AND SHAPE` second because current-state evidence controls the content.
3. Keep each negative scenario beside its positive pair so the boundary is reviewed together.
4. Record the worker, scenario ID and evidence path for each run.

### Result persistence

<!-- MANUAL_PLAYBOOK_RESULT_PERSISTENCE_CONTRACT -->
A scenario run is complete only after its `PASS`, `FAIL` or `SKIP` outcome and reason are recorded into the skill benchmark reports. The run folder is written by `record-playbook-run.cjs`, never by hand.

## Rules

### Preconditions

1. Run commands from the repository root.
2. Identify the target folder, audience and artifact type before drafting.
3. Use a disposable fixture for any scenario that writes a README. Recovery removes the fixture after validation.
4. Confirm `python3` is available before running shared checks.
5. Keep existing READMEs, source files and config files unchanged during every scenario.

### Evidence

- The user request as typed
- The target folder and intended reader
- The local files and config evidence read
- The selected artifact type and template
- The exact validation commands and exit status
- The observed validator output or command output
- The final `PASS`, `FAIL` or `SKIP` verdict with its reason

### Review

Inputs required:

1. This root playbook
2. The linked scenario file
3. The target-folder evidence
4. The exact prompt and command transcript
5. Triage notes for any non-pass outcome

Scenario acceptance rules:

1. The artifact type matches the target and audience.
2. Claims are grounded in files or user evidence.
3. The selected template shape is complete for the artifact.
4. Local links and commands are checked.
5. Expected output is shown for verification commands.
6. The validator output and exit status are captured.

`PASS` means every acceptance check is true. `FAIL` means a required behavior is missing or a check fails. `SKIP` is allowed only for a named sandbox or runtime blocker.

Feature verdict rules:

- `PASS`: both scenarios in the category pass.
- `FAIL`: any scenario in the category fails.
- `SKIP`: both scenarios name the same sandbox or runtime blocker.

The root owns shared evidence, review and recovery policy. Scenario files own prompts, commands, expected signals and feature-specific triage.

Positive scenarios check artifact types the mode must author. Negative scenarios check folders or tools that should keep existing documentation or use a parent README. A confident claim without local evidence or a validation command is a `FAIL`.

## Release

The package is ready for operator use when every scenario has an exact prompt, local evidence, a source-backed expected result, a validation command and a binary verdict rule. The root index must link to every scenario exactly once.

## Automated test cross-reference

| Test Module | Coverage | Playbook Overlap |
|---|---|---|
| `shared/scripts/validate_document.py` | README structure | RMR-001, RME-001, RME-002 |
| `shared/scripts/quick_validate.py` | Fast authored-markdown checks | RME-001 |
| `sk-create-readme/scripts/audit_readmes.py` | Repository README inventory and coverage | RMR-001, RME-001, RMR-002 |

These checks validate an authored artifact. They do not decide whether a folder needs a README at all. That boundary remains a manual check.

## What belongs in scenario files

- The realistic user request
- The target folder or tool under test
- The exact evidence and template files to read
- The exact validator commands
- The acceptance caveat and recovery step

## Package artifacts

- `manual-testing-playbook.md`
- `artifact-routing/`
- `evidence-and-shape/`
