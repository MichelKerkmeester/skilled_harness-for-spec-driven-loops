---
title: "Acceptance Criteria: Phase 2: runtime-hosting-support"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "runtime hosting support acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-cli-orchestration/runtime-lifecycle/005-cli-devin-cursor-dsh-deprecation/002-runtime-hosting-support"
    last_updated_at: "2026-12-13T00:00:00Z"
    last_updated_by: "deepseek-v4-1-flash"
    recent_action: "Authored the acceptance criteria for this packet"
    next_safe_action: "Meet, waive or supersede the open criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-002-runtime-hosting-support"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 2: runtime-hosting-support

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 002-runtime-hosting-support
**Level:** 2
**Status:** Planned
**Date:** 2026-12-13
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given the hook tree, When `residue-check.cjs --area hooks` runs, Then it prints `residue area=hooks hits=0` and `find` over `.skilled/hooks` prints no cursor, devin or dsh folder outside cli-dispatch | `tasks.md` T024. The command and its output | Unmet | - |
| AC-002 | REQ-002 | Given the spec-kit runtime, When the two mirror checks run, Then `sync-hook-registrations.cjs --check` and `sync-runtime-mirrors.cjs --check` exit 0 and `ls runtime/hooks` lists no cursor, devin or dsh entry | `tasks.md` T012 and T027. Both commands and their output | Unmet | - |
| AC-003 | REQ-003 | Given the tooling folders, When `residue-check.cjs --area tooling` runs, Then it prints `residue area=tooling hits=0` and exits 0 | `tasks.md` T025. The command and its output | Unmet | - |
| AC-004 | REQ-004 | Given each touched suite, When it reruns, Then it reports no failure outside the T002 baseline minus the deleted cases | `tasks.md` T026 to T030. Each suite's summary line | Unmet | - |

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

AC-001 is unmet until the hooks residue command prints `hits=0`.
<!-- /ANCHOR:closure -->
