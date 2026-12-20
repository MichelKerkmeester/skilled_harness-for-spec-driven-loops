---
title: "Acceptance Criteria: Close the four mockup gaps the review redesign left open: the right pane row, the composer chip, the stale open-tab mark and the design note drift"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "mockup gap followups acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/003-openbot-parity-build/020-terminal-ux-build/015-mockup-gap-followups"
    last_updated_at: "2026-12-20T07:10:00Z"
    last_updated_by: "claude"
    recent_action: "Marked every criterion Met with its evidence"
    next_safe_action: "Merge 785 into main"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-015-mockup-gap-followups"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Close the four mockup gaps the review redesign left open: the right pane row, the composer chip, the stale open-tab mark and the design note drift

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** `015-mockup-gap-followups`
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
| AC-001 | REQ-001 | Given the recorded `Mockup 1 Main screen` frame, When rows 4 and 5 are read, Then row 4 is one rule from column 0 across both panes with `┼` at the divider column and row 5 holds the schedule line | `sed -n '6,7p'` on the golden prints both rows. Evidence: .skilled/skills/system-skilled-bots/runtime/bots-tui/tests/golden/mockups.txt:6 | Met | - | 87c28aa7fc5 |
| AC-002 | REQ-002 | Given a stale Activity read holding a working row, When its run id is newer than the status payload's last run, Then the bot groups as Working, and When the run id is equal or older, Then the row drops after 30 seconds | `a_stale_working_row_stands_until_its_run_is_recorded` and `the_working_row_comes_from_a_fresh_read` pass in the crate gate. Evidence: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/state/attention.rs:1061 | Met | - | 87c28aa7fc5 |
| AC-003 | REQ-003 | Given the final code state, When `014/scratch/verify/crate-gate.sh` runs, Then fmt and clippy with warnings denied pass and the test targets sum to at least 1,238 passed with 0 failed | The gate printed `passed 1241 failed 0 test_rc=0` and exited 0. Evidence: specs/system-skilled-bots/003-openbot-parity-build/020-terminal-ux-build/014-loop-finish-the-review-redesign/scratch/verify/crate-gate.sh:10 | Met | - | 87c28aa7fc5 |
| AC-004 | REQ-004 | Given the recorded `Mockup 1 Main screen` frame, When the composer row is read, Then it reads `WRITE  archive ❯` before its words, and a narrow page drops the chip | Golden row 28 plus `the_chip_names_the_bot_and_drops_on_a_narrow_page`. Evidence: .skilled/skills/system-skilled-bots/runtime/bots-tui/tests/golden/mockups.txt:28 | Met | - | 87c28aa7fc5 |
| AC-005 | REQ-005 | Given `DESIGN.md` and `USER-GUIDE.md`, When the composer and run detail lines are read, Then both describe the `WRITE  <bot>` chip and the diagnosis-first sheet, and neither names the old standalone `since approval` run detail row. `Since approval` still appears as one fact of the `RUN RECORD` facts line, which the sheet draws, and `USER-GUIDE.md:177` is the overview success line, which is still drawn | `DESIGN.md:127` (chip), `DESIGN.md:130` (run detail), `USER-GUIDE.md:1272` (chip) and `USER-GUIDE.md:1281` (run detail). Evidence: .skilled/skills/system-skilled-bots/runtime/bots-tui/design/DESIGN.md:130 | Met | - | 87c28aa7fc5 |
| AC-006 | REQ-006 | Given every published terminal screen picture, When `014/scratch/verify/retake.sh` runs, Then it reports 0 files older than the last crate commit | Printed `checked 143 files, 0 older than the last crate commit`, exit 0, rerun on `a740dd6161e` at close. Evidence: specs/system-skilled-bots/003-openbot-parity-build/020-terminal-ux-build/014-loop-finish-the-review-redesign/scratch/verify/retake.sh:1 | Met | - | a740dd6161e |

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

Every criterion was observed on `87c28aa7fc5` or `a740dd6161e`: the crate gate passed 1,241 tests with 0 failed and the retake check reported no stale picture.
<!-- /ANCHOR:closure -->
