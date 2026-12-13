---
title: "Tasks: Phase 7: run-budgets-and-recovery"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "run budgets and recovery tasks"
  - "max cost usd tasks"
  - "retry lineage tasks"
importance_tier: "important"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 7: run-budgets-and-recovery

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:notation -->
## Task Notation

| Prefix | Meaning |
|--------|---------|
| `[ ]` | Pending |
| `[x]` | Completed |
| `[P]` | Parallelizable |
| `[B]` | Blocked |

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`

`DL` is `.skilled/skills/system-deep-loop`. `RT` is `.skilled/skills/system-deep-loop/runtime`. `WF` is `.skilled/commands/deep/assets/deep-research.yaml`.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [ ] T001 Record `git rev-parse HEAD` as PHASE_BASE in the implementation evidence before any edit, then confirm the runtime dependencies the worktree provisioning installed (`RT/package.json`). Verify: PHASE_BASE is written down, `ls RT/node_modules/.bin/vitest` prints the path (npm ci in RT only as a fallback) and `npx vitest --version` prints a version.
- [ ] T002 Record the loop suite baseline after phases 002 and 003 land (`DL/deep-loop/scripts/tests/`). Verify: `node --test DL/deep-loop/scripts/tests/` prints `fail 0` and the test count is written into the implementation evidence.
- [ ] T003 Record the runtime baseline for every file named in plan §5 (`RT/tests/`). Verify: each `npx vitest run` command in plan §5 that names existing files exits 0 and its pass count is written down.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T004 REQ-003: return the archived attempt number from `archivePriorAttempt`, keep `attempt` and `retryOf` in the receipt context of `beginReceipt` and add both to `buildReceiptFacts`, and write an optional `focusDigest` into the INTENT facts only when the caller passes one (`RT/lib/deep-loop/executor-audit.ts`). Verify: `npx vitest run tests/executor-audit-receipts.test.ts` passes a new case where a second dispatch of one id has `attempt: 2` and a `retryOf` naming the `.attempt-1.` receipt in both halves, a `focusDigest` in the INTENT half and the MAC verifies. Evidence: `npx vitest run tests/executor-audit-receipts.test.ts tests/unit/executor-audit.vitest.ts` exit 0, `Test Files 2 passed (2)`, `Tests 106 passed (106)`.
- [x] T005 REQ-003: add optional flags `--focus-file`, `--max-dispatch-attempts` and `--max-retries-per-focus` (default 2 each for the two ceilings) to FLAG_NAMES, and apply both ceilings only when `loopType === 'research'`. Count prior attempts for the dispatch id and refuse with `retry_limit_exceeded` before any receipt when `--max-dispatch-attempts` is used up. Store `focusDigest`, the sha256 of the trimmed `--focus-file` text, as a receipt INTENT fact beside `attempt` and `retryOf`. On a retry, scan the `dispatch-*.intent.json` files under {artifact_dir}/dispatch-receipts, current ones and `.attempt-<n>.` archives, count intents whose attempt is above 1 and whose focusDigest matches and refuse past `--max-retries-per-focus`. Never read the `iteration_start` focus or the leaf-written iteration `focus` (`RT/scripts/dispatch-iteration.cjs`). Verify: `npx vitest run tests/unit/dispatch-iteration.vitest.ts` passes the third-attempt refusal and a per-focus refusal whose fixture runs two iterations through the real ledger projection with the same dispatch-focus text, each leaving the receipt directory unchanged. It also passes a case where different focus text is not refused and a case where a review-mode third dispatch is not refused. Evidence: `npx vitest run tests/unit/dispatch-iteration.vitest.ts tests/executor-audit-receipts.test.ts tests/unit/verify-iteration.vitest.ts` exit 0, `Test Files 3 passed (3)`, `Tests 114 passed | 5 skipped (119)`; the four new cases refuse with `retry_limit_exceeded` on exit 75 and leave the receipt directory byte-identical.
- [x] T006 REQ-003: add `maxDispatchAttempts: 2` and `maxRetriesPerFocus: 2` to the config and say in `redispatch_once` that a `retry_limit_exceeded` exit counts as still failing. Have the workflow write {next_focus} verbatim to {artifact_dir}/dispatch-focus.txt with the file-write tool, the same pattern as frontier-focus.txt, and append `--focus-file "{artifact_dir}/dispatch-focus.txt" --max-dispatch-attempts "{config.maxDispatchAttempts}" --max-retries-per-focus "{config.maxRetriesPerFocus}"` to the research `cli_dispatch_args` at deep-research.yaml:1594 (`DL/deep-research/assets/deep-research-config.json`, `WF`). Verify: `rg -n "retry_limit_exceeded" WF` prints the redispatch line and `rg -n "max-dispatch-attempts" WF` prints the args line. Evidence: `rg -n "retry_limit_exceeded" .skilled/commands/deep/assets/deep-research.yaml && rg -n "max-dispatch-attempts" .skilled/commands/deep/assets/deep-research.yaml && node -e "const c=require('./.skilled/skills/system-deep-loop/deep-research/assets/deep-research-config.json');if(c.maxDispatchAttempts!==2||c.maxRetriesPerFocus!==2)process.exit(1);console.log('ok')"` exit 0, printing `1752:            redispatch_once: ...`, the `cli_dispatch_args` line with the three new flags, and `ok`; the config keys read 2 and 2. Also `npx vitest run tests/unit/stop-decision-yaml-contract.vitest.ts tests/unit/executor-branch-contract.vitest.ts tests/unit/workflow-lock-lifetime.vitest.ts tests/unit/operator-text-shell-steps.vitest.ts` exit 0, `Test Files 4 passed (4)`, `Tests 105 passed (105)`, the eleven yaml-reading unit files beside them exit 0 with `Test Files 11 passed (11)`, `Tests 107 passed (107)`, and eight more with `Test Files 8 passed (8)`, `Tests 306 passed (306)`. The compiled contracts are stale for deep/research until T018a regenerates them.
- [x] T007 REQ-001: create `openRunBudget`, `admitIteration` and `settleIteration` over `HierarchicalBudgetAuthority` with the ledger under `{artifact_dir}/cost-budget-ledger/` (`RT/lib/deep-loop/run-cost-budget.ts`). Verify: `npx vitest run tests/unit/run-cost-budget.vitest.ts` passes under-cap, overrun, null-cost, zero-cost and reopen cases, and the 50-iteration case finishes each call under 2 s. It passes a case that admits iteration 1, reopens without a settle, with a fixture .out log showing 0.30 USD, and admits iteration 2: the stale reservation settles at 0.30 and iteration 2 is admitted. The same case with no cost in the log denies iteration 2 with `costUnknown: true`, not budget-exhausted. A reopened admit of iteration 1 is idempotent. An exact-cap case (cap 1.00, settle 1.00) denies the next admit with `maxCostReached`. Evidence: `cd RT && npx vitest run tests/unit/run-cost-budget.vitest.ts tests/hierarchical-budgets tests/unit/hierarchical-budgets-errors.vitest.ts` exit 0, `Test Files 3 passed (3)`, `Tests 39 passed (39)`; the ten cases in `run-cost-budget.vitest.ts` cover under-cap admission, the 1.20 settle refused at the next admit, null and zero cost blocking with `costUnknown`, the exact cap denying with `maxCostReached`, the reopened stale settlement at 0.30 from live and rotated logs, the no-cost reopen denying with `costUnknown`, the idempotent reopened admit and the 50-iteration run under 2 s per call.
- [x] T008 REQ-001: create the `admit` and `settle` CLI, with settle summing the live and rotated `.out` logs of the iteration and treating null or 0 as unknown (`RT/scripts/cost-budget.cjs`). Verify: `npx vitest run tests/unit/run-cost-budget.vitest.ts` passes a CLI case whose second attempt's cost is counted. Evidence: `node --check .skilled/skills/system-deep-loop/runtime/scripts/cost-budget.cjs && cd .skilled/skills/system-deep-loop/runtime && npx vitest run tests/unit/run-cost-budget.vitest.ts` exit 0, `Test Files 1 passed (1)`, `Tests 12 passed (12)`; the two new CLI cases settle one iteration's live 0.40 and rotated 0.20 logs as 0.6 USD with 0.4 remaining, and refuse an unknown flag and a non-numeric cap with exit 2. A CLI call takes 0.2 s to 0.75 s on a settled run, and `npm run typecheck` exits 0.
- [x] T009 REQ-001: append `maxCostReached` to `STOP_REASONS`, extend the `@typedef LoopStopReasonValue` union at lifecycle-taxonomy.cjs:14 with 'maxCostReached' and add `maxCostUsd: null` to the config. Extend the exact list in `lifecycle-taxonomy.vitest.ts` with `maxCostReached`. Add `maxCostReached` to the enum declarations in step_normalize_pause_events and in the stop reason rule of step_hydrate_summary_metrics in both workflow assets, with no other review change, and make the stop reason rule of step_hydrate_summary_metrics in deep-research.yaml keep `maxCostReached from step_check_max_cost` (`RT/lib/deep-loop/lifecycle-taxonomy.cjs`, `RT/tests/unit/lifecycle-taxonomy.vitest.ts`, `DL/deep-research/assets/deep-research-config.json`, `WF`, `.skilled/commands/deep/assets/deep-review.yaml`). Verify: `npx vitest run tests/unit/lifecycle-taxonomy.vitest.ts tests/unit/lifecycle-taxonomy-yaml-parity.vitest.ts tests/unit/stop-policy-yaml-parity.vitest.ts` passes and `rg -n "maxCostReached from step_check_max_cost" WF` prints the rule. Evidence: `cd RT && npx vitest run tests/unit/lifecycle-taxonomy.vitest.ts tests/unit/lifecycle-taxonomy-yaml-parity.vitest.ts tests/unit/stop-policy-yaml-parity.vitest.ts` exit 0, `Test Files 3 passed (3)`, `Tests 11 passed (11)`; `rg -n "maxCostReached from step_check_max_cost" ../../../commands/deep/assets/deep-research.yaml` exit 0, printing `2003:          - reason: "... maxCostReached from step_check_max_cost, or manualStop from an on_C exit."`. `npx vitest run tests/unit/workflow-max-duration.vitest.ts tests/unit/stop-decision-yaml-contract.vitest.ts tests/unit/lineage-timestamp-window.vitest.ts` also exit 0, `Tests 112 passed (112)`.
- [x] T010 REQ-001: add `step_check_max_cost` after `step_check_max_duration`, the settle step after the post-dispatch check and after phase 005's record-iteration-evidence capture step, and the init refusal of `maxCostUsd` with the `native` executor as a named step placed no later than directly after step_create_config (`WF`). Verify: `rg -n "step_check_max_cost|cost-budget.cjs settle|maxCostReached" WF` prints each name. Evidence: `rg -n "step_check_max_cost|cost-budget.cjs settle|maxCostReached" .skilled/commands/deep/assets/deep-research.yaml && cd .skilled/skills/system-deep-loop/runtime && npx vitest run tests/unit/workflow-max-duration.vitest.ts tests/unit/workflow-steps.vitest.ts tests/unit/lifecycle-taxonomy-yaml-parity.vitest.ts` exit 0, `Test Files 3 passed (3)`, `Tests 28 passed (28)`; the rg prints `1077:      step_check_max_cost:` with its `cost-budget.cjs admit` command, `1092: set: { decision: "STOP", reason: "maxCostReached", stopReason: "maxCostReached" }` skipped to `phase_synthesis`, and `1818: ... cost-budget.cjs settle ...` in `step_settle_iteration_cost` after `step_record_iteration_evidence`. The native refusal is `workflow.phase_loop.steps.step_reject_native_max_cost`, placed directly before `step_check_max_cost`, because the executor a run uses reaches the config after the template write: judged here it sees the resolved kind and still fires before the admit opens a ledger, and `step_frontier_seed` keeps its direct-after-config position that `stop-decision-yaml-contract.vitest.ts` pins; that file and eight other yaml-reading suites pass with `Test Files 9 passed (9)`, `Tests 179 passed (179)`. `maxCostReached` joins `state_write_protocol.pinned_bookkeeping.events` because the gateway refuses that event (verified by hand, exit 1); `deep-research-bookkeeping-emission.vitest.ts` passes, `Tests 4 passed (4)`. `step_check_max_cost` also carries `on_failure` and `on_missing_cost_allowed` halts and gates `if_not_denied` on `cost_allowed == true`, so an admit that exits 1 or binds nothing never continues the run uncapped; the dispatch step's `note` records that a null or empty ceiling takes the `dispatch-iteration.cjs` default. Re-verified with `cd .skilled/skills/system-deep-loop/runtime && npx vitest run --no-coverage tests/unit/compile-command-contracts.vitest.ts` exit 0, `Test Files 1 passed (1)`, `Tests 17 passed (17)`, `node .skilled/skills/system-deep-loop/runtime/scripts/check-contract-drift.cjs --command deep/research` printing `[CONTRACT DRIFT] OK commands=1`, and the nine yaml-reading suites above exit 0 with `Test Files 9 passed (9)`, `Tests 187 passed (187)`.
- [x] T011 REQ-002: add `writeInventory(contract, rows, inFlight)` and put `writes` in the `getStatus` return when the stop is not `continue` (`DL/deep-loop/scripts/loop.cjs`). Verify: `node --test DL/deep-loop/scripts/tests/loop.test.cjs` passes new cases for a blocked loop with a started writer, a `done` loop, a `continue` loop with no `writes`, a unit whose verified row was rolled back appears under `writes.completed`, not `writes.uncertain`, and a started isolated unit appears under `writes.uncertain` with its workspace path. Evidence: `node --check .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs && node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/` → `tests 211`, `pass 211`, `fail 0`.
- [x] T012 REQ-002: add `writes: 'json'` to `OPTIONAL_DATA_FIELD_RULES` for `deep_research.synthesis_complete` and `deep_research.synthesis_incomplete` [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-research-ledger-schema/deep-research-ledger-schema.ts:660], never to `DATA_FIELD_RULES`, and make the field optional on both payload types (`RT/lib/deep-research-ledger-schema/deep-research-ledger-schema.ts`, `RT/lib/deep-research-ledger-schema/deep-research-ledger-types.ts`). Verify: `cd RT && npm run typecheck` exits 0. Evidence: `cd .skilled/skills/system-deep-loop/runtime && npm run typecheck` exit 0, no diagnostics; `npx vitest run tests/unit/deep-research-ledger-schema.vitest.ts` exit 0, `Tests 64 passed (64)`; a tsx probe through `deepResearchEventDefinitions()` validates both stems with and without `writes` (`true` each) and still refuses an unrelated extra field (`false`), so `writes` is the only newly accepted field.
- [x] T013 REQ-002: add `dispatchWriteInventory(artifactDir)` and stage `writes` on both research records in `closeOut` (`RT/scripts/synthesis-closeout.cjs`). Verify: `npx vitest run tests/unit/synthesis-closeout-writes.vitest.ts` passes intent-only uncertain, read-only excluded and archived-attempt cases, and the gateway accepts the record. Every research fixture in synthesis-closeout-writes.vitest.ts that expects synthesis_complete writes a research.md holding ## Supported Claims and ## Non-Claims, because phase 006's missing_claim_sections invariant has landed. Verify also: rg -n "research.md'" RT/tests prints only fixtures with both headings or ones expecting synthesis_incomplete. Evidence: `node --check .skilled/skills/system-deep-loop/runtime/scripts/synthesis-closeout.cjs && cd .skilled/skills/system-deep-loop/runtime && npx vitest run tests/unit/synthesis-closeout-writes.vitest.ts tests/unit/synthesis-closeout-counts.vitest.ts tests/unit/synthesis-closeout-latest-record.vitest.ts tests/unit/synthesis-closeout-refinements.vitest.ts tests/unit/synthesis-closeout-run-identity.vitest.ts` exit 0, `Test Files 5 passed (5)`, `Tests 23 passed (23)`; the new file's four cases cover intent-only uncertain, read-only in neither list, archived attempts under a failing and a killed exit, and the incomplete record; the staged record passes `prepareDeepResearchEvent` with and without `writes` and is refused with an undocumented field.
- [x] T014 REQ-004: create `record` and `check` with canonical record digests, a 500-entry bound and the five check results (`RT/scripts/state-log-index.cjs`). Verify: `npx vitest run tests/unit/state-log-index.vitest.ts` passes ok, truncated, edited, reformatted-ok, index_missing and index_unreadable cases. Evidence: `node --check .skilled/skills/system-deep-loop/runtime/scripts/state-log-index.cjs && cd .skilled/skills/system-deep-loop/runtime && npx vitest run tests/unit/state-log-index.vitest.ts` exit 0, `Test Files 1 passed (1)`, `Tests 10 passed (10)`; the six named results plus a no-record run, a failed index write and an unknown-flag exit 2.
- [x] T015 REQ-004: call `record` after the cost settle step, so the order after post_dispatch_validate is the evidence capture, the cost settle, then the index record and `check` in the resume branch of `step_classify_session`, routing `truncated` and `edited` to invalid-state (`WF`). Verify: `rg -n "state-log-index.cjs (record|check)" WF` prints both calls. Evidence: `rg -n "state-log-index.cjs (record|check)" .skilled/commands/deep/assets/deep-research.yaml` exit 0, printing `612:` the `check` inside `step_classify_session.on_resume.check_state_log_index` and `1851:` the `record` in `step_record_state_log_index`, which `phase_loop.steps` orders `step_record_iteration_evidence` then `step_settle_iteration_cost` then `step_record_state_log_index`; `cd RT && npx vitest run tests/unit/workflow-restart-lifecycle.vitest.ts tests/unit/workflow-steps.vitest.ts` exit 0, `Test Files 2 passed (2)`, `Tests 75 passed (75)`.
- [x] T016 [P] Docs for REQ-002: `writes` in the status fields and per stop value (`DL/deep-loop/references/loop-contract.md`, `DL/deep-loop/feature-catalog/runner-commands/stop-values.md`). Verify: `rg -n "writes" DL/deep-loop/references/loop-contract.md` prints the field row. Evidence: `rg -n "writes" .skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md .skilled/skills/system-deep-loop/deep-loop/feature-catalog/runner-commands/stop-values.md` exit 0, 11 lines including the new field paragraph at `loop-contract.md:301` and the per-stop list at `stop-values.md:56-68`; `extract_structure.py` DQI `92` and `89`, `validate_document.py` VALID with 0 issues; `node --test --test-name-pattern "writes|uncertain|rolled back" .skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` `pass 7`, `fail 0`.
- [x] T017 [P] Docs for REQ-001, REQ-003 and REQ-004: the cost stop, both ceilings, the index file and the `writes` field (`DL/deep-research/references/protocol/loop-protocol.md`, `DL/deep-research/references/state/state-format.md`). Verify: `rg -n "maxCostUsd|maxRetriesPerFocus|deep-research-state.index.json" DL/deep-research/references` prints each name. Evidence: `rg -n "maxCostUsd|maxRetriesPerFocus|deep-research-state.index.json" .skilled/skills/system-deep-loop/deep-research/references` exit 0, 7 lines, naming each of the three; `extract_structure.py` DQI `92` and `95`, `validate_document.py` VALID with 0 issues. The contract drift on these two sources clears at T018a, and the documentation drift check names `cost-budget.cjs` until T008 creates it.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T018 Run the loop suite (`DL/deep-loop/scripts/tests/`). Verify: `node --test DL/deep-loop/scripts/tests/` prints `fail 0` and a count above the T002 baseline.
- [x] T018a Regenerate both compiled contracts, because deep-research.yaml, deep-review.yaml, deep-research-config.json and the research state and protocol references are contract sources (.skilled/commands/deep/assets/compiled/). Verify: node RT/scripts/compile-command-contracts.cjs --command deep/research --write and --command deep/review --write each print a path. Evidence: both compile commands exit 0, each printing its compiled path, and the deep-research contract picks up the new `deep-research.yaml` digest while the deep-review contract is byte-identical; `node .skilled/skills/system-deep-loop/runtime/scripts/check-contract-drift.cjs` prints `[CONTRACT DRIFT] OK commands=2` on exit 0, and `npx vitest run tests/unit/check-contract-drift.vitest.ts tests/unit/compile-command-contracts.vitest.ts` exits 0 with `Tests 26 passed (26)`.
- [ ] T019 Run every runtime command in plan §5 and the typecheck (`RT/tests/`). Verify: each exits 0 with no failed test and pass counts at or above T003.
- [ ] T020 Run the contract drift check (`RT/scripts/check-contract-drift.cjs`). Verify: it prints `OK`.
- [ ] T021 Run one live capped research run on `cli-claude-code` with a cap below one iteration's spend (`WF`). Verify: the run stops with `maxCostReached` after one iteration and its synthesis record carries `writes`.
- [ ] T022 Check the code comments added by this phase (`RT`, `DL/deep-loop/scripts`). Verify: after the phase commit, or after `git add -N` on the new files, run `git diff -U0 $PHASE_BASE -- .skilled | rg -n '^\+.*(//|#|/\*|\* ).*(REQ-0|ADR-0|CHK-|AC-0|\bT0[0-9]{2}\b|\bR(17|36|37|38)\b|specs/)'` with PHASE_BASE from T001. It prints nothing.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] Manual verification passed: T021 shows a capped run stopping after one iteration
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Acceptance criteria**: See `acceptance-criteria.md`
- **Decisions**: See `decision-record.md`
<!-- /ANCHOR:cross-refs -->

---

## Verification Checklist

<!-- ANCHOR:protocol -->
## Verification Protocol

| Priority | Handling | Completion Impact |
|----------|----------|-------------------|
| **[P0]** | HARD BLOCKER | Cannot claim done until complete |
| **[P1]** | Required | Must complete OR get user approval |
| **[P2]** | Optional | Can defer with documented reason |

A blocked task gets `[B]` and a one-line reason naming the sibling phase or command that blocks it.
<!-- /ANCHOR:protocol -->

---

<!-- ANCHOR:pre-impl -->
## Pre-Implementation

- [ ] CHK-001 [P0] `rg -n "in_flight|isWorkRow" .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` prints both names, `isWorkRow` from phase 001 and `in_flight` from phase 002, before T011 starts.
- [ ] CHK-002 [P0] T002 and T003 baselines are written down before the first edit.
- [ ] CHK-003 [P1] Phase 009 has not landed on `executor-audit.ts` before T004: `rg -n "envGrant|redactSecrets" .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts` prints nothing.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [ ] CHK-010 [P0] `cd .skilled/skills/system-deep-loop/runtime && npm run typecheck` exits 0.
- [ ] CHK-011 [P0] `node --check` exits 0 for `cost-budget.cjs`, `state-log-index.cjs`, `dispatch-iteration.cjs`, `synthesis-closeout.cjs` and `loop.cjs`.
- [ ] CHK-012 [P1] Each new refusal names its reason code (`retry_limit_exceeded`, `maxCostReached`, `costUnknown`) in its output, checked by the tests in T005, T007 and T008.
- [ ] CHK-013 [P1] Added code comments carry no task, REQ, finding or recommendation ids and no spec paths (T022).
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [ ] CHK-020 [P0] AC-001 is met: a settled overrun and an unknown cost each deny the next admit (T007, T008).
- [ ] CHK-021 [P0] The loop suite and every runtime command in plan §5 exit 0 (T018, T019).
- [ ] CHK-022 [P1] AC-002, AC-003 and AC-004 are met (T011, T013, T005, T014).
- [ ] CHK-023 [P1] Old artifacts still read: a log with no started rows, a receipt with no `attempt`, a ledger with no `writes` and a run with no index each pass their test.
- [ ] CHK-024 [P2] The live capped run in T021 is recorded with its stop reason.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

- [ ] CHK-FIX-001 [P0] Each recommendation has a finding class: R17 `cross-consumer`, R36 `cross-consumer`, R37 `instance-only`, R38 `instance-only`.
- [ ] CHK-FIX-002 [P0] Same-class producers are listed: `rg -n "providerCostUsd|sumProviderCostFromLog" .skilled/skills/system-deep-loop/runtime/scripts` before T008.
- [ ] CHK-FIX-003 [P0] Consumers of `STOP_REASONS`, the synthesis stems and `buildReceiptFacts` are listed by `rg` before T009, T012 and T004.
- [ ] CHK-FIX-004 [P0] The index check has adversarial cases: a removed tail run, an edited record, a reordered key set and an unreadable file (T014).
- [ ] CHK-FIX-005 [P1] The ceiling matrix is listed before completion: first dispatch, retry under both ceilings, retry at the iteration ceiling, retry at the focus ceiling, a retry on a different focus and a review-mode third dispatch.
- [ ] CHK-FIX-006 [P1] Tests that read `process.env` for the receipt secret set and restore it per case.
- [ ] CHK-FIX-007 [P1] Evidence names the commit SHA of this phase.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [ ] CHK-030 [P0] The cost ledger, the index and the new receipt facts carry no credential or environment value, and `focusDigest` holds a digest, never the focus text (`rg -n "env" .skilled/skills/system-deep-loop/runtime/scripts/cost-budget.cjs` shows reads of no secret).
- [ ] CHK-031 [P0] `cost-budget.cjs` and `state-log-index.cjs` refuse an unknown flag and a non-numeric cap with exit 2.
- [ ] CHK-032 [P1] The cost ledger is written only under the artifact directory the workflow passes.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [ ] CHK-040 [P1] `spec.md`, `plan.md` and `tasks.md` name the same flags, fields and reason codes.
- [ ] CHK-041 [P1] New code comments state why the cap counts zero cost as unknown and why the index never rebuilds state.
- [ ] CHK-042 [P2] The loop contract and the research references describe the new fields (T016, T017).
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [ ] CHK-050 [P1] Test fixtures live in temporary directories the tests create and remove.
- [ ] CHK-051 [P1] `scratch/` in this packet is empty before completion.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 12 | 0/12 |
| P1 Items | 13 | 0/13 |
| P2 Items | 2 | 0/2 |

**Verification Date**: 2026-12-13
<!-- /ANCHOR:summary -->

---
