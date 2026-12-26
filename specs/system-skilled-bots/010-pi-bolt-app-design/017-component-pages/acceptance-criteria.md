---
title: "Acceptance Criteria: Phase 17: component-pages"
description: "The criteria that decide whether phase 17 may close."
trigger_phrases:
  - "component pages acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/010-pi-bolt-app-design/017-component-pages"
    last_updated_at: "2026-12-26T20:40:00Z"
    last_updated_by: "claude-code"
    recent_action: "Met all five criteria"
    next_safe_action: "Review the pages when a part changes"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "2fdf3014-90ce-41cd-9227-a76ea9fdb63a"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 17: component-pages

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 017-component-pages
**Level:** 2
**Status:** Complete
**Date:** 2026-12-26
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver | Verified-At |
|-------|-----|---------------------|--------------|--------|--------|-------------|
| AC-001 | REQ-001 | Given the 35 parts of the gallery table, When the check walks the folder, Then each has a page and two links that lead to its source and to a picture | `every_component_has_its_page_and_picture` in `tests/gallery.rs` passes. The gallery test passes, 6 of 6 | Met | - | 2026-12-26 |
| AC-002 | REQ-002 | Given a page without one state name or a picture of other frames, When the gallery test runs, Then it fails and names the part | The same test run once with a changed page and once with an old picture. It failed on a page without one state name and on a picture of other frames, and named the part both times | Met | - | 2026-12-26 |
| AC-003 | REQ-003 | Given the frames of the gallery, When the script runs, Then it writes 33 pictures and names no missing sign | Exit code of `component_pictures.py`, and the pictures looked at in `scratch/page-review.md`. Exit 0, 33 pictures, all looked at | Met | - | 2026-12-26 |
| AC-004 | REQ-004 | Given a finished page, When a reader who did not write it compares it with the source, Then no claim is wrong | `scratch/page-review.md` has a row per part and no open wrong claim. 35 rows, every wrong claim repaired | Met | - | 2026-12-26 |
| AC-005 | REQ-005 | Given the skill, When it is searched for the old list, Then nothing links to it | `git grep "components/index.md" .skilled` finds nothing in the skill. The search finds nothing | Met | - | 2026-12-26 |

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

All 5 criteria are met.
<!-- /ANCHOR:closure -->
