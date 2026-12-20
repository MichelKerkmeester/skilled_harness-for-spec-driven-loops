---
title: "Acceptance Criteria: Phase 19: composer-claude-input"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "composer claude input acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/003-openbot-parity-build/020-terminal-ux-build/019-composer-claude-input"
    last_updated_at: "2026-12-20T15:45:23Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Marked every criterion Met with evidence at fda0db47c39"
    next_safe_action: "Commit the packet and run the sk-git finish"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-019-composer-claude-input"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 19: composer-claude-input

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** `019-composer-claude-input`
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
| AC-001 | REQ-001 | Given the bot `hello` shown in the framed composer, When the page draws, Then the top rule ends on ` HELLO ──` after any count or stash field | Crate tests `the_ruled_composer_stands_under_one_rule_naming_the_bot` and `tx_13_ctrl_s_stashes_the_draft_and_brings_it_back` (` stash ─ HELLO ──`), `design/mockups.md` line 96 reads `─ ARCHIVE ──` | Met | - | fda0db47c39 |
| AC-002 | REQ-002 | Given an empty draft while typing, When the input row draws, Then it holds only `❯ ` and the hint, with no `WRITE` and no bot name, and the caret stands at column 2, while a three-letter draft puts it at column 5 | Crate tests `composer_draws_the_draft_after_a_bold_prompt` and `composer_hint_keeps_a_cell_for_the_caret_while_typing`, `design/mockups.md` line 97 reads `❯   Message archive` | Met | - | fda0db47c39 |
| AC-003 | REQ-003 | Given the final state, When the crate gate runs, Then it reports no failure with at least 1,255 tests | `bash crate-gate.sh` prints `passed 1256 failed 0 test_rc=0` | Met | - | fda0db47c39 |
| AC-004 | REQ-004 | Given a rule too narrow for every field, When it draws, Then the stash drops first and the name last, and a 40-column page keeps `HELLO` on the rule | `frame_edge` pushes `stash` first and the label last and removes from the front, crate test `a_narrow_page_keeps_the_name_on_the_rule_and_the_row_bare` | Met | - | fda0db47c39 |
| AC-005 | REQ-005 | Given the open card holds the keys, When the composer draws, Then the notice row carries no `❯` and no rule draws | Crate test `composer_gives_way_to_the_draft_notice_while_the_card_holds_the_keys` asserts no `❯` and `block.top.is_none()`, shot 131 | Met | - | fda0db47c39 |
| AC-006 | REQ-006 | Given the release binary, When both sets are retaken and published, Then `retake.sh` reports no shot older than the last crate commit | Desktop and phone captures exit 0, `retake.sh` prints `checked 147 files, 0 older than the last crate commit`, pairs page Version 3 | Met | - | fda0db47c39 |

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

Every criterion is Met with evidence observed at the crate commit, so nothing blocks closure.
<!-- /ANCHOR:closure -->
