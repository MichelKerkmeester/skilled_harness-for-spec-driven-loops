---
title: "Acceptance Criteria: Phase 3: cli-fanout-output-audit"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "cli fanout output audit acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-speckit/spec-authoring-and-continuity/010-hapimatic-learnings/003-cli-fanout-output-audit"
    last_updated_at: "2026-12-17T06:18:19Z"
    last_updated_by: "scaffold"
    recent_action: "Authored the acceptance criteria for this packet"
    next_safe_action: "Meet, waive or supersede the open criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-003-cli-fanout-output-audit"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 3: cli-fanout-output-audit

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 003-cli-fanout-output-audit
**Level:** 2
**Status:** Complete
**Date:** 2026-12-17
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given the inventory in `plan.md`, When its rows are counted, Then every acceptance point located in the audit has one row | `rg -c '^\| A[0-9]+ \|' specs/system-speckit/spec-authoring-and-continuity/010-hapimatic-learnings/003-cli-fanout-output-audit/plan.md` printed 11 | Met | - |
| AC-002 | REQ-002 | Given any inventory row, When its cited line is opened, Then the named symbol prints and the row carries a verdict word | Each citation was opened during the audit, then re-pointed after commit `946feae2e12` moved the runner, and re-opened: `fanout-run.cjs:2093`, `2137`, `2256`, `2467`, `2479`, `2545`, `2746`, `5439`, `6522`, `fanout-merge.cjs:200`, `1637`, `fanout-salvage.cjs:57` | Met | - |
| AC-003 | REQ-003 | Given a state-log row that fails its event's declared field rules, When the lane settles, Then the lane fails with `record_admission_failed` naming the event and the field | `npm test -- tests/unit/fanout-record-admission.vitest.ts` passed 6 of 6. The field-rule case fails the lane with `record_admission_failed` naming `data.rawNewInfoRatio`. Per decision Q001 the rule is applied to the ledger frame behind the row | Met | - |
| AC-004 | REQ-004 | Given a row that declares a foreign session id, or that declares none and has no frame in this lineage's ledger, When the lane settles, Then the row is rejected and the lane fails | The same file's foreign-`runId` case and its missing-frame and foreign-run-frame case both reject the lane. Identity is checked against `fanout-run.cjs:5439` | Met | - |
| AC-005 | REQ-005 | Given a lineage the runner summary does not name, When the merge reads its trust, Then the missing verdict is reported instead of `succeeded` | `rg -n ": 'succeeded'"` on `fanout-merge.cjs` printed no match and exited 1. An unknown lineage reads `unreported` and is untrusted as `runner_unreported`, which the admission test's merge case asserts | Met | - |
| AC-006 | REQ-006 | Given a finding row that fails admission, When the merge reads it, Then the row is rejected and named, and no synthesized `delta-finding-` id is written | `rg -c --include-zero 'delta-finding-'` on `fanout-merge.cjs` printed 0. A row with no id and an unparseable row are rejected with a `delta_finding_rejected` warning, covered by the admission test | Met | - |
| AC-007 | REQ-007 | Given one lane whose record is rejected, When the pool settles, Then that lane is rejected and its siblings still complete | The three fan-out suites passed 382 of 382, and the full runtime suite passed 4,534 tests with 0 failed. Admission throws inside the lane worker, as the failed-exit path does | Met | - |
| AC-008 | REQ-008 | Given the four rejection classes, When the admission test runs, Then each class has a case and the file passes | `npm test -- tests/unit/fanout-record-admission.vitest.ts` printed `Test Files  1 passed (1)` with one case per class | Met | - |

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

Every criterion is Met. The runner now rejects a lane whose iteration rows lack a ledger frame from its own session or whose frame breaks its field rules, and the merge no longer trusts an unreported lineage.
<!-- /ANCHOR:closure -->
