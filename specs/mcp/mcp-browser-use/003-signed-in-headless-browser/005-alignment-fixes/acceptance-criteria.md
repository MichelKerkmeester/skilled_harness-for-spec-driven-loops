---
title: "Acceptance Criteria: Phase 5: alignment-fixes"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "alignment fixes acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "mcp/mcp-browser-use/003-signed-in-headless-browser/005-alignment-fixes"
    last_updated_at: "2026-12-16T16:30:00Z"
    last_updated_by: "claude"
    recent_action: "Filled the criteria from the fixes and their checks"
    next_safe_action: "Ask the operator before pushing Skilled"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "70dd3d6b-e101-4709-926b-185b30d8c18c"
      parent_session_id: null
    completion_pct: 95
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 5: alignment-fixes

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 005-alignment-fixes
**Level:** 2
**Status:** In Progress
**Date:** 2026-12-16
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given the fixed script, When its suite runs, Then it prints `36 passed, 0 failed` | `bash .skilled/skills/mcp-browser-use/shared/scripts/tests/headless-profile.test.sh` printed `Results: 36 passed, 0 failed`. Recorded at tasks.md:64 | Met | - |
| AC-002 | REQ-002 | Given the fixed doctor, When its suite runs, Then it prints `25 passed, 0 failed` | `bash .skilled/commands/doctor/scripts/tests/mcp-doctor.test.sh` printed `Results: 25 passed, 0 failed`. Recorded at tasks.md:64 | Met | - |
| AC-003 | REQ-003 | Given the reconciled docs, When `validate.sh --strict` runs on the parent and phases 001 to 004, Then each prints `RESULT: PASSED` | All five printed `RESULT: PASSED`, each phase with full AC coverage. Recorded at tasks.md:56 | Met | - |
| AC-004 | REQ-004 | Given a scratch copy of the Skilled graph database patched with this tree's metadata, When the headless and Peekaboo setup probes run, Then each goes top-1 to its owning skill | mcp-browser-use 0.95 and mcp-code-mode 0.85, and both controls held. Recorded at tasks.md:65 | Met | - |
| AC-005 | REQ-005 | Given the new entries, When each catalog and playbook validator runs, Then each passes | Aside, Bladebro and Chrome DevTools catalogs and playbooks PASS, Code Mode counts 30 scenarios. Recorded at tasks.md:51 | Met | - |
| AC-006 | REQ-006 | Given the release notes, When `check-release-coverage.cjs --scope RUN/scope.json --repo .` runs, Then it prints `STATUS=OK` | Printed `STATUS=OK required=6 missing=0`. Recorded at tasks.md:55 | Met | - |
| AC-007 | REQ-007 | Given the rebuilt skill graph, When the alignment check reruns on the new range, Then no in-scope finding is open | `recheck.md` lists 0 new findings, and its 2 open ones (C-02, D-5) are out of scope per spec.md. Recorded at tasks.md:67 | Met | - |
| AC-008 | REQ-007 | Given the rebuilt skill graph, When `skill-graph-freshness.cjs --strict` runs, Then it prints SIGNAL DRIFT none | Printed `SIGNAL DRIFT compiled vs disk: none`. Recorded at tasks.md:66 | Met | - |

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

Every criterion is met. The Skilled push still waits on the operator, outside this packet's criteria.
<!-- /ANCHOR:closure -->
