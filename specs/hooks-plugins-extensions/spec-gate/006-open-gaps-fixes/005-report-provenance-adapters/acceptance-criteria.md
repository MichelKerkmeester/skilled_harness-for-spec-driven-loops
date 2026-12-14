---
title: "Acceptance Criteria: Phase 5: report-provenance-adapters"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "report provenance adapters acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "hooks-plugins-extensions/spec-gate/006-open-gaps-fixes/005-report-provenance-adapters"
    last_updated_at: "2026-12-13T15:30:00Z"
    last_updated_by: "claude-opus"
    recent_action: "Authored the acceptance criteria for gap 6"
    next_safe_action: "Dispatch the code change after child 004 commits"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-005-report-provenance-adapters"
      parent_session_id: null
    completion_pct: 15
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 5: report-provenance-adapters

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 006-open-gaps-fixes/005-report-provenance-adapters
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
| AC-001 | REQ-001 | Given the change, When `rg -n "task-notification"` runs on the core and on the Claude classify adapter, Then the core prints nothing and the adapter prints its list | `rg -n "task-notification"` prints nothing on the core and prints `CLAUDE_REPORT_WRAPPERS` at `hooks/claude/spec-gate-classify.mjs:16` | Met | - |
| AC-002 | REQ-002 | Given a report-only `<task-notification>` payload, When it runs through the Claude adapter, Then the gate state is unchanged, and the existing wrapper tests pass with the list passed | `spec-gate-claude.test.mjs:163` passes with the state file byte-identical; the reviewer saw the gate become satisfied without the list; five core wrapper tests pass with the list | Met | - |
| AC-003 | REQ-003 | Given two wrapper names, When a report-only prompt uses the second, Then state is unchanged, and mixed operator text still classifies | `spec-gate-core.test.mjs:2156` and `:2175` pass; the report-only one fails against the pre-change core | Met | - |
| AC-004 | REQ-004 | Given a prompt naming the tag in prose and the whole suites, When they run, Then the prose is kept and both suites print `fail 0` | Prose test `spec-gate-core.test.mjs:2120` passes; core 176 tests, 173 pass, 0 fail, 3 skipped; Claude 15/15 | Met | - |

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

Every criterion is Met with observed evidence, and the code review returned APPROVED.
<!-- /ANCHOR:closure -->
