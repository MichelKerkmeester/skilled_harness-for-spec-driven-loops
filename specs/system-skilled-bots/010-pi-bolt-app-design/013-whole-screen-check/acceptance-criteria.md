---
title: "Acceptance Criteria: Phase 13: whole-screen-check"
description: "The criteria that decide whether phase 13 may close."
trigger_phrases:
  - "whole screen check acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/010-pi-bolt-app-design/013-whole-screen-check"
    last_updated_at: "2026-12-24T07:03:23Z"
    last_updated_by: "scaffold"
    recent_action: "Authored the acceptance criteria for this packet"
    next_safe_action: "Meet, waive or supersede the open criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-013-whole-screen-check"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 13: whole-screen-check

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 013-whole-screen-check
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
| AC-001 | REQ-001 | Given the list of states, When the pictures are counted, Then each state has one at both sizes | `pictures` holds 72 PNG files, one at each size for the 36 states of `pictures/index.md`. The script that writes the index found none missing and none unlisted | Met | - | 42f8254de55 |
| AC-002 | REQ-002 | Given the pictures of the final code, When a fresh reviewer judged them, at most 3 rounds and with a stop when the P0 and P1 count does not fall, Then the last round has no open P0 and no open P1 | `review.md`: round 1 had 6 P1, round 2 had 1 P1 and round 3 had 0. No round had a P0. The last code change after round 3 is the repair of its finding 1, and the main session looked at both states of it | Met | - | 42f8254de55 |
| AC-003 | REQ-003 | Given the five hard cases, When the suite runs, Then each has a passing test | `a_held_enter_on_a_highlight_sends_nothing` in `tests/answer_sizes.rs` and, in `tests/answer_flow/`, `a_fast_double_click_on_send_sends_one_answer`, `a_press_let_go_elsewhere_does_nothing`, `a_resize_on_the_send_line_sends_nothing_by_itself` and `a_switch_of_bots_with_an_open_question_keeps_the_words_and_the_question` pass | Met | - | 42f8254de55 |
| AC-004 | REQ-004 | Given every picture, When it is looked at, Then only invented data stands there | All three reviewers looked at every picture and searched its text file. `review.md` says that no real name, path, repository or secret stands there. The one state added later, a no with words on its send line, shows the same invented scene | Met | - | 42f8254de55 |
| AC-005 | REQ-005 | Given the documents, When they are compared with the key table of the app, Then each key and view they name exists | `every_hint_names_a_plain_key` in `tests/render_keys.rs` passes, and the diff of every document was read against the code | Met | - | 42f8254de55 |
| AC-006 | REQ-006 | Given the closing summary, When it is read, Then it names the questionnaire and the messages into a running bot as not built | Known Limitations of `implementation-summary.md` names both | Met | - | 42f8254de55 |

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
