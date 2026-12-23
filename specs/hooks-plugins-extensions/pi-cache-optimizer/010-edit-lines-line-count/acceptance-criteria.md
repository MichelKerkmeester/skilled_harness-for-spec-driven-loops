---
title: "Acceptance Criteria: Give edit_lines the exact line count, check its edits and accept Pi 1.11.0 in the benchmark"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "edit lines line count acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "hooks-plugins-extensions/pi-cache-optimizer/010-edit-lines-line-count"
    last_updated_at: "2026-12-23T06:46:29Z"
    last_updated_by: "scaffold"
    recent_action: "Authored the acceptance criteria for this packet"
    next_safe_action: "Meet, waive or supersede the open criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-010-edit-lines-line-count"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Give edit_lines the exact line count, check its edits and accept Pi 1.11.0 in the benchmark

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** `hooks-plugins-extensions/pi-cache-optimizer/010-edit-lines-line-count`
**Level:** 2
**Status:** Complete
**Date:** 2026-12-23
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver | Verified-At |
|-------|-----|---------------------|--------------|--------|--------|-------------|
| AC-001 | REQ-001 | Given Pi 1.11.0's own read tool, When a file is read in full, with an offset, with a limit and truncated, with and without a final newline, Then each notice gives the file's exact line count | Notice cases in `hash-verified-edits.test.ts` and a run through Pi's real read tool. Real read tool: 1,295 reads, no wrong count. `.pi/extensions/pi-cache-optimizer/tests/hash-verified-edits.test.ts:86` | Met | - | 73259eecec9 |
| AC-002 | REQ-002 | Given an image, a read that shows no lines or a read whose shown lines changed in the file, When it is annotated, Then it carries no line-count notice, and a second pass changes nothing | Notice cases in `hash-verified-edits.test.ts`. 136 of 136 pass, and 5,400 changed-file cases gave no wrong count. `.pi/extensions/pi-cache-optimizer/tests/hash-verified-edits.test.ts:156` | Met | - | 73259eecec9 |
| AC-003 | REQ-003 | Given a wrong or missing `line_count`, When `edit_lines` runs, Then it is refused as before | `git diff` shows no change inside `validateEdits` and its tests pass. No diff inside `validateEdits`, and 1,080 wrong counts were refused. `.pi/extensions/pi-cache-optimizer/tests/hash-verified-edits.test.ts:586` | Met | - | 73259eecec9 |
| AC-004 | REQ-004 | Given the registered tool, When its description, guidelines and schema are read, Then they say to copy `line_count` from the notice and none says to count | Tool text case in `hash-verified-edits.test.ts`. Passes. `.pi/extensions/pi-cache-optimizer/tests/hash-verified-edits.test.ts:570` | Met | - | 73259eecec9 |
| AC-005 | REQ-005 | Given an edit that leaves a flagged comment, When `edit_lines` succeeds, Then the result carries the finding, and a refused call stays as it is | `node --test .skilled/hooks/post-edit-quality/tests/*.test.cjs`. 14 of 14 pass. `.skilled/hooks/post-edit-quality/tests/pi-post-edit-quality.test.cjs:11` | Met | - | 73259eecec9 |
| AC-006 | REQ-006 | Given Pi 1.11.0, When the Pi leg runs its preflight, Then it passes, and 1.10.0 is refused | `behavior-bench-run.test.cjs` and `preflightLeg` against the installed Pi. Passes, and `preflightLeg` returned 1.11.0. `.skilled/skills/system-deep-loop/shared/behavior-benchmark/tests/behavior-bench-run.test.cjs:911` | Met | - | 73259eecec9 |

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

All six criteria are met at the recorded commit. The drop in refusals (SC-003) can only be seen in real Pi sessions after release and does not block closing.
<!-- /ANCHOR:closure -->
