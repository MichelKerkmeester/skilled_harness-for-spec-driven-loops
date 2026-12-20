---
title: "Acceptance Criteria: Published shots that match the approved mockups"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "mockup pairs fidelity acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/003-openbot-parity-build/020-terminal-ux-build/018-mockup-pairs-fidelity"
    last_updated_at: "2026-12-20T15:20:00Z"
    last_updated_by: "claude-code"
    recent_action: "Marked every criterion Met with evidence"
    next_safe_action: "None, the packet is closed"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "2340bbfd-9e53-4d64-b0c7-bbd26687569e"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Published shots that match the approved mockups

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** `018-mockup-pairs-fidelity`
**Level:** 2
**Status:** Complete
**Date:** 2026-12-20
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver | Verified-At |
|-------|-----|---------------------|--------------|--------|--------|-------------|
| AC-001 | REQ-001 | Given an open decision card on the shown page at rest, When the page draws, Then the card's bottom border stands directly above the notice row and the schedule line still leads the page | Crate test `the_open_card_stands_directly_above_the_notice`, shot 131 | Met | - | d23ec60e4e3 |
| AC-002 | REQ-002 | Given the card holds the keys, When the composer draws, Then no rule stands above its notice row | Crate test `the_open_card_stands_directly_above_the_notice`, shot 131 shows the notice right under the card | Met | - | d23ec60e4e3 |
| AC-003 | REQ-003 | Given a page with no chat read of its own, When the header draws, Then its right edge reads `Updated <age>` from the status read | Crate test `the_read_age_falls_back_to_the_status_read_without_a_page_read`, shot 132 reads `Updated 0s ago` | Met | - | d23ec60e4e3 |
| AC-004 | REQ-004 | Given the bots panel holds the keys, When the operator walks past bots, Then no tab opens until the page takes the keys | Crate test `a_panel_walk_opens_no_tab_until_the_page_takes_the_keys`, shot 132 keeps three tabs | Met | - | d23ec60e4e3 |
| AC-005 | REQ-005 | Given a panel where every group fits open, When it draws, Then Done draws open, a crowded panel folds it, and the operator's choice holds | Crate test `quiet_groups_open_only_while_the_whole_panel_fits`, shots 130 to 132 draw `DONE  1` open | Met | - | d23ec60e4e3 |
| AC-006 | REQ-006 | Given the `world=mockup` capture world, When shots 130 to 133 are taken, Then they carry the mockups' ages, tabs, failure, schedule, run steps, conversation, draft and run record | Frames `13[0-3]-*.txt` read row by row against `013-review-redesign-build/scratch/mockup-frames.md` | Met | - | d23ec60e4e3 |
| AC-007 | REQ-007 | Given the renderer, When it draws a frame, Then plain text uses JetBrains Mono Medium and box lines are three pixels thick | `render_wide.py` holds `TEXT_PATH` and `LINE_THICK = 3`, and the shots sit beside the mockups on the pairs page | Met | - | d23ec60e4e3 |
| AC-008 | REQ-008 | Given the release binary, When both sets are retaken and published, Then `retake.sh` reports no shot older than the last crate commit | `retake.sh` prints `checked 147 files, 0 older than the last crate commit` | Met | - | d23ec60e4e3 |
| AC-009 | REQ-009 | Given the new shots, When the pairs page is rebuilt, Then it is republished to its artifact URL with the residuals listed | Artifact `CwJD8ruVXB1mbvSbjmnddR` Version 2, captured at head `d23ec60e4e3` | Met | - | d23ec60e4e3 |
| AC-010 | REQ-001 | Given the final state, When the crate gate runs, Then it reports no failure with at least 1,251 tests plus the new ones | `bash crate-gate.sh` prints `passed 1255 failed 0 test_rc=0` | Met | - | d23ec60e4e3 |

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

Yes. Every criterion is met, with its evidence observed at the crate commit and the retake taken from it.
<!-- /ANCHOR:closure -->
