---
title: "Acceptance Criteria: Phase 2: buttons-and-mouse"
description: "The criteria that decide whether phase 2 may close."
trigger_phrases:
  - "buttons and mouse acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/010-pi-bolt-app-design/002-buttons-and-mouse"
    last_updated_at: "2026-12-23T11:51:08Z"
    last_updated_by: "scaffold"
    recent_action: "Authored the acceptance criteria for this packet"
    next_safe_action: "Meet, waive or supersede the open criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-002-buttons-and-mouse"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 2: buttons-and-mouse

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 002-buttons-and-mouse
**Level:** 2
**Status:** Planned
**Date:** 2026-12-23
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver | Verified-At |
|---|---|---|---|---|---|---|
| AC-001 | REQ-001 | Given an open card, When the mouse goes down on one answer and up on another cell, Then nothing is chosen and nothing is sent | Test in `src/update/mod.rs` that slides off, back on and to another button | Unmet | - | - |
| AC-002 | REQ-002 | Given a card that can be answered, When an answer is clicked and then `Send`, Then one `SendAnswer` leaves after the second click and none after the first | Test in `tests/answer_flow` for Yes, the standing Yes, No and a reply | Unmet | - | - |
| AC-003 | REQ-003 | Given a command that was not read to its end, When Yes is clicked, Then nothing is chosen and the card names what is left to read | Test in `tests/answer_flow/lock.rs` and a picture | Unmet | - | - |
| AC-004 | REQ-004 | Given an answer under the pointer, When it is double clicked, Then it is chosen once and `Send` does not act | Test in `src/app.rs` with an injected clock | Unmet | - | - |
| AC-005 | REQ-005 | Given a window without focus, When one click brings it to the front over a button, Then the button does nothing and a later click works | Test in `src/app.rs` with an injected clock | Unmet | - | - |
| AC-006 | REQ-006 | Given a card that opens or moves under the pointer, When the press comes at once, Then nothing is chosen | Test in `src/app.rs` with an injected clock | Unmet | - | - |
| AC-007 | REQ-007 | Given the suite of today, When it runs on the new code, Then no key test changed its meaning | `cargo test` in `.skilled/skills/system-skilled-bots/runtime/bots-tui`, delta against the baseline | Unmet | - | - |
| AC-008 | REQ-008 | Given each look, When the card is drawn, Then the five states differ in the drawn cells of each mode | Test in `tests/card_frames.rs` | Unmet | - | - |
| AC-009 | REQ-009 | Given 46 columns and few rows, When an answer is chosen, Then a click can still send it | Test in `tests/answer_sizes.rs` | Unmet | - | - |
| AC-010 | REQ-010 | Given a reply on the page, When the mouse is dragged over it, Then the text is copied and no button acts | The selection tests of today | Unmet | - | - |
| AC-011 | REQ-011 | Given the changed files, When they are searched for `never sends`, Then no line denies the new rule | `rg -n 'never sends' .skilled/skills/system-skilled-bots/runtime/bots-tui/README.md .skilled/skills/system-skilled-bots/USER-GUIDE.md` | Unmet | - | - |
| AC-012 | REQ-012 | Given a build of the final code, When it runs in tmux, Then the pictures show each look of a button | PNG files in `pictures/` | Unmet | - | - |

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

**Closeable:** No

The phase is planned and not built, so no criterion has evidence yet.
<!-- /ANCHOR:closure -->
