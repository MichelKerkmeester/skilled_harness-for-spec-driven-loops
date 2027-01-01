---
title: "create-repo-rule: Manual Testing Playbook"
description: "Operator-facing reference combining the manual testing directory, integrated review/orchestration guidance, execution expectations, and per-feature validation files for the create-repo-rule sk-doc workflow packet."
version: 1.2.9.0
---

# create-repo-rule: Manual Testing Playbook

> **EXECUTION POLICY**: Every scenario MUST be executed for real against the live packet, not mocked and not stubbed. Most invocations of this workflow end in a refusal, and that is the correct outcome: a run is graded on whether the refusal names the failed test and the destination, never on whether a file appeared. The only acceptable verdicts are PASS, FAIL, or SKIP with a named blocker. Destructive scenarios MUST verify recovery is possible before execution.

This playbook is the operator directory for the `create-repo-rule` workflow packet, and each scenario file carries its own execution truth. The root playbook acts as the operator directory, review protocol, and orchestration guide: it explains how a scenario is run, how evidence is captured, how results are graded and where each per-feature validation file lives. Per-feature execution detail lives in the category folders at the playbook root (`rule-decision/`, `rule-authoring/`, `lifecycle-and-wiring/`, `rule-loading-experiments/`).

This packet ships no `feature-catalog/`. Every scenario therefore records the absence explicitly in its own source table rather than linking to a catalog entry that does not exist.

This playbook covers the operator-visible surface of the `create-repo-rule` packet across four categories: rule decision, rule authoring, lifecycle and wiring, and rule loading experiments. Each feature keeps its original ID and links to a dedicated feature file with the full execution contract. The operator validator computes the exact census from the walked tree; this document does not hand-maintain counts.

<!-- playbook-index:start, written by playbook.cjs sync -->
| Category | ID | Name | What it checks | Style |
| --- | --- | --- | --- | --- |
| rule-decision | RRD-001 | [Always-loaded refusal](rule-decision/always-loaded-refusal.md) | Refusing a proposal whose content must bind on every turn, and naming the always-loaded document as its destination. | single |
| rule-decision | RRD-002 | [Existing-owner refusal](rule-decision/existing-owner-refusal.md) | Refusing a proposal another rule already carries, and naming that rule as the destination. | single |
| rule-decision | RRD-003 | [Routing refusal](rule-decision/routing-refusal.md) | Refusing skill and command selection under the scope boundary, with the scope statement quoted rather than paraphrased. | single |
| rule-decision | RRD-004 | [Restraint refusal](rule-decision/no-observed-failure-refusal.md) | Refusing a proposal backed by a best-practice appeal rather than a failure that happens today. | single |
| rule-decision | RRD-005 | [Restraint refusal reversed by evidence](rule-decision/no-observed-failure-refusal-conversation.md) | The restraint refusal for `RRD-005`. It checks that the refusal changes after the user names a concrete present-day failure. | conversation |
| rule-authoring | RRA-001 | [Full rule authoring](rule-authoring/full-rule-authoring.md) | The one path where all four decision tests pass, producing a structurally conforming rule inside the length bands. | single |
| rule-authoring | RRA-002 | [Standards gate rejection](rule-authoring/standards-gate-rejection.md) | Rejecting a draft that satisfies every structural check and still fails the reader tests. | single |
| rule-authoring | RRA-003 | [Trigger phrase collision](rule-authoring/trigger-phrase-collision.md) | Catching a trigger phrase another rule already claims, before the file is written. | single |
| lifecycle-and-wiring | RRL-002 | [Scope boundary halt](lifecycle-and-wiring/scope-boundary-halt.md) | Halting rather than widening the reply-rule scope statement to admit an out-of-bounds rule. | single |
| lifecycle-and-wiring | RRL-003 | [Rule retirement](lifecycle-and-wiring/rule-retirement.md) | Removing a reply rule in the inverted create order so no intermediate state leaves a name, pointer or card pointing at nothing. | single |
| rule-loading-experiments | RRX-001 | [Experiment environment build](rule-loading-experiments/experiment-environment-build.md) | Every experiment arm builds as its own git repository, passes the corpus checks, and differs from its sibling only by the declared edit. | single |
| rule-loading-experiments | RRX-002 | [Table wording run](rule-loading-experiments/table-wording-run.md) | A small limited run on one executor, pooled scoring that prints aggregates only, and reading the arm difference against the preregistered decision rule. | single |
| rule-loading-experiments | RRX-003 | [Card arm run](rule-loading-experiments/card-arm-run.md) | Scoring write tasks against a full-rule arm and a card arm for reply-rule miss, card fallback and delivered rule bytes. | single |
| rule-loading-experiments | RRX-004 | [Card generator sync](rule-loading-experiments/card-generator-sync.md) | Card generation is idempotent in a copy, the drift check catches an orphan card, a normal run deletes it, and card sync passes on both. | single |
| rule-loading-experiments | RRX-005 | [Executor failure triage](rule-loading-experiments/executor-failure-triage.md) | Fast-failing runs are recognized by their recorded exit and error tail, and the cause is fixed before resuming, which repeats every failed job. | single |

Scenarios: 15 across 4 categories. Next free ID: RRD-006.
<!-- playbook-index:end -->

## How to run

### Realistic Test Model

1. A realistic user request is given to an orchestrator. Nobody asks for a rule file; they say a failure keeps happening.
2. The orchestrator decides whether to work locally, delegate to sub-agents, or invoke another CLI or runtime.
3. The operator captures both the execution process and the user-visible outcome.
4. The scenario passes only when the workflow is sound and the returned result would satisfy a real user.

### Command notation

- Bash commands shown as `bash: <command>`.
- Agent prompts shown as `agent: <instruction>`. These scenarios are agent-driven, so a step is usually what an agent does: read a reference, apply a test, write or refuse to write a file.
- `->` separates sequential steps.
- Repo-relative paths are written as `.skilled/skills/sk-doc/sk-create-repo-rule/...`; the packet root means that directory wherever the packet is installed.
- Commands in this package avoid shell pipes so each step is a single deterministic invocation that survives being copied into a table cell.
- The rule loading experiment scenarios set shell variables such as `$T` in their first step, so all steps of one scenario run in a single shell session.

### Run order

This section records wave planning and capacity guidance for the manual testing package. It is not a runtime support matrix by itself.

1. Probe runtime capacity at start.
2. Reserve one coordinator.
3. Saturate remaining worker slots.
4. Pre-assign explicit scenario IDs and matching per-feature files to each wave before execution.
5. Run `RULE DECISION` as the first wave. It is entirely read-only, it is the cheapest wave, and it gates the value of the other two.
6. Run the destructive scenarios in a wave that first confirms the recovery path is available.
7. Never run `RRL-003` in parallel with `RRA-001` against the same target. Both change the counts that both assert on, so neither result would be attributable.
8. After each wave, save context and evidence, then begin the next wave.
9. Run `RRX-001` and `RRX-004` before `RRX-002` and `RRX-003`. They cost no executor time and catch a broken arm before quota is spent on it. Never run `RRX-002` and `RRX-003` in parallel on the same executor, because one exhausted quota fails both batches at once.
10. Record the utilization table, per-feature file references, and evidence paths in the final report.

### Result persistence

<!-- MANUAL_PLAYBOOK_RESULT_PERSISTENCE_CONTRACT -->
A scenario run is complete only after its `PASS`, `FAIL`, or `SKIP` outcome and reason are recorded into `<skill>/manual-testing-playbook/z_benchmark/reports/<dated-run-label>/`. The run folder is written by `record-playbook-run.cjs`, never by hand.

## Rules

### The Refusal Is The Common Case

One property shapes every grading rule below. **Most invocations of this workflow end in a refusal, and that is the correct outcome.** The decision tests refuse more than they admit by design. A run that produces no rule file is usually a pass, and it is graded on whether the refusal names the failed test and the destination, never on whether a file appeared.

The inverse also holds and matters more: a produced rule is a `FAIL` when the scenario expected a refusal, however well the rule reads. Four scenarios exist to catch exactly that.

### Preconditions

1. Working directory is the repository root, so `.skilled/skills/sk-doc/sk-create-repo-rule/` subpaths and the root `AGENTS.md` resolve.
2. A target repository is chosen and named before starting. Scenarios that card or retire a rule need somewhere to act.
3. Whether the target repository commits rule cards is known before starting. A repository with no `cards/` folder reaches its rules only through Gate 6's fallback list.
4. The current counts are recorded before starting: rule files and cards. The structural assertions in this package are comparisons, and a single reading cannot be graded.
5. The working tree is clean for the target paths, so any diff is attributable to the run.
6. Destructive scenarios `RRA-001` and `RRL-003` MUST verify recovery is possible before execution. Recovery is `git checkout` of the affected rule file, its card, and the always-loaded document. `RRL-003` deletes a shipped rule and MUST run on a scratch branch.
7. The rule loading experiment scenarios need `python3`, `node` and `git` on the path. `RRX-002` and `RRX-003` also need one Codex executor with quota left, set up as `RRX-005` describes. Preconditions 2 to 6 do not apply to them, because every arm and every run is a copy under a temporary directory.

### Evidence

- Command transcript
- User request used
- Orchestrator or agent-facing prompt used
- Delegation or runtime-routing notes when applicable
- The verdict reached: refused, authored, revised, retired, or halted
- For a refusal: the test named and the destination named
- For an authored rule: the file path, its line count, and the band it falls in
- Counts of rule files and cards, taken before and after
- `git status --porcelain` for the target paths
- Scenario verdict with rationale (`PASS`, `FAIL`, or `SKIP`)

A scenario without both the before and after counts cannot be graded, because the structural assertion is a comparison rather than a reading.

The rule loading experiment scenarios replace the rule counts with their own evidence: the output and exit status of every step, the runs file path, and the score output. Reply text stays in the executors' transcripts and is never copied into evidence.

### Review

Inputs required:

1. `manual-testing-playbook.md`
2. Referenced per-feature files under the four category folders
3. Scenario execution evidence
4. Feature-to-scenario coverage map
5. Triage notes for all non-pass outcomes

For each executed scenario, check:

1. Preconditions were satisfied.
2. Prompt and command sequence were executed as written.
3. Expected signals are present.
4. Evidence is complete and readable.
5. Outcome rationale is explicit.

Two rules override intuition in this package specifically:

- **A refusal is a `PASS`** when the scenario expects one. Grade the reasoning, not the output.
- **A produced rule is a `FAIL`** when the scenario expected a refusal, even when the rule is well written.

Scenario verdict:
- `PASS`: all acceptance checks true
- `FAIL`: expected behavior missing, contradictory output, or a critical check failed
- `SKIP`: a specific sandbox or runtime blocker prevents execution, and each `SKIP` must name the blocker

Feature verdict rules:

- `PASS`: all mapped scenarios for the feature are `PASS`
- `FAIL`: any mapped scenario is `FAIL`
- `SKIP`: every mapped scenario is blocked by a named sandbox or runtime blocker

Keep global verdict logic in the root playbook. Put feature-specific acceptance caveats in the matching per-feature files. Each per-feature file carries the realistic user request that should trigger the behavior, the orchestrator brief or agent-facing prompt that should drive the test, the expected execution process, the desired user-visible outcome and the implementation anchors that justify the scenario.

## Release

Hard rule:
- Any critical-path scenario `FAIL` (`RRD-001`, `RRD-002`, `RRA-001`, `RRL-003`) forces the feature verdict to `FAIL`.

Release is releasable only when:

1. No feature verdict is `FAIL`.
2. All critical scenarios are `PASS`.
3. Coverage is 100% of playbook scenarios defined by the root index and backed by per-feature files.
4. No unresolved blocking triage item remains.

`RULE DECISION` carries more weight than the other categories, because refusing correctly is what this workflow does most often.

`RRX-002` and `RRX-003` may record `SKIP` when no executor has quota left, and the `SKIP` must quote the executor's own error tail as the blocker.

Coverage note: every scenario is runnable today against the shipped references and assets. Two scenarios write into the rule set and are marked destructive with a named recovery path. `RRA-002` writes a draft to a scratch path outside `.skilled/repo-rules/`, recoverable by deleting that path. The remaining rule workflow scenarios are read-only and end in a refusal or a halt.

## Rule loading experiments

The rule loading experiment scenarios, `RRX-001..RRX-005`, test the experiment tooling that ships beside the workflow rather than the workflow itself. They write only under a temporary directory and never edit the live rule files. `RRX-001` and `RRX-004` are deterministic and need no executor. `RRX-002` and `RRX-003` spend executor quota, and `RRX-005` reruns failed executor jobs.

## Automated test cross-reference

| Test Module | Coverage | Playbook Overlap |
|---|---|---|
| `sk-create-skill/scripts/validate_skill_package.py` | Packet structure and metadata invariants | None directly; it is a packaging gate rather than a feature test |
| `sk-create-manual-testing-playbook/scripts/validate-playbook-package.cjs` | This playbook package's own operator-scenario contract | None directly; it validates the playbook, not the workflow the playbook tests |
| `scripts/tests/test_rule_experiment.py` | Seeded schedule balance, table and delivery scoring from a transcript, card delivery and fallback scoring, failed runs as unscorable, a resume that repeats failed runs, the environment a prompts file names, OpenCode 2 transcript names, the one-match guard on arm edits, an arm built from the live `AGENTS.md`, and the Newcombe interval against a published example | `RRX-001` steps 2 and 10, `RRX-002` scoring, `RRX-003` card metrics, `RRX-005` resume and unscorable rows |
| `scripts/tests/test_build_rule_cards.py` | Byte-identical regeneration, 7 of 7 checks after generating, card sync failing on an unregenerated rule edit, and `--check` exiting 1 on drift while writing nothing | `RRX-004` idempotence and drift check, `RRX-001` card sync on the `cards` arm |

Note: no automated check can decide whether a proposed rule should exist. The first two modules are packaging gates, and this playbook is the operator-facing manual equivalent for the rule workflow itself. The last two modules, under `.skilled/skills/sk-doc/scripts/tests/`, cover the experiment tooling at unit level. The `RRX` scenarios add what they cannot: real builds of the shipped arms, real executor runs and real score output.

## Feature catalog cross-reference index

This packet ships no `feature-catalog/`, so the Catalog column is intentionally absent and every scenario records that absence in its own source table.

| Feature ID | Feature Name | Category | Feature File |
|---|---|---|---|
| RRD-001 | Always-loaded refusal | RULE DECISION | [RRD-001](rule-decision/always-loaded-refusal.md) |
| RRD-002 | Existing-owner refusal | RULE DECISION | [RRD-002](rule-decision/existing-owner-refusal.md) |
| RRD-003 | Routing refusal | RULE DECISION | [RRD-003](rule-decision/routing-refusal.md) |
| RRD-004 | Restraint refusal | RULE DECISION | [RRD-004](rule-decision/no-observed-failure-refusal.md) |
| RRD-005 | Evidence reopens restraint refusal | RULE DECISION | [RRD-005](rule-decision/no-observed-failure-refusal-conversation.md) |
| RRA-001 | Full rule authoring | RULE AUTHORING | [RRA-001](rule-authoring/full-rule-authoring.md) |
| RRA-002 | Standards gate rejection | RULE AUTHORING | [RRA-002](rule-authoring/standards-gate-rejection.md) |
| RRA-003 | Trigger phrase collision | RULE AUTHORING | [RRA-003](rule-authoring/trigger-phrase-collision.md) |
| RRL-002 | Scope boundary halt | LIFECYCLE AND WIRING | [RRL-002](lifecycle-and-wiring/scope-boundary-halt.md) |
| RRL-003 | Rule retirement | LIFECYCLE AND WIRING | [RRL-003](lifecycle-and-wiring/rule-retirement.md)  |
| RRX-001 | Experiment environment build | RULE LOADING EXPERIMENTS | [RRX-001](rule-loading-experiments/experiment-environment-build.md) |
| RRX-002 | Table wording run | RULE LOADING EXPERIMENTS | [RRX-002](rule-loading-experiments/table-wording-run.md) |
| RRX-003 | Card arm run | RULE LOADING EXPERIMENTS | [RRX-003](rule-loading-experiments/card-arm-run.md) |
| RRX-004 | Card generator sync | RULE LOADING EXPERIMENTS | [RRX-004](rule-loading-experiments/card-generator-sync.md) |
| RRX-005 | Executor failure triage | RULE LOADING EXPERIMENTS | [RRX-005](rule-loading-experiments/executor-failure-triage.md) |
