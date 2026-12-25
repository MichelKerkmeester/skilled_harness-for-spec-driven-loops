---
title: "Acceptance Criteria: Phase 11: working-line-input-and-slash"
description: "The criteria that decide whether phase 11 may close."
trigger_phrases:
  - "working line input and slash acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/010-pi-bolt-app-design/011-working-line-input-and-slash"
    last_updated_at: "2026-12-24T07:03:21Z"
    last_updated_by: "scaffold"
    recent_action: "Authored the acceptance criteria for this packet"
    next_safe_action: "Meet, waive or supersede the open criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-011-working-line-input-and-slash"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 11: working-line-input-and-slash

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 011-working-line-input-and-slash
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
| AC-001 | REQ-001 | Given a run that executes an invented test command, When the page is drawn, Then the row above the input holds that command | `the_row_above_the_input_names_the_running_command` in `tests/chat/working_line.rs` passes at both sizes | Met | - | cd2add82e77 |
| AC-002 | REQ-002 | Given a run at work, When the operator sends a line and takes it back, Then it is called queued, and then it is in the input again | `alt_up_takes_the_queued_line_back_into_the_draft` and `the_queued_row_names_its_key` in `tests/chat/queued.rs` pass | Met | - | cd2add82e77 |
| AC-003 | REQ-003 | Given a text of 20 lines, When it is typed at 40 and at 24 rows, Then the input takes 12 and 7 rows | The test in `src/components/composer.rs` finds 12 rows at 40 and 7 rows at 24 and passes | Met | - | cd2add82e77 |
| AC-004 | REQ-004 | Given an empty input, When `/` is typed, Then at most five commands stand under it and the footer row is the same | `at_most_five_commands_stand_under_the_input` and `a_typed_slash_opens_the_list_and_keeps_the_footer` in `tests/chat/slash.rs` pass at both sizes | Met | - | cd2add82e77 |
| AC-005 | REQ-005 | Given a steps file where a tool ended and text grows, When the current step is read, Then it names the text and not the tool | `names the growing text when a tool ended beside it` in `tests/run-control.vitest.ts` passes. It also passed on its first run, before any repair, so the fault did not exist | Met | - | cd2add82e77 |
| AC-006 | REQ-006 | Given every hint on the page, When the key test reads it, Then each key is one the plain key table holds | `every_hint_names_a_plain_key` in `tests/render_keys.rs` passes | Met | - | cd2add82e77 |
| AC-007 | REQ-007 | Given two frames one second apart, When they are compared, Then only the star, the dot and the clock differ | `only_the_star_the_dot_and_the_clock_move` in `tests/chat/motion.rs` passes | Met | - | cd2add82e77 |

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

All 7 criteria are met with evidence from commit `cd2add82e77`. None is waived.
<!-- /ANCHOR:closure -->
