---
title: "Acceptance Criteria: Phase 14: bots-list-over-lower-part"
description: "The criteria that decide whether phase 14 may close."
trigger_phrases:
  - "bots list over lower part acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/010-pi-bolt-app-design/014-bots-list-over-lower-part"
    last_updated_at: "2026-12-25T09:00:00Z"
    last_updated_by: "claude-code"
    recent_action: "Closed phase 014, the list stands over the lower part of the page"
    next_safe_action: "Build the six findings of phase 015"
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
# Acceptance Criteria: Phase 14: bots-list-over-lower-part

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 014-bots-list-over-lower-part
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
| AC-001 | REQ-001 | Given a conversation at 120 by 40 and 80 by 24, When the list opens, Then the rows above it and the footer stay as they were | `a_short_list_stands_over_the_lower_part_of_the_page` in `tests/full_page.rs` compares the rows before and after and passes | Met | - | dd313d74561 |
| AC-002 | REQ-002 | Given the open list, When any row outside it is clicked, Then nothing changes | The same test clicks each of those rows and compares the whole state. `below_sixty_columns_one_view_fills_the_body` in `tests/panes/panel.rs` clicks every cell and turns the wheel. Both pass | Met | - | dd313d74561 |
| AC-003 | REQ-003 | Given a terminal one row too short, When the list is open, Then it takes every row without a rule | `a_list_that_leaves_no_page_takes_the_whole_terminal` passes on both sides of the limit | Met | - | dd313d74561 |
| AC-004 | REQ-004 | Given a frame drawn from a plain state, When the system is not asked, Then it names `Option+N` | The state starts with `Option` and only `App::new` asks the system, seen in `src/keys/mod.rs`. The suite passes on macOS. The run on Linux is limit 1 of `implementation-summary.md` | Met | - | dd313d74561 |
| AC-005 | REQ-005 | Given the documents, When they are searched for the old place, Then no line about the list gives it | The search finds none after the correction of `DESIGN.md` | Met | - | dd313d74561 |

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

All 5 criteria are met with evidence. None is waived.
<!-- /ANCHOR:closure -->
