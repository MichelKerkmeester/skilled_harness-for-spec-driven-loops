---
title: "Acceptance Criteria: Phase 3: packets-folders-and-docs"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "packets folders and docs acceptance criteria"
  - "phase 3 packets folders and docs acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-cli-orchestration/runtime-lifecycle/005-cli-devin-cursor-dsh-deprecation/003-packets-folders-and-docs"
    last_updated_at: "2026-12-13T00:00:00Z"
    last_updated_by: "deepseek-v4.1-flash"
    recent_action: "Authored the acceptance criteria for this packet"
    next_safe_action: "Meet, waive or supersede the open criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-003-packets-folders-and-docs"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 3: packets-folders-and-docs

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 003-packets-folders-and-docs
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
| AC-001 | REQ-001 | Given the worktree, When `ls -d .devin .cursor .dsh` and `ls -d .skilled/skills/system-cli-orchestration/cli-{devin,cursor,deepseek-harness}` run, Then all six paths report no such file | T006 and T007 in `tasks.md` | Unmet | - |
| AC-002 | REQ-002 | Given the hub, When the conformance gate runs with the hub path, Then it prints `3b: mode-registry.json declares 5 modes` and `OK: parent-skill-check` | T023 in `tasks.md` | Unmet | - |
| AC-003 | REQ-003 | Given the repository, When the residue checker runs with `--area docs`, Then it prints `residue area=docs hits=0` and exits 0 | T026 in `tasks.md` | Unmet | - |
| AC-004 | REQ-004 | Given the root and skill documents, When they are read, Then they describe five executors and five runtimes and name none of the removed three | T015 to T022 in `tasks.md` | Unmet | - |
| AC-005 | REQ-005 | Given the hub surfaces, When the catalog and playbook validators run, Then they report `PASS: 0 violations` and `violations=0` | T024 and T025 in `tasks.md` | Unmet | - |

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

AC-001 is unmet until the six folders are deleted and the same `ls` reports no such file for each path.
<!-- /ANCHOR:closure -->
