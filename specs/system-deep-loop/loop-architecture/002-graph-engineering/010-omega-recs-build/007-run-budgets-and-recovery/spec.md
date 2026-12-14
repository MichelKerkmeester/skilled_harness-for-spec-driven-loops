---
title: "Feature Specification: Phase 7: run-budgets-and-recovery"
description: "Single-executor research has no money cap and the budget library that could hold one has no caller. A stopped loop or research run does not say which writes finished and which are uncertain, a redispatch leaves no retry lineage and a resumed research run cannot tell a truncated or edited state log."
trigger_phrases:
  - "run budgets and recovery"
  - "phase 7 run budgets and recovery"
  - "max cost usd research"
  - "write inventory on stop"
  - "retry lineage redispatch"
  - "state log digest index"
importance_tier: "important"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 7: run-budgets-and-recovery

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P2 |
| **Status** | Complete |
| **Created** | 2026-12-13 |
| **Branch** | `worktrees/726-omega-recs-build` |
| **Parent Spec** | ../spec.md |
| **Phase** | 7 of 12 |
| **Predecessor** | 006-research-synthesis-honesty |
| **Successor** | 008-fanout-merge-and-pool |
| **Handoff Criteria** | The four requirements meet their acceptance criteria, the deep-loop node suite and the named runtime vitest files pass with no failures and strict validation prints `RESULT: PASSED` |

**Deferred at closeout:** every automated check passes and all four acceptance criteria are Met. The one deferred P2 check is T021, the paid live capped research run on `cli-claude-code`, which a dispatched closeout worker cannot approve the spend for; the same stop is proven by the documented DR-079 probe. See `tasks.md` T021 and CHK-024.
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 7** of the omega recommendations build under `010-omega-recs-build`. The numbering is the parent's map, not the build order. In the build order this phase is the third and last of the `loop.cjs` phases: it runs after 002-loop-runner-record-rows and 003-loop-scorer-isolation, one after another, because all three edit `deep-loop/scripts/loop.cjs`.

**Scope Boundary**: The four omega study recommendations R17, R36, R37 and R38 for cross-mode run state. They bound what a single-executor research run may spend, say which writes a stopped run left uncertain, record the lineage of a redispatched iteration and let a resumed research run detect a damaged state log. No fan-out change, no review-mode behavior change and no new executor come in this packet. The only review-side edit is adding `maxCostReached` to the two stop reason enum lists in `deep-review.yaml`, which the shared enum parity test requires.

**Dependencies**:
- Phase 001 adds the base `isWorkRow` allowlist to `loop.cjs`. Phase 002 extends it and adds the `started` row kind and the `in_flight` status list. R36 reads `isWorkRow` and `in_flight` and must land after 002.
- Phase 003 edits `loop.cjs` before this phase in the build order, so the R36 edit rebases on it.
- The omega study research at `specs/system-deep-loop/loop-architecture/002-graph-engineering/009-omega-study/research/research.md`, rows R17, R36, R37 and R38 of §11.

**Deliverables**:
- An optional `maxCostUsd` for single-executor research, enforced at each iteration boundary through the existing `hierarchical-budgets` library, with unknown cost kept unknown.
- A `writes` inventory of completed and uncertain writes on loop stop status and on the research synthesis stop records.
- An attempt number and `retryOf` on every single-executor dispatch receipt, with a mechanical per-iteration ceiling and a per-focus ceiling.
- An advisory per-iteration digest index beside the research state log that resume checks.

**Later change**: the cost cap was later removed by phase 014 (`014-remove-cost-tracking`) after the operator decided no dollar cap is needed. The optional `maxCostUsd` config key, the `cost-budget.cjs` admit and settle steps and the `maxCostReached` stop reason are gone, so a config that still carries the key runs uncapped; the digest index and retry lineage stay. This packet remains Complete and no task changes state.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
A single-executor research run is bounded only by `maxIterations` and `maxDurationMinutes` [SOURCE: .skilled/skills/system-deep-loop/deep-research/assets/deep-research-config.json:3] [SOURCE: .skilled/skills/system-deep-loop/deep-research/assets/deep-research-config.json:18], and only the Claude branch writes a per-iteration cost file, which a redispatch overwrites [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/dispatch-iteration.cjs:469] [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/dispatch-iteration.cjs:485-492]. The budget library that "Reserves, settles and replays token, cost, iteration and wall-time budgets" has no script or command caller [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/hierarchical-budgets/README.md:3]. When a run stops, `getStatus` reports a stop and a reason but no list of writes [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:1048-1059], and the research closeout stages a stop record with no write fields [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/synthesis-closeout.cjs:559-565]. A redispatch reuses the same dispatch id [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/dispatch-iteration.cjs:280] and its one-shot bound is prose the agent follows [SOURCE: .skilled/commands/deep/assets/deep-research.yaml:1734]. Resume classifies from the state log before any append [SOURCE: .skilled/commands/deep/assets/deep-research.yaml:590-603], and nothing compares that log with what earlier iterations wrote.

### Purpose
An overnight research run cannot overrun a money cap by more than one iteration, a stop names its uncertain writes, a retry is auditable and bounded in code and a resumed run notices a truncated or edited log.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/
ℹ tests 113
ℹ pass 113
ℹ fail 0

$ grep -rln "hierarchical-budgets" .skilled/skills/system-deep-loop/runtime/scripts .skilled/skills/system-deep-loop/deep-research .skilled/skills/system-deep-loop/deep-loop .skilled/commands/deep; echo "exit=$?"
exit=1

$ grep -c "maxCostUsd" .skilled/skills/system-deep-loop/deep-research/assets/deep-research-config.json
0
```

The suite count of 113 in this packet comes from that block, run at HEAD `a6bb5252db2`. No runtime script, mode folder or command names the budget library, and the research config has no cost field.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add an optional `maxCostUsd` to the research config and check it before each dispatch through `HierarchicalBudgetAuthority`, counting a null or zero provider cost as unknown, which blocks the next dispatch.
- Report a `writes` inventory with `completed` and `uncertain` lists on `loop.cjs` status when the stop is not `continue`, and on the research `synthesis_complete` and `synthesis_incomplete` records.
- Record `attempt` and `retryOf` in both halves of each dispatch receipt and a `focusDigest` in the INTENT half, and refuse a research dispatch past the per-iteration ceiling or the per-focus retry ceiling before any receipt is written. Review dispatch is never refused by either ceiling.
- Write an advisory digest entry per completed research iteration beside the state log and check it when resume classifies the session.
- Update the docs that describe each behavior: the loop contract, the loop feature catalog, the research state and protocol references and the command workflow asset.

### Out of Scope
- A money cap for fan-out runs - fan-out already enforces cost units and token caps before spawn (research.md §10).
- A money cap or write inventory for `/deep:review` - the study rows name single-executor research only.
- Per-file write tracking inside an executor - no executor reports its write calls, so the inventory stays per dispatch and per unit (ADR-004).
- Changes to the research ledger hash chain - R38 detects damage to the projection and never rebuilds state from its own index.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| .skilled/skills/system-deep-loop/deep-research/assets/deep-research-config.json | Modify | Add `maxCostUsd`, `maxDispatchAttempts` and `maxRetriesPerFocus` |
| .skilled/skills/system-deep-loop/runtime/lib/deep-loop/run-cost-budget.ts | Create | Wrap the budget authority for one research run: open the ledger, admit an iteration, settle its cost |
| .skilled/skills/system-deep-loop/runtime/scripts/cost-budget.cjs | Create | CLI with `admit` and `settle` that the workflow calls |
| .skilled/skills/system-deep-loop/runtime/lib/deep-loop/lifecycle-taxonomy.cjs | Modify | Append `maxCostReached` to `STOP_REASONS` and to the `LoopStopReasonValue` typedef |
| .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs | Modify | `writeInventory` and the `writes` status field |
| .skilled/skills/system-deep-loop/runtime/scripts/synthesis-closeout.cjs | Modify | `dispatchWriteInventory` from the dispatch receipts, staged on both research stop records |
| .skilled/skills/system-deep-loop/runtime/lib/deep-research-ledger-schema/deep-research-ledger-schema.ts | Modify | Optional `writes` json field on the two synthesis stems |
| .skilled/skills/system-deep-loop/runtime/lib/deep-research-ledger-schema/deep-research-ledger-types.ts | Modify | `writes` on the two synthesis payload types |
| .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts | Modify | `attempt` and `retryOf` in the receipt facts and an optional `focusDigest` in the INTENT facts |
| .skilled/skills/system-deep-loop/runtime/scripts/dispatch-iteration.cjs | Modify | Optional `--focus-file`, `--max-dispatch-attempts` and `--max-retries-per-focus` flags, and the research-only attempt ceiling and per-focus retry ceiling before any receipt |
| .skilled/skills/system-deep-loop/runtime/scripts/state-log-index.cjs | Create | `record` and `check` for the advisory digest index |
| .skilled/commands/deep/assets/deep-research.yaml | Modify | Cost check and settle steps, `maxCostReached` in both stop reason enum lists and in the synthesis stop reason rule, the `dispatch-focus.txt` write and the three new dispatch flags, refusal handling in the redispatch rule, index record and resume check |
| .skilled/commands/deep/assets/deep-review.yaml | Modify | Add `maxCostReached` to the two stop reason enum lists only, so enum parity holds. No review behavior changes |
| .skilled/commands/deep/assets/compiled/deep-research.contract.markdown | Modify | Regenerated by compile-command-contracts.cjs --command deep/research --write |
| .skilled/commands/deep/assets/compiled/deep-review.contract.markdown | Modify | Regenerated by compile-command-contracts.cjs --command deep/review --write |
| .skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs | Modify | Cover the `writes` field |
| .skilled/skills/system-deep-loop/runtime/tests/unit/run-cost-budget.vitest.ts | Create | Cover admit, settle, overrun and unknown cost |
| .skilled/skills/system-deep-loop/runtime/tests/unit/synthesis-closeout-writes.vitest.ts | Create | Cover the receipt inventory |
| .skilled/skills/system-deep-loop/runtime/tests/unit/dispatch-iteration.vitest.ts | Modify | Cover both ceilings, a different focus and a review-mode third dispatch |
| .skilled/skills/system-deep-loop/runtime/tests/unit/lifecycle-taxonomy.vitest.ts | Modify | Expect `maxCostReached` at the end of the exact stop reason list |
| .skilled/skills/system-deep-loop/runtime/tests/executor-audit-receipts.test.ts | Modify | Cover `attempt` and `retryOf` with a valid MAC |
| .skilled/skills/system-deep-loop/runtime/tests/unit/state-log-index.vitest.ts | Create | Cover each check result |
| .skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md | Modify | Document the `writes` status field |
| .skilled/skills/system-deep-loop/deep-loop/feature-catalog/runner-commands/stop-values.md | Modify | Document what each stop reports about writes |
| .skilled/skills/system-deep-loop/deep-research/references/state/state-format.md | Modify | Document the index file and the `writes` field |
| .skilled/skills/system-deep-loop/deep-research/references/protocol/loop-protocol.md | Modify | Document the cost stop and the retry ceilings |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | R17. With `maxCostUsd` set in the research config, `cost-budget.cjs admit` refuses the next dispatch once the settled provider cost reaches the cap, and the workflow stops with `maxCostReached` and still synthesizes. A provider cost that is null or exactly 0 settles as unknown and blocks the next admit with `costUnknown: true`, never as zero spend. With `maxCostUsd` null, no cost step runs and the run behaves as today. A config that sets `maxCostUsd` with the `native` executor is refused at init with a message that names the field. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-002 | R36. `loop.cjs status` adds `writes: { completed, uncertain }` when the stop is not `continue`. `completed` lists mutating units whose latest work row is verified or failed. A mutating unit whose latest row, read the way phase 002's latest-row readers read it, is a `rollback` row is listed under `completed`, because a rollback withdraws the verdict and leaves the files in place. `uncertain` lists mutating units in 002's `in_flight` list, plus mutating units with a baseline row and no later work row. An entry for a unit whose latest `started` row carries `workspace.path` (phase 003 isolation) also names that path, because its uncertain writes sit in the copy, not in the live tree. The research synthesis records carry the same shape, built from the dispatch receipts: an intent with a completion that exited 0 is completed, and an intent with no completion or with a signal or non-zero exit under a write-capable sandbox is uncertain. |
| REQ-003 | R37. Every single-executor dispatch receipt carries `attempt` (1 for the first dispatch) and `retryOf` (the archived receipt of the attempt before it, or null) in both its INTENT and COMPLETION facts. A research dispatch also carries `focusDigest`, the sha256 of the trimmed text of the `--focus-file` the workflow wrote, in its INTENT facts. For `--loop-type research` only, `dispatch-iteration.cjs` refuses a dispatch with reason `retry_limit_exceeded` before writing any receipt when the iteration already used `--max-dispatch-attempts` (from `maxDispatchAttempts`, default 2, today's one redispatch), or when the dispatch is a retry and earlier intents with `attempt` above 1 and the same `focusDigest` already used `--max-retries-per-focus` (from `maxRetriesPerFocus`, default 2). The focus is never read from the `iteration_start` row or the leaf-written iteration `focus`. |
| REQ-004 | R38. After an iteration passes the post-dispatch check, `state-log-index.cjs record` appends `{ run, recordDigest, lineCount }` to `deep-research-state.index.json` beside the state log. On resume, `state-log-index.cjs check` reports `ok`, `truncated`, `edited`, `index_missing` or `index_unreadable` with the first diverging run. `truncated` or `edited` classifies the session as invalid-state. A missing or unreadable index prints a note and resume continues. The index is never read to rebuild state. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: In `run-cost-budget.vitest.ts`, a run with a cap of 1.00 USD whose first iteration settles 1.20 USD is refused at the second admit, and a settle of null or 0 blocks the next admit.
- **SC-002**: In `loop.test.cjs`, a stopped loop with a started and unrecorded writer lists that unit under `writes.uncertain`, and a `done` loop lists every mutating unit under `writes.completed`.
- **SC-003**: In `dispatch-iteration.vitest.ts`, a third dispatch of one iteration exits with `retry_limit_exceeded` and leaves no new receipt file.
- **SC-004**: In `state-log-index.vitest.ts`, removing the last iteration row from a state log turns `check` from `ok` into `truncated` naming that run.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | Phase 001 `isWorkRow` and phase 002 `started` rows, `in_flight` and the `isWorkRow` extension in `loop.cjs` | REQ-002 loses its precise uncertain signal | Build after 002. The baseline fallback keeps the inventory conservative for logs with no started rows |
| Dependency | Phase 003 edits `loop.cjs` first in the build order | Merge conflict on `getStatus` | Rebase on 003 before T010 and rerun the full node suite |
| Dependency | Phase 006 R31 edits `synthesis-closeout.cjs` | Merge conflict in `closeOut` | Add the inventory as one helper and one field per staged record Phase 006 lands first, so the inventory is added after its heading check in closeOut and the new fixtures carry both claim headings |
| Dependency | Phase 009 R42 and R43 edit `buildReceiptFacts` | Conflicting receipt fact edits | This phase lands first on `executor-audit.ts` and `dispatch-iteration.cjs`. 009 rebases its `redactSecrets` pass, `envGrant` and two flags onto it, so redaction stays the last step before signing and covers `attempt`, `retryOf` and `focusDigest` |
| Risk | Executors that report no cost or 0 stop a capped run after one iteration | Med | Refuse the cap at init for `native` and state the rule in the protocol doc (ADR-001) |
| Risk | The budget ledger adds disk writes per iteration | Low | One ledger per run under the artifact directory. Measured in T007 before claiming cost |
| Risk | The index becomes a second source of truth | Med | `check` only reports. Nothing rebuilds from the index (ADR-006) |
| Risk | The runtime folder in the worktree has no `node_modules` | Med | T001 checks node_modules and runs npm ci in `.skilled/skills/system-deep-loop/runtime` only as a fallback |
<!-- /ANCHOR:risks -->

---


---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS
<!-- /ANCHOR:nfr -->

### Performance
- **NFR-P01**: `cost-budget.cjs admit` and `settle` each finish in under 2 s on a run with 50 settled iterations, measured in T007.
- **NFR-P02**: `state-log-index.cjs check` reads the state log once and finishes in under 1 s for 500 iterations.

### Security
- **NFR-S01**: The cost ledger and the index live under the run's artifact directory and read no credential.
- **NFR-S02**: Receipt facts gain only `attempt`, `retryOf` and the INTENT-side `focusDigest`, a sha256 digest, so no new prompt, focus or environment text enters a receipt.

### Reliability
- **NFR-R01**: A failed index write never fails an iteration, and a failed cost settle stops the run with `costUnknown: true` instead of counting zero.
- **NFR-R02**: Logs, ledgers and receipts written before this phase read exactly as today: every new field is optional.

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: a research run with `maxCostUsd` null runs no cost step, a loop with no mutating item reports `writes` with two empty lists and a state log with no iteration row checks `ok`.
- Maximum input: the index keeps the newest 500 entries, and `check` compares only runs still indexed.
- Failure path: a provider stream with no cost settles as unknown and the next admit is denied, and a corrupt index file prints `index_unreadable` and resume continues.
- Changed cap: a `maxCostUsd` edited after the first admit is refused with a message to restart the run, because the ledger root scope holds the first value.
- Redispatch cost: settle sums the live and rotated `.out` logs of the iteration, so the cost of an earlier attempt is counted.
- Interrupted iteration: a run that stops between admit and settle leaves an open reservation. On reopen, `openRunBudget` settles it from that iteration's `.out` logs, or with a null receipt when they show no cost, before the next admit.
- Exact cap: a settle that lands exactly on the cap leaves 0 remaining, and the next admit is denied with `maxCostReached`.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 16/25 | Three new scripts or modules, eight modified code files, one workflow asset, four docs |
| Risk | 12/25 | A ledger schema field, a stop reason and receipt facts are shared contracts. All additions are optional |
| Research | 8/20 | The study cites both sides and this packet re-checked each line at HEAD |
| **Total** | **36/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- Should `maxCostUsd` also apply to `/deep:review`? Decision: not in this packet. The helper is mode-neutral so a later phase can wire it.
- Should a capped run on an executor that never reports cost be refused at init or after the first iteration? Decision: at init for `native`, after the first unknown settle for any other executor (ADR-001).
<!-- /ANCHOR:questions -->

---
