---
title: "Acceptance Criteria: Phase 1: trigger-turn-placement-cue"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "trigger turn placement cue acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "hooks-plugins-extensions/spec-gate/006-open-gaps-fixes/001-trigger-turn-placement-cue"
    last_updated_at: "2026-12-13T14:30:00Z"
    last_updated_by: "claude-opus"
    recent_action: "Marked every criterion Met with test evidence"
    next_safe_action: "Commit the child"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-001-trigger-turn-placement-cue"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 1: trigger-turn-placement-cue

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 006-open-gaps-fixes/001-trigger-turn-placement-cue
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
| AC-001 | REQ-001 | Given a trigger prompt carrying a review report that quotes one existing packet on a `Scope:` line, When `classifyIntent` runs, Then the status is `open` with the SPEC FOLDER QUESTION | New test `a report scope mention keeps the spec-folder question open` passes; reproduction prints `{"status":"open"}` | Met | - |
| AC-002 | REQ-002 | Given the existing prompts `fix the login bug, use <folder>` and `implement the export pipeline, <NNN-name>`, When `classifyIntent` runs, Then each returns `satisfied` | Both WS2 self-bind tests pass in the 165/0 run | Met | - |
| AC-003 | REQ-003 | Given a cue phrase directly before an existing folder path, When `classifyIntent` runs, Then it returns `satisfied`, and the two-folder and missing-folder prompts return `open` | `every direct placement cue satisfies on the same turn` passes; two-folder and missing-folder controls pass | Met | - |
| AC-004 | REQ-004 | Given the 163-pass baseline, When `node --test` runs the whole `spec-gate-core.test.mjs`, Then it prints `fail 0` | `node --test` printed tests 168, pass 165, fail 0, skipped 3 | Met | - |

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

Every criterion is met with observed test evidence.
<!-- /ANCHOR:closure -->
