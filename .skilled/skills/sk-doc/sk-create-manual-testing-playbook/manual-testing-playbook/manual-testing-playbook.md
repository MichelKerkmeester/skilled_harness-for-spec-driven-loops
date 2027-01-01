---
title: "sk-create-manual-testing-playbook: Manual Testing Playbook"
description: "Operator-facing scenarios for authoring deterministic playbook packages, keeping operator checks in scope, storing run evidence, and authoring benchmark packages across MCP promotion and behavior families."
version: 1.1.1.0
---

# sk-create-manual-testing-playbook: Manual Testing Playbook

This playbook defines the operator contract for `sk-create-manual-testing-playbook`. It covers package shape, deterministic scenario content, operator-contract boundaries, durable run evidence, and benchmark package authoring across MCP promotion and behavior families. The root file owns package policy and the category files own scenario execution truth. This package has no feature catalog, and each scenario says so in its source table.

<!-- playbook-index:start, written by playbook.cjs sync -->
| Category | ID | Name | What it checks | Style |
| --- | --- | --- | --- | --- |
| package-authoring | MTP-001 | [Create a reusable package](package-authoring/create-a-reusable-package.md) | Several features, deterministic evidence and release review. | single |
| package-authoring | MTP-002 | [Leave a one-off check alone](package-authoring/leave-one-off-check-alone.md) | A one-off check that does not need a reusable playbook corpus. | single |
| package-authoring | MTP-003 | [Keep policy in the root](package-authoring/keep-policy-in-root.md) | Keeping review guidance in the root and canonical scenarios in category folders. | single |
| operator-contract | MTP-004 | [Keep operator scenarios in scope](operator-contract/keep-operator-scenarios-in-scope.md) | Frontmatter that the operator validator must count. | single |
| operator-contract | MTP-005 | [Persist the scenario result](operator-contract/persist-scenario-result.md) | A finished manual run saves its verdict, reason and evidence path into the owning skill's z_benchmark/reports/ folder. | single |
| scenario-design | MTP-006 | [Design a deterministic scenario](scenario-design/design-a-deterministic-scenario.md) | Deterministic execution, prompt quality, voice selection, verdicts and prompt synchronization. | single |
| scenario-design | MTP-008 | [Choose a scenario style](scenario-design/choose-a-scenario-style.md) | The four ordered questions and the single-prompt or conversation style each check needs. | single |
| conversation-runner | MTP-007 | [Drive a scripted conversation](conversation-runner/drive-a-scripted-conversation.md) | The conversation runner for MTP-007. It checks tool questions, chat replies, restart, compaction and per-runtime evidence. | conversation |
| benchmark-family-routing | BMR-001 | [Promote a completed MCP result](benchmark-family-routing/promote-mcp-result.md) | A completed result with an accepted decision, stable fixture and replay commands becomes a skill-local benchmark report. | single |
| benchmark-family-routing | BMR-002 | [Leave an in-flight benchmark in the packet](benchmark-family-routing/leave-in-flight-benchmark.md) | An unfinished, unstable or unreplayable benchmark remains in the spec packet and is not promoted into a live skill tree. | single |
| benchmark-families | BMR-003 | [Author a behavior benchmark package](benchmark-families/author-behavior-package.md) | The package contains an index, scenario contracts and a Claude baseline while run fixtures and evidence stay with the runner. | single |

Scenarios: 11 across 6 categories. Next free ID: MTP-009.
<!-- playbook-index:end -->

## How to run

This package tests whether the mode creates a reusable manual-validation corpus when the work needs one. It also tests the boundaries that keep a playbook from becoming a checklist, a benchmark-only corpus or a collection of sidecar policy files. It tests benchmark family routing and package shape for MCP promotion and behavior benchmark authoring.

### Realistic Test Model

1. A user describes a validation need in ordinary language.
2. The mode decides whether a reusable playbook is warranted.
3. The operator checks the root policy and the per-scenario execution truth.
4. The operator validates the package and records the result.

### Command notation

- Bash commands use `bash: <command>`.
- Agent actions use `agent: <instruction>`.
- The arrow `->` separates ordered steps.
- Paths are repository-relative.
- Each scenario has one exact prompt in its contract and its execution table.

### Run order

Wave planning keeps package authoring and package review separate. It does not replace the scenario contract.

1. Assign package-shape scenarios before operator-contract scenarios.
2. Keep the operator-contract validator run after all scenario files exist.
3. Run result-persistence checks after the package has a passing structure.
4. Capture the exact command and exit status for every validator run.
5. Keep any temporary output outside the corpus or remove it before grading.
6. For benchmark scenarios BMR-001 to BMR-003, run the family-routing scenarios first, because they decide which references the later checks use. Run package-shape scenarios next. Run storage and boundary scenarios last, because they depend on the selected family.
7. For benchmark scenarios BMR-001 to BMR-003, keep renderer-owned report checks separate from authored index checks. Record the selected family, the scenario file and the evidence path for every wave.

### Result persistence

<!-- MANUAL_PLAYBOOK_RESULT_PERSISTENCE_CONTRACT -->
A scenario run is complete only after its `PASS`, `FAIL` or `SKIP` outcome and reason are recorded into the owning skill's `manual-testing-playbook/z_benchmark/reports/` folder. Use `SKIP` only with a specific sandbox or runtime blocker.

## Rules

### Preconditions

1. Run commands from the repository root.
2. Keep the target skill directory available so links and validator commands resolve.
3. Use a clean working tree for any scenario that creates a temporary artifact.
4. Treat the playbook corpus as input. Do not write benchmark reports by hand.
5. A scenario may end as `SKIP` only when a named sandbox or runtime blocker prevents execution.
6. Benchmark scenarios BMR-001 to BMR-003 read the family table in `ROUTER.md` section 3 before they select a package shape.
7. Benchmark scenarios BMR-001 to BMR-003 use a completed benchmark only when they test MCP promotion. The promotion gate requires an accepted decision, a stable fixture and replay commands.
8. Commands are read-only unless the scenario states a recovery path.

### Evidence

- The exact user request
- The exact operator or orchestrator prompt
- The command transcript and exit status
- The chosen package boundary
- The root index and per-scenario paths
- The operator count and routing-gold exclusion count
- The captured outcome and reason
- The final scoped working-tree state
- The benchmark family selected and the source rule that selected it (BMR-001 to BMR-003)
- The expected package shape or lane boundary (BMR-001 to BMR-003)

An answer without the package validator output is not enough. A zero exit can still describe a skipped operator corpus. For benchmark scenarios BMR-001 to BMR-003, an answer without source evidence does not pass. A plausible package with the wrong family does not pass. A package that crosses into scoring or renderer ownership does not pass.

### Review

Inputs required:

1. This root playbook
2. Every linked scenario file
3. Validator output for the selected package
4. Result evidence for each executed scenario
5. Triage notes for every non-pass outcome

For each executed scenario:

1. Run the prompt and command sequence as written.
2. Confirm each expected signal from observed output.
3. Confirm the scenario keeps its stated scope.
4. Record `PASS`, `FAIL` or `SKIP` with the required reason.
5. For benchmark scenarios BMR-001 to BMR-003, confirm that every expected source was read and the expected family or refusal was observed. The scenario passes only when its output matches the named contract.

`PASS` requires all checks to agree. `FAIL` covers missing behavior, contradictory output or a failed critical check. `SKIP` requires a specific sandbox or runtime blocker.

Feature verdict rules:

- `PASS`: every mapped scenario passes.
- `FAIL`: one mapped scenario fails.
- `SKIP`: every mapped scenario is blocked by a named sandbox or runtime blocker.

The root owns shared policy, review rules, orchestration guidance and release criteria. A scenario file owns its prompt, command sequence, expected signals, evidence, pass/fail rule and failure triage.

### Coverage boundary

The mode must create a root playbook plus root-level category folders when several features need repeatable manual checks. It must leave one-off checks in the simpler document or checklist workflow. It must keep operator scenarios outside the routing-gold contract. It must route benchmark requests to the correct family and keep lane-owned measurement contracts out of the authored package.

### Feature files

- The realistic user request
- The operator prompt
- The expected execution process
- The desired user-visible outcome
- The implementation anchors
- The exact pass and fail conditions

## Release

Release is ready only when the package validator reports `PASS`, the operator count is non-zero, `routing_gold_excluded=0`, every root index link resolves and no required scenario remains unexecuted without a named blocker. For benchmark scenarios BMR-001 to BMR-003, no family boundary may be crossed and no unresolved triage item may remain. A failure in family routing or in a lane-owned boundary blocks the package review.

## Automated test cross-reference

| Test Module | Coverage | Playbook Overlap |
|---|---|---|
| `validate-playbook-package.cjs` | Operator-scenario structure, local links, IDs, root index membership and routing-gold exclusion | MTP-003, MTP-004, MTP-006, MTP-007, BMR-001, BMR-002 and BMR-003 |
| `scripts/record-playbook-run.cjs` | Durable manual outcome storage in the skill benchmark folder | MTP-005 |
| `test_create_benchmark_family_registry.py` | Benchmark family routing parity, resource map paths and lane-owned template exclusion | BMR-001, BMR-002 and BMR-003 |

The package validator does not execute the mode. It checks the authored scenario contract. The wrapper stores results after an operator runs a scenario.
