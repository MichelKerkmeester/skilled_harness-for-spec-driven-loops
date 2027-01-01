---
title: "DLR-025 -- Fan-out CLI lineage driver spawn and isolation"
description: "Validate fanout-run.cjs creates per-lineage dirs with isolated .executor-state paths, saves stdout to logs/, writes orchestration summary and ledger, returns early for native-only configs, and that its three operator controls, --status, --stop and --preempt, behave as documented."
version: 1.4.12.0
---

# DLR-025 -- Fan-out CLI lineage driver spawn and isolation

This document captures the validation contract, execution flow, and metadata for `DLR-025`.

---

## 1. OVERVIEW

Validates the CLI lineage pool driver `fanout-run.cjs` — specifically lineage dir creation,
per-kind state-dir isolation, stdout capture, and orchestration artifacts. It also covers the
three operator controls on a run: the read-only `--status` table, `--stop`, which ends a live
run from a second process, and `--preempt <label>`, which asks one live lineage to pause at its
next iteration boundary and return to the queue with its work kept.

### Why This Matters

This is the script that dispatches all CLI executor fan-out lineages. If the per-kind
`SPECKIT_<KIND>_STATE_DIR` is not set per-lineage, same-kind replicas collide on lockfiles.
If stdout is not saved, the salvage sweep has nothing to recover from.
If `--status` writes, it can disturb the run it reports on. If `--stop` misses a lineage
group, that lineage keeps spending after the operator ended the run. If `--preempt` signals a
lineage instead of writing its pause sentinel, the pause lands mid-iteration and the attempt
ends without the work it had recorded.

---

## 2. SCENARIO CONTRACT

- Objective: Confirm `fanout-run.cjs` creates distinct per-lineage dirs and state dirs, writes orchestration artifacts, returns early for native-only configs, and answers `--preempt` on a live lineage with its pause sentinel and one request row.
- Layer partition: CLI lineage dispatch.
- Real user request: `Validate the fan-out CLI lineage driver and confirm the selected lineage-isolation and orchestration cases pass, verifying lineage isolation and orchestration artifact creation.`
- Expected signals: `lineages/lineage-a/` and `lineages/lineage-b/` dirs created; `.executor-state/` paths distinct for same-kind replicas; `orchestration-summary.json` present with `total_cli_lineages=2`; `orchestration-status.log` has JSONL events; native-only config returns `{status:"ok", results:[]}`; `--status` prints a header naming, in order, `lineage`, `status`, `iterations`, `last commit`, `nodes answered/open/total`, `flagged passes` and `updated` (columns padded to the widest cell), one row per lineage, exits 0 and leaves the ledger byte-identical; `--status` on a directory with no ledger exits 3; `--stop` prints `{status, stopped, survivors, refused, spared}`, writes a `stopped` row with a `rerun_command` per stopped lineage, and exits 0 with `status: "ok"` only when no lineage survives and none is refused; `--preempt <label>` on a live lineage exits 0 with `{status: "ok", label, sentinel_path, at}`, writes the loop's empty pause sentinel inside `lineages/<label>/` plus one `preempt_requested` row and nothing else, while a label that fails `/^[a-z0-9][a-z0-9-]*$/` or is not live exits 3 and writes nothing; a lineage that then reaches its own pause record settles `preempted` rather than `failed`, keeps its retry count and its iteration files, and its next dispatch removes the sentinel, writes `resumed_after_preempt` with the stored session and runs on; a request still unanswered after `preemptGraceMs` is cleared with one `preempt_expired` row and no signal; `--status` reads a lineage whose latest row is `preempted` as `queued` and a standing request, an expiry or a resume as `running`.
- Pass/fail: PASS only if every selected case passes with EXIT 0 and source inspection confirms `SPECKIT_STATE_ENV_BY_KIND` usage; FAIL otherwise.

---

## 3. TEST EXECUTION

### Prerequisites

- Working directory is repository root.
- `scripts/fanout-run.cjs` and `scripts/fanout-salvage.cjs` present.

### Prompt

- Prompt: `Validate the fan-out CLI lineage driver and confirm the selected lineage-isolation and orchestration cases pass, verifying lineage isolation and orchestration artifact creation.`

### Commands

1. Inspect `scripts/fanout-run.cjs` — confirm `SPECKIT_STATE_ENV_BY_KIND` map, `computeLineageTimeoutMs` formula, `buildLineageCommand` per-kind branch.
2. Verify `extraEnv` in the worker sets both `SPECKIT_FANOUT_LINEAGE_ID` and the kind-specific state dir var.
3. `bash: cd .skilled/skills/system-deep-loop/runtime && npx vitest run tests/unit/fanout-run.vitest.ts -t "creates two isolated lineage dirs|for each same-kind replica|emits ok JSON for native fanout"`
4. Confirm every selected case passes. The filter selects three cases: `creates two isolated lineage dirs and writes orchestration summary for 2 cli-opencode lineages`, `sets distinct SPECKIT_OPENCODE_STATE_DIR for each same-kind replica to prevent lockfile collisions` and `exits 0 and emits ok JSON for native fanout through opencode command dispatch`. The first verifies dirs, ledger and summary; the second verifies `.executor-state` paths are distinct for same-kind replicas; the third verifies the early return.
5. Run the runner on a one-lineage research matrix with a throwaway `--spec-folder` and `--base-artifact-dir` and no `--only-lineage`. Confirm exit 3, a message that names the single-executor `/deep:research` workflow, and no lineage directory, ledger or summary under the base directory. Rerun with `--only-lineage <label>`, naming the matrix entry's label, and confirm the lineage starts.
6. `bash: cd .skilled/skills/system-deep-loop/runtime && npx vitest run tests/unit/fanout-status.vitest.ts tests/unit/fanout-stop.vitest.ts tests/unit/fanout-stop-identity.vitest.ts`. Confirm every case passes, among them `prints one row per lineage from the ledger and writes nothing`, `refuses a directory with no fan-out ledger and creates nothing there`, `stops its lineages and exits 129 when the bootstrap gets SIGHUP`, `--stop ends a live run from a second process and records a rerun for each stopped lineage`, `a runner stopped by a signal spares the members --stop would spare, and still stops the others`, `a runner stopped by a signal leaves a lineage that outlives the signal open, and names it a survivor` and `shows a preempted lineage as queued and the request, its expiry and a resume as running`.
7. While the step 5 lineage runs, run `node .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs --status --base-artifact-dir <base>` from a second shell and confirm the table header and one row for that lineage. Then rerun the step 5 command with `--stop` added, and confirm it prints `{status, stopped, survivors, refused, spared}` with the lineage under `stopped` and `refused` and `spared` empty, exits 0, and that `orchestration-status.log` gains a `stopped` row whose `rerun_command` ends `--only-lineage <label>`.
8. `bash: cd .skilled/skills/system-deep-loop/runtime && npx vitest run tests/unit/fanout-run.vitest.ts -t "preempt"`. Confirm every selected case passes, among them `writes a research lineage its sentinel and one request row and changes nothing else`, `writes the review sentinel for a review lineage`, `refuses a label that escapes the lineages directory and writes nothing`, `settles a halted research lineage as preempted and keeps its iteration files` and `clears the sentinel and records one expiry without signalling the lineage`. Then start the step 5 lineage again in one shell and, from a second shell, run the same command with `--preempt <label>` added. Confirm exit 0, the payload `{status: "ok", label, sentinel_path, at}`, the empty sentinel at `lineages/<label>/.deep-research-pause` (`.deep-review-pause` for a review lineage), one `preempt_requested` row, and `--status` still reading that lineage `running` while the request stands. Confirm the lineage stops at its own iteration boundary with its iteration files intact and a `preempted` row, is then dispatched again with the sentinel removed and a `resumed_after_preempt` row carrying its stored `session_id`, and that `orchestration-summary.json` counts it under `preempted` with `failed` at 0. Finally rerun the verb for a label whose latest row is terminal and confirm exit 3, a `--preempt refused` line naming that label, and no sentinel or ledger row added.

### Expected Outcome

Every selected case passes. Lineage dirs created, `.executor-state` dirs distinct, `orchestration-summary.json` with `total_cli_lineages=2`, JSONL ledger written, native-only config returns early without spawning. Step 5 exits 3 with no side effect, and the `--only-lineage` rerun starts its one lineage. Step 6 passes every status and stop case. Step 7 prints the status table without changing the ledger, and `--stop` ends the lineage with exit 0 and records its `stopped` row and rerun command. Step 8 passes every preempt case, prints the preempt payload, writes the sentinel and one request row, and the paused lineage settles `preempted`, is dispatched again with its sentinel removed, and finishes with `preempted` counted outside `failed`; a label whose latest row is terminal exits 3 and writes nothing.

### Evidence

- Source excerpts from `scripts/fanout-run.cjs`, `scripts/fanout-salvage.cjs`, `scripts/fanout-pool.cjs` showing the anchors named in the commands above, read from the current files rather than recalled.
- Captured stdout and exit status for every command run in this section.
- Output from `tests/unit/fanout-run.vitest.ts` naming the assertions that carry the expected signals.
- The sentinel file, the `preempt_requested` payload and the `preempted` and `resumed_after_preempt` rows captured from the run the step 8 command preempts.
- A triage note for any non-PASS outcome that names which expected signal was absent or contradicted.

### Failure Triage

- Missing `SPECKIT_<KIND>_STATE_DIR` in env: same-kind replicas use the same state dir and may trip the loop-lock.
- stdout not saved to `logs/fanout-lineage.out`: salvage sweep has no data to recover from.
- Pool worker throws instead of settling: pool fails entirely rather than reporting per-item status.
- Step 5 starts a lineage without `--only-lineage`: the one-lineage guard no longer runs before setup, so a chat session can again run every iteration in one process.
- `--status` changes the ledger or creates a file: the status branch no longer returns before the run's setup.
- `--stop` exits 2: read `status` before anything else, because exit 2 has two causes. `status: "partial"` means a lineage is under `survivors` or `refused`. A survivor's process group did not end within the 10-second confirm window, or its `spawned` row names a stale pid. A lineage under `refused` was not signalled, because its pid's start time no longer matches the `process_start` its `spawned` row recorded, none was recorded, or its start time could not be read and no member of its group was left to signal. `status: "error"` means the stop itself threw a permission, path or database error (`EACCES`, `EPERM`, `ENOTDIR` or a SQLite error), and nothing in the output says what was stopped.
- A runner stopped by a signal writes `run_stopped` with a non-empty `survivors` list: those lineages still answered 2.5 seconds after the runner signalled them, so they have no `stopped` row and stay live for a later `--stop`. A `stopped` row for a lineage whose process still runs means the runner no longer waits before it records one.
- `--stop` exits 3 with a validation error: it was run without the run's own arguments, which it needs to validate the run and build each rerun command.
- `--preempt` exits 3: read the message. `--preempt label must match` means the label was empty or could name a folder outside `lineages/`, and `--preempt refused: lineage <label> is not live` means the ledger holds no open attempt for it. Neither cause writes a sentinel or a row.
- A lineage that paused after `--preempt` settles `failed` instead of `preempted`: only an unconsumed request makes the halt a preempt. The request must follow the attempt's latest `started` row, no `preempted` or `preempt_expired` row may follow it, and the lineage's own pause record must be stamped after it.
- `preempt_expired` appears for a request the operator saw acknowledged: the pause never reached the lineage within `preemptGraceMs` (default 1800000), so the runner cleared the sentinel and cancelled the request. The attempt keeps running and is never signalled, because freeing a slot early is `--stop`.
- `resumed_after_preempt` is followed by `preempt_uncertain`: the lineage held more iteration files than its state log recorded rows for, so an iteration was written and not recorded. No step repairs that gap, and the row carries `iterations_on_disk` and `iterations_recorded` for the operator.

---

## 4. SOURCE FILES

### Implementation

| File | Role |
|---|---|
| `scripts/fanout-run.cjs` | CLI arg parsing, pool orchestration, per-kind command construction, stdout capture, salvage call |
| `scripts/fanout-salvage.cjs` | Salvage called in worker after subprocess exits |
| `scripts/fanout-pool.cjs` | `runCappedPool` + ledger used by the driver |

### Validation

| File | Role |
|---|---|
| `tests/unit/fanout-run.vitest.ts` | The selected lineage-spawn, lockfile-isolation, native early-return and `--preempt` cases, run with `-t` |
| `tests/unit/fanout-status.vitest.ts` | Progress-row fields and the read-only `--status` table |
| `tests/unit/fanout-stop.vitest.ts` | SIGHUP and parent-death stops and the `--stop` control |

---

## 5. SOURCE METADATA

- Group: Fan-Out
- Playbook ID: DLR-025
- Feature catalog entry: `references/feature-catalog/features--fanout-run.md`
- Scenario file path: `manual-testing-playbook/fanout/fanout-run-cli-lineage-spawn.md`
- Canonical root source: `manual-testing-playbook/manual-testing-playbook.md`
- Expected verdict mode: GREEN when every selected case passes and source anchors agree
- Wall-time estimate: 5-10 min
