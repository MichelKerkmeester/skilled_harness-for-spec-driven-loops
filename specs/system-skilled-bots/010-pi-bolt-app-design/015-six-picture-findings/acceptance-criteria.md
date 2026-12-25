---
title: "Acceptance Criteria: Phase 15: six-picture-findings"
description: "The criteria that decide whether phase 15 may close."
trigger_phrases:
  - "six picture findings acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/010-pi-bolt-app-design/015-six-picture-findings"
    last_updated_at: "2026-12-25T09:00:00Z"
    last_updated_by: "claude-code"
    recent_action: "Closed phase 015, the six findings are repaired"
    next_safe_action: "Push the branch after a yes, then read the Linux job"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "9181bdfa-f96c-4f6d-b8df-f453db3676c3"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 15: six-picture-findings

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 015-six-picture-findings
**Level:** 2
**Status:** Complete
**Date:** 2026-12-25
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver | Verified-At |
|-------|-----|---------------------|--------------|--------|--------|-------------|
| AC-001 | REQ-001 | Given typed words of a no, When the row of buttons draws, Then only `Use No` is bold and has a ground | `only_the_button_that_enter_presses_stands_out` in `tests/question_screen_frames.rs` reads the cells and passes | Met | - | b7172256a71 |
| AC-002 | REQ-002 | Given a page that is cut on talk or on a blank row, When it draws, Then the marker is on the first row and one of the two rows under it is blank | `the_banner_takes_the_first_row_and_never_stands_over_two_blanks` in `tests/chat.rs` passes and asserts that it met both cuts | Met | - | b7172256a71 |
| AC-003 | REQ-003 | Given two open calls of a group, When their rows are planned, Then one blank row stands above each | `an_open_call_keeps_one_own_line_under_the_sentence` in `src/layout/chat/groups.rs` passes | Met | - | b7172256a71 |
| AC-004 | REQ-004 | Given a command with output, When its line draws at 60, 34 and 24 columns, Then it names the key long, short and not at all, and its facts stay whole | `a_call_line_names_the_key_only_where_there_is_output` in `src/components/step_row.rs` passes | Met | - | b7172256a71 |
| AC-005 | REQ-005 | Given both lists, When they draw at 80 and at 24 columns, Then they start in the column of the page, or in the first one on the narrow size | The tests of the headings and the slash list pass, and `below_sixty_columns_one_view_fills_the_body` finds every name whole at 24 columns | Met | - | b7172256a71 |
| AC-006 | REQ-006 | Given a line that became two, When the edit draws, Then only the new words are marked | `a_line_that_became_two_marks_only_its_new_words` in `src/layout/live.rs` passes, and the picture of the edit shows it | Met | - | b7172256a71 |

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

All 6 criteria are met with evidence. None is waived.
<!-- /ANCHOR:closure -->
