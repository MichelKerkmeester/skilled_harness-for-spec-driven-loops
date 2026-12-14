---
title: "Acceptance Criteria: Phase 15: open-ends"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "open ends acceptance criteria"
  - "report index acceptance"
  - "main merge decision acceptance"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/015-open-ends"
    last_updated_at: "2026-12-14T13:40:00Z"
    last_updated_by: "spec-worker"
    recent_action: "Authored the acceptance criteria for this packet"
    next_safe_action: "Meet, waive or supersede the open criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-015-open-ends"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 15: open-ends

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/015-open-ends
**Level:** 2
**Status:** Draft
**Date:** 2026-12-14
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given the four 2026-12-13 loop-conversation folders under `benchmark/reports/` and a report index that lists each one only through its inner `README.md`, When each of the four rows links `./<folder>/` and every cell is read from that folder's `source.md`, Then `check-documentation-drift.cjs` exits 0 and prints `"errors": []`, and the other five rows are unchanged. | `node .skilled/skills/system-deep-loop/runtime/scripts/check-documentation-drift.cjs` exits 0 with `"errors": []` (T004, T009). The link count prints 9 (T004). CHK-020, CHK-021. | Unmet | - |
| AC-002 | REQ-002 | Given the main merge that hit 21 conflicts because main removed the Devin, Cursor and DeepSeek Harness executors, When the operator decisions are recorded, Then Q007 names the merge and the answer `Resolve, then push`, Q008 names calibration on three DeepSeek Flash legs, Q009 names removal of all cost tracking and Q010 names work on the current branch, and each has one matching `### QNNN` verbatim appendix answer. | `rg -c '^\| Q0(07\|08\|09\|10) \|' specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/decision-record.md` prints 4, and `rg -c '^### Q0(07\|08\|09\|10)$'` on the same file prints 4 (T005, T006, T010). CHK-022. | Unmet | - |
| AC-003 | REQ-003 | Given the root `.cursor` and `.dsh` folders main left behind, When `find .cursor .dsh \( -type f -o -type l \)` counts their content, Then a folder with no entry is removed with `rmdir`, a folder with content stays, and the packet records both paths and the count. Today the command prints six entries, so both stay. | `find .cursor .dsh \( -type f -o -type l \) \| wc -l` prints 6, and `rg -c '\.cursor\|\.dsh' scratch/open-ends-facts.txt` prints 2 or more (T007, T011). CHK-023. | Unmet | - |
| AC-004 | REQ-004 | Given the proposal to make the closure suite's comment-hygiene stage ignore merged-in main content, When the packet closes, Then `spec.md` records the exclusion, neither `check-comment-hygiene.sh` nor `pre-commit` changed, and the checker raises no finding over the phase's Markdown, reporting the all-inputs-skipped exit the pre-commit treats as pass. | `git status --porcelain .skilled/skills/sk-code/sk-code-quality/scripts/check-comment-hygiene.sh .skilled/scripts/git-hooks/pre-commit` prints nothing, and the checker over the two Markdown files exits 2 with no finding line (T008). CHK-024. | Unmet | - |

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

**Closeable:** No

AC-001 is unmet: the full documentation drift run still exits 1 until the four report rows link their run folders.
<!-- /ANCHOR:closure -->
