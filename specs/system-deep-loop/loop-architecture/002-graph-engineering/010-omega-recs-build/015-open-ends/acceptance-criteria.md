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
    last_updated_at: "2026-12-15T10:00:00Z"
    last_updated_by: "spec-closeout"
    recent_action: "Met all four criteria; strict validation and completion check passed"
    next_safe_action: "None; packet complete"
    blockers: []
    key_files:
      - "spec.md"
      - "plan.md"
      - "tasks.md"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-015-open-ends"
      parent_session_id: null
    completion_pct: 100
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
**Status:** Complete
**Date:** 2026-12-15
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given the four 2026-12-13 loop-conversation folders under `benchmark/reports/` and a report index that lists each one only through its inner `README.md`, When each of the four rows links `./<folder>/` and every cell is read from that folder's `source.md`, Then `check-documentation-drift.cjs` exits 0 and prints `"errors": []`, and the other five rows are unchanged. | `node .skilled/skills/system-deep-loop/runtime/scripts/check-documentation-drift.cjs` exits 0 with `"errors": []` (T004, T009). The link count prints 9 (T004). CHK-020, CHK-021. Observed 2026-12-15: the full run printed `"errors": []` at exit 0 with `"families": 3`, `--facts` also printed `"errors": []` at exit 0, and the link-count command printed 9. | Met | - |
| AC-002 | REQ-002 | Given the main merge that hit 21 conflicts because main removed the Devin, Cursor and DeepSeek Harness executors, When the operator decisions are recorded, Then Q007 names the merge and the answer `Resolve, then push`, Q008 names calibration on three DeepSeek Flash legs, Q009 names removal of all cost tracking and Q010 names work on the current branch, and each has one matching `### QNNN` verbatim appendix answer. | The decision record table lists Q007, Q008, Q009 and Q010 once each, and the appendix carries one `### QNNN` heading per id (T005, T006, T010). CHK-022. Observed 2026-12-15: the table count and the appendix count each printed 4, `rg -c 'Resolve, then push'` printed 2, and the appendix-heading-to-table-id diff printed nothing at exit 0. | Met | - |
| AC-003 | REQ-003 | Given the root `.cursor` and `.dsh` folders main left behind, When `find .cursor .dsh \( -type f -o -type l \)` counts their content, Then a folder with no entry is removed with `rmdir`, a folder with content stays, and the packet records both paths and the count. Today the command prints six entries, so both stay. | The root folder count over both paths printed 6, and the scratch record matches both paths on 4 lines (T007, T011). CHK-023. Observed 2026-12-15: the count printed 6, three entries in `.cursor/commands` as symlinks and three in `.dsh/prompts` as regular files, and the scratch count printed 4; neither folder was removed. | Met | - |
| AC-004 | REQ-004 | Given the proposal to make the closure suite's comment-hygiene stage ignore merged-in main content, When the packet closes, Then `spec.md` records the exclusion, neither `check-comment-hygiene.sh` nor `pre-commit` changed, and the checker raises no finding over the phase's Markdown, reporting the all-inputs-skipped exit the pre-commit treats as pass. | `git status --porcelain .skilled/skills/sk-code/sk-code-quality/scripts/check-comment-hygiene.sh .skilled/scripts/git-hooks/pre-commit` prints nothing, and the checker over the two Markdown files exits 2 with no finding line (T008). CHK-024. Observed 2026-12-15: `git status --porcelain` on both gate files printed nothing at exit 0, and the checker over `benchmark/reports/README.md` and `decision-record.md` exited 2 with no finding line. | Met | - |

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

Every criterion is Met and each names the command that was run and the line it printed. The drift check exits 0 with `"errors": []`, the four operator decisions and their appendix answers agree, the root folders stay with six recorded entries, and the comment-hygiene gate files are untouched.
<!-- /ANCHOR:closure -->
