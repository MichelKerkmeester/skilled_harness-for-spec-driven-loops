---
title: "Acceptance Criteria: Phase 8: fanout-merge-and-pool"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "fanout merge and pool acceptance criteria"
  - "fan-out preempt acceptance"
  - "finding cluster acceptance"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/008-fanout-merge-and-pool"
    last_updated_at: "2026-12-14T08:30:00Z"
    last_updated_by: "code-closeout-worker"
    recent_action: "Marked every criterion Met against observed suite, typecheck and validation evidence"
    next_safe_action: "None; the packet is closed"
    blockers: []
    key_files:
      - "spec.md"
      - "plan.md"
      - "tasks.md"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-008-fanout-merge-and-pool"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 8: fanout-merge-and-pool

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/008-fanout-merge-and-pool
**Level:** 2
**Status:** Complete
**Date:** 2026-12-14
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

All commands run from `.skilled/skills/system-deep-loop/runtime` whose node_modules the worktree provisioning installed.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given three lineages with no `priority` and no preempt, When the pool runs them at width 1, Then they start in index order 0, 1 and 2. Given the existing merge fixtures, When they merge, Then every merged verdict equals today's. | `npx vitest run --no-coverage tests/unit/fanout-pool.vitest.ts tests/unit/fanout-merge.vitest.ts` prints 0 failed, with the index-order case from T015 and the unchanged verdict tests. Proven by T039 and CHK-020. Observed 2026-12-14: `Test Files  2 passed (2)` and `Tests  177 passed (177)`, including `starts lineages in index order when no queued priority is set` and every verdict test. Citation: .skilled/skills/system-deep-loop/runtime/scripts/fanout-pool.cjs:645. | Met | - |
| AC-002 | REQ-002 | Given `runCappedPool` called with concurrency 0, -1, 2.5, NaN or "3", When it starts, Then it throws a `TypeError` naming `concurrency` and the value before any worker runs. Given concurrency unset, Then the pool runs one item at a time. Given a fan-out config with concurrency 0, 9, "3" or 2.5, When it is parsed, Then `ExecutorConfigError` names `concurrency`. | `npx vitest run --no-coverage tests/unit/fanout-pool.vitest.ts tests/unit/executor-config.vitest.ts` prints 0 failed. Proven by T007, T008 and CHK-021. Observed 2026-12-14: `Test Files  2 passed (2)` and `Tests  180 passed (180)`, including the refusal case, the unset-width case and the schema refusals. Citations: .skilled/skills/system-deep-loop/runtime/scripts/fanout-pool.cjs:56 and .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts:1127. | Met | - |
| AC-003 | REQ-003 | Given two trusted lineages whose findings overlap on text at 0.15 or more under the REQ-003 tokenizer and share one normalized `file:line` anchor, When the research merge runs, Then both findings carry one `_cluster_id` and `_corroboration` 2 and `findingClusters` lists them first. Given a finding only one lineage raised, Then it carries `_uncorroborated: true`. Given two findings that share only a hub anchor with low overlap, Then they stay in separate clusters and may appear in `clusterCandidates`. Given any arrival order, Then the keys, the cluster order and the first 50 candidates are the same and `keyFindings` keeps its count and order. Given a second lineage whose report of the finding comes from a pass with an untrust reason such as `evidence_seal_mismatch:1`, Then the finding joins the cluster and `_corroboration` stays 1. | `npx vitest run --no-coverage tests/unit/finding-identity.vitest.ts tests/unit/fanout-merge.vitest.ts` prints 0 failed, including the fixture regression from T030. Proven by T033, T034 and CHK-023. Observed 2026-12-14: `Test Files  2 passed (2)` and `Tests  134 passed (134)`, including the shared-anchor restatement, the hub-anchor near miss, the arrival-order case, the three-pair fixture regression and the untrusted-pass case. Citation: .skilled/skills/system-deep-loop/runtime/scripts/fanout-merge.cjs:1728. | Met | - |
| AC-004 | REQ-004 | Given one finding id rated P0 by lineage a and P1 by lineage b, When the review merge runs, Then the merged finding is P0 with `_severity_by_lineage` naming both calls, `severityDisagreements` holds one row and `fanout-attribution.md` lists it, and the merged verdict is FAIL as today. Given lineages that agree, Then no row is listed. | `npx vitest run --no-coverage tests/unit/fanout-merge.vitest.ts` prints 0 failed with the split, agreement and identity-split cases. Proven by T028 and CHK-023. Observed 2026-12-14: `Test Files  1 passed (1)` and `Tests  121 passed (121)`, including the split row, the agreement row and both attribution prints. Citation: .skilled/skills/system-deep-loop/runtime/scripts/fanout-merge.cjs:642. | Met | - |
| AC-005 | REQ-005 | Given a width-3 pool over 2 items, When it resolves, Then `summary.concurrency` reads `configured` 3 and `observed_peak` 2. Given a serial worker under width 4, Then `observed_peak` is 1. Given an empty pool, Then `observed_peak` is 0. Given a stopped run, Then its summary carries `configured` only. | `npx vitest run --no-coverage tests/unit/fanout-pool.vitest.ts tests/unit/fanout-signal-stop.vitest.ts` prints 0 failed, with the stopped-run case from T010 in `fanout-signal-stop.vitest.ts`. Proven by T010, T011 and CHK-024. Observed 2026-12-14: `Test Files  2 passed (2)` and `Tests  63 passed (63)`, including the width-3-over-2 case, the serial case and the stopped-run width block. Citation: .skilled/skills/system-deep-loop/runtime/scripts/fanout-pool.cjs:1183. | Met | - |
| AC-006 | REQ-006 | Given priorities [5, 0, 5] at width 1, When the pool runs, Then index 1 starts first and the two ties start in index order. Given priorities [null, 0, null] at width 1, Then index 1 starts first and then 0 and 2. Given an injected clock nine age-up windows after start, priority 9 at index 0 and priority 2 at index 1, Then both ranks floor to 0 and index 0 starts first. Given a retried entry, Then it keeps its first enqueue time. Given priority 10 in the config, Then parsing fails naming `priority`. | `npx vitest run --no-coverage tests/unit/fanout-pool.vitest.ts tests/unit/executor-config.vitest.ts tests/unit/fanout-lineage-config.vitest.ts` prints 0 failed. Proven by T015, T016 and CHK-024. Observed 2026-12-14: `Test Files  3 passed (3)` and `Tests  191 passed (191)`, including the rank order, the unset-as-5 case, the aged floor, the retried enqueue time and the schema refusals. Citation: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-config.ts:1062. | Met | - |
| AC-007 | REQ-007 | Given a live lineage, When `fanout-run.cjs --preempt <label>` runs, Then the lineage's pause sentinel and a `preempt_requested` row exist and no signal is sent. When a research lineage then logs `event: "userPaused"` or a review lineage logs stem `deep_review.pause_recorded` with `data.normalizedStopReason: "userPaused"`, Then it settles `preempted`, is not counted failed, keeps its retry count and iteration files, and its next dispatch removes the sentinel, writes `resumed_after_preempt` and finishes. When that resumed lineage then completes, Then it settles `fulfilled`. Given a ledger ending in `preempted` at restart, Then the lineage is not marked orphaned and no retry is charged. Given a lineage that reaches no safe point before `preemptGraceMs` passes, Then the next progress heartbeat writes `preempt_expired` and removes the sentinel. Given a label that is not live, Then the command exits as an input error with no file written. | `npx vitest run --no-coverage tests/unit/fanout-run.vitest.ts` run alone prints 0 failed, and `npx vitest run --no-coverage tests/unit/fanout-pool.vitest.ts tests/unit/fanout-status.vitest.ts` prints 0 failed. Proven by T023, T024, T043, CHK-022 and CHK-030. Observed 2026-12-14: the runner suite alone printed `Test Files  1 passed (1)` and `Tests  281 passed (281)`, and the pool plus status run printed `Test Files  2 passed (2)` and `Tests  64 passed (64)`; the refused-label, sentinel, settle, resume, expiry and restart cases are all in those runs. Citations: .skilled/commands/deep/assets/deep-research.yaml:1140 and .skilled/commands/deep/assets/deep-review.yaml:1265. | Met | - |
| AC-008 | REQ-008 | Given the behavior above is built, When a reader opens the pool, merge, run and config schema catalog pages or the concurrency playbook scenario, Then each describes the refusal, the width block, priority, preempt, clusters or severity splits it covers, and no added code comment carries a task id, finding id, R number or spec path. | `rg -n -i 'clamp' .skilled/skills/system-deep-loop/runtime/feature-catalog/fanout/fanout-pool.md` prints nothing, T036, T037 and T044 print their counts and T041 prints no added line. Proven by T035 to T038, T044, T041 and CHK-040. Observed 2026-12-14: the pool-page clamp grep printed nothing (exit 1), the merge page printed 2 for `_corroboration` and `severityDisagreements`, the run page 11 for `preempt`, the config schema page 4 for `priority`, and the comment grep over the four code files printed nothing. Citation: .skilled/skills/system-deep-loop/runtime/feature-catalog/fanout/fanout-pool.md:1. | Met | - |

### Status values

| Value | Meaning |
|-------|---------|
| `Met` | Verified. The Verification cell names evidence that was actually observed. |
| `Unmet` | Not yet satisfied. Blocks closure. |
| `Waived` | Deliberately not pursued. Requires an ADR in the Waiver cell. |
| `Superseded` | Replaced by a different criterion or decision. Requires an ADR in the Waiver cell. |

### Waiver cell

Write `-` when the row is `Met` or `Unmet`. Write `ADR-NNN` when the row is
`Waived` or `Superseded`, naming a decision record that exists in
`decision-record.md`. A waiver naming an ADR that is not there fails validation:
the point of a waiver is that someone recorded the reasoning, so an unbacked
waiver is treated as an unmet criterion rather than as a pass.
<!-- /ANCHOR:criteria -->

---

<!-- ANCHOR:closure -->
## 3. CLOSURE STATEMENT

**Closeable:** Yes

Every criterion is met on observed evidence: the seven suite groups pass with 0 failed, the schema typecheck exits 0, and strict validation passes. The one deviation, the opt-in tests typecheck, is recorded in `implementation-summary.md` because its 112 errors all sit in files this packet does not own.
<!-- /ANCHOR:closure -->
