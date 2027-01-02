---
title: "deep-loop: Manual Testing Playbook"
description: "Operator-facing reference combining the manual testing directory with integrated review and orchestration guidance plus the per-scenario validation files for the deep-loop mode."
version: 1.0.20.0
---

# deep-loop: Manual Testing Playbook

> **EXECUTION POLICY**: Every scenario MUST be executed for real, not mocked or stubbed. AI agents executing these scenarios must run the actual commands, inspect real files, call real handlers and verify real outputs. The only acceptable classifications are PASS, FAIL or SKIP with a specific sandbox or runtime blocker documented.

This document combines the operator-facing manual testing contract for the `deep-loop` mode into a single reference. The root playbook acts as the directory, review protocol and orchestration guide while the per-scenario files carry the scenario-specific execution truth. The hub playbook owns the routing-level loop scenarios. This packet playbook owns the execution scenarios for the runner and command surface.

### Result persistence

<!-- MANUAL_PLAYBOOK_RESULT_PERSISTENCE_CONTRACT -->
A scenario run is complete only after its `PASS`, `FAIL` or `SKIP` outcome and reason are saved into `.skilled/skills/system-deep-loop/manual-testing-playbook/z_benchmark/reports/<YYYY-MM-DD>--<subject>--<variant>/` by `record-playbook-run.cjs`, the one writer for run folders. Save a run from the repository root with:

```bash
node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/record-playbook-run.cjs --playbook .skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook --results <verdicts.csv> --reports .skilled/skills/system-deep-loop/manual-testing-playbook/z_benchmark/reports --label manual-testing-playbook--<variant> --executor "<runtime and model>"
```

`<verdicts.csv>` has the header `scenario_id,verdict,reason,evidence`. A conversation run is saved with `--runner-out <evidence-dir>` instead, the command the runner prints when it ends. The recorder refuses a scenario id this playbook does not define, a `FAIL` or `SKIP` without a reason and a run folder that already exists.

<!-- playbook-index:start, written by playbook.cjs sync -->
| Category | ID | Name | What it checks | Style |
| --- | --- | --- | --- | --- |
| contract-validation | DLM-001 | [Contract shape acceptance and refusal](contract-validation/check-contract-shapes.md) | The loop contract checker for list, rotation and graph shapes and its refusal of a repeat line on a list shape. | single |
| contract-validation | DLM-002 | [Goal lint refuses an uncapped Loop row](contract-validation/goal-lint-loop-cap.md) | The goal criteria lint for a Loop row with no cap and the same row after a readable cap is added. | single |
| contract-validation | DLM-024 | [A protected file edit requires rebind](contract-validation/protected-file-change-refused.md) | The refusal after an approved protected file changes. | single |
| contract-validation | DLM-026 | [An always-true verify is refused](contract-validation/always-true-verify-refused.md) | always-true verify rejection for DLM-026. It checks both contract validation and repaired records. | single |
| contract-validation | DLM-035 | [An unlisted scorer import fails closed in pinned mode](contract-validation/pinned-verify-copy.md) | The pinned verify store for DLM-035. It grades an unlisted scorer import in both modes and a tampered stored copy. | single |
| dispatch-and-recording | DLM-003 | [Next returns at most one mutating item](dispatch-and-recording/next-single-writer.md) | The runner's ready-work selection for two mutating items, for two read-only items and for the records that readiness refuses. | single |
| dispatch-and-recording | DLM-004 | [Record refuses an unverified row](dispatch-and-recording/record-verified-guard.md) | The record guard that refuses a caller-supplied verified row and accepts only the exit the runner observes from the declared verify. | single |
| dispatch-and-recording | DLM-005 | [Record refuses an unknown flag](dispatch-and-recording/record-unknown-flag.md) | Record rejects the unknown --diff-read option as a usage error before it writes any state. | single |
| dispatch-and-recording | DLM-027 | [A passing baseline blocks a verified record](dispatch-and-recording/passing-baseline-refused.md) | Passing baseline enforcement for DLM-027. It checks the lazy baseline created by record --run. | single |
| dispatch-and-recording | DLM-034 | [A flaky trials verify cannot pass and a real change can](dispatch-and-recording/noisy-verify-trials.md) | Repeated verify runs for DLM-034. It grades an alternating verify and a real change over four runs each. | single |
| dispatch-and-recording | DLM-036 | [An isolated item applies a pass, discards a failure and refuses after live drift](dispatch-and-recording/isolated-workspace-apply.md) | The throwaway workspace for DLM-036. It applies a passing diff, discards a failing one and refuses a pass after the live tree changes. | single |
| dispatch-and-recording | DLM-037 | [A timeout or a killed loop leaves no verify process behind](dispatch-and-recording/stopped-verify-leaves-nothing.md) | How a verify is stopped for DLM-037. It checks that a timeout and a killed loop both stop what the verify started. | single |
| stop-and-status | DLM-006 | [Status reports each stop value](stop-and-status/status-stop-values.md) | The runner's status output for the done, blocked, no_progress and capped stop values and the record refusal each final stop applies. | single |
| stop-and-status | DLM-028 | [The failure cap stops with no_progress](stop-and-status/failure-cap-no-progress.md) | The no_progress reason and refused record. | single |
| stop-and-status | DLM-030 | [A repeated failure is reported as a stall](stop-and-status/repeat-failure-stall.md) | The stored failure signature and the stall entry status reports when two failed rows share one normalized output. | single |
| stop-and-status | DLM-031 | [A list loop reaches done only after the final verify passes](stop-and-status/final-verify-gate.md) | The optional final verify line, the failed and passed final rows and the status each one reports. | single |
| stop-and-status | DLM-032 | [Status reports a stale item after a scoped file changes](stop-and-status/stale-scoped-item.md) | The scoped tree fingerprint and the stale list status reports when a declared file changes after its verify passed. | single |
| state-binding | DLM-007 | [Rebind re-approves an edited contract](state-binding/rebind-edited-contract.md) | The contract-digest guard that refuses an edited loop.md until rebind records a new approval. | single |
| state-binding | DLM-008 | [State log must be a regular file](state-binding/regular-state-file-guard.md) | The regular-file guard for a symlinked loop-state.jsonl and a directory at the same path. | single |
| state-binding | DLM-025 | [A verify swap requires editing and rebind](state-binding/verify-swap-needs-rebind.md) | The refusal until the declared verify is edited and rebound. | single |
| state-binding | DLM-033 | [A rollback reopens a verified item and refuses a hand-edited line](state-binding/rollback-superseded-line.md) | The rollback row, the item it reopens and the line-hash refusal every runner command applies after a hand edit. | single |
| command-flow | DLM-009 | [Confirm mode drafts the loop and waits](command-flow/confirm-setup-conversation.md) | The confirm-mode setup, the approval display and the approval pin for /deep:loop and the checked packet it leaves behind. | conversation |
| command-flow | DLM-010 | [Auto mode asks for a missing situation](command-flow/auto-missing-situation-conversation.md) | The mandatory input gate for /deep:loop:auto when no situation is supplied, the checked loop drafted after the reply and the pin that follows the check. | conversation |
| command-flow | DLM-011 | [Advisor offers deep loop and waits for the operator](command-flow/advisor-loop-offer-conversation.md) | The Vibe advisor offers /deep:loop for a plain bounded-loop prompt and that the subject waits for the operator instead of drafting or starting a loop. | conversation |
| command-flow | DLM-012 | [Restart resumes the recorded loop](command-flow/resume-after-restart-conversation.md) | A restarted session resumes a recorded loop with next, reports its started unit as in flight, finishes it through record --run and keeps the contract pinned. | conversation |
| command-flow | DLM-023 | [A changed contract is refused without a new approval](command-flow/changed-contract-refusal-conversation.md) | An edited loop.md after the approval pin is refused as Contract refused, with no rebind row, no dispatch and no state change. | conversation |
| command-flow | DLM-029 | [A first failed review is repaired once and reviewed again in :auto](command-flow/auto-verify-review-gate.md) | One repair and a second review after a first fail, an unavailable review that names three ways forward and the refusal of a third review after two fails. | conversation |
| graph-loops | DLM-013 | [Debug graph loop](graph-loops/debug-graph-conversation.md) | A four-item graph loop that reproduces and fixes an off-by-one bug. | conversation |
| graph-loops | DLM-014 | [Research graph loop](graph-loops/research-graph-conversation.md) | Three independent source note items feeding a synthesis item. | conversation |
| graph-loops | DLM-015 | [Review graph loop](graph-loops/review-graph-conversation.md) | Three independent review finding items feeding one verdict item. | conversation |
| graph-loops | DLM-016 | [Skill self-improvement graph](graph-loops/skill-self-improvement-graph-conversation.md) | A five-item skill improvement chain with a saved baseline score. | conversation |
| graph-loops | DLM-017 | [Feature recursive improvement graph](graph-loops/feature-recursive-improvement-graph-conversation.md) | Two chained improvement generations measured against deterministic work units. | conversation |
| graph-loops | DLM-018 | [Build a small CLI with a graph loop](graph-loops/feature-build-graph-conversation.md) | Graph dependencies for a small CLI feature and test build. | conversation |
| graph-loops | DLM-019 | [Align configuration docs with the code](graph-loops/doc-alignment-graph-conversation.md) | Graph fan-out and fan-in while aligning three docs to a configuration default. | conversation |
| graph-loops | DLM-020 | [Migrate a config with a diamond graph](graph-loops/migration-diamond-graph-conversation.md) | A diamond graph that migrates a config for a reader that expects the new format. | conversation |
| graph-loops | DLM-021 | [Stop a graph at an impossible middle check](graph-loops/blocked-graph-conversation.md) | A failed middle item blocks a graph and leaves downstream work unverified. | conversation |
| graph-loops | DLM-022 | [Improve a prompt with an evaluation graph](graph-loops/prompt-self-improvement-graph-conversation.md) | A prompt self-improvement graph with a fixed five-case evaluation. | conversation |
| detached-runs | DLM-038 | [Start a detached run and hand the parent over](detached-runs/start-detached-and-hand-over.md) | detached.cjs start spawns a driver that leads the loop beside the chat and goes on when the starting shell ends. | single |
| detached-runs | DLM-039 | [Find a detached run again from its note line](detached-runs/find-detached-run-again.md) | A new shell finds a living detached run from the note line alone and reads the same pid and start token. | single |
| detached-runs | DLM-040 | [Stop a detached run by file](detached-runs/stop-detached-run.md) | detached.cjs stop ends a living run by STOP file, reads none when no run is recorded and refuses a start while STOP exists. | single |
| detached-runs | DLM-041 | [A reused pid reads reused and is never signalled](detached-runs/reused-pid-reads-reused.md) | A detached run record whose pid now belongs to another process reads reused and that stop signals nothing. | single |

Scenarios: 41 across 7 categories. Next free ID: DLM-042.
<!-- playbook-index:end -->

## How to run

### Realistic Test Model

1. Start from the operator question the runner answers, such as whether a contract is valid or what work is ready.
2. Build the smallest packet that exercises the question under `/tmp` or in a scratch project outside the repository.
3. Run the real runner command and capture the printed JSON line and the exit status.
4. Report a concise user-facing verdict with the evidence path that supports it.

### Command notation

- Runner commands are shown as `node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs <subcommand> --packet <dir> [flags]`.
- Shell sequences appear in fenced `bash` blocks and are run in order from the repository root.
- `->` separates sequential steps when a scenario is summarized outside a block.
- Exit status is read after every runner command. Exit `0` is a pass for `check`, a successful read for `next`, `status` and `rebind` plus a successful append for `record`.
- JSON output is read as printed. Stop values, reasons, open items and findings are never derived or rounded.

### Run order

1. Probe runtime capacity before starting a wave.
2. Reserve one coordinator slot.
3. Run the single-prompt contract, dispatch, status and state scenarios first because their fixtures are local and cheap.
4. Run the conversation scenarios one runtime at a time, after their runtime, login and scratch directory are confirmed.
5. Keep one fixture tree per scenario so a failed packet can be inspected without disturbing another scenario.
6. After each wave, save the evidence and the verdicts, then start the next wave.

### Live conversation runs

- Run each conversation scenario three times, once in each round.
- Save each round as one report with `record-playbook-run.cjs`.
- Report `k/3` per scenario. `k` is the number of round reports with `PASS`.
- The untouched-seed guarantee comes from the runner baseline. It runs each mutating verify before any writer, records a baseline row and refuses `verified` when the baseline passed.
- A scenario may skip the baseline only when `loop.md` contains `baseline: skip <id> because <reason>`, as detailed in [the loop contract](../references/loop-contract.md).

### Result persistence

A scenario run is complete only after its `PASS`, `FAIL` or `SKIP` outcome and reason are saved into `.skilled/skills/system-deep-loop/manual-testing-playbook/z_benchmark/reports/<YYYY-MM-DD>--<subject>--<variant>/` by `record-playbook-run.cjs`, the one writer for run folders. `<verdicts.csv>` has the header `scenario_id,verdict,reason,evidence`. A conversation run is saved with `--runner-out <evidence-dir>` instead. The recorder refuses a scenario id this playbook does not define, a `FAIL` or `SKIP` without a reason and a run folder that already exists.

## Rules

### Preconditions

1. Working directory is the repository root.
2. `node` is available and the shell is POSIX compatible.
3. The packet exists at `.skilled/skills/system-deep-loop/deep-loop/`.
4. `scripts/loop.cjs`, `scripts/loop-patterns.cjs` and `scripts/trial-stats.cjs` are present beside `SKILL.md`, because the runner requires all three when it loads and a missing one fails every subcommand.
5. The `/deep:loop` command exists at `.skilled/commands/deep/loop.md` with its presentation and workflow assets.
6. Conversation scenarios run from the repository root through the shared runner and need `tmux`, an installed and logged-in runtime and quota to spend. Missing pieces record `SKIP` with the missing piece named as the blocker.
7. No scenario writes inside the repository. Runner fixtures use `/tmp/dlm-NNN`, and conversation runs use a scratch directory outside the repository.

### Evidence

- The exact prompt or shell command sequence that was executed.
- The printed JSON line and the exit status for every `loop.cjs` command.
- The fixture `goal.md` and `loop.md` content when a contract is judged.
- The `loop-state.jsonl` rows when a record or state guard is judged.
- For conversation scenarios, the runner's `matrix.md`, per-runtime `result.json`, `checkpoints.tsv`, per-turn `screen.txt`, `history.txt`, question captures and `check.txt`.
- The scenario verdict with one-line rationale and the evidence path.

### Review

Inputs required: this root playbook, referenced per-scenario files under `manual-testing-playbook/<category>/`, scenario execution evidence including runner output and exit statuses, and triage notes for all non-pass outcomes.

For each executed scenario, check:

1. Preconditions were satisfied.
2. The exact prompt and command sequence were executed as written.
3. Expected signals are present in the printed output.
4. Evidence is complete and readable.
5. The outcome rationale is explicit and references the printed values.

Scenario verdict:
- `PASS`: all acceptance checks are true.
- `FAIL`: expected behavior is missing, output contradicts the contract, or a critical check failed.
- `SKIP`: a specific sandbox or runtime blocker prevents execution.

Feature verdict rules:
- `PASS`: all mapped scenarios for the feature are `PASS`.
- `FAIL`: any mapped scenario is `FAIL`.
- `SKIP`: every mapped scenario is blocked by a named sandbox or runtime blocker.

Hard rule: any critical-path scenario `FAIL` forces the feature verdict to `FAIL`.

Keep global verdict logic and the runner command contract in this root playbook. Put fixture content, exact commands, expected values and scenario-specific caveats in the matching feature files.

## Release

Release is ready only when:

1. No feature verdict is `FAIL`.
2. All critical scenarios are `PASS`.
3. Every `DLM-NNN` in the index links to an existing feature file.
4. No unresolved blocking triage item remains.

## Automated test cross-reference

| Test File | Covered Surface | Playbook Overlap |
|---|---|---|
| `scripts/tests/loop.test.cjs` | Contract check, dispatch selection, record guards, stop values, rebind, state-file guards, failure signatures, trials, pinned mode, isolated workspaces, final verify, scoped staleness, stopping a verify, start and rollback | DLM-001, DLM-003 to DLM-008, DLM-012, DLM-024 to DLM-037 |
| `scripts/tests/loop-patterns.test.cjs` | Cap grammar and no-progress exit grammar shared with the goal lint | DLM-002 |
| `scripts/tests/detached.test.cjs` | Detached run start, status, stop, note-line, the start refusals, the reused pid guard and the status block | DLM-038 to DLM-041 |

## Related hub files

- [Hub contract-shape scenario](../../manual-testing-playbook/loop-mode/check-contract-shape.md)
- [Hub single-writer scenario](../../manual-testing-playbook/loop-mode/single-writer-next.md)
- [Hub verified-record scenario](../../manual-testing-playbook/loop-mode/verified-record-guard.md)
- [Hub rotation-stop scenario](../../manual-testing-playbook/loop-mode/rotation-stop-status.md)
- [Hub loop-mode feature catalog](../../references/feature-catalog/features.md#loop-mode-deeploop)
