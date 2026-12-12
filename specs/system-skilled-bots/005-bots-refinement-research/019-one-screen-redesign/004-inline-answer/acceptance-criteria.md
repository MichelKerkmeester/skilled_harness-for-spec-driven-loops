---
title: "Acceptance Criteria: Phase 4: inline-answer"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "inline answer acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/019-one-screen-redesign/004-inline-answer"
    last_updated_at: "2026-12-12T18:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Authored the acceptance criteria for this phase"
    next_safe_action: "Build the phase, then mark each row with its evidence"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-019-004"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 4: inline-answer

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 004-inline-answer
**Level:** 2
**Status:** Draft
**Date:** 2026-12-12
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given the 46 answer_flow tests, When they run on the card path, Then all pass and no write assertion changed | `cargo test --locked --test answer_flow`; T007's diff count prints 0 | Unmet | - |
| AC-002 | REQ-002 | Given an approval card, When Enter is pressed once, Then `Approve once` is armed and nothing is written; When pressed again, Then one answer is written | `cargo test --locked --test answer_flow -- enter_twice` | Unmet | - |
| AC-003 | REQ-003 | Given the composer focused, When Enter is pressed with an open card on the page, Then no answer is written | `cargo test --locked --test answer_flow -- composer_never_answers` | Unmet | - |
| AC-004 | REQ-004 | Given a card that offers a grant, When it opens, Then the grant is not armed and needs its confirm | `cargo test --locked --lib overlay -- grant_never_default` | Unmet | - |
| AC-005 | REQ-005 | Given two waiting bots, When the first is answered, Then a receipt names the second and the selection follows the first bot | `cargo test --locked --test answer_flow -- receipt_names_next` | Unmet | - |
| AC-006 | REQ-006 | Given waiting bots, When Alt+N is pressed, Then the next one in rank order is selected with the cursor on its card | `cargo test --locked --test render_keys -- alt_n` | Unmet | - |
| AC-007 | REQ-007 | Given an armed item that expires, When Enter is pressed, Then nothing is written and `Expired` shows | `cargo test --locked --test answer_flow -- expired_while_armed` | Unmet | - |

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

Nothing is built yet, so every criterion is unmet until the phase lands and its checks run.
<!-- /ANCHOR:closure -->
