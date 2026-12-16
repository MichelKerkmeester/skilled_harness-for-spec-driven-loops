# Handoff Notes: Phase 8 Setup

Setup for phase 8 (`008-fanout-merge-and-pool`), recorded at commit `f988a3fac6656466842e6bfc51a133794adede02` in the worktree `worktrees/726-omega-recs-build`. Every command below ran from the repository root unless it names the runtime folder.

---

## Baseline

The precondition checks passed before any edit:

| Check | Command | Result |
|-------|---------|--------|
| Six study rows resolve | `rg -c '^\| R(22\|23\|24\|44\|45\|47) \|' specs/system-deep-loop/loop-architecture/002-graph-engineering/009-omega-study/research/research.md` | `6` |
| Runtime packages present | `ls -d .skilled/skills/system-deep-loop/runtime/node_modules/zod` | the path exists, so no `npm ci` ran |
| Anchors hold | `rg -n 'function normalizeConcurrency\|const queue = items.map\|const index = queue.shift\|function buildPoolSummary' .skilled/skills/system-deep-loop/runtime/scripts/fanout-pool.cjs` | lines 45, 550, 910 and 985 |

The suite baseline ran from `.skilled/skills/system-deep-loop/runtime` with `npx vitest run --no-coverage`, before the first edit. Counts are the reporter's `passed` and `failed` totals per plan section 5 group:

| Plan section 5 group | Passed | Failed |
|----------------------|--------|--------|
| `tests/unit/fanout-pool.vitest.ts` | 43 | 0 |
| `tests/unit/executor-config.vitest.ts tests/unit/fanout-lineage-config.vitest.ts` | 127 | 0 |
| `tests/unit/finding-identity.vitest.ts` | 6 | 0 |
| `tests/unit/fanout-merge.vitest.ts tests/unit/fanout-merge-lineage-trust.vitest.ts tests/unit/fanout-merge-latest-record.vitest.ts tests/unit/fanout-merge-question-shape.vitest.ts` | 115 | 1 |
| `tests/unit/fanout-status.vitest.ts tests/unit/fanout-stop.vitest.ts tests/unit/fanout-signal-stop.vitest.ts` | 15 | 0 |
| `tests/unit/fanout-run.vitest.ts` (alone, serial) | 248 | 0 |
| `tests/integration/deep-research-postflip-fanout.vitest.ts` | 4 | 0 |

> The single baseline failure is pre-existing at HEAD, not caused by this step. It is `fanout-merge.vitest.ts > research synthesis lineage evidence > keeps duplicate iteration basenames distinct and completes against all lineage findings`, and it fails with `synthesis-closeout: research synthesis incomplete, invariant failed: missing_claim_sections`. The worktree also holds uncommitted edits from other phases in `runtime/scripts/synthesis-closeout.cjs`, `runtime/scripts/convergence.cjs` and their test files, all outside this step's edit list, so this worker leaves them alone. The merge group re-runs after the phase's own edits must show that failure gone or unchanged, never attributed to this phase's files.

The strict acceptance bar is therefore: every suite prints `failed` 0 and a pass count at or above the numbers above, with the merge group's pre-existing failure called out separately if it still sits at HEAD from another phase's in-flight work.

## Pause settle trace

A lineage that halts at its pause step writes a record the fan-out worker does not recognise as a terminal stop, so the pool settles it as a failed lineage. The trace below follows one halt end to end at HEAD.

**What the loop writes.** The research workflow's `step_check_pause_sentinel` (`.skilled/commands/deep/assets/deep-research.yaml:1072`) appends `{"type":"event","event":"userPaused",...}` to the lineage state log and then stops. The review workflow's pause step (`.skilled/commands/deep/assets/deep-review.yaml:1249`) appends the stem row `deep_review.pause_recorded` with `data.normalizedStopReason: "userPaused"` and stops.

**What the runner checks.** The pool worker is the inline `worker: async (lineage, context)` at `fanout-run.cjs:5666`. After the CLI exits, its completion gate at `fanout-run.cjs:6374-6378` calls `checkLineageCompletion` (`lib/deep-loop/lineage-timestamp-window.ts:309`). The terminal events that gate accepts are fixed at `fanout-run.cjs:2039-2042`: `synthesis_complete`, `phase_synthesis_complete` and `synthesis` for research, and `terminal_gates` for review. Neither list holds `userPaused` or `deep_review.pause_recorded`.

**Why it fails.** `lastTerminalIndex` (`lineage-timestamp-window.ts:246`) finds no accepted terminal row in the attempt window, so `noTerminalVerdict` (`lineage-timestamp-window.ts:257`) returns `{ complete: false, failure: 'no_terminal_event' }`. The worker throws at `fanout-run.cjs:6379-6389` with `failure.reason = 'no_terminal_event'` and `exitCode` 0.

**Which class it gets.** `settleItem` catches the throw (`fanout-pool.cjs:495-510`) and `normalizeError` (`fanout-pool.cjs:145-160`) calls `classifyLineageFailure` (`scripts/lib/cli-guards.cjs:296`). Because the failure is not a timeout, an unattributed state log, a projection refusal, a quota refusal, a needs-input stop or a salvage failure, line 305 leaves `failureClass = LINEAGE_FAILURE_CLASSES.EXIT`, so the failure class is **`exit`**, `retry_verdict` is `fatal` and `retryable` is false.

**How it settles.** `handleSettledResult` (`fanout-pool.cjs:735-770`) sees `retryable !== true`, records the result as `rejected`, and charges no retry. `buildPoolSummary` counts it in `failed`, and `buildFailureClassRollup` (`fanout-pool.cjs:120-143`) adds one to the `exit` bucket. A paused lineage is therefore a failed lineage with no retry today, and its iterations stay on disk unmerged.

> The defining evidence for this trace: `rg -n 'userPaused|pause_recorded' .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs` prints nothing and exits 1 at HEAD. The runner never reads the pause record, so the completion gate can only report `no_terminal_event`.

One branch runs earlier and can settle the same halt first: when the paused lineage also lacks a top-level expected artifact, `findMissingLineageArtifacts` (`fanout-run.cjs:6193`) leads to the missing-artifact throw at `fanout-run.cjs:6265-6302`. That failure also classifies as `exit` unless `salvage.failed > 0`, which would give `artifact_miss` instead. Either way the lineage is rejected and the preempt settle path must classify it before these checks.

---

## Closeout

Closeout ran on 2026-12-14 against commit `2945cd75d71eb4ef617426dd94b9a284018bcc63`, the branch head the packet's `feat` and `fix` commits sit on. The closeout edits in this packet are uncommitted when this note is written; the orchestrator commits them.

Every suite in `plan.md` section 5 ran again from the runtime folder. All seven groups printed 0 failed and a pass count above the T003 baseline, and the pre-existing merge failure recorded under Baseline is gone: the research synthesis fixture now writes `## Supported Claims` and `## Non-Claims` into its `research.md`, because the synthesis closeout refuses a synthesis missing either heading.

`npm run typecheck` exits 0. `npm run typecheck:tests` is an opt-in project that was never green: commit `992ae998d16` added it "kept out of CI while its baseline is 212 errors in 54 files". On the closeout tree it reports 112 errors in 50 files, none of them in this packet's files, so the packet's gate is zero errors in those files and records the full-project counts instead of a passing exit code.

