---
title: "Acceptance Criteria: Phase 9: one-transcript"
description: "The criteria that decide whether phase 9 may close."
trigger_phrases:
  - "one transcript acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/010-pi-bolt-app-design/009-one-transcript"
    last_updated_at: "2026-12-24T07:03:19Z"
    last_updated_by: "scaffold"
    recent_action: "Authored the acceptance criteria for this packet"
    next_safe_action: "Meet, waive or supersede the open criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-009-one-transcript"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 9: one-transcript

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 009-one-transcript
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
| AC-001 | REQ-001 | Given a run with a thought, two commands, an edit and an answer, When it ends, Then all five stand there in that order and once each | `an_ended_run_read_back_keeps_its_work_in_order_once` in `tests/chat/ended.rs` passes at both sizes and counts each part once | Met | - | cd2add82e77 |
| AC-002 | REQ-002 | Given a recorded run with an invented secret, When its steps are read back, Then the output holds the hidden mark and not the value | `prints a finished run the real writer recorded, with the hidden mark where a secret stood` in `tests/cli-follow.vitest.ts` passes | Met | - | cd2add82e77 |
| AC-003 | REQ-003 | Given a run whose folder was removed, When the conversation opens, Then its answer stands there with one line that the work was not kept | Proven in two halves: the runtime test on a removed run folder in `tests/cli-follow.vitest.ts` and `a_run_without_a_steps_file_shows_its_answer_and_the_line` in `tests/chat/transcript.rs`. Both pass | Met | - | cd2add82e77 |
| AC-004 | REQ-004 | Given a thought longer than the window, When the run ends, Then its first and its last sentence can both be read by scrolling | `a_thought_longer_than_the_page_is_whole_and_scrolls` in `tests/chat/transcript.rs` passes | Met | - | cd2add82e77 |
| AC-005 | REQ-005 | Given output over the stored limit and rows above the window, When both are drawn, Then each uses its one wording | Both wordings stand once, in `src/text/words.rs`, and the frame tests pass | Met | - | cd2add82e77 |
| AC-006 | REQ-006 | Given a reader who scrolled up, When ten steps arrive, Then the top row is the same | `a_scrolled_reader_keeps_the_same_top_row_when_ten_steps_arrive` in `tests/chat/transcript.rs` passes | Met | - | cd2add82e77 |
| AC-007 | REQ-007 | Given a conversation with 200 runs, When it opens, Then steps are read for the runs near the screen only | `opening_a_page_of_200_ended_runs_asks_only_for_those_near_the_window` in `tests/chat/ended.rs` counts the reads and passes | Met | - | cd2add82e77 |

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
