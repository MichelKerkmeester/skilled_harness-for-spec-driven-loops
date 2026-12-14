---
title: "Acceptance Criteria: Phase 4: review-second-opinion"
description: "The criteria this packet must satisfy before it may be closed, each one met or else waived or superseded by a decision record."
trigger_phrases:
  - "review second opinion acceptance criteria"
  - "cross-executor self-check acceptance"
  - "refutation pass acceptance"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/004-review-second-opinion"
    last_updated_at: "2026-12-13T07:00:00Z"
    last_updated_by: "claude-opus-worker"
    recent_action: "Authored the acceptance criteria for this packet"
    next_safe_action: "Meet, waive or supersede the open criteria"
    blockers: []
    key_files:
      - "spec.md"
      - "plan.md"
      - "tasks.md"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-004-review-second-opinion"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 4: review-second-opinion

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/004-review-second-opinion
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
| AC-001 | REQ-001 | Given every work package has landed, When `review-verdict.cjs` reads a registry with one active P0, one with one active P1 and one with only P2 findings, Then it prints FAIL, CONDITIONAL and PASS with `has_advisories` true, the iteration contract still names `Review verdict: PASS`, `CONDITIONAL` and `FAIL` and the runtime suite shows no failure beyond the T002 baseline. | `npx vitest run tests/unit/review-verdict.vitest.ts --no-coverage` and `npm test` from `.skilled/skills/system-deep-loop/runtime` (T028, T031, CHK-020). Citation: .skilled/skills/system-deep-loop/runtime/scripts/review-verdict.cjs:107. Observed 2026-12-14 at close-out. `tests/unit/review-verdict.vitest.ts` printed `Test Files 1 passed (1)` and `Tests 18 passed (18)` with the pre-existing assertions unchanged, `rg -c 'Review verdict: PASS'` printed 2 in the tree and 2 at HEAD, and `deriveReviewVerdict` carried no hunk across the build. `npm test` printed 1 failed and 250 passed of 252 files and 1 failed, 4632 passed and 15 skipped of 4,648 tests on both close-out runs, and its only failure is the one the baseline already holds, `tests/unit/run-cost-budget.vitest.ts > finishes every admit and settle of a 50-iteration run under two seconds`, at 2585 ms and 2112 ms against its 2000 ms bound. T002 recorded that same failure and those same totals before the first edit, so no failure goes beyond the baseline. The timing assertion belongs to the run-budgets phase and is not edited here, and this packet's own seven files printed `Test Files 7 passed (7)` and `Tests 165 passed (165)`. | Met | - |
| AC-002 | REQ-002 | Given a verifier executor that differs from the producer and a stub judge that prefers the claim, When the self-check runs over one active P1, Then the row records `checkStatus: confirmed`, distinct `producer` and `verifier` objects, `verifierRelation: cross-executor` and an `adjudicationEvidenceId` equal to the service `verdictEvidenceId`, the judge prompt holds neither the iteration narrative nor the producer id and the stubbed run reaches `cross-executor` through a recorded replay attestation rather than the `adjudication-unavailable` fallback. Given no verifier or one equal to the producer, Then the row records `verifierRelation: same-model`. | `npx vitest run tests/unit/adjudicate-claims.vitest.ts --no-coverage` (T009, T010, CHK-021, CHK-030, CHK-032). Citation: .skilled/commands/deep/assets/deep-review.yaml:2279. Observed 2026-12-14: `npx vitest run tests/unit/adjudicate-claims.vitest.ts --no-coverage` printed `Test Files 1 passed (1)` and `Tests 8 passed (8)`, covering the cross-executor confirm, a second adjudication in one artifact dir, the stable refute, the order-sensitive abstain, the producer-equivalent refusal that records `same-model`, the `adjudication-unavailable` fallback, an unknown judge outcome that abstains and the payload case, so a judge prompt holds neither the iteration narrative nor the producer id. | Met | - |
| AC-003 | REQ-003 | Given a single-executor run whose provisional verdict is PASS, When the refutation step runs, Then exactly one iteration is dispatched, one `deep_review.refutation_pass` event is appended before `step_derive_verdict` and a `finding-raised` outcome with a new P1 yields CONDITIONAL. Given a provisional FAIL, a zero-iteration stop or `--no-refutation`, Then a `skipped` event is appended with its reason and nothing is dispatched. Given a fan-out root, Then the step is skipped and the report states it, with no event appended. A dry run never reaches the step. Given a refutation iteration row, Then the stuck count and the failure count are unchanged. | `npx vitest run tests/unit/refutation-pass-yaml-contract.vitest.ts tests/unit/deep-review-state-reducer.vitest.ts tests/unit/stop-decision.vitest.ts --no-coverage` (T012, T014, T014a, CHK-021). Citation: .skilled/commands/deep/assets/deep-review.yaml:2339. Observed 2026-12-14: `npx vitest run` on `tests/unit/refutation-pass-yaml-contract.vitest.ts`, `tests/unit/deep-review-state-reducer.vitest.ts` and `tests/unit/stop-decision.vitest.ts` with `--no-coverage` printed `Test Files 1 passed (1)` and 14, 66 and 148 tests respectively, including the step order, the PASS and CONDITIONAL dispatch, the FAIL, zero-iteration and `--no-refutation` skips with their `skipped` events, the report-only fan-out skip, the `finding-raised` case that turns PASS into CONDITIONAL and the refutation row that leaves `stuckCount` and `consecutiveFailureCount` unchanged. | Met | - |
| AC-004 | REQ-004 | Given a registry whose only active P0 carries `checkStatus: abstained`, When `review-verdict.cjs` reads it, Then it prints `verdict: FAIL` and `abstained_p0: 1`, and the review report instructions list each abstained P0 by id. Given a row with `checkStatus: refuted` and `finalSeverity: none`, Then the reducer retires the finding as a false positive. | `npx vitest run tests/unit/review-verdict.vitest.ts tests/unit/self-check-adjudication.vitest.ts --no-coverage` (T006, T007, CHK-022) and `rg -n 'abstained' .skilled/commands/deep/assets/deep-review.yaml` prints a line inside `step_compile_review_report` (T019a). Citation: .skilled/skills/system-deep-loop/runtime/scripts/reduce-state.cjs:494. Observed 2026-12-14: `tests/unit/review-verdict.vitest.ts` printed `Test Files 1 passed (1)` and `Tests 18 passed (18)` and `tests/unit/self-check-adjudication.vitest.ts` printed `Test Files 1 passed (1)` and `Tests 3 passed (3)`, with the abstained counts and an unchanged verdict, the abstained P0 keeping its severity and the refuted `finalSeverity: none` row retiring the finding; `rg -n 'abstained' .skilled/commands/deep/assets/deep-review.yaml` printed line 2635 inside `step_compile_review_report`, the bullet that lists every abstained P0 by id, title and dimension. | Met | - |
| AC-005 | REQ-005 | Given a security P0 packet whose `reproduction` exits as observed, When the claim adjudication step runs, Then `run-reproduction.cjs` reports `reproduced` from a scratch copy and a sentinel file in the live tree keeps its hash. Given an incomplete `reproduction` object, Then the packet fails. Given a command that runs past its timeout, Then the status is `not-run`. | `npx vitest run tests/unit/run-reproduction.vitest.ts --no-coverage` (T017, T018, CHK-031, CHK-FIX-004). Citation: .skilled/commands/deep/assets/deep-review.yaml:2029. Observed 2026-12-14: `npx vitest run tests/unit/run-reproduction.vitest.ts --no-coverage` printed `Test Files 1 passed (1)` and `Tests 6 passed (6)`, covering reproduced, a run whose artifact directory sits inside the target, not-reproduced, a timeout that reports `not-run`, a working directory outside the scratch root refused before any copy, and the live-tree sentinel hash unchanged; `rg -n 'reproduction_object'` printed the validator at line 2053 that fails an incomplete object. | Met | - |
| AC-006 | REQ-006 | Given the rewritten banner, When `check-documentation-drift.cjs --facts` runs on the live tree, Then it exits 0. Given a fixture root whose doc calls `fixCompletenessReplayGate` spec-only while the fixture `convergence.cjs` defines it, Then it exits 1 and names the doc and line. | `npx vitest run tests/unit/check-documentation-drift.vitest.ts --no-coverage` and `node .skilled/skills/system-deep-loop/runtime/scripts/check-documentation-drift.cjs --facts` (T020, T022, CHK-041). Citation: .skilled/skills/system-deep-loop/deep-review/references/convergence/convergence.md:76. Observed 2026-12-14: `npx vitest run tests/unit/check-documentation-drift.vitest.ts --no-coverage` printed `Test Files 1 passed (1)` and `Tests 50 passed (50)` with both refusal fixtures, and `node .skilled/skills/system-deep-loop/runtime/scripts/check-documentation-drift.cjs --facts` printed `{ "errors": [] }` and exited 0 on the live tree. | Met | - |
| AC-007 | REQ-007 | Given a run with one false positive in correctness and one refutation-raised finding in security, When the reducer refreshes, Then `dimensionYield` shows those counts with `missRate` and sample size per dimension and the refutation step names the dimension with the highest `(refuted + abstained) / max(1, raised)` share among its P0 and P1 claims. Given a run with no findings, Then every count is 0 and no error is raised. | `npx vitest run tests/unit/deep-review-state-reducer.vitest.ts --no-coverage` (T015, T016, T019a, CHK-022). Citation: .skilled/skills/system-deep-loop/runtime/scripts/reduce-state.cjs:1353. Observed 2026-12-14: `npx vitest run tests/unit/deep-review-state-reducer.vitest.ts --no-coverage` printed `Test Files 1 passed (1)` and `Tests 66 passed (66)` with the two-dimension fixture (correctness counts its confirmed and refuted P1s plus the false positive, security counts the refutation-raised abstained P0 with `missRate` 1 and focus `security`) and the empty run (zeros, `missRate` 0, canonical focus `correctness`); `rg -n 'dimensionYield' .skilled/commands/deep/assets/deep-review.yaml` printed the `refutationFocus` binding at line 2410 and the report table at line 2637. | Met | - |
| AC-008 | REQ-008 | Given the features are built, When a reader opens the command doc, the state and protocol references, the feature catalog entries or the service README, Then each names the field, flag or script it describes and the mirrors still link to the source. | `rg -n 'adjudicate-claims.cjs' .skilled/skills/system-deep-loop/runtime/lib/blinded-adjudication/README.md` prints a line, `check-contract-drift.cjs` exits 0 after the contract is regenerated and `sync-runtime-mirrors.cjs --check` prints `PASS` (T023 to T027a, CHK-040). Observed 2026-12-14: the README check printed `blinded-adjudication/README.md:39` and `lib/README.md:75`, `node .skilled/skills/system-deep-loop/runtime/scripts/check-contract-drift.cjs` printed `[CONTRACT DRIFT] OK commands=2` and exited 0, and `node .skilled/skills/system-spec-kit/runtime/cli/runtime-mirrors/sync-runtime-mirrors.cjs --check` printed `PASS: 279 mirrors across 10 trees are in sync.` and exited 0. | Met | - |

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

All eight criteria are Met on observed evidence. AC-001 reads `Met` on the review verdict contract, which is intact and passes its 18 tests, and on a runtime suite that shows no failure beyond the baseline `tests/unit/run-cost-budget.vitest.ts` set before this phase's first edit. That file still fails its own two-second wall-clock bound in the whole-suite run, and it belongs to the run-budgets phase, which owns the fix; this packet discloses the failure on T002, T028 and CHK-020 rather than claiming a green suite. No failure traces to this packet, whose seven files printed 165 passing tests.
<!-- /ANCHOR:closure -->
