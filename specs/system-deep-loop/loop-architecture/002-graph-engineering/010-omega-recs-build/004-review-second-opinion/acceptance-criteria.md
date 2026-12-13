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
**Status:** Draft
**Date:** 2026-12-13
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given every work package has landed, When `review-verdict.cjs` reads a registry with one active P0, one with one active P1 and one with only P2 findings, Then it prints FAIL, CONDITIONAL and PASS with `has_advisories` true, the iteration contract still names `Review verdict: PASS`, `CONDITIONAL` and `FAIL` and the runtime suite shows no failure. | `npx vitest run tests/unit/review-verdict.vitest.ts --no-coverage` and `npm test` from `.skilled/skills/system-deep-loop/runtime` (T028, T031, CHK-020). Citation: .skilled/skills/system-deep-loop/runtime/scripts/review-verdict.cjs:107. | Unmet | - |
| AC-002 | REQ-002 | Given a verifier executor that differs from the producer and a stub judge that prefers the claim, When the self-check runs over one active P1, Then the row records `checkStatus: confirmed`, distinct `producer` and `verifier` objects, `verifierRelation: cross-executor` and an `adjudicationEvidenceId` equal to the service `verdictEvidenceId`, the judge prompt holds neither the iteration narrative nor the producer id and the stubbed run reaches `cross-executor` through a recorded replay attestation rather than the `adjudication-unavailable` fallback. Given no verifier or one equal to the producer, Then the row records `verifierRelation: same-model`. | `npx vitest run tests/unit/adjudicate-claims.vitest.ts --no-coverage` (T009, T010, CHK-021, CHK-030, CHK-032). Citation: .skilled/commands/deep/assets/deep-review.yaml:2279. | Unmet | - |
| AC-003 | REQ-003 | Given a single-executor run whose provisional verdict is PASS, When the refutation step runs, Then exactly one iteration is dispatched, one `deep_review.refutation_pass` event is appended before `step_derive_verdict` and a `finding-raised` outcome with a new P1 yields CONDITIONAL. Given a provisional FAIL, a zero-iteration stop or `--no-refutation`, Then a `skipped` event is appended with its reason and nothing is dispatched. Given a fan-out root, Then the step is skipped and the report states it, with no event appended. A dry run never reaches the step. Given a refutation iteration row, Then the stuck count and the failure count are unchanged. | `npx vitest run tests/unit/refutation-pass-yaml-contract.vitest.ts tests/unit/deep-review-state-reducer.vitest.ts tests/unit/stop-decision.vitest.ts --no-coverage` (T012, T014, T014a, CHK-021). Citation: .skilled/commands/deep/assets/deep-review.yaml:2339. | Unmet | - |
| AC-004 | REQ-004 | Given a registry whose only active P0 carries `checkStatus: abstained`, When `review-verdict.cjs` reads it, Then it prints `verdict: FAIL` and `abstained_p0: 1`, and the review report instructions list each abstained P0 by id. Given a row with `checkStatus: refuted` and `finalSeverity: none`, Then the reducer retires the finding as a false positive. | `npx vitest run tests/unit/review-verdict.vitest.ts tests/unit/self-check-adjudication.vitest.ts --no-coverage` (T006, T007, CHK-022) and `rg -n 'abstained' .skilled/commands/deep/assets/deep-review.yaml` prints a line inside `step_compile_review_report` (T019a). Citation: .skilled/skills/system-deep-loop/runtime/scripts/reduce-state.cjs:494. | Unmet | - |
| AC-005 | REQ-005 | Given a security P0 packet whose `reproduction` exits as observed, When the claim adjudication step runs, Then `run-reproduction.cjs` reports `reproduced` from a scratch copy and a sentinel file in the live tree keeps its hash. Given an incomplete `reproduction` object, Then the packet fails. Given a command that runs past its timeout, Then the status is `not-run`. | `npx vitest run tests/unit/run-reproduction.vitest.ts --no-coverage` (T017, T018, CHK-031, CHK-FIX-004). Citation: .skilled/commands/deep/assets/deep-review.yaml:2029. | Unmet | - |
| AC-006 | REQ-006 | Given the rewritten banner, When `check-documentation-drift.cjs --facts` runs on the live tree, Then it exits 0. Given a fixture root whose doc calls `fixCompletenessReplayGate` spec-only while the fixture `convergence.cjs` defines it, Then it exits 1 and names the doc and line. | `npx vitest run tests/unit/check-documentation-drift.vitest.ts --no-coverage` and `node .skilled/skills/system-deep-loop/runtime/scripts/check-documentation-drift.cjs --facts` (T020, T022, CHK-041). Citation: .skilled/skills/system-deep-loop/deep-review/references/convergence/convergence.md:76. | Unmet | - |
| AC-007 | REQ-007 | Given a run with one false positive in correctness and one refutation-raised finding in security, When the reducer refreshes, Then `dimensionYield` shows those counts with `missRate` and sample size per dimension and the refutation step names the dimension with the highest `(refuted + abstained) / max(1, raised)` share among its P0 and P1 claims. Given a run with no findings, Then every count is 0 and no error is raised. | `npx vitest run tests/unit/deep-review-state-reducer.vitest.ts --no-coverage` (T015, T016, T019a, CHK-022). Citation: .skilled/skills/system-deep-loop/runtime/scripts/reduce-state.cjs:1353. | Unmet | - |
| AC-008 | REQ-008 | Given the features are built, When a reader opens the command doc, the state and protocol references, the feature catalog entries or the service README, Then each names the field, flag or script it describes and the mirrors still link to the source. | `rg -n 'adjudicate-claims.cjs' .skilled/skills/system-deep-loop/runtime/lib/blinded-adjudication/README.md` prints a line, `check-contract-drift.cjs` exits 0 after the contract is regenerated and `sync-runtime-mirrors.cjs --check` prints `PASS` (T023 to T027a, CHK-040). | Unmet | - |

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

**Closeable:** No

Nothing is built yet. AC-001 is unmet and every later row follows it.
<!-- /ANCHOR:closure -->
