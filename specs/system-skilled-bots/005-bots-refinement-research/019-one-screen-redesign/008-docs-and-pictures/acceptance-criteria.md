---
title: "Acceptance Criteria: Phase 8: docs-and-pictures"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "docs and pictures acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/019-one-screen-redesign/008-docs-and-pictures"
    last_updated_at: "2026-12-12T18:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Authored the acceptance criteria for this phase"
    next_safe_action: "Build the phase, then mark each row with its evidence"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-019-008"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 8: docs-and-pictures

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 008-docs-and-pictures
**Level:** 2
**Status:** Verified
**Date:** 2026-12-17
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given DESIGN.md, When `design_md` runs, Then it passes and no old tab strip is named | `cargo test --locked --test design_md` 4 passed, 0 failed, exit 0 (including `the_structure_section_matches_the_one_screen_as_built`, which failed first before the DESIGN.md rewrite, and `no_removed_surface_survives_anywhere_in_the_design`, which failed first on the `header counts` row); `rg -c -i 'tab strip' $C/design/DESIGN.md` prints nothing (exit 1). DESIGN.md section 5 names the built screen including the per-bot tabs from 009 | Met | - |
| AC-002 | REQ-002 | Given the capture run, When its log is read, Then every shot used `--no-window` | `scratch/capture/harness.log`: 141 shot lines each carry `--no-window` and `window=-`; desktop run 1 stopped at shot 128 `run-detail-sheet` (`capture: shot 128: the text never showed: hello asks`, `exit=1`) and that shot was retaken alone (`capture-desktop-128.log`, temp root only, no failure line), after which `out-desktop/run.tsv` holds all 125 rows, shot 128 among them; phone run 16 shots exit 0 (0 failed); `run-meta.txt` prints `window: skipped` | Met | - |
| AC-003 | REQ-003 | Given the changed docs, When the validator runs, Then each exits 0 | `validate_document.py` exits 0 on every changed `.md`: 37 playbook terminal-screen pages, the crate and folder READMEs, USER-GUIDE, terminal-screen reference, DESIGN.md, both screenshot indexes and the packet docs checked with `--type spec`; the review fix re-ran `validate_document.py` on the 15 documents it changed and each exits 0 | Met | - |
| AC-004 | REQ-004 | Given the regenerated frames, When compared with their packet copies, Then they match | `BOTS_FRAMES_ACCEPT=1 bash design/write-frames.sh` exit 0; `cmp design/mockups.md .../003-terminal-screen/001-ux-and-component-map/design/mockups.md` exit 0 and `cmp design/chat-mockups.md .../010-conversations/001-chat-ux-and-pane-map/design/mockups.md` exit 0 | Met | - |
| AC-005 | REQ-005 | Given the before and after page, When opened, Then it pairs at least three screens | `grep -c '<img' before-after.html` prints 6 (Activity, Inbox and Chat, each a tabbed before picture and its one-screen counterpart) | Met | - |
| AC-006 | REQ-006 | Given the contact sheet, When images are counted, Then the count equals the PNGs on disk | `grep -o '<img' contact-sheet.html \| wc -l` prints 177; `find assets/screenshots -name '*.png' \| wc -l` prints 177 (125 desktop, 16 mobile, 36 component); `index.md` version bumped 1.7.0.0 to 1.8.0.0 | Met | - |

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

Every criterion AC-001 to AC-006 is Met with observed evidence above. The implementation is recorded as Implemented for conductor review and closure.
<!-- /ANCHOR:closure -->
