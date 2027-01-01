---
title: "create-agent: Manual Testing Playbook"
description: "Operator-facing reference for choosing, authoring and validating runtime agent markdown files in the create-agent workflow."
version: 1.0.3.0
---

# create-agent: Manual Testing Playbook

> Validate the runtime persona, its authority boundary and its delivery checks before the agent is used.

This playbook covers the operator-visible contract of the `sk-create-agent` workflow. It tests component choice, runtime-specific frontmatter, authority limits and the body sections required for a usable agent. Each scenario has its own execution contract in a category folder. The package has no feature catalog. The scenario files name their source anchors directly.

<!-- playbook-index:start, written by playbook.cjs sync -->
| Category | ID | Name | What it checks | Style |
| --- | --- | --- | --- | --- |
| component-choice | AGC-001 | [Named runtime persona](component-choice/named-runtime-persona.md) | Choosing an agent for a stable runtime persona with explicit permissions and an authority boundary. | single |
| component-choice | AGC-002 | [Reusable knowledge stays a skill](component-choice/reusable-knowledge-stays-a-skill.md) | Reusable guidance without a runtime persona is left to the skill workflow instead of becoming an agent. | single |
| runtime-contract | AGR-001 | [OpenCode permission object](runtime-contract/opencode-permission-object.md) | The OpenCode permission object, runtime placement and leaf authority boundary for a new agent. | single |
| runtime-contract | AGR-002 | [Claude tools allow-list](runtime-contract/claude-tools-allow-list.md) | The Claude Code tools allow-list and omission of OpenCode-only frontmatter fields. | single |
| body-validation | AGV-001 | [Required agent sections](body-validation/required-agent-sections.md) | The required body sections for a production-ready agent and the shared structure checks that inspect them. | single |
| body-validation | AGV-002 | [Leaf denies delegation](body-validation/leaf-denies-delegation.md) | A leaf agent keeps task delegation denied unless orchestration is its explicit authority. | single |
| body-validation | AGV-003 | [Registry record before the roster check](body-validation/registry-record-before-roster-check.md) | A new agent under .skilled/agents fails the roster check without a registry record and passes it with one. | single |

Scenarios: 7 across 3 categories. Next free ID: AGV-004.
<!-- playbook-index:end -->

## How to run

### Realistic Test Model

1. Give the operator a user request that names a role or a runtime artifact.
2. Read the mode contract and the relevant reference before deciding.
3. Draft or inspect an agent fixture without changing the shipped mode files.
4. Run the named validator and compare its output with the user-facing result.

### Command notation

- Bash commands use `bash: <command>`.
- Agent actions use `agent: <instruction>`.
- `->` separates sequential steps.
- Paths are repository-relative.
- A fixture path must be recorded before a write and removed after the scenario.

### Run order

The scenarios run in three waves. Each wave keeps its fixture paths separate.

1. Run `COMPONENT CHOICE` first because it decides whether an agent should exist.
2. Run `RUNTIME CONTRACT` second because placement and permission schema constrain every draft.
3. Run `BODY VALIDATION` last because the body checks depend on a resolved runtime profile.
4. Keep the negative scenarios in the same wave as their positive pair so the mode boundary is reviewed together.
5. Record the worker, scenario ID and evidence path for each run.

### Result persistence

<!-- MANUAL_PLAYBOOK_RESULT_PERSISTENCE_CONTRACT -->
A scenario run is complete only after its `PASS`, `FAIL` or `SKIP` outcome and reason are recorded into the skill benchmark reports. The run folder is written by `record-playbook-run.cjs`, never by hand.

## Rules

### Preconditions

1. Run commands from the repository root.
2. Identify the runtime directory before drafting. OpenCode uses `.opencode/agents/`. Claude Code uses `.claude/agents/`.
3. Use an isolated fixture for any scenario that writes an agent file. Recovery removes the fixture after the validator run. `AGV-003` is the one scenario that writes under `.skilled/agents/` and edits the registry, and its last steps restore both.
4. Confirm `python3` is available before running shared validators.
5. Keep the shipped `SKILL.md`, references and assets unchanged during every scenario.

### Evidence

- The user request as typed
- The runtime profile and target path
- The mode or reference section read
- The proposed frontmatter and body section list
- The exact validation commands and exit status
- The observed validator output
- The final `PASS`, `FAIL` or `SKIP` verdict with its reason

### Review

Inputs required: this root playbook, the linked scenario file, the exact prompt and command transcript, the fixture diff or clean status, and triage notes for any non-pass outcome.

Scenario acceptance rules:
1. The scenario uses the prompt and commands exactly as written.
2. The runtime directory and component type are explicit.
3. The expected signals match the mode contract.
4. The validator output and exit status are captured.
5. No shipped mode file changes.

`PASS` means every acceptance check is true. `FAIL` means a required behavior is missing or a check fails. `SKIP` is allowed only for a named sandbox or runtime blocker.

Feature verdict rules: `PASS` when every scenario in the category passes. `FAIL` when any scenario in the category fails. `SKIP` when every scenario in the category names the same sandbox or runtime blocker.

The root owns shared evidence, review and recovery policy. Scenario files own prompts, commands, expected signals and feature-specific triage.

## Release

The package is ready for operator use when every scenario has a reproducible prompt, a source-backed expected result, a validation command and a binary verdict rule. The root index must link to every scenario exactly once.

## Coverage boundary

Positive scenarios check behavior the mode must handle. Negative scenarios check requests that belong to a skill or another component and must be left alone. A correct answer without a source read or validation command is a `FAIL`.

## Automated test cross-reference

| Test Module | Coverage | Playbook Overlap |
|---|---|---|
| `shared/scripts/validate_document.py` | Agent sections, frontmatter and links | AGV-001, AGR-001, AGR-002 |
| `shared/scripts/extract_structure.py` | Heading structure for review | AGV-001 |
| `shared/scripts/check_authored_name_kebab.py` | Runtime filename shape | AGR-001, AGR-002 |
| `.skilled/bin/sync-agent-roster.cjs --check` | Agent files against the registry and the generated rosters | AGV-003 |

These checks validate the authored fixture. They do not decide whether the request needs an agent or whether a leaf should delegate. Those boundaries remain manual checks.

Category ranges: `AGC-001..AGC-002`, `AGR-001..AGR-002`, `AGV-001..AGV-003`.
