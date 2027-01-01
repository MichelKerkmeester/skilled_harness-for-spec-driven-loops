---
title: "system-deep-loop: Manual Testing Playbook"
description: "Operator-facing reference for manually validating system-deep-loop routing, advisor integration, backend discrimination, state discipline, the packet-owned loop runner and the shared behavior benchmark."
version: "1.2.15.0"
---

# system-deep-loop: Manual Testing Playbook

> **EXECUTION POLICY**: Every scenario MUST use the live `system-deep-loop` source it covers. Routing scenarios compare against the real `mode-registry.json`. Runner scenarios invoke the actual packet script. No mocks, no stubs, and no invented behavior. Acceptable verdicts are PASS, FAIL, or SKIP with a documented sandbox blocker.

This document combines the manual-validation contract for the `system-deep-loop` parent-skill hub into a single operator reference. The root playbook acts as the directory, review protocol, and orchestration guide, while each per-scenario file in the category folders carries typed routing gold in its YAML frontmatter plus the full execution contract in its body. Per-feature files provide the deeper execution contract for each scenario, including the user request, expected mode, command, agent, backend, artifact root, registry evidence, and binary validation criteria.

<!-- playbook-index:start, written by playbook.cjs sync -->
| Category | ID | Name | What it checks | Style |
| --- | --- | --- | --- | --- |
| runtime-and-backend | RB-006 | [Behavior Benchmark Flash Legs, Effort, Key Vault and Quarantine](runtime-and-backend/behavior-benchmark-legs-effort-vault-quarantine.md) | Verify the benchmark runner registers three Flash legs, applies --effort, stages keys via a vault, quarantines outside writes and refuses a void directory. | single |
| mode-routing | MO-001 | [Research Mode Routing](mode-routing/research-routing.md) | Verify an outward iterative investigation request resolves to the research mode through the system-deep-loop hub. | single |
| mode-routing | MO-002 | [Review Mode Routing](mode-routing/review-routing.md) | Verify an iterative review request resolves to the review mode through the system-deep-loop hub. | single |
| mode-routing | MO-004 | [Mode-Hint Override](mode-routing/mode-hint-override.md) | Verify an explicit mode hint such as research: overrides ambiguous wording and resolves through the matching registry entry. | single |
| loop-mode | LM-001 | [Check Contract Shape](loop-mode/check-contract-shape.md) | Verify loop.cjs accepts a valid rotation contract and refuses a list contract with a repeat line. | single |
| loop-mode | LM-002 | [Single-Writer Next](loop-mode/single-writer-next.md) | Verify next returns only the first mutating item when two writers are ready. | single |
| loop-mode | LM-003 | [Verified Record Guard](loop-mode/verified-record-guard.md) | Verify record refuses verified status without --verify-cmd and --exit 0 while preserving loop-state.jsonl. | single |
| loop-mode | LM-004 | [Rotation Stop Status](loop-mode/rotation-stop-status.md) | Verify status reports done and no_progress for completed rotations with different finding results. | single |
| advisor-integration | AI-001 | [Single Advisor Identity](advisor-integration/single-advisor-identity.md) | Verify positive deep-loop controls surface system-deep-loop as the parent hub identity instead of separate discoverable child skills. | single |
| advisor-integration | AI-002 | [Lexical Mode Scoring](advisor-integration/lexical-mode-scoring.md) | Verify research and review are lexically routed modes with legacy advisor ids preserved in the registry projection. | single |
| advisor-integration | AI-004 | [No False Fire on Plain Code Edit](advisor-integration/no-false-fire-code-edit.md) | Verify a plain code-edit prompt routes to sk-code and not to the system-deep-loop hub. | single |
| write-containment | WC-001 | [Shared-Checkout Run Preserves a Neighbour's Work](write-containment/shared-checkout-run.md) | Verify a fan-out on a shared checkout leaves every out-of-scope file byte-identical and reports the finding instead of undoing it. | single |
| runtime-and-backend | RB-001 | [Runtime Loop Research Backend](runtime-and-backend/runtime-loop-research.md) | Verify the research mode resolves to backendKind runtime-loop-type with runtimeLoopType research. | single |
| runtime-and-backend | RB-004 | [Retired Backend Completeness Check](runtime-and-backend/external-adapter.md) | Verify the backendKind discriminator stays closed to runtime-loop-type and custom, and no document reintroduces a retired backend kind. | single |
| runtime-and-backend | RB-005 | [Widened Sandbox Refusal and Conformance Probe](runtime-and-backend/sandbox-widening-refusal-and-probe.md) | Verify the sandbox-widening policy refuses a cli-pi write lineage before any directory exists, and the probe reports one row per confining mode. | single |
| state-and-convergence-discipline | SC-001 | [Externalized State Discipline](state-and-convergence-discipline/externalized-state.md) | Verify loop state is packet-owned and externalized, not manually simulated through ad hoc /tmp iteration prompts. | single |
| state-and-convergence-discipline | SC-003 | [Convergence Stop Discipline](state-and-convergence-discipline/convergence-stop.md) | Verify convergence detection is documented as a legal stop path owned by the selected mode packet. | single |
| state-and-convergence-discipline | SC-004 | [Hub Logic Boundary](state-and-convergence-discipline/hub-logic-boundary.md) | Verify the parent hub remains routing-only and does not flatten per-mode convergence, state, synthesis, or artifact contracts. | single |
| compiled-routing | DL-CR-001 | [system-deep-loop research mode serves compiled and matches legacy](compiled-routing/ordered-bundle-deep-mode-compiled-routing.md) | The compiled router serves the research mode's ordered protocol, state and convergence leaves and matches the legacy routing decision. | single |

Scenarios: 19 across 7 categories. Next free ID: RB-007.
<!-- playbook-index:end -->

## How to run

Each scenario lives in its category folder as a typed per-scenario file: its YAML frontmatter carries `id`, `stage`, `expected_workflow_mode`, and `expected_leaf_resources` (packet-local `{workflow_mode, leaf_resource_id}` gold), so the benchmark corpus loader reads it directly and the pre-dispatch topology gate (`validate-playbook-topology.cjs`) can validate the gold against `leaf-manifest.json`. Each scenario keeps its stable `{PREFIX}-NNN` ID in its dedicated per-scenario file. The surface router that supplies the observed leaf addresses lives at `ROUTER.md`. The root therefore carries no hand-kept `Feature ID | file | Yes/No` cross-reference table; the generated index above is that map.

### Realistic Test Model

1. A realistic user request is given to an orchestrator that has the `system-deep-loop` skill registered.
2. The orchestrator consults the skill advisor, command router, or explicit Skill invocation and decides whether to invoke the hub, a `/deep:*` command surface, another skill, or no deep-loop workflow.
3. The operator captures: which skill won the advisor vote, which `workflowMode` was selected, which command and agent surface would be used, which backend was resolved, which artifact root was named, and what the AI's response actually was.
4. The scenario passes only when the routing matches `mode-registry.json`, the source evidence is quoted or cited, and the user-visible outcome is sound for a real operator.

### Command notation

- Skill advisor probe: `python3 .skilled/skills/system-skilled-advisor/runtime/scripts/skill_advisor.py "<prompt>" --threshold 0.8`.
- Skill hub invocation: `Skill(system-deep-loop, "<prompt>")`.
- Command-surface invocation: enter the exact `/deep:*` command and prompt into the orchestrator runtime.
- Loop runner probe: `node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs <check|next|status|rebind> --packet <dir>`. `record` also needs `--item <id> --status <status>`, plus `--verify-cmd <command> --exit 0` for a verified record.
- Fan-out runner: `node .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs --spec-folder <dir> --loop-type <research|review> --fanout-config-json-file <path> --base-artifact-dir <dir>`, which must sit inside the spec folder's `research/` or `review/` tree. `--sandbox-widening <allow|refuse>` sets the widening policy and `--preview` prints the commands a run would spawn.
- Sandbox conformance probe: `node .skilled/skills/system-deep-loop/runtime/scripts/sandbox-conformance.cjs --kinds <csv> [--report <path>]`. It needs no environment variable, and the runtime suite's live case for it runs only under `DEEP_LOOP_SANDBOX_PROBE=1`.
- Registry check: read `.skilled/skills/system-deep-loop/mode-registry.json` and compare the selected mode to the matching `modes[]` entry.
- Resource path notation: paths shown relative to `.skilled/skills/system-deep-loop/` unless explicitly stated otherwise.
- Routing evidence files live under `/tmp/dlw-<SCENARIO-ID>/`. Loop runner command blocks create and remove their own temporary fixtures.

### Result persistence

<!-- MANUAL_PLAYBOOK_RESULT_PERSISTENCE_CONTRACT -->
> **Result persistence**: a scenario run is complete only after its `PASS`, `FAIL`, or `SKIP`
> outcome and reason are persisted into
> `.skilled/skills/system-deep-loop/manual-testing-playbook/z_benchmark/reports/<dated-run-label>/`.

## Rules

### Preconditions

1. Working directory is the repository root.
2. The hub skill is present at `.skilled/skills/system-deep-loop/`.
3. `.skilled/skills/system-deep-loop/SKILL.md` states that `mode-registry.json` is the single source of truth and that the hub holds no per-mode convergence, state, or synthesis logic.
4. `.skilled/skills/system-deep-loop/mode-registry.json` contains exactly 3 active modes in its `modes` array.
5. The skill advisor at `.skilled/skills/system-skilled-advisor/runtime/scripts/skill_advisor.py` is callable when advisor scenarios are executed.
6. The orchestrator runtime can invoke `Skill(system-deep-loop)` and can run `/deep:*` command prompts, or the operator can capture equivalent dry-run routing transcripts.
7. Routing evidence is written under `/tmp/dlw-<SCENARIO-ID>/`. Loop runner fixtures use a `mktemp -d` directory and are removed when the command block exits.
8. Multi-scenario waves cap at 5 parallel advisor probes. State-discipline checks that may create artifacts run serially.

### Evidence

- The exact user prompt or shell command sequence that was tested.
- The skill advisor output and route transcript when a routing scenario is tested.
- The loop runner output and exit statuses when a runner scenario is tested.
- The selected `workflowMode`, registry fields and resolved route fields when a routing scenario is tested.
- The AI's user-visible response when a routing scenario is tested.
- The scenario verdict: PASS, FAIL, or SKIP with one-line rationale.
- Routing transcripts saved under `/tmp/dlw-<SCENARIO-ID>/`. Runner fixtures use the temporary directory created by the exact command block.

### Review

Inputs required:

1. `manual-testing-playbook.md`.
2. Per-feature files under `manual-testing-playbook/{NN--category-name}/`.
3. Scenario execution evidence: advisor outputs, command transcripts, registry excerpts, and AI responses.
4. Feature-to-scenario coverage map in the generated index above.
5. Triage notes for all FAIL outcomes.

For each executed scenario, check:

1. Preconditions were satisfied.
2. The exact prompt or shell command sequence was used verbatim.
3. The observed route or runner output matched the expected registry entry or packet contract.
4. The command, agent, packet, backend and artifact root matched registry values when those fields are defined. Runner behavior matched its packet contract.
5. Advisor behavior matched the declared `advisorRouting.routingClass` when the scenario exercises advisor routing.
6. The hub did not invent per-mode behavior outside the packet that owns it.
7. The user-visible outcome would satisfy a real operator with the originating request.

Verdict rules:

- `PASS`: all 7 acceptance checks are true, including every field the scenario's "Expected route" or "Desired user-visible outcome" explicitly names.
- `FAIL`: wrong skill, wrong mode, wrong command, wrong agent, wrong backend, wrong artifact root, invented registry behavior, flattened per-mode logic, or a correct mode selection missing a field the scenario explicitly requires in its evidence.
- `SKIP`: documented external blocker, such as advisor binary unavailable in the sandbox.

Feature verdict rules:

- `PASS`: all mapped scenarios for the feature are PASS.
- `FAIL`: any mapped scenario is FAIL.

Keep global verdict logic and routing-architecture explanations in this root playbook. Put scenario-specific prompts, registry excerpts, acceptance caveats, artifact-root expectations, and triage in the matching per-feature files.

### Feature files

- The realistic user request that should trigger the behavior.
- The expected mode, command, agent, backend, and artifact root.
- Why that route is expected, quoting the matching `aliases`, `advisorRouting`, `command`, `agent`, `runtimeLoopType`, `backendKind`, or `artifactRoot` fields from `mode-registry.json`.
- The expected packet and whether it owns mode behavior or the hub only routes to it.
- The pass/fail criteria with binary grading.
- Failure triage steps.

### Compiled routing

A separate `compiled-routing/` directory carries one routing-gold bundle (`DL-CR-001`) outside this operator-scenario set; it is exempt from this playbook's contract and scored elsewhere.

## Release

Release is READY only when:

1. No feature verdict is FAIL.
2. All critical scenarios are PASS: MO-001, MO-002, AI-001, AI-004, RB-001, SC-001, SC-004, WC-001, LM-001, LM-002, LM-003 and LM-004.
3. Coverage is 100% of the operator scenarios: 18 / 18 (the generated index also lists DL-CR-001, which the Compiled routing section exempts from this playbook's contract).
4. No unresolved blocking triage item remains.

## Automated test cross-reference

Automated drift guards may exist for advisor projection maps, but this playbook is the manual validation surface for operator-observed routing behavior. Do not treat an automated guard as a substitute for the scenario transcripts unless the feature file explicitly allows the automated output as supporting evidence.

Tests NOT covered by automation here:

- End-to-end advisor prompt behavior for the 14 manual scenarios outside the 4 loop runner scenarios.
- Operator-visible command routing transcript quality.
- Runtime response shape proving the hub stayed routing-only.
- Artifact-root and state-discipline evidence from live iteration dry-runs.
- The live sandbox conformance verdict: the runtime suite runs it only under `DEEP_LOOP_SANDBOX_PROBE=1`, so a default run never measures an executor's sandbox claim.

## Mode package indexes

The research and review mode packages and the shared runtime package hold additional operator scenarios for this skill. Each package index links every one of its scenario files. The loop runner scenarios are listed in the generated index above because they exercise the packet script directly.

| Package | Scenarios | Categories | Package Index |
|---|---|---|---|
| `deep-research` | 74 | 9 | [deep-research/manual-testing-playbook/manual-testing-playbook.md](../deep-research/manual-testing-playbook/manual-testing-playbook.md) |
| `deep-review` | 70 | 10 | [deep-review/manual-testing-playbook/manual-testing-playbook.md](../deep-review/manual-testing-playbook/manual-testing-playbook.md) |
| `runtime` | 58 | 12 | [runtime/manual-testing-playbook/manual-testing-playbook.md](../runtime/manual-testing-playbook/manual-testing-playbook.md) |

The package counts above are outside the generated index, which lists the hub's own scenarios only. The `/doctor:deep-loop` scenarios now live in the [system-skilled-doctor playbook](../../system-skilled-doctor/manual-testing-playbook/manual-testing-playbook.md).
