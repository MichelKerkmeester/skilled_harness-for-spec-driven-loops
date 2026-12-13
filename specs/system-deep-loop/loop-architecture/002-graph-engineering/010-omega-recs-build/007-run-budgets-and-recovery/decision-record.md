---
title: "Decision Record: Phase 7: run-budgets-and-recovery"
description: "Design choices for the research money cap, write inventories on stop, retry lineage and the state log digest index."
trigger_phrases:
  - "run budgets and recovery decision record"
  - "unknown cost policy"
  - "retry lineage decision"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/007-run-budgets-and-recovery"
    last_updated_at: "2026-12-13T07:40:00Z"
    last_updated_by: "spec-writer"
    recent_action: "Recorded six proposed design decisions"
    next_safe_action: "Confirm or amend the proposed decisions before the build"
    blockers: []
    key_files:
      - "spec.md"
      - "plan.md"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-007-run-budgets-and-recovery"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: decision-record | v2.2 -->
# Decision Record: Phase 7: run-budgets-and-recovery

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:adr-001 -->
## ADR-001: Unknown provider cost blocks the next dispatch

### Metadata

| Field | Value |
|-------|-------|
| **Status** | Proposed |
| **Date** | 2026-12-13 |
| **Deciders** | Operator, on review of this plan |

---

<!-- ANCHOR:adr-001-context -->
### Context

R17 adds a money cap to single-executor research. Only the Claude branch writes a cost file today, and it records null when the stream reports no cost [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/dispatch-iteration.cjs:485-492]. `sumProviderCostFromLog` returns 0 when a transport emits zero step costs [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/fanout-salvage.cjs:101-128], and in the omega study one lineage's transport reported 0 USD for real spend (research.md §12, question 3). A cap that reads unknown as zero would let an overnight run spend without limit.

### Constraints

- The budget library settles a null receipt as `unknown_usage` and blocks the scope [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/hierarchical-budgets/budget-authority.ts:1037].
- The `native` executor runs inside the orchestrator and has no stream to read.
<!-- /ANCHOR:adr-001-context -->

---

<!-- ANCHOR:adr-001-decision -->
### Decision

**We chose**: Treat a null or exactly 0 provider cost as unknown, block the next admit with `costUnknown: true` and refuse `maxCostUsd` at init when the executor is `native`.

**How it works**: `cost-budget.cjs settle` passes a null receipt for unknown cost, so the library's own anomaly path blocks the scope. The workflow stops with `maxCostReached` and prints `costUnknown: true` in its bookkeeping row. Init refuses the field with `native` because no iteration could ever settle.
<!-- /ANCHOR:adr-001-decision -->

---

<!-- ANCHOR:adr-001-alternatives -->
### Alternatives Considered

| Option | Pros | Cons | Score |
|--------|------|------|-------|
| **Refuse at init for native, block at runtime on unknown** | Never counts unknown as zero. Reuses the library's anomaly rule | A capped run on a transport that reports 0 stops after one iteration | 9/10 |
| Warn and keep counting known spend only | Runs keep going | The cap no longer bounds spend, which is the reason for R17 | 3/10 |
| Ignore unknown cost | Simplest | Same as counting it as zero | 1/10 |

**Why this one**: The study's benefit is a bound on spend, and only the blocking option keeps that bound when cost is not reported.
<!-- /ANCHOR:adr-001-alternatives -->

---

<!-- ANCHOR:adr-001-consequences -->
### Consequences

**What improves**:
- A cap set on a run means the run cannot pass it by more than one iteration.
- An operator sees `costUnknown` instead of a silent zero.

**What it costs**:
- A run on an executor that reports 0 stops early. Mitigation: the protocol doc names which executors report cost.

**Risks**:

| Risk | Impact | Mitigation |
|------|--------|------------|
| A provider that reports real zero cost for a cached call stops the run | L | The stop names `costUnknown` and the operator can unset the cap |
<!-- /ANCHOR:adr-001-consequences -->

---

<!-- ANCHOR:adr-001-five-checks -->
### Five Checks Evaluation

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | **Necessary?** | PASS | The phase note requires unknown cost never to count as zero |
| 2 | **Beyond Local Maxima?** | PASS | Three policies compared above |
| 3 | **Sufficient?** | PASS | Uses the library's existing null-receipt path |
| 4 | **Fits Goal?** | PASS | R17 is in this phase |
| 5 | **Open Horizons?** | PASS | A later cost-reporting executor needs no change |

**Checks Summary**: 5/5 PASS
<!-- /ANCHOR:adr-001-five-checks -->

---

<!-- ANCHOR:adr-001-impl -->
### Implementation

**What changes**:
- `cost-budget.cjs settle` maps null and 0 to a null receipt.
- `deep-research.yaml` refuses `maxCostUsd` with `native` at init.

**How to roll back**: Revert the phase commit. Runs with `maxCostUsd: null` never reached this path.
<!-- /ANCHOR:adr-001-impl -->
<!-- /ANCHOR:adr-001 -->

---

<!-- ANCHOR:adr-002 -->
## ADR-002: Wire the full budget authority and reserve the whole remaining cost

### Metadata

| Field | Value |
|-------|-------|
| **Status** | Proposed |
| **Date** | 2026-12-13 |
| **Deciders** | Operator, on review of this plan |

---

<!-- ANCHOR:adr-002-context -->
### Context

The phase note says R17 uses the existing `hierarchical-budgets` library, which has no script or command caller [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/hierarchical-budgets/README.md:3]. The authority needs a ledger, a gateway, an event registry and a policy [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/hierarchical-budgets/budget-authority.ts:149-158]. A settle whose usage exceeds the reservation becomes an anomaly that blocks the scope [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/hierarchical-budgets/budget-authority.ts:1063-1064].

### Constraints

- The study's benefit is overrun by at most one iteration, not a per-call estimate.
- All four budget dimensions are required in every vector [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/hierarchical-budgets/budget-types.ts:252-262].
<!-- /ANCHOR:adr-002-context -->

---

<!-- ANCHOR:adr-002-decision -->
### Decision

**We chose**: Wrap `HierarchicalBudgetAuthority` in `run-cost-budget.ts` with its own ledger under the artifact directory, reserve the whole remaining cost on each admit and settle any reservation left open by an interrupted iteration before the next admit.

**How it works**: `admitIteration` reserves the remaining cost, so any iteration may run while money remains. The first settle above that reservation records an anomaly, and the next admit is denied. When the remaining cost is 0, `admitIteration` denies with `maxCostReached` before calling `admit`, because an estimate of 0 always fits. The requestId and reservationId are `admit-g{generation}-i{iteration}`, so a resumed admit of the same iteration returns the existing reservation. A run that stops between admit and settle leaves an open reservation that holds all the remaining money. Before admitting a new iteration, `openRunBudget` settles that reservation through the normal settle path from the earlier iteration's live and rotated `.out` logs, and with a null receipt only when the sum is null or 0, so a resumed run is never denied as budget-exhausted by its own stale reservation. `run-cost-budget.ts` injects a wall-clock-based `monotonicNow`, because `performance.now()` restarts in every CLI process. Tokens, iterations and wall time get non-binding limits so the existing caps keep bounding them.
<!-- /ANCHOR:adr-002-decision -->

---

<!-- ANCHOR:adr-002-alternatives -->
### Alternatives Considered

| Option | Pros | Cons | Score |
|--------|------|------|-------|
| **Full authority with whole-remaining reservation** | Uses the dark library as the phase note asks. Replayable ledger. Overrun bounded to one iteration | About 50 lines of wiring and a second ledger per run | 8/10 |
| Full authority with a last-iteration estimate | Closer to omega's pre-call estimate | A normal iteration slightly above the last one blocks the run | 5/10 |
| A plain JSON counter in the config | Tiny | Duplicates a library that exists and has no replay | 3/10 |

**Why this one**: It meets the stated bound with the library's own rules and gives the library its first real caller.
<!-- /ANCHOR:adr-002-alternatives -->

---

<!-- ANCHOR:adr-002-consequences -->
### Consequences

**What improves**:
- The budget library gets a live caller and its tests gain a consumer.
- Spend is replayable from the ledger after a crash.

**What it costs**:
- One more ledger directory per capped run. Mitigation: created only when `maxCostUsd` is set.

**Risks**:

| Risk | Impact | Mitigation |
|------|--------|------------|
| Ledger fsync cost per iteration | L | T007 measures admit and settle under 2 s |
| A crash between admit and settle holds the whole remaining cost | M | `openRunBudget` settles the stale reservation before the next admit, tested in T007 |
<!-- /ANCHOR:adr-002-consequences -->

---

<!-- ANCHOR:adr-002-five-checks -->
### Five Checks Evaluation

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | **Necessary?** | PASS | The cap needs a ledger that survives resume |
| 2 | **Beyond Local Maxima?** | PASS | Three wirings compared |
| 3 | **Sufficient?** | PASS | No new library, only an adapter |
| 4 | **Fits Goal?** | PASS | R17 deliverable |
| 5 | **Open Horizons?** | PASS | Review mode can reuse the adapter later |

**Checks Summary**: 5/5 PASS
<!-- /ANCHOR:adr-002-five-checks -->

---

<!-- ANCHOR:adr-002-impl -->
### Implementation

**What changes**:
- New `run-cost-budget.ts` and `cost-budget.cjs`.
- New `step_check_max_cost` and settle step in the workflow.

**How to roll back**: Revert the phase commit and delete any `cost-budget-ledger/` folder a run created.
<!-- /ANCHOR:adr-002-impl -->
<!-- /ANCHOR:adr-002 -->

---

<!-- ANCHOR:adr-003 -->
## ADR-003: Loop write inventory is a computed status field

### Metadata

| Field | Value |
|-------|-------|
| **Status** | Proposed |
| **Date** | 2026-12-13 |
| **Deciders** | Operator, on review of this plan |

---

<!-- ANCHOR:adr-003-context -->
### Context

`loop.cjs` has no stop row. `getStatus` computes the stop each time [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:960]. The runner already treats a ready unrecorded writer as dispatched [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:1238-1241]. Phase 001 adds the base `isWorkRow` allowlist that excludes any new row kind by default, and phase 002 extends it and adds `started` rows and `in_flight`.

### Constraints

- The loop log is append-only and `record` is refused at a terminal stop [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:1243-1245].
- Executors do not report which files a unit wrote.
<!-- /ANCHOR:adr-003-context -->

---

<!-- ANCHOR:adr-003-decision -->
### Decision

**We chose**: Compute `writes` in `getStatus` from existing rows and print it whenever the stop is not `continue`.

**How it works**: `completed` lists mutating units whose latest work row is verified or failed. A unit whose latest row is a rollback row counts as completed, because its files stayed in place. `uncertain` lists units in `in_flight` plus units with a baseline row and no later work row. No row is appended.
<!-- /ANCHOR:adr-003-decision -->

---

<!-- ANCHOR:adr-003-alternatives -->
### Alternatives Considered

| Option | Pros | Cons | Score |
|--------|------|------|-------|
| **Computed field in status** | No new row kind, always current, old logs work | Not stored, so a reader must run `status` | 8/10 |
| Append a `stop` row with the inventory | A durable record | A second truth that can disagree with later rows, and `record` is refused at stop | 4/10 |
| Per-file inventory from git | Finer detail | Cannot tell this unit's writes from another's | 3/10 |

**Why this one**: The state is already derivable from rows, so storing it again adds a way to disagree with nothing gained.
<!-- /ANCHOR:adr-003-alternatives -->

---

<!-- ANCHOR:adr-003-consequences -->
### Consequences

**What improves**:
- An operator sees which writer to inspect before retrying.
- Old logs report an inventory with no migration.

**What it costs**:
- A unit with only a baseline row may be listed uncertain before it ran. Mitigation: started rows from 002 make the list precise.

**Risks**:

| Risk | Impact | Mitigation |
|------|--------|------------|
| 002 lands without `in_flight` | M | Fall back to baseline rows, which T011 tests |
<!-- /ANCHOR:adr-003-consequences -->

---

<!-- ANCHOR:adr-003-five-checks -->
### Five Checks Evaluation

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | **Necessary?** | PASS | No blind retry after a stop is the study's benefit |
| 2 | **Beyond Local Maxima?** | PASS | Three placements compared |
| 3 | **Sufficient?** | PASS | One helper, one field |
| 4 | **Fits Goal?** | PASS | R36 deliverable |
| 5 | **Open Horizons?** | PASS | New kinds from later phases stay excluded by `isWorkRow` |

**Checks Summary**: 5/5 PASS
<!-- /ANCHOR:adr-003-five-checks -->

---

<!-- ANCHOR:adr-003-impl -->
### Implementation

**What changes**:
- `writeInventory` and the `writes` field in `loop.cjs`.

**How to roll back**: Revert the `loop.cjs` change. No row was written, so logs are untouched.
<!-- /ANCHOR:adr-003-impl -->
<!-- /ANCHOR:adr-003 -->

---

<!-- ANCHOR:adr-004 -->
## ADR-004: Research write inventory per dispatch, carried on the ledger stop record

### Metadata

| Field | Value |
|-------|-------|
| **Status** | Proposed |
| **Date** | 2026-12-13 |
| **Deciders** | Operator, on review of this plan |

---

<!-- ANCHOR:adr-004-context -->
### Context

The research stop records are ledger events with fixed field rules [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-research-ledger-schema/deep-research-ledger-schema.ts:503-527], and a field old ledgers lack must go in the optional map [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-research-ledger-schema/deep-research-ledger-schema.ts:660]. A row written beside the state log is dropped at the next projection refresh [SOURCE: .skilled/commands/deep/assets/deep-research.yaml:204-207]. Dispatch receipts already record intent before spawn and completion after it, with prior attempts archived [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts:864-890].

### Constraints

- Executors do not expose which tool calls write, the risk the study names for R36.
- Old ledgers without the field must still replay.
<!-- /ANCHOR:adr-004-context -->

---

<!-- ANCHOR:adr-004-decision -->
### Decision

**We chose**: Build the inventory per dispatch from receipts and add an optional `writes` json field to both research synthesis stems through `OPTIONAL_DATA_FIELD_RULES`, never `DATA_FIELD_RULES`.

**How it works**: `dispatchWriteInventory` pairs intent and completion files. A dispatch under a read-only sandbox is left out. The closeout stages `writes` on whichever record it emits.
<!-- /ANCHOR:adr-004-decision -->

---

<!-- ANCHOR:adr-004-alternatives -->
### Alternatives Considered

| Option | Pros | Cons | Score |
|--------|------|------|-------|
| **Receipts, optional ledger field** | Uses records that exist. One schema line per stem. Durable with the stop | Per dispatch, not per file | 8/10 |
| Sidecar `write-inventory.json` | No schema change | Outside the ledger, so not replayed or authorized | 5/10 |
| Per-file list from write containment | Finer | Containment reports only out-of-scope paths | 3/10 |

**Why this one**: The stop record is where the study puts the inventory and the receipts already hold the facts.
<!-- /ANCHOR:adr-004-alternatives -->

---

<!-- ANCHOR:adr-004-consequences -->
### Consequences

**What improves**:
- A resumed or retried research run can see which dispatch never completed.

**What it costs**:
- A schema change on two stems. Mitigation: the field is optional and tested with and without it.

**Risks**:

| Risk | Impact | Mitigation |
|------|--------|------------|
| Phase 006 edits `closeOut` at the same time | L | One helper and one field per record keep the merge small |
<!-- /ANCHOR:adr-004-consequences -->

---

<!-- ANCHOR:adr-004-five-checks -->
### Five Checks Evaluation

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | **Necessary?** | PASS | The study names research stop records |
| 2 | **Beyond Local Maxima?** | PASS | Three sources compared |
| 3 | **Sufficient?** | PASS | Reuses receipts |
| 4 | **Fits Goal?** | PASS | R36 deliverable |
| 5 | **Open Horizons?** | PASS | Review can adopt the same helper later |

**Checks Summary**: 5/5 PASS
<!-- /ANCHOR:adr-004-five-checks -->

---

<!-- ANCHOR:adr-004-impl -->
### Implementation

**What changes**:
- `dispatchWriteInventory` in `synthesis-closeout.cjs`.
- `writes` on two stems in the schema and types.

**How to roll back**: Revert the schema change and the closeout producer in one commit. A ledger written with `writes` in between should then be replayed once in a test run before release, because the reverted schema no longer lists the field.
<!-- /ANCHOR:adr-004-impl -->
<!-- /ANCHOR:adr-004 -->

---

<!-- ANCHOR:adr-005 -->
## ADR-005: Retry lineage in receipt facts with ceilings enforced in dispatch-iteration

### Metadata

| Field | Value |
|-------|-------|
| **Status** | Proposed |
| **Date** | 2026-12-13 |
| **Deciders** | Operator, on review of this plan |

---

<!-- ANCHOR:adr-005-context -->
### Context

The one-redispatch rule is prose the agent follows [SOURCE: .skilled/commands/deep/assets/deep-research.yaml:1734]. The dispatch id is deterministic per iteration and generation [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/dispatch-iteration.cjs:280], and prior receipts are already archived as `.attempt-<n>.` [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts:864-890]. omega records `retryOf` and an accumulated retry count and refuses with `retry_limit_exceeded`.

### Constraints

- The study says to keep one redispatch as the default.
- The intent and completion binding compares five fact keys [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/post-dispatch-validate.ts:771].
<!-- /ANCHOR:adr-005-context -->

---

<!-- ANCHOR:adr-005-decision -->
### Decision

**We chose**: Add `attempt` and `retryOf` to the receipt facts and `focusDigest` to the INTENT facts, and refuse a research dispatch in `dispatch-iteration.cjs` before any receipt when `maxDispatchAttempts` (default 2) or `maxRetriesPerFocus` (default 2) is used up.

**How it works**: The attempt number comes from the archived receipts, so it survives a crash. The focus comes from one source the dispatcher both writes and reads. The workflow writes {next_focus} verbatim to {artifact_dir}/dispatch-focus.txt with the file-write tool and passes it as `--focus-file`, with `--max-dispatch-attempts` and `--max-retries-per-focus` from the config. `dispatch-iteration.cjs` stores `focusDigest`, the sha256 of the trimmed focus text, as an INTENT fact beside `attempt` and `retryOf`. To count earlier retries on a focus it scans the `dispatch-*.intent.json` files under {artifact_dir}/dispatch-receipts, current ones and `.attempt-<n>.` archives, and counts intents whose attempt is above 1 and whose focusDigest matches. It never reads the `iteration_start` focus, which the pre-dispatch writer leaves out and the upcast fills with a different digest per row [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts:1368-1376] [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/legacy-projections/legacy-compatibility.ts:681-691], and never the leaf-written iteration `focus`, which does not exist yet for the iteration being retried. Both ceilings apply only when `loopType === 'research'`, because review dispatches through the same script. Only a retry is ever refused by the focus ceiling, never a first dispatch.
<!-- /ANCHOR:adr-005-decision -->

---

<!-- ANCHOR:adr-005-alternatives -->
### Alternatives Considered

| Option | Pros | Cons | Score |
|--------|------|------|-------|
| **Receipt facts plus a code ceiling** | Lineage lives with the dispatch it describes. Bound no longer depends on the agent | Receipt shape grows two keys | 8/10 |
| A new ledger stem for retries | Visible in the state log | A schema and projection change for audit data | 5/10 |
| Sidecar attempts file | No schema | A third place to look and not signed | 4/10 |

**Why this one**: Receipts are already the per-dispatch signed record, and the ceiling belongs where the dispatch starts.
<!-- /ANCHOR:adr-005-alternatives -->

---

<!-- ANCHOR:adr-005-consequences -->
### Consequences

**What improves**:
- Every retry names the attempt it retries.
- A runaway redispatch is refused in code.

**What it costs**:
- Phase 009 also edits `buildReceiptFacts` and lands after this phase. Mitigation: two additive keys and the INTENT-side `focusDigest`, which 009 then masks with every other fact before signing (CHK-003).

**Risks**:

| Risk | Impact | Mitigation |
|------|--------|------------|
| A focus that legitimately needs a third retry is refused | L | The refusal records the iteration as error and the run continues with another focus |
<!-- /ANCHOR:adr-005-consequences -->

---

<!-- ANCHOR:adr-005-five-checks -->
### Five Checks Evaluation

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | **Necessary?** | PASS | Prose bounds are not enforced today |
| 2 | **Beyond Local Maxima?** | PASS | Three homes compared |
| 3 | **Sufficient?** | PASS | Two keys and one check |
| 4 | **Fits Goal?** | PASS | R37 deliverable |
| 5 | **Open Horizons?** | PASS | Defaults keep today's behavior |

**Checks Summary**: 5/5 PASS
<!-- /ANCHOR:adr-005-five-checks -->

---

<!-- ANCHOR:adr-005-impl -->
### Implementation

**What changes**:
- `archivePriorAttempt`, `beginReceipt` and `buildReceiptFacts` in `executor-audit.ts`.
- `focusDigest` in the INTENT facts of `buildReceiptFacts`.
- Three optional flags and the research-only ceiling check in `dispatch-iteration.cjs`.
- The `dispatch-focus.txt` write and the three flags in the research `cli_dispatch_args` of `deep-research.yaml`.

**How to roll back**: Revert the phase commit. Receipts with the extra keys still verify under the old binding.
<!-- /ANCHOR:adr-005-impl -->
<!-- /ANCHOR:adr-005 -->

---

<!-- ANCHOR:adr-006 -->
## ADR-006: Advisory digest index as a sidecar, a mismatch makes resume invalid-state

### Metadata

| Field | Value |
|-------|-------|
| **Status** | Proposed |
| **Date** | 2026-12-13 |
| **Deciders** | Operator, on review of this plan |

---

<!-- ANCHOR:adr-006-context -->
### Context

The state log is a projection the gateway appends to while the file is a durable prefix of the ledger fold, and replaces atomically from the hash-chained ledger frames when its bytes diverge [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/legacy-projections/shadow-projection-store.ts:556-576] [SOURCE: .skilled/skills/system-deep-loop/runtime/lib/legacy-projections/legacy-projection-manifest.ts:209-214] [SOURCE: .skilled/commands/deep/assets/deep-research.yaml:204-207]. Resume classifies from the log before any append [SOURCE: .skilled/commands/deep/assets/deep-research.yaml:590-603]. `priorTailDigest` is stored on restart and extend but nothing compares it [SOURCE: .skilled/skills/system-deep-loop/runtime/scripts/workflow-steps.cjs:110-116]. omega keeps a bounded advisory checkpoint list and calls the committed state the truth.

### Constraints

- The study's risk: the index must never become a second source of truth.
- Phase 005 plans evidence fingerprints for citations, a different object.
<!-- /ANCHOR:adr-006-context -->

---

<!-- ANCHOR:adr-006-decision -->
### Decision

**We chose**: Write `deep-research-state.index.json` beside the state log with one canonical digest per iteration and check it at resume, where `truncated` or `edited` classifies the session as invalid-state.

**How it works**: `record` runs after an iteration passes its check. `check` runs in the resume branch of `step_classify_session`. A missing or unreadable index only prints a note. Nothing reads the index to rebuild state.
<!-- /ANCHOR:adr-006-decision -->

---

<!-- ANCHOR:adr-006-alternatives -->
### Alternatives Considered

| Option | Pros | Cons | Score |
|--------|------|------|-------|
| **Sidecar index, invalid-state on mismatch** | Detects tail truncation and edits before the projection hides them. Small | One more file per run | 8/10 |
| Compare the log with a fresh ledger fold at resume | No new file | Cannot see frames lost from the ledger tail and needs the projection engine at classify time | 5/10 |
| Sidecar index that only warns | Never blocks | A damaged log still drives resume counts | 4/10 |

**Why this one**: Resume integrity is the benefit, and only a stop on mismatch protects it while the index stays read-only evidence.
<!-- /ANCHOR:adr-006-alternatives -->

---

<!-- ANCHOR:adr-006-consequences -->
### Consequences

**What improves**:
- A truncated or edited log is caught before resume trusts its counts.

**What it costs**:
- A real projection rewrite that changes a record would block resume. Mitigation: digests are over canonical JSON and T014 tests a reformatted record.

**Risks**:

| Risk | Impact | Mitigation |
|------|--------|------------|
| Overlap with phase 005 fingerprints | L | Different objects. 005 owns citation evidence, this phase owns the state log index |
<!-- /ANCHOR:adr-006-consequences -->

---

<!-- ANCHOR:adr-006-five-checks -->
### Five Checks Evaluation

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | **Necessary?** | PASS | Nothing compares the log at resume today |
| 2 | **Beyond Local Maxima?** | PASS | Three designs compared |
| 3 | **Sufficient?** | PASS | One script and two workflow calls |
| 4 | **Fits Goal?** | PASS | R38 deliverable |
| 5 | **Open Horizons?** | PASS | Advisory by construction |

**Checks Summary**: 5/5 PASS
<!-- /ANCHOR:adr-006-five-checks -->

---

<!-- ANCHOR:adr-006-impl -->
### Implementation

**What changes**:
- New `state-log-index.cjs`.
- Two calls in `deep-research.yaml`.

**How to roll back**: Revert the phase commit. Leftover index files are inert.
<!-- /ANCHOR:adr-006-impl -->
<!-- /ANCHOR:adr-006 -->

---

<!-- ANCHOR:operator-decisions -->
## Operator Decisions

| ID | Decided | Why | Supersedes | Carried by |
|----|---------|-----|------------|------------|
<!-- /ANCHOR:operator-decisions -->

---

<!-- ANCHOR:operator-answers-verbatim -->
## Appendix: Verbatim Operator Answers

Each appendix item uses the same id as its operator decision. The options are included so the record preserves the full offered choice set.
<!-- /ANCHOR:operator-answers-verbatim -->

---
