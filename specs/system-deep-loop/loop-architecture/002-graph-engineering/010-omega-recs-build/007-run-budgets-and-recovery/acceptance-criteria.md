---
title: "Acceptance Criteria: Phase 7: run-budgets-and-recovery"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "run budgets and recovery acceptance criteria"
  - "max cost usd acceptance"
  - "retry lineage acceptance"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/007-run-budgets-and-recovery"
    last_updated_at: "2026-12-14T08:05:00Z"
    last_updated_by: "code-closeout"
    recent_action: "Met all four criteria and recorded the observed evidence for each"
    next_safe_action: "Run the deferred paid live capped research run in T021 when the spend is approved"
    blockers: []
    key_files:
      - "spec.md"
      - "plan.md"
      - "tasks.md"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-007-run-budgets-and-recovery"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 7: run-budgets-and-recovery

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/007-run-budgets-and-recovery
**Level:** 2
**Status:** Complete
**Date:** 2026-12-14
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given a research run with `maxCostUsd: 1.00`, When the first iteration settles 1.20 USD, Then the next `cost-budget.cjs admit` is denied and the workflow binds `maxCostReached`. Given a settle whose provider cost is null or 0, When the next admit runs, Then it is denied with `costUnknown: true`. Given a settle that lands exactly on the cap, Then the next admit is denied with `maxCostReached`. Given a run reopened with an open reservation from an earlier iteration, When the next iteration is admitted, Then the stale reservation settles from that iteration's `.out` logs first, and as unknown when they show no cost. Given `maxCostUsd: null`, Then no cost step runs. Given `maxCostUsd` with the `native` executor, Then init refuses and names the field. | `cd .skilled/skills/system-deep-loop/runtime && npx vitest run tests/unit/run-cost-budget.vitest.ts tests/unit/lifecycle-taxonomy.vitest.ts tests/unit/lifecycle-taxonomy-yaml-parity.vitest.ts tests/unit/stop-policy-yaml-parity.vitest.ts` proves T007, T008 and T009, and `rg -n "step_check_max_cost" .skilled/commands/deep/assets/deep-research.yaml` proves T010. CHK-020. Citations: `.skilled/skills/system-deep-loop/runtime/tests/unit/run-cost-budget.vitest.ts:112` and `.skilled/commands/deep/assets/deep-research.yaml:1105`. Observed 2026-12-14: the vitest group printed `Test Files 7 passed (7)`, `Tests 58 passed (58)`; the CLI probe denied admit 2 with `"reason":"maxCostReached"` after a 1.2 USD settle and with `"reason":"costUnknown"` after a no-log settle; `rg` printed `1105:      step_check_max_cost:`. | Met | - |
| AC-002 | REQ-002 | Given a loop stopped as `blocked` with a mutating unit that has a `started` row and no later work row, When `status` runs, Then `writes.uncertain` lists that unit and `writes.completed` lists the recorded mutating units. Given a mutating unit whose verified row was rolled back, Then `writes.completed` lists it. Given a `continue` loop, Then `status` has no `writes`. Given research receipts where one intent has no completion, When closeout runs, Then the staged record lists that dispatch under `writes.uncertain` and the gateway accepts it. | `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` proves T011, and `cd .skilled/skills/system-deep-loop/runtime && npx vitest run tests/unit/synthesis-closeout-writes.vitest.ts` proves T013. CHK-022. Citations: `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs:3964` and `.skilled/skills/system-deep-loop/runtime/tests/unit/synthesis-closeout-writes.vitest.ts:202`. Observed 2026-12-14: the loop suite printed `pass 222`, `fail 0` with the five `writes` cases; the synthesis group printed `Test Files 5 passed (5)`, `Tests 26 passed (26)`. | Met | - |
| AC-003 | REQ-003 | Given an iteration dispatched twice, When the second dispatch writes its receipts, Then both halves carry `attempt: 2` and a `retryOf` that names the `.attempt-1.` receipt and the MAC verifies. Given a third dispatch of that iteration with the default config, When `dispatch-iteration.cjs` runs, Then it exits with `retry_limit_exceeded` and writes no receipt. Given a research retry whose `dispatch-focus.txt` text matches earlier intents that already used two retries by `focusDigest`, with the iterations run through the real ledger projection, Then the same refusal fires. Given different focus text, Then the retry is not refused. Given a review-mode third dispatch, Then it is not refused. | `cd .skilled/skills/system-deep-loop/runtime && npx vitest run tests/executor-audit-receipts.test.ts tests/unit/dispatch-iteration.vitest.ts` proves T004 and T005. CHK-FIX-005. Citations: `.skilled/skills/system-deep-loop/runtime/tests/unit/dispatch-iteration.vitest.ts:1419` and `.skilled/skills/system-deep-loop/runtime/tests/executor-audit-receipts.test.ts:131`. Observed 2026-12-14: the dispatch group printed `Test Files 4 passed (4)`, `Tests 232 passed, 9 skipped (241)`; the refusal cases exit 75 and leave the receipt directory unchanged; the receipt cases show `attempt: 2` and a `retryOf` naming the `.attempt-1.` receipt in both halves with a verified MAC. | Met | - |
| AC-004 | REQ-004 | Given a research run with three indexed iterations, When the third iteration row is removed from the state log and resume runs, Then `state-log-index.cjs check` prints `truncated` naming run 3 and the session classifies as invalid-state. Given an edited iteration record, Then it prints `edited`. Given a reformatted but equal record, Then it prints `ok`. Given no index file, Then it prints `index_missing` and resume continues. | `cd .skilled/skills/system-deep-loop/runtime && npx vitest run tests/unit/state-log-index.vitest.ts` proves T014, and `rg -n "state-log-index.cjs" .skilled/commands/deep/assets/deep-research.yaml` proves T015. CHK-FIX-004. Citations: `.skilled/skills/system-deep-loop/runtime/tests/unit/state-log-index.vitest.ts:153` and `.skilled/commands/deep/assets/deep-research.yaml:612`. Observed 2026-12-14: `state-log-index.vitest.ts` printed `Test Files 1 passed (1)`, `Tests 10 passed (10)`; `rg` printed `612:` with the resume `check` and `1869:` with the post-settle `record`. | Met | - |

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

All four criteria are Met and each row names the command that was run and the line it printed. The paid live capped run in T021 remains a deferred P2 manual check and is outside these criteria; its stop is proven without a model call by the documented DR-079 probe.
<!-- /ANCHOR:closure -->
