---
title: "Acceptance Criteria: Phase 2: session-root-resolver"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "session root resolver acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "hooks-plugins-extensions/spec-gate/006-open-gaps-fixes/002-session-root-resolver"
    last_updated_at: "2026-12-13T14:45:00Z"
    last_updated_by: "claude-opus"
    recent_action: "Marked every criterion Met with test evidence"
    next_safe_action: "Commit the child"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-002-session-root-resolver"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 2: session-root-resolver

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 006-open-gaps-fixes/002-session-root-resolver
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
| AC-001 | REQ-001 | Given `CLAUDE_PROJECT_DIR` set to a main checkout and `input.cwd` inside its linked worktree, When `resolveStopProjectDir` runs, Then it returns the worktree root | `resolves a payload cwd to its linked worktree before using the configured project directory` passes | Met | - |
| AC-002 | REQ-002 | Given an answer queued through the capture core and a gate bound in the worktree, When `autoRecordDecisions` runs on the resolved root, Then it returns `recorded` with one row in the worktree packet | `records queued answers in the linked worktree packet selected by payload cwd` passes and asserts the main packet stays empty | Met | - |
| AC-003 | REQ-003 | Given no `input.cwd`, When the resolver runs, Then it returns `CLAUDE_PROJECT_DIR`, and with neither it returns `process.cwd()` | Same resolver test asserts the env and `process.cwd()` fallbacks | Met | - |
| AC-004 | REQ-004 | Given the suite baseline, When the whole `hook-session-stop.vitest.ts` runs, Then no new failure appears | `npx vitest run tests/hook-session-stop.vitest.ts` printed 37 passed (baseline 35); related replay and env-drift suites 10/10 | Met | - |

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
