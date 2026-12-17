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
**Status:** Draft
**Date:** 2026-12-17
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given the inventory in `plan.md`, When its rows are counted, Then every acceptance point located in the audit has one row | `rg -c '^\| A[0-9]+ \|' specs/system-speckit/spec-authoring-and-continuity/010-hapimatic-learnings/003-cli-fanout-output-audit/plan.md` printed 11 | Met | - |
| AC-002 | REQ-002 | Given any inventory row, When its cited line is opened, Then the named symbol prints and the row carries a verdict word | Each citation was opened during the audit: `fanout-run.cjs:2088`, `2132`, `2245`, `2263`, `2275`, `2341`, `2542`, `5195`, `6242`, `fanout-merge.cjs:200`, `1620`, `fanout-salvage.cjs:57` | Met | - |
| AC-003 | REQ-003 | Given a state-log row that fails its event's declared field rules, When the lane settles, Then the lane fails with `record_admission_failed` naming the event and the field | Task T008 and T010, then `cd .skilled/skills/system-deep-loop/runtime && npm test -- tests/unit/fanout-record-admission.vitest.ts` | Unmet | - |
| AC-004 | REQ-004 | Given a row that declares a foreign session id, or that declares none and has no frame in this lineage's ledger, When the lane settles, Then the row is rejected and the lane fails | Task T009, then the same test file, case two and case three | Unmet | - |
| AC-005 | REQ-005 | Given a lineage the runner summary does not name, When the merge reads its trust, Then the missing verdict is reported instead of `succeeded` | Task T011, then `rg -n ": 'succeeded'" .skilled/skills/system-deep-loop/runtime/scripts/fanout-merge.cjs` prints no match | Unmet | - |
| AC-006 | REQ-006 | Given a finding row that fails admission, When the merge reads it, Then the row is rejected and named, and no synthesized `delta-finding-` id is written | Task T012, then `rg -c 'delta-finding-' .skilled/skills/system-deep-loop/runtime/scripts/fanout-merge.cjs` prints 0 | Unmet | - |
| AC-007 | REQ-007 | Given one lane whose record is rejected, When the pool settles, Then that lane is rejected and its siblings still complete | `cd .skilled/skills/system-deep-loop/runtime && npm test -- tests/unit/fanout-run.vitest.ts` exits 0 after the change | Unmet | - |
| AC-008 | REQ-008 | Given the four rejection classes, When the admission test runs, Then each class has a case and the file passes | Task T013, then `npm test -- tests/unit/fanout-record-admission.vitest.ts` prints `Test Files  1 passed` | Unmet | - |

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

AC-003 is unmet: the read path admits every row it can parse, so the schema rejection this packet specifies does not exist yet.
<!-- /ANCHOR:closure -->
