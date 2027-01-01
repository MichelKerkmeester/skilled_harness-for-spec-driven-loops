---
title: "Acceptance Criteria: Phase 3: skilled-rollout"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "skilled rollout acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/003-skilled-rollout"
    last_updated_at: "2026-12-31T12:20:52Z"
    last_updated_by: "scaffold"
    recent_action: "Authored the acceptance criteria for this packet"
    next_safe_action: "Meet, waive or supersede the open criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-003-skilled-rollout"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 3: skilled-rollout

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 003-skilled-rollout
**Level:** 2
**Status:** Complete
**Date:** 2026-12-31
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver | Verified-At |
|-------|-----|---------------------|--------------|--------|--------|-------------|
| AC-001 | REQ-001 | Given this phase is built, When its gates run, Then the public export contains nothing from `factory/software-factory.md`. The short factory summary that the root file already exports today stays as it is | `public-export.vitest.ts` | Met | - | 91d230f989d |
| AC-002 | REQ-002 | Given this phase is built, When its gates run, Then the five advisor feature files and the browser performance file stay files of their own in `references/`, and their routes name the new paths | loop steps batch-advisor and other-tools | Met | - | 91d230f989d |
| AC-003 | REQ-003 | Given this phase is built, When its gates run, Then each batch passes its loss check and all owned gates before the next one lands | the five batch steps of the loop | Met | - | 91d230f989d |
| AC-004 | REQ-004 | Given this phase is built, When its gates run, Then no feature loses a trigger phrase in the rebuilt index | loop step index | Met | - | 91d230f989d |
| AC-005 | REQ-005 | Given this phase is built, When its gates run, Then the validator fails on a feature file that is neither pinned nor in a category file | `test_validator_fixtures.py` | Met | - | 91d230f989d |
| AC-006 | REQ-006 | Given this phase is built, When its gates run, Then the two description warnings of `system-spec-kit` and the one of the deep-loop runtime are resolved | the validator prints 0 violations over all packages | Met | - | 91d230f989d |

`Verified-At` stays last because `check-completion.sh` reads Status and Waiver by position. When a row turns `Met`, write the commit its evidence was observed at, plus `:<digest12>` when the rule hands one out, so EVIDENCE_STATE_FINGERPRINT can warn once a watched path moves past it.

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

Every criterion is met.
<!-- /ANCHOR:closure -->
