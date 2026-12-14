---
title: "Acceptance Criteria: Phase 3: bot-page-timeline"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "bot page timeline acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/019-one-screen-redesign/003-bot-page-timeline"
    last_updated_at: "2026-12-12T21:30:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Marked every criterion Met with its observed evidence"
    next_safe_action: "Merge after 002, then build 004-inline-answer"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-019-003"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 3: bot-page-timeline

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 003-bot-page-timeline
**Level:** 2
**Status:** Complete
**Date:** 2026-12-12
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given `hello` with turns, runs and an open approval, When its page draws, Then the schedule line is first and the newest entry sits above the composer | `cargo test --locked --test chat -- timeline_order`: 3 passed, 0 failed | Met | - |
| AC-002 | REQ-002 | Given a chat-origin question, When the page draws, Then one card draws | `cargo test --locked --test chat -- card_once`: 2 passed, 0 failed, the parked-message fold included | Met | - |
| AC-003 | REQ-003 | Given the chat suite, When it runs, Then every send test passes | `cargo test --locked --test chat`: 225 passed, 0 failed; no send test's assertion changed | Met | - |
| AC-004 | REQ-004 | Given the sheet, When the band inks are compared, Then they differ | `cargo test --locked --lib bands_differ`: 1 passed; it failed with the band set to the selection fill | Met | - |
| AC-005 | REQ-005 | Given a failed run read, When the page draws, Then a muted `runs unavailable` line shows and the turns stay | `cargo test --locked --test chat -- runs_unavailable`: 2 passed, 0 failed | Met | - |
| AC-006 | REQ-006 | Given the new components, When the architecture scan runs, Then no glyph or colour sits outside the sheet | `cargo test --locked --test architecture`: 6 passed, 0 failed; the new frames add no spinner frame (CHK-022 evidence) | Met | - |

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

Every criterion is met with the evidence in its row, observed on 2026-12-12 from the phase's final state.
<!-- /ANCHOR:closure -->
