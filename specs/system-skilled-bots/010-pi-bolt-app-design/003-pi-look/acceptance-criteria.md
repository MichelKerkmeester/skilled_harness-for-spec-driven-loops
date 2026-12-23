---
title: "Acceptance Criteria: Phase 3: pi-look"
description: "The criteria that decide whether phase 3 may close."
trigger_phrases:
  - "pi look acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/010-pi-bolt-app-design/003-pi-look"
    last_updated_at: "2026-12-23T11:51:10Z"
    last_updated_by: "scaffold"
    recent_action: "Met all 10 criteria on the final code"
    next_safe_action: "Build the rest of 004-live-thoughts-and-text"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-003-pi-look"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 3: pi-look

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 003-pi-look
**Level:** 2
**Status:** Complete
**Date:** 2026-12-23
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver | Verified-At |
|---|---|---|---|---|---|---|
| AC-001 | REQ-001 | Given a thought of several paragraphs, When the run works, Then every paragraph stands in the chat while the window has room | `a_thought_stands_whole_in_the_chat` in `tests/panes/timeline.rs` passes, and `pictures/c120-1-thought.png` shows it | Met | - | 879c506ee63 |
| AC-002 | REQ-002 | Given one step of each state, When they are drawn in colour, Then the three grounds differ and each covers the row to the edge | `step_lines_ground_a_box_to_the_edge` in `src/components/step_row.rs` passes for 256 colours and for true colour | Met | - | 879c506ee63 |
| AC-003 | REQ-003 | Given `--mono --ascii`, When the steps are drawn, Then each state has its own mark | The same test finds three different marks in ASCII without colour. `tests/live.rs` holds that mono draws the symbols of the colour frame. `pictures/mmono-4-failed.png` and `pictures/mascii-4-failed.png` show it | Met | - | 879c506ee63 |
| AC-004 | REQ-004 | Given 25 output lines, When the step is folded, Then the last five and `20 earlier lines` stand there and `Took` ends the box | `a_box_ends_on_the_last_lines_and_the_time` in `src/layout/live.rs` passes | Met | - | 879c506ee63 |
| AC-005 | REQ-005 | Given hostile output, When it is drawn, Then the hostile text tests of today pass | `step_lines_hold_hostile_text_in_a_box` and `the_steps_of_a_run_hold_hostile_text` pass, with every older hostile text test | Met | - | 879c506ee63 |
| AC-006 | REQ-006 | Given one line replaced by one line, When the edit is drawn, Then only the changed words are inverted. Above 4,096 letters no word is marked | The three `changed_words_*` tests in `src/text/changed_words.rs` pass | Met | - | 879c506ee63 |
| AC-007 | REQ-007 | Given 80 by 20, When a run works, Then the rows equal those of today | `the_short_steps_read_as_drawn` in `tests/live.rs` passes | Met | - | 879c506ee63 |
| AC-008 | REQ-008 | Given a thought in the chat, When it is clicked, Then one line `Thinking...` stands there and a second click opens it | `a_click_folds_a_thought_and_opens_it_again` in `tests/panes/timeline.rs` passes, and `pictures/c120-7-folded.png` shows the folded line | Met | - | 879c506ee63 |
| AC-009 | REQ-009 | Given the notices file, When its test runs, Then both sections are found | `pi_and_pi_bolt_stand_with_their_whole_licences` in `tests/notices.rs` passes | Met | - | 879c506ee63 |
| AC-010 | REQ-010 | Given the pictures of the final code, When the reviewer looks, Then each finding is fixed or answered. At most 3 rounds, and a round whose P1 count does not fall stops with its findings kept | `review.md`: three rounds with 5, 1 and 0 P1 findings. Every P1 is fixed, and the four P2 findings of the last round are kept as limits | Met | - | 879c506ee63 |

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

All 10 criteria are `Met` with evidence from the final code. None is waived or superseded.
<!-- /ANCHOR:closure -->
