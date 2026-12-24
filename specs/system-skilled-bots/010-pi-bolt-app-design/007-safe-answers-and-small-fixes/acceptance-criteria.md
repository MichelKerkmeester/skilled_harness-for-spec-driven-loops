---
title: "Acceptance Criteria: Phase 7: safe-answers-and-small-fixes"
description: "The criteria that decide whether phase 7 may close."
trigger_phrases:
  - "safe answers and small fixes acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/010-pi-bolt-app-design/007-safe-answers-and-small-fixes"
    last_updated_at: "2026-12-24T07:03:16Z"
    last_updated_by: "scaffold"
    recent_action: "Authored the acceptance criteria for this packet"
    next_safe_action: "Meet, waive or supersede the open criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-007-safe-answers-and-small-fixes"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 7: safe-answers-and-small-fixes

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 007-safe-answers-and-small-fixes
**Level:** 2
**Status:** Complete
**Date:** 2026-12-24
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver | Verified-At |
|-------|-----|---------------------|--------------|--------|--------|-------------|
| AC-001 | REQ-001 | Given a permission with its send line drawn, When Enter comes 100 ms later, Then nothing is sent and the send line stays | `no_enter_sends_until_the_send_line_has_stood` in `src/app.rs` presses Enter 100 ms after the frame. Nothing is sent and the choice stays | Met | - | 68ee255ff2d |
| AC-002 | REQ-002 | Given a send line and an Enter every 30 ms for 2 seconds, When the last Enter came, Then no answer was sent | The same test presses Enter every 30 ms for 2 seconds and nothing is sent. In the running app Enter was held for 2 seconds on a permission and on a question at both sizes and sent nothing. `a_double_enter_during_the_slow_send_line_frame_never_sends` proves it for a slow terminal. The row first named `card.rs` and a second test for a permission, which the running app covers | Met | - | 68ee255ff2d |
| AC-003 | REQ-003 | Given a send line that stood 350 ms, When one Enter or one click on `Send` comes, Then the answer is sent once | `no_enter_sends_until_the_send_line_has_stood` and `an_enter_after_the_slow_send_line_frame_sends_once` in `src/app.rs` find one answer after one Enter. The answer flow tests pass, clicks on `Send` among them | Met | - | 68ee255ff2d |
| AC-004 | REQ-004 | Given an invented value of 7 characters, When `bots secret set` reads it, Then it exits 0 and warns on stderr, and neither stream holds the value | `stores a value too short to hide and warns about it without printing the value` in `secrets.vitest.ts` covers 7 and 8 characters. The real command with an invented value of 7 characters exits 0, warns on stderr and prints the value on neither stream | Met | - | 68ee255ff2d |
| AC-005 | REQ-005 | Given a run with an invented secret of 7 characters, When its steps file is written, Then it holds one note with the name, and the note does not hold the value | `notes a known secret too short to hide once per run, and none for one long enough` in `run-steps.vitest.ts` passes | Met | - | 68ee255ff2d |
| AC-006 | REQ-006 | Given a steps view with boxed tools, When the operator scrolls row by row through it, Then no top row is empty | `scroll_lands_on_a_row_with_words` and `wheel_up_from_a_wordless_first_row_never_moves_down` in `src/update/live.rs` pass | Met | - | 68ee255ff2d |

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

All six criteria are met with evidence from commit `68ee255ff2d`. None is waived.
<!-- /ANCHOR:closure -->
