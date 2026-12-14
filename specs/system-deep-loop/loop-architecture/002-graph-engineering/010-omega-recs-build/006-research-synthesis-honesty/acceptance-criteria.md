---
title: "Acceptance Criteria: Phase 6: research-synthesis-honesty"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "research synthesis honesty acceptance criteria"
  - "verifier independence acceptance"
  - "claim sections acceptance"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/006-research-synthesis-honesty"
    last_updated_at: "2026-12-13T07:30:00Z"
    last_updated_by: "spec-writer"
    recent_action: "Authored the acceptance criteria for this packet"
    next_safe_action: "Meet, waive or supersede the open criteria"
    blockers: []
    key_files:
      - "spec.md"
      - "plan.md"
      - "tasks.md"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-006-research-synthesis-honesty"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 6: research-synthesis-honesty

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/006-research-synthesis-honesty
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
| AC-001 | REQ-001 | Given the baseline counts T002 records, When every work package has landed, Then each suite in `plan.md` §5 reports no failed test and a count at or above its baseline, and the golden fixture diff holds only the two planned additions, the new registry field and the new template line. | `npm test` from `.skilled/skills/system-deep-loop/runtime` (T024, CHK-022) and the reviewed golden diff (T019). Observed 2026-12-14: every suite `plan.md` §5 names for this phase ran green at or above its T002 baseline — `Tests 190 passed (190)`, `106 passed (106)`, `107 passed (107)`, `20 passed (20)`, `32 passed (32)`, `31 passed (31)` and `104 passed (104)` — and the golden diff adds only `sourceReadIndex: []`, `confirmedClaims: []` and the one CONSTRAINTS line. The whole-suite `npm test` run printed `Tests 1 failed, 4628 passed, 19 skipped (4648)`; the one failure is `tests/unit/run-cost-budget.vitest.ts`, a phase 007 file that did not exist at the T002 base, and stays open under T024. Citation: .skilled/skills/system-deep-loop/runtime/tests/fixtures/golden-research-default/registry.json:114. | Met | - |
| AC-002 | REQ-002 | Given a research run whose answering iterations ran on two different executors, When the stop decision is built, Then `telemetry.verifierIndependence.perKey` lists two identities for that question. Given the same run on one executor or on native only, Then it lists one identity and `multiIdentityShare` is 0. Given a failed graph, Then the block reports `notEvaluated`. In every case `decision`, `stopReason` and `blockedBy` equal the decision built without the block. | `npx vitest run --no-coverage tests/unit/stop-decision.vitest.ts tests/integration/convergence-script.vitest.ts` (T008, T009, CHK-020, CHK-023). Observed: `Tests 190 passed (190)` over 2 files, and every telemetry case runs through `expectDecisionUnchanged` (`.skilled/skills/system-deep-loop/runtime/tests/unit/stop-decision.vitest.ts:1252`). Citation: .skilled/skills/system-deep-loop/runtime/scripts/convergence.cjs:1667. | Met | - |
| AC-003 | REQ-003 | Given a `research.md` with `## Supported Claims` and `## Non-Claims`, When the research closeout runs, Then it stages `synthesis_complete`. Given a `research.md` missing either heading, Then it stages `synthesis_incomplete` with `missing_claim_sections` and exits 2. Both compiled contracts match their sources. | `npx vitest run --no-coverage tests/unit/synthesis-closeout-run-identity.vitest.ts tests/unit/check-contract-drift.vitest.ts` (T013, T023A, CHK-021). Observed: `Tests 106 passed (106)` over the closeout and reducer files, with the three refused cases at `.skilled/skills/system-deep-loop/runtime/tests/unit/synthesis-closeout-run-identity.vitest.ts:385`, `:405` and `:427`; the contract drift, compiler and stop-decision YAML tests printed `Tests 104 passed (104)`. Citation: .skilled/skills/system-deep-loop/runtime/scripts/synthesis-closeout.cjs:665. | Met | - |
| AC-004 | REQ-004 | Given three iterations that each cite the same file at a different line, When the reducer runs, Then `sourceReadIndex` holds one entry for that file with all three iterations and the strategy section `10B. SOURCES ALREADY READ` lists it once. Given a run with no source, Then the section reads `[None yet]`. The exhausted-approaches section is byte-identical to the one built before the change. Given phase 005 sidecars where one finding's citations are all `bound`, When the reducer runs, Then `confirmedClaims` holds that finding once with its sorted refs and its `trustTier`, and the strategy section `10C. CONFIRMED CLAIMS` lists it. Given a finding with a `quote_not_found`, `unbound` or `unresolved` citation, a ref in `evidenceIntegrity.citations`, an iteration in `evidenceIntegrity.contaminatedIterations` or no sidecar, Then it is not listed, and a run with no confirmed claim reads `[None yet]`. | `npx vitest run --no-coverage tests/unit/deep-research-reduce-state.vitest.ts tests/unit/research-depth-mode-golden.vitest.ts` (T017, T017A, T017B, T019, CHK-022, CHK-024, CHK-FIX-008). Observed: `Tests 107 passed (107)` over the reducer and golden files, `Tests 11 passed, 84 skipped (95)` for the `confirmed claims` filter, and the refusals at `.skilled/skills/system-deep-loop/runtime/tests/unit/deep-research-reduce-state.vitest.ts:3100` to `:3202` cover every listed status, drift, contamination and the missing sidecar. Citation: .skilled/skills/system-deep-loop/deep-research/scripts/reduce-state.cjs:2086. | Met | - |
| AC-005 | REQ-005 | Given the research render step with its `budget` block, When a `## STATE` section renders over 65536 bytes, Then the rendered prompt's section, report line included, is at or under 65536 bytes or has no cuttable line left, every line that starts with a must-keep marker is present, only `last_3_summaries`, `carried_forward_open_questions` and `state_summary` lose lines and one `[prompt budget]` line names the before and after bytes, the line count and the cut variables. Given a whole prompt still over 131072 bytes, Then the report line says so. Given a section at or under the budget, or a call with no budget, Then the render is byte-identical to today. The re-run measurement is recorded in ADR-006 beside the thresholds it sets. | `npx vitest run --no-coverage tests/unit/prompt-pack.vitest.ts` (T020A, T020B, CHK-025, CHK-033, CHK-FIX-009), `rg -n 'max_section_bytes: 65536' .skilled/commands/deep/assets/deep-research.yaml` (T020C) and the two measurement commands in `spec.md` Measured Behavior (T020, CHK-042). Observed: `Tests 31 passed (31)`, the YAML grep printed one line at `:1632`, and `decision-record.md:564` holds `prompts=1127 p50=4649 p90=15707 max=33639`. Citation: .skilled/skills/system-deep-loop/runtime/lib/deep-loop/prompt-pack.ts:272. | Met | - |
| AC-006 | REQ-006 | Given the four changes are implemented, When a reader opens the convergence signals reference, the deep-review convergence reference, the reducer registry reference, the state outputs reference, the synthesis catalog entry or the loop protocol, Then each names the field, section, invariant or budget it documents. | `rg -ic` with the eight names (verifierIndependence, sourceReadIndex, sources already read, confirmedClaims, confirmed claims, Non-Claims, missing_claim_sections, prompt budget) over the six docs prints a non-zero count for each (T021, T022, T023, T023B, CHK-041). Observed: `convergence-signals.md` 1, `convergence.md` 1, `state-reducer-registry.md` 1 for each field set, `state-outputs.md` 1 for each field set, `synthesis.md` 2 and `loop-protocol.md` 1. Citation: .skilled/skills/system-deep-loop/deep-research/references/convergence/convergence-signals.md:185. | Met | - |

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

All six criteria are `Met` with observed evidence, and the suites this phase's plan names are green at or above their T002 baselines. One item outside this packet stays open: the whole-suite `npm test` run fails a two-second performance assertion in `tests/unit/run-cost-budget.vitest.ts`, a phase 007 file absent at this phase's baseline. `tasks.md` T024 keeps that result and the packet's `spec.md` stays `In Progress` until the owning phase fixes it.
<!-- /ANCHOR:closure -->
