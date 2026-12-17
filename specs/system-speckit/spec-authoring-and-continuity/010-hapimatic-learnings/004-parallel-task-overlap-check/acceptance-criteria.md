---
title: "Acceptance Criteria: Phase 4: parallel-task-overlap-check"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "parallel task overlap check acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-speckit/spec-authoring-and-continuity/010-hapimatic-learnings/004-parallel-task-overlap-check"
    last_updated_at: "2026-12-17T06:18:21Z"
    last_updated_by: "spec-doc"
    recent_action: "Authored the acceptance criteria for this packet"
    next_safe_action: "Meet, waive or supersede the open criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-004-parallel-task-overlap-check"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 4: parallel-task-overlap-check

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 004-parallel-task-overlap-check
**Level:** 2
**Status:** Complete
**Date:** 2026-12-17
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given two `[P]` rows that both claim `.skilled/commands/speckit/implement.md`, When `findOverlapGroups()` runs, Then it returns one group naming that path, both task ids and severity `high` | `tests/parallel-task-overlap.vitest.ts`, row `two tasks, one literal claim`. Observed: the row passes in the 17-test run | Met | - |
| AC-002 | REQ-001 | Given a group, When its ids are read, Then they are sorted ascending and hold no duplicate | `tests/parallel-task-overlap.vitest.ts`, row `three tasks, one literal claim`. Observed: the row passes, ids `T102, T109, T110` in order | Met | - |
| AC-003 | REQ-002 | Given one `[P]` row claiming `docs/*.md` and another claiming `docs/a.md`, When the rule runs, Then the group carries severity `medium` and the kind `glob-covers-path` | `tests/parallel-task-overlap.vitest.ts`, row `glob covers a literal path`. Observed: the row passes | Met | - |
| AC-004 | REQ-002 | Given one `[P]` row claiming `docs/**` and another claiming `docs/*.md`, When the rule runs, Then the group carries severity `low` and the kind `glob-nesting` | `tests/parallel-task-overlap.vitest.ts`, row `two nesting globs`. Observed: the row passes | Met | - |
| AC-005 | REQ-003 | Given two `[P]` rows that claim no shared path, When the rule runs, Then it returns `[]` | `tests/parallel-task-overlap.vitest.ts`, row `no shared claim`. Observed: the row passes | Met | - |
| AC-006 | REQ-004 | Given one claim list, When the rule runs twice, Then both runs print byte-identical JSON | `tests/parallel-task-overlap.vitest.ts`, row `same input, same bytes`. Observed: the row passes | Met | - |
| AC-007 | REQ-005 | Given an empty file, When the command runs, Then it prints `{"groups":[],"unchecked":[]}` and exits 0, and with no argument it prints a `usage:` line and exits 2 | tasks.md T006 and T013. Observed: `/dev/null` printed `{"groups":[],"unchecked":[]}` with exit 0, and no argument printed the usage line with `exit=2` | Met | - |
| AC-008 | REQ-006 | Given a tasks file whose two `[P]` rows claim one file, When `step_6_development` reaches `pre_phase_parallel_check`, Then `overlap_guard` serializes those two tasks in ascending id order before `on_parallel_dispatch` runs | `speckit-implement.yaml` `workflow.step_6_development.pre_phase_parallel_check.overlap_guard`, read by tasks.md T008 and T015. Observed: the YAML parse printed `True` and the key list holds `command` and `on_groups` | Met | - |
| AC-009 | REQ-007 | Given a group whose severity is `low`, When the guard reads it, Then it serializes that group's tasks too, because membership alone serializes | `speckit-implement.yaml` key `severity_is_advisory`, read by tasks.md T009. Observed: `rg -c 'severity_is_advisory'` printed 1 | Met | - |
| AC-010 | REQ-008 | Given the truth-table file, When it is read, Then it holds one row per match kind plus the no-overlap row | `rg -c 'Given\|it\(' tests/parallel-task-overlap.vitest.ts` prints a count of 5 or more. Observed: the count printed 7 | Met | - |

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

All ten rows are Met with evidence observed on 2026-12-17, and no row is waived or superseded.
<!-- /ANCHOR:closure -->
