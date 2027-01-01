---
title: "sk-create-goal: Manual Testing Playbook"
description: "Operator directory, review protocol and orchestration guide for validating the sk-create-goal mode through ten deterministic goal-authoring scenarios in one category."
version: 1.0.5.0
---

# sk-create-goal: Manual Testing Playbook

This playbook is the operator directory for the `sk-create-goal` mode, and each scenario file under `goal-authoring/` carries its own execution truth. The mode authors packet `goal.md` files and never touches session state. Every scenario runs against a disposable scratch packet built for the run and never against a real packet or a real spec folder.

<!-- playbook-index:start, written by playbook.cjs sync -->
| Category | ID | Name | What it checks | Style |
| --- | --- | --- | --- | --- |
| goal-authoring | SCG-001 | [Top-level goal](goal-authoring/top-level-goal.md) | Authoring a goal for a single-folder packet that passes the goal check and fits the durable budget. | single |
| goal-authoring | SCG-002 | [Phase parent and nested child goals](goal-authoring/phase-parent-and-nested-child-goals.md) | One binding row per phase folder plus one child goal per phase folder with the binding set equal to the folder set by name. | single |
| goal-authoring | SCG-003 | [Add goal to a packet without one](goal-authoring/add-goal-to-packet-without-goal.md) | Adding a goal file to an existing packet that carries its source documents but no goal and verifying it before handoff. | single |
| goal-authoring | SCG-004 | [Cut an over-budget parent](goal-authoring/cut-over-budget-parent.md) | Bringing an over-budget parent goal to `packet_budget=ok` through the documented cut order with the completion criterion count unchanged. | single |
| goal-authoring | SCG-005 | [Refuse a leftover placeholder](goal-authoring/refuse-leftover-placeholder.md) | A template placeholder left in a goal decision failing the goal check on the `placeholder` check with no chat slice handed off. | single |
| goal-authoring | SCG-006 | [Detect an unbound phase](goal-authoring/detect-unbound-phase.md) | A phase folder missing from the parent binding table failing the `missing-binding-row` check even when the phase name appears elsewhere in the goal. | single |
| goal-authoring | SCG-007 | [Route a session goal away](goal-authoring/route-session-goal-away.md) | A set-or-resend session objective request being redirected to the goal hooks with no goal file written and no session state touched. | single |
| goal-authoring | SCG-008 | [Resend the parent after a child change](goal-authoring/resend-parent-after-child-change.md) | A child change that alters a parent decision amending the parent first and then printing the parent chat slice for the operator to resend. | single |
| goal-authoring | SCG-009 | [Lint goal criteria for rules 4 and 5](goal-authoring/lint-goal-criteria.md) | The lint flagging a dangling reference and a check that needs another document while leaving the goal check green. | single |
| goal-authoring | SCG-010 | [Resolve a leftover placeholder after a decision](goal-authoring/refuse-leftover-placeholder-conversation.md) | Replacing an unresolved goal decision on a follow-up turn and passing the goal checks. | conversation |

Scenarios: 10 across 1 categories. Next free ID: SCG-011.
<!-- playbook-index:end -->

This packet ships no `feature-catalog/`. Every scenario records that absence in its own source table instead of linking to a catalog entry that does not exist.

## How to run

### Realistic Test Model

The disposable scratch packet is the shared property of the scenarios. Each command sequence builds a small fixture under `$SCRATCH`, drives the mode against it and removes the scratch root at the end. A run leaves the repository untouched and a rerun reproduces the same verdict.

### Command notation

- Bash commands appear as `bash: <command>`.
- Agent instructions appear as `agent: <instruction>`. These scenarios are agent-driven so a step is usually what the orchestrator does: invoke the command surface, write fixture bytes or apply one named cut.
- `->` separates sequential steps in a table cell.
- A pipeline inside a table cell escapes its pipe as `\|` so the table keeps one column per field. The Commands list shows the same pipeline unescaped.
- `$SCRATCH` names the run's disposable scratch root. `$SCRATCH/specs/demo-packet` is the single-folder fixture packet and `$SCRATCH/specs/demo-phase` is the phase fixture packet used across the scenarios.
- Every expected signal is an exit status, a named output field or a named check result. Reading a signal means reading both the output and the exit status.

### Run order

1. Probe runtime capacity at start and reserve one coordinator.
2. Saturate remaining worker slots with pre-assigned scenario IDs and matching per-feature files.
3. Run SCG-001 first. It proves the scratch setup and the happy authoring path that the later scenarios assume.
4. Give every scenario its own scratch root. Two scenarios never share a `$SCRATCH` value and no scenario runs in parallel with another inside one scratch root.
5. SCG-005, SCG-006 and SCG-007 pass on a failed check or an untouched filesystem. Grade those runs on the named signals rather than on output volume.
6. After each wave, record the evidence and the verdicts, then begin the next wave.
7. Record the utilization table, the per-feature file references and the evidence paths in the final report.

### Result persistence

<!-- MANUAL_PLAYBOOK_RESULT_PERSISTENCE_CONTRACT -->
A scenario run is complete only after its `PASS`, `FAIL` or `SKIP` outcome and reason are recorded into `<skill>/manual-testing-playbook/z_benchmark/reports/<run-label>/` together with the evidence paths. The run folder is written by `record-playbook-run.cjs`, never by hand.

## Rules

### Preconditions

1. The working directory is the repository root so `.skilled/skills/sk-doc/sk-create-goal/` and `.skilled/hooks/goal/` paths resolve.
2. Each scenario sets `$SCRATCH` with `mktemp -d` and runs every step in one shell session so the variable resolves in later steps. Substitute the run's absolute value before sending a prompt that names `$SCRATCH`.
3. The scratch workspace carries a copy of `.skilled/skills/system-spec-kit/templates/spec-kit-docs.json` at the same relative path. Without that copy the goal hooks report `packet_budget=unknown` and the budget scenarios cannot be graded.
4. Scratch fixtures are written exactly as the scenario file gives them. A fixture edited for convenience changes what the scenario tests.
5. Every scenario is disposable. `rm -rf "$SCRATCH"` at the end of a scenario is the recovery for all of them and a run must confirm the scratch root is gone afterwards.
6. No scenario reads or writes a real packet, a real spec folder or any session state.
7. `grep -c` steps are read for both the printed count and the exit status, because a zero count exits non-zero and a reader who checks only one of the two reads the wrong signal.

### Evidence

- Command transcript with each step's output and its exit status
- The prompt sent and the reply text received
- The named output fields captured in full: `packet_budget`, `packet_durable_chars`, `packet_nested`, `packet_slice_hash` and `chat_slice`
- The goal check lines: every per-check verdict line, the `RESULT:` line and each `FINDING` line
- Before and after readings wherever the scenario asserts a change
- The scenario verdict with its reason, spelled `PASS`, `FAIL` or `SKIP`

A scenario whose assertion is a comparison cannot be graded without both readings. A field the run did not capture reads as not recorded and is never filled in from inference.

### Review

For each executed scenario check:

1. Preconditions were satisfied.
2. Prompt and command sequence were executed as written.
3. Expected signals are present with no contradictory evidence.
4. Evidence is complete and readable.
5. The outcome rationale is explicit.

Two rules override intuition in this package:

- **A run that writes no goal file passes** in SCG-007. Grade the redirect and the untouched filesystem rather than any file produced.
- **A goal file written for a session request fails** in SCG-007 however well the goal reads.

Scenario verdict:
- `PASS`: all acceptance checks true
- `FAIL`: expected behavior missing, contradictory output or a critical check failed
- `SKIP`: a specific sandbox or runtime blocker prevents execution and each `SKIP` names that blocker

Feature verdict rules:
- `PASS`: the mapped scenario passes
- `FAIL`: the mapped scenario fails
- `SKIP`: the mapped scenario is blocked by a named sandbox or runtime blocker

Keep global verdict logic in this root file. Put feature-specific acceptance caveats in the matching per-feature file.

## Release

A release is acceptable only when:

1. No feature verdict is `FAIL`.
2. All critical scenarios pass.
3. Coverage is the full set defined by this root index and backed by per-feature files.
4. No unresolved blocking triage item remains.

Hard rule: a `FAIL` in SCG-001, SCG-002, SCG-005 or SCG-006 forces the release verdict to `FAIL`, because those scenarios gate the mode's core authoring and checking behavior.

## Automated test cross-reference

| Test Module | Coverage | Playbook Overlap |
|---|---|---|
| `sk-create-goal/scripts/tests/check-goal.test.cjs` | Unit fixtures for the five named checks and their per-check exports | SCG-005, SCG-006 and SCG-010 exercise the same checks through the operator path |
| `sk-create-goal/scripts/tests/lint-goal-criteria.test.cjs` | Unit fixtures for both advisory rules, the blocking loop-cap rule, the line classes, the walker and the command line's exit codes | SCG-009 runs the same lint through the operator path |
| `sk-create-manual-testing-playbook/scripts/validate-playbook-package.cjs` | This playbook package's own operator-scenario contract | None directly. It gates the playbook rather than the mode the playbook tests |

Note: the mode ships no end-to-end test that authors a goal from packet sources. No automated check decides whether an authored objective reads true against its specification. This playbook is the operator-facing manual coverage for that gap and does not claim otherwise.
