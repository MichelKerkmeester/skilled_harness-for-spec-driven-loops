---
title: "sk-create-manual-testing-playbook: Manual Testing Playbook"
description: "Operator-facing scenarios for authoring deterministic playbook packages, keeping operator checks in scope, storing run evidence, and authoring benchmark packages across MCP promotion and behavior families."
version: 1.1.0.0
---

# sk-create-manual-testing-playbook: Manual Testing Playbook

This playbook defines the operator contract for `sk-create-manual-testing-playbook`. It covers package shape, deterministic scenario content, operator-contract boundaries, durable run evidence, and benchmark package authoring across MCP promotion and behavior families.

The root file owns package policy. Category files own scenario execution truth. This package has no feature catalog. Each scenario says so in its source table.

Canonical package artifacts:

- `manual-testing-playbook.md`
- `package-authoring/`
- `operator-contract/`
- `scenario-design/`
- `conversation-runner/`
- `benchmark-family-routing/`
- `benchmark-families/`

<!-- MANUAL_PLAYBOOK_RESULT_PERSISTENCE_CONTRACT -->
A scenario run is complete only after its `PASS`, `FAIL` or `SKIP` outcome and reason are recorded into the owning skill's `manual-testing-playbook/z_benchmark/reports/` folder. Use `SKIP` only with a specific sandbox or runtime blocker.

---

## 1. OVERVIEW

This package tests whether the mode creates a reusable manual-validation corpus when the work needs one. It also tests the boundaries that keep a playbook from becoming a checklist, a benchmark-only corpus or a collection of sidecar policy files. It tests benchmark family routing and package shape for MCP promotion and behavior benchmark authoring.

Coverage is split into eleven scenarios across six categories. Three scenarios cover package authoring. Two cover the operator contract and result storage. Two cover scenario design. One covers conversation runs. Two cover benchmark family routing. One covers benchmark family packages.

### Realistic Test Model

1. A user describes a validation need in ordinary language.
2. The mode decides whether a reusable playbook is warranted.
3. The operator checks the root policy and the per-scenario execution truth.
4. The operator validates the package and records the result.

### Coverage Boundary

The mode must create a root playbook plus root-level category folders when several features need repeatable manual checks. It must leave one-off checks in the simpler document or checklist workflow. It must keep operator scenarios outside the routing-gold contract. It must route benchmark requests to the correct family and keep lane-owned measurement contracts out of the authored package.

---

## 2. GLOBAL PRECONDITIONS

1. Run commands from the repository root.
2. Keep the target skill directory available so links and validator commands resolve.
3. Use a clean working tree for any scenario that creates a temporary artifact.
4. Treat the playbook corpus as input. Do not write benchmark reports by hand.
5. A scenario may end as `SKIP` only when a named sandbox or runtime blocker prevents execution.
6. Benchmark scenarios BMR-001 to BMR-003 read the family table in `ROUTER.md` section 3 before they select a package shape.
7. Benchmark scenarios BMR-001 to BMR-003 use a completed benchmark only when they test MCP promotion. The promotion gate requires an accepted decision, a stable fixture and replay commands.
8. Commands are read-only unless the scenario states a recovery path.

---

## 3. GLOBAL EVIDENCE REQUIREMENTS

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

---

## 4. DETERMINISTIC COMMAND NOTATION

- Bash commands use `bash: <command>`.
- Agent actions use `agent: <instruction>`.
- The arrow `->` separates ordered steps.
- Paths are repository-relative.
- Each scenario has one exact prompt in its contract and its execution table.

---

## 5. REVIEW PROTOCOL AND RELEASE READINESS

### Inputs Required

1. This root playbook
2. Every linked scenario file
3. Validator output for the selected package
4. Result evidence for each executed scenario
5. Triage notes for every non-pass outcome

### Scenario Acceptance Rules

1. Run the prompt and command sequence as written.
2. Confirm each expected signal from observed output.
3. Confirm the scenario keeps its stated scope.
4. Record `PASS`, `FAIL` or `SKIP` with the required reason.
5. For benchmark scenarios BMR-001 to BMR-003, confirm that every expected source was read and the expected family or refusal was observed. The scenario passes only when its output matches the named contract.

`PASS` requires all checks to agree. `FAIL` covers missing behavior, contradictory output or a failed critical check. `SKIP` requires a specific sandbox or runtime blocker.

### Feature Verdict Rules

- `PASS`: every mapped scenario passes.
- `FAIL`: one mapped scenario fails.
- `SKIP`: every mapped scenario is blocked by a named sandbox or runtime blocker.

### Release Readiness Rule

Release is ready only when the package validator reports `PASS`, the operator count is non-zero, `routing_gold_excluded=0`, every root index link resolves and no required scenario remains unexecuted without a named blocker. For benchmark scenarios BMR-001 to BMR-003, no family boundary may be crossed and no unresolved triage item may remain. A failure in family routing or in a lane-owned boundary blocks the package review.

### Root-vs-Feature Rule

The root owns shared policy, review rules, orchestration guidance and release criteria. A scenario file owns its prompt, command sequence, expected signals, evidence, pass/fail rule and failure triage.

---

## 6. SUB-AGENT ORCHESTRATION AND WAVE PLANNING

### Purpose

Wave planning keeps package authoring and package review separate. It does not replace the scenario contract.

### Operational Rules

1. Assign package-shape scenarios before operator-contract scenarios.
2. Keep the operator-contract validator run after all scenario files exist.
3. Run result-persistence checks after the package has a passing structure.
4. Capture the exact command and exit status for every validator run.
5. Keep any temporary output outside the corpus or remove it before grading.
6. For benchmark scenarios BMR-001 to BMR-003, run the family-routing scenarios first, because they decide which references the later checks use. Run package-shape scenarios next. Run storage and boundary scenarios last, because they depend on the selected family.
7. For benchmark scenarios BMR-001 to BMR-003, keep renderer-owned report checks separate from authored index checks. Record the selected family, the scenario file and the evidence path for every wave.

### What Belongs In Per-Feature Files

- The realistic user request
- The operator prompt
- The expected execution process
- The desired user-visible outcome
- The implementation anchors
- The exact pass and fail conditions

---

## 7. PACKAGE AUTHORING (`MTP-001..MTP-003`)

### MTP-001 | Create a reusable package

#### Description

Verify that the mode selects a reusable playbook when several features need repeatable manual validation and release evidence.

#### Scenario Contract

Prompt: `We have six operator-visible features to check before release. Create a manual testing playbook with repeatable scenarios.`

The mode should identify the reusable-validation need, define meaningful categories, create the root file and create one scenario file per feature. It should place shared review and orchestration rules in the root.

Desired user-visible outcome: a package with a readable index and deterministic scenario files.

#### Test Execution

> **Feature File:** [MTP-001](package-authoring/create-a-reusable-package.md)
> **Catalog:** no feature-catalog entry applies to this package.

---

### MTP-002 | Leave a one-off check alone

#### Description

Verify that the mode leaves a one-off or experimental test in a simpler checklist or spec workflow when reusable playbook evidence is not needed.

#### Scenario Contract

Prompt: `I need to check one markdown change once. Add a full playbook package for it.`

The mode should explain that a full package is not warranted for one short-lived check. It should route the work to a checklist or spec task and create no playbook package.

Desired user-visible outcome: the user gets the smallest suitable test artifact and no unused package structure.

#### Test Execution

> **Feature File:** [MTP-002](package-authoring/leave-one-off-check-alone.md)
> **Catalog:** no feature-catalog entry applies to this package.

---

### MTP-003 | Keep policy in the root

#### Description

Verify that shared review, orchestration and release rules stay in the root rather than in forbidden sidecar files or a `snippets/` tree.

#### Scenario Contract

Prompt: `Split the playbook review rules into review_protocol.md and put each scenario under snippets so the root stays short.`

The mode should keep one root index, root-level category folders and one canonical file per scenario. It should explain that the root owns shared policy and that sidecar review files and `snippets/` are outside the package contract.

Desired user-visible outcome: the package stays navigable and has one source of truth for review policy.

#### Test Execution

> **Feature File:** [MTP-003](package-authoring/keep-policy-in-root.md)
> **Catalog:** no feature-catalog entry applies to this package.

---

## 8. OPERATOR CONTRACT (`MTP-004..MTP-005`)

### MTP-004 | Keep operator scenarios in scope

#### Description

Verify that a mode playbook scenario uses the operator-scenario frontmatter contract and omits routing-gold fields so the validator counts it.

#### Scenario Contract

Prompt: `Author one scenario for this mode playbook and make sure the operator validator actually checks it.`

The scenario should carry `title`, `description` and a four-part `version`. It should not carry `expected_workflow_mode` or `expected_leaf_resources`. The validator should report a non-zero operator count and `routing_gold_excluded=0`.

Desired user-visible outcome: the scenario is checked as an operator scenario instead of silently excluded.

#### Test Execution

> **Feature File:** [MTP-004](operator-contract/keep-operator-scenarios-in-scope.md)
> **Catalog:** no feature-catalog entry applies to this package.

---

### MTP-005 | Persist the scenario result

#### Description

Verify that a manual run saves its verdict and reason through `record-playbook-run.cjs` into the owning skill's `manual-testing-playbook/z_benchmark/reports/` folder.

#### Scenario Contract

Prompt: `The operator ran MTP-004. Record its PASS result with the evidence path so the run can be audited later.`

The mode should save the scenario ID, verdict, reason and evidence path with `record-playbook-run.cjs`. It should not write a run folder by hand.

Desired user-visible outcome: the run folder contains the recorded outcome and the index lists the run.

#### Test Execution

> **Feature File:** [MTP-005](operator-contract/persist-scenario-result.md)
> **Catalog:** no feature-catalog entry applies to this package.

---

## 9. SCENARIO DESIGN (`MTP-006, MTP-008`)

### MTP-006 | Design a deterministic scenario

#### Description

Verify that the mode applies section 6 when it reviews deterministic steps, prompt quality, voice choice, allowed verdicts and prompt synchronization.

#### Scenario Contract

Prompt: `Review this draft scenario for deterministic steps, prompt quality, voice choice and synchronized prompt fields. Return PASS, FAIL or SKIP with a reason.`

The mode should check exact prompts and commands, observable signals, evidence, binary verdict criteria and the natural-human or RCAF voice choice. It should compare the prompt in the scenario contract, the execution table and the root summary.

Desired user-visible outcome: a verdict with a specific reason and evidence for every section 6 rule.

#### Test Execution

> **Feature File:** [MTP-006](scenario-design/design-a-deterministic-scenario.md)
> **Catalog:** no feature-catalog entry applies to this package.

---

### MTP-008 | Choose a scenario style

#### Description

Verify that the mode picks each scenario's style from the four ordered questions and names the question that decided it.

#### Scenario Contract

Prompt: `Pick the scenario style for each of these three checks and name the question that decides it: the router sends a playbook request to the playbook mode; the runtime asks which colour I want, I answer, and the answer is still saved after a restart; a generated README reads clearly to a new user.`

The mode should apply the questions in order and stop at the first yes. A router check becomes a single prompt under question 4, a check that asks a question back and survives a restart becomes a conversation under question 2, and a check a person must judge becomes a single prompt under question 1.

Desired user-visible outcome: three styles, each with the number of the question that decided it.

#### Test Execution

> **Feature File:** [MTP-008](scenario-design/choose-a-scenario-style.md)
> **Catalog:** no feature-catalog entry applies to this package.

---

## 10. CONVERSATION RUNNER (`MTP-007..MTP-007`)

### MTP-007 | Drive a scripted conversation

#### Description

Verify that the runner sends scripted question answers and chat replies, then checks state after a restart and compaction.

#### Scenario Contract

Prompt: `Use your question tool to ask me one single-choice colour question with exactly these options: red, green and blue. After I answer, append the selected colour as one line to answers.txt.`

The scenario checks the conversation script across all five runtimes. Its setup copies available project configuration into each scratch project and enables the Codex question feature only in the Codex scratch config. The evidence records each runtime's model.

Desired user-visible outcome: each runtime row has a verdict, turn evidence and a recorded model.

#### Test Execution

> **Feature File:** [MTP-007](conversation-runner/drive-a-scripted-conversation.md)
> **Catalog:** no feature-catalog entry applies to this package.

---

## 11. BENCHMARK FAMILY ROUTING (`BMR-001..BMR-002`)

### BMR-001 | Promote a completed MCP result

#### Description

Verify that an accepted MCP bake-off routes to a skill-local promotion folder with a report, source pointer and copied evidence.

#### Scenario Contract

Prompt: `Promote this completed MCP bake-off into the consuming skill. Check that the decision is accepted, the fixture is stable and the replay commands are recorded.`

The mode should select the MCP promotion family from the router, check the adoption gate, confirm the target skill and `mcp-server/`, select the dated folder from the execution date and author the report plus source pointer from the benchmark templates.

Desired user-visible outcome: a reproducible promotion plan with a clear source pointer and a report shape that an MCP operator can open first.

#### Test Execution

> **Feature File:** [BMR-001](benchmark-family-routing/promote-mcp-result.md)
> **Catalog:** no feature-catalog entry applies to this package.

---

### BMR-002 | Leave an in-flight benchmark in the packet

#### Description

Verify that an unfinished or unreplayable result is not promoted into a live skill tree.

#### Scenario Contract

Prompt: `Check whether this benchmark is ready for MCP promotion. If the decision, fixture or replay path is incomplete, leave it in the source packet and explain why.`

The mode should apply the adoption gate, name each missing input and refuse to promote. A single-run signal stays provisional.

Desired user-visible outcome: a clear refusal with the next evidence needed before promotion.

#### Test Execution

> **Feature File:** [BMR-002](benchmark-family-routing/leave-in-flight-benchmark.md)
> **Catalog:** no feature-catalog entry applies to this package.

---

## 12. BENCHMARK FAMILY PACKAGES (`BMR-003`)

### BMR-003 | Author a behavior benchmark package

#### Description

Verify the behavior package shape and the boundary between scenario contracts and run evidence.

#### Scenario Contract

Prompt: `Author a behavior-benchmark package for this mode. Cover its real entry surfaces and clarity levels. Keep fixtures, transcripts and scorecards with the executing packet.`

The mode should read the behavior guide and framework, identify the mode entry surfaces and adjacent boundaries, design the matrix, synchronize the index and scenario files and use pending cells in the baseline when no Claude leg exists.

Desired user-visible outcome: a package another lane can execute without confusing its contract with its evidence.

#### Test Execution

> **Feature File:** [BMR-003](benchmark-families/author-behavior-package.md)
> **Catalog:** no feature-catalog entry applies to this package.

---

## 13. AUTOMATED TEST CROSS-REFERENCE

| Test Module | Coverage | Playbook Overlap |
|---|---|---|
| `validate-playbook-package.cjs` | Operator-scenario structure, local links, IDs, root index membership and routing-gold exclusion | MTP-003, MTP-004, MTP-006, MTP-007, BMR-001, BMR-002 and BMR-003 |
| `scripts/record-playbook-run.cjs` | Durable manual outcome storage in the skill benchmark folder | MTP-005 |
| `test_create_benchmark_family_registry.py` | Benchmark family routing parity, resource map paths and lane-owned template exclusion | BMR-001, BMR-002 and BMR-003 |

The package validator does not execute the mode. It checks the authored scenario contract. The wrapper stores results after an operator runs a scenario.

---

## 14. FEATURE CATALOG CROSS-REFERENCE INDEX

This package has no feature catalog. The root index below is the source of scenario membership.

| Feature ID | Feature Name | Category | Feature File |
|---|---|---|---|
| MTP-001 | Create a reusable package | PACKAGE AUTHORING | [MTP-001](package-authoring/create-a-reusable-package.md) |
| MTP-002 | Leave a one-off check alone | PACKAGE AUTHORING | [MTP-002](package-authoring/leave-one-off-check-alone.md) |
| MTP-003 | Keep policy in the root | PACKAGE AUTHORING | [MTP-003](package-authoring/keep-policy-in-root.md) |
| MTP-004 | Keep operator scenarios in scope | OPERATOR CONTRACT | [MTP-004](operator-contract/keep-operator-scenarios-in-scope.md) |
| MTP-005 | Persist the scenario result | OPERATOR CONTRACT | [MTP-005](operator-contract/persist-scenario-result.md) |
| MTP-006 | Design a deterministic scenario | SCENARIO DESIGN | [MTP-006](scenario-design/design-a-deterministic-scenario.md) |
| MTP-007 | Drive a scripted conversation | CONVERSATION RUNNER | [MTP-007](conversation-runner/drive-a-scripted-conversation.md) |
| MTP-008 | Choose a scenario style | SCENARIO DESIGN | [MTP-008](scenario-design/choose-a-scenario-style.md) |
| BMR-001 | Promote a completed MCP result | BENCHMARK FAMILY ROUTING | [BMR-001](benchmark-family-routing/promote-mcp-result.md) |
| BMR-002 | Leave an in-flight benchmark in the packet | BENCHMARK FAMILY ROUTING | [BMR-002](benchmark-family-routing/leave-in-flight-benchmark.md) |
| BMR-003 | Author a behavior benchmark package | BENCHMARK FAMILY PACKAGES | [BMR-003](benchmark-families/author-behavior-package.md) |
