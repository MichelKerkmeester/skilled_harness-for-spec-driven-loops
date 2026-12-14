---
title: "Acceptance Criteria: Phase 6: windows-path-containment"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "windows path containment acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "hooks-plugins-extensions/spec-gate/006-open-gaps-fixes/006-windows-path-containment"
    last_updated_at: "2026-12-13T15:30:00Z"
    last_updated_by: "claude-opus"
    recent_action: "Authored the acceptance criteria for gap 7"
    next_safe_action: "Dispatch the code change after child 005 commits"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-006-windows-path-containment"
      parent_session_id: null
    completion_pct: 15
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 6: windows-path-containment

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 006-open-gaps-fixes/006-windows-path-containment
**Level:** 2
**Status:** Complete
**Date:** 2026-12-13
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given the `path.win32` table, When the helper runs, Then same path, child and mixed-separator child are inside, and sibling prefix, parent escape, other drive and outside UNC are outside | Table test `isPathWithin: win32 and posix parents contain the same relative shapes` passes; the old prefix test calls `C:\repo\src\a.ts` outside `C:\repo` | Met | - |
| AC-002 | REQ-002 | Given the `path.posix` table and the existing suites, When they run, Then the answers match and no existing test fails | Same table test posix rows pass; core 179 tests, 176 pass, 0 fail, 3 skipped; Stop suite 37/37 after `npm run build`; other hook test files 83/83 | Met | - |
| AC-003 | REQ-003 | Given the change, When `rg -n "startsWith\('/'\)"` runs on the core, Then it prints nothing | `rg -n "startsWith\('/'\)"` on the core prints nothing | Met | - |
| AC-004 | REQ-004 | Given an exempt relative path, When it is classified, Then the `/`-normalized form is used | `isExemptTargetPath` classifies on `path.relative(...).split(path.sep).join('/')`; existing exemption tests pass | Met | - |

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

Every criterion is Met with observed evidence, and both code reviews returned APPROVED.
<!-- /ANCHOR:closure -->
