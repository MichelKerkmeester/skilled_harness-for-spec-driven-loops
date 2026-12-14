---
title: "Implementation Summary"
description: "A money cap that stops an overnight research run at the figure instead of one iteration later, write inventories on stopped runs, retry lineage on dispatch receipts and a state-log digest index that resume checks."
trigger_phrases:
  - "run budgets and recovery implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/007-run-budgets-and-recovery"
    last_updated_at: "2026-12-14T08:10:00Z"
    last_updated_by: "code-closeout"
    recent_action: "Closed the packet; recorded the deferred live run"
    next_safe_action: "Run one paid capped research run on cli-claude-code to close T021, then mark CHK-024"
    blockers: []
    key_files:
      - "tasks.md"
      - "acceptance-criteria.md"
      - "spec.md"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "closeout-007-run-budgets-and-recovery"
      parent_session_id: null
    completion_pct: 96
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.4 -->
# Implementation Summary

<!-- SPECKIT_LEVEL: 2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 007-run-budgets-and-recovery |
| **Completed** | 2026-12-14 (P2 live capped check deferred) |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

Put a dollar figure on an overnight research run and it now stops at that figure instead of one iteration later. A stopped loop or research run also says which writes finished and which are uncertain, a redispatch carries the attempt it is on, and a resumed run notices when its state log was truncated or edited.

### Phase 7: run-budgets-and-recovery

A research run accepts an optional `maxCostUsd`. Before each dispatch the workflow calls `cost-budget.cjs admit`, which reserves the whole remaining cap through the `hierarchical-budgets` authority, and after the post-dispatch check it calls `settle`, which sums the iteration's live and rotated `.out` logs so a redispatch's spend is counted too. A settle that lands above the cap blocks the next admit with `maxCostReached` and the workflow skips to synthesis, so partial findings are still written. A provider cost that is null or exactly 0 settles as unknown and denies the next admit with `costUnknown`, because a provider that reported nothing and one that spent nothing cannot be told apart. A cap on the `native` executor is refused at init, where the workflow names `maxCostUsd`, because that executor reports no cost. A reopened run settles any reservation left open by an interrupted iteration before admitting the next one, and a cap edited after the first admit is refused with a restart message.

**Later change**: the cost cap was later removed by phase 014 (`014-remove-cost-tracking`), so the run no longer reads `maxCostUsd`; the digest index and retry lineage below stay, and no status or task state changes here.

A stopped loop's `status` gains `writes: {completed, uncertain}` whenever the stop is not `continue`. `completed` lists mutating units whose latest work row is verified or failed, and a rolled-back verified row still counts because the files stay in the tree. `uncertain` lists mutating units still in flight or holding only a baseline row, and an isolated unit also names its workspace copy. Both research synthesis records carry the same shape, built from dispatch receipts: a clean exit is completed, and a missing or killed completion is uncertain. Read-only dispatches appear in neither list.

Every dispatch receipt now carries `attempt` and `retryOf` in both halves, and a research dispatch carries `focusDigest`, the sha256 of the trimmed focus text, in its INTENT half only. For research, `dispatch-iteration.cjs` refuses a third attempt of one iteration and a retry whose focus text already spent its retries, both with `retry_limit_exceeded` and before any receipt is written; review dispatches are never refused by either ceiling. The defaults are two dispatch attempts and two retries per focus.

After an iteration's cost settles, `state-log-index.cjs record` appends `{run, recordDigest, lineCount}` to `deep-research-state.index.json` beside the state log. At resume, `check` reports `ok`, `truncated`, `edited`, `index_missing` or `index_unreadable` with the first diverging run. Truncated or edited classifies the session as invalid-state; a missing or unreadable index prints a note and resume continues. The index is advisory and is never read to rebuild state: the ledger stays the only source a projection is replayed from.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/run-cost-budget.ts` | Created | Opens the run ledger, admits an iteration, settles its cost and reopens stale reservations |
| `.skilled/skills/system-deep-loop/runtime/scripts/cost-budget.cjs` | Created | `admit` and `settle` CLI the workflow calls, with exit 2 for usage errors |
| `.skilled/skills/system-deep-loop/runtime/scripts/state-log-index.cjs` | Created | `record` and `check` for the advisory state-log digest index |
| `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/lifecycle-taxonomy.cjs` | Modified | `maxCostReached` appended to `STOP_REASONS` and the stop reason union |
| `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts` | Modified | `attempt`, `retryOf` and an optional INTENT-side `focusDigest` in receipt facts |
| `.skilled/skills/system-deep-loop/runtime/scripts/dispatch-iteration.cjs` | Modified | Three optional flags and the two research-only retry ceilings |
| `.skilled/skills/system-deep-loop/runtime/scripts/synthesis-closeout.cjs` | Modified | `dispatchWriteInventory` staged as `writes` on both research stop records |
| `.skilled/skills/system-deep-loop/runtime/lib/deep-research-ledger-schema/deep-research-ledger-schema.ts` | Modified | Optional `writes` json field on the two synthesis stems |
| `.skilled/skills/system-deep-loop/runtime/lib/deep-research-ledger-schema/deep-research-ledger-types.ts` | Modified | `writes` on both synthesis payload types |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` | Modified | `writeInventory` and the `writes` status field |
| `.skilled/skills/system-deep-loop/deep-research/assets/deep-research-config.json` | Modified | `maxCostUsd`, `maxDispatchAttempts` and `maxRetriesPerFocus` |
| `.skilled/commands/deep/assets/deep-research.yaml` | Modified | Cost admit and settle steps, the native refusal, the retry flags, the focus write, the index record and resume check, and the stop reason enum |
| `.skilled/commands/deep/assets/deep-review.yaml` | Modified | `maxCostReached` added to the two stop reason enum lists only |
| `.skilled/commands/deep/assets/compiled/deep-research.contract.markdown` | Modified | Regenerated for the new workflow source |
| `.skilled/commands/deep/assets/compiled/deep-review.contract.markdown` | Modified | Regenerated for the shared enum |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/run-cost-budget.vitest.ts` | Created | Ten ledger cases plus three CLI cases |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/state-log-index.vitest.ts` | Created | Every check result, the bound and the usage errors |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/synthesis-closeout-writes.vitest.ts` | Created | Intent-only, read-only, archived-attempt and incomplete-record inventories |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/dispatch-iteration.vitest.ts` | Modified | Both ceilings, a new focus, the default values and the review carve-out |
| `.skilled/skills/system-deep-loop/runtime/tests/executor-audit-receipts.test.ts` | Modified | Second-attempt lineage with a verified MAC |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/lifecycle-taxonomy.vitest.ts` | Modified | Exact stop reason list extended with `maxCostReached` |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` | Modified | Five `writes` cases, including the rolled-back and isolated rows |
| Docs: loop contract, stop values, research state and protocol references, two playbook pages, config and feature catalogs, READMEs and SKILLs | Modified | Describe the cap, the ceilings, `writes` and the index |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The phase landed as two commits on the current branch: feat `55af46c7532` (the build) and fix `e16012e951c` (the review-gap fixes, including the cap-change refusal and the playbook scenarios). This closeout read the packet, ran every open task's check from the repository root and recorded what each command printed.

The checks ran in this order. `node --check` passed for the five runtime and loop scripts. `cd .skilled/skills/system-deep-loop/runtime && npm run typecheck` exited 0 with no diagnostics. The loop suite printed `tests 222`, `pass 222`, `fail 0`, 16 above the 206-test phase-base baseline. The four plan §5 vitest groups printed `Test Files 7 passed (7)` / `Tests 58 passed (58)`, `Test Files 5 passed (5)` / `Tests 26 passed (26)`, `Test Files 4 passed (4)` / `Tests 232 passed | 9 skipped (241)` and `Test Files 3 passed (3)` / `Tests 85 passed (85)`. The ledger schema file printed `Tests 64 passed (64)`. `check-contract-drift.cjs` printed `[CONTRACT DRIFT] OK commands=2`.

The capped stop was also exercised by hand without a model call, following the delivered DR-079 scenario. Against a 1.00 USD cap with a 1.2 USD log, the first admit was granted, the settle reported `"costUsd":1.2` and zero remaining, and the second admit printed `"allowed":false`, `"reason":"maxCostReached"`. With no cost log, the settle reported `"costUsd":null`, `"costUnknown":true` and the second admit printed `"reason":"costUnknown"`. An unknown flag and a non-numeric cap each exited 2.

`validate.sh --strict` prints `RESULT: PASSED` on this folder and `check-completion.sh` prints `RESULT: READY FOR COMPLETION` with all 12 P0 and all 13 P1 checklist items ticked. The one P2 item left open is the paid live capped run.

### Deviations From The Plan

- T002 and T003 record their baselines at the closeout head, not before the build edit, because the build had already landed when this closeout began. T002 reconstructs the phase-base count from the base tree (206) and compares it with the head run (222); T003 records the plan §5 counts it observed.
- T022 ran the comment check over the phase's own two commit patches rather than one `PHASE_BASE` range, because the branch interleaves other phases between this phase's commits. The literal range prints one false positive in pre-existing markdown prose, disclosed in T022.
- CHK-FIX-001's finding classes were recorded at closeout from the packet's scope analysis; the labels were not in the planning docs.
- T021 was not run: a live capped research run on `cli-claude-code` spends the operator's money and a dispatched worker has no approval to spend it. Its checklist item CHK-024 stays open with that reason.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| A null or exactly zero provider cost blocks the next admit instead of counting as free spend (ADR-001) | A provider that reports nothing and one that spent nothing look the same on the wire, and reading 0 as spend would let an overnight run cross its cap while its ledger says it spent nothing |
| Wire the full budget authority and reserve the whole remaining cap (ADR-002) | The library already models an overrun as an anomaly that blocks the scope, so one settle above the cap denies the next admit without a second counter that could drift |
| `writes` is a computed status field, not a stored row (ADR-003) | The loop log already holds every work row, so deriving the inventory at read time cannot disagree with the log and old logs need no migration |
| The research inventory is built per dispatch from receipts (ADR-004) | No executor reports its individual write calls, so the receipt pair is the finest evidence a run leaves behind; read-only dispatches are excluded because they cannot write |
| Both ceilings live in `dispatch-iteration.cjs` and apply to research only (ADR-005) | A ceiling the agent follows in prose is not a ceiling; review has its own redispatch rule and must not be refused by a research limit |
| The state-log index is an advisory sidecar and a mismatch classifies the session invalid-state (ADR-006) | Resume already trusts the ledger, so the index may detect a truncated or edited log but must never rebuild state from its own digest |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/` | PASS — `tests 222`, `pass 222`, `fail 0` |
| Runtime group 1 (cost, hierarchical budgets, max duration, stop policy, lifecycle) | PASS — `Test Files 7 passed (7)`, `Tests 58 passed (58)` |
| Runtime group 2 (synthesis closeout) | PASS — `Test Files 5 passed (5)`, `Tests 26 passed (26)` |
| Runtime group 3 (dispatch, executor audit, verify) | PASS — `Test Files 4 passed (4)`, `Tests 232 passed \| 9 skipped (241)` |
| Runtime group 4 (state log index, restart lifecycle, workflow steps) | PASS — `Test Files 3 passed (3)`, `Tests 85 passed (85)` |
| `deep-research-ledger-schema.vitest.ts` | PASS — `Tests 64 passed (64)` |
| `cd .skilled/skills/system-deep-loop/runtime && npm run typecheck` | PASS — exit 0, no diagnostics |
| `node --check` on the five scripts | PASS — exit 0 |
| DR-079 capped-run probe | PASS — admit 2 denied `maxCostReached` after a 1.2 USD settle; no-log settle denied with `costUnknown`; unknown flag and non-numeric cap exit 2 |
| `check-contract-drift.cjs` | PASS — `[CONTRACT DRIFT] OK commands=2` |
| `validate.sh --strict` | PASS — `RESULT: PASSED`, Errors: 0 |
| `check-completion.sh` | PASS — `RESULT: READY FOR COMPLETION`, P0 12/12, P1 13/13, P2 1/2 |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **The paid live capped run is deferred.** T021 asks for one live `cli-claude-code` research run with a cap below one iteration's spend. A dispatched closeout worker cannot approve that spend, so the stop is proven by the documented DR-079 probe and the ledger suite instead. Run `/deep:research` with a low `maxCostUsd` to close T021 and CHK-024.
2. **An unknown cost still stops a capped run after one iteration.** Any executor that reports null or zero drives the next admit to `costUnknown`; only `native` is refused at init. The cap bounds spend one iteration late on those executors, which is the behaviour ADR-001 chose over treating unknown as free.
3. **The inventory is per dispatch and per unit, not per file.** No executor reports its individual write calls, so a unit's exact files cannot be named. The workspace path narrows an isolated unit's writes to its copy.
4. **`plan.md` names the retry ceilings by their flags, not their config keys.** The config keys `maxDispatchAttempts` and `maxRetriesPerFocus` live in `spec.md` and `tasks.md`. No document uses a competing name, but `plan.md` was outside this closeout's edit scope and was not updated.
<!-- /ANCHOR:limitations -->

---
