---
title: "Feature Specification: Hapimatic learnings: five spec-kit improvement phases"
description: "Phase parent for five spec-kit improvements drawn from the reviewed Hapimatic learnings: phase map drift, evidence bound to state, cli fan-out output checks, parallel task overlap and a retry-loop stall advisory."
trigger_phrases:
  - "hapimatic learnings phase parent spec"
  - "hapimatic learnings spec-kit improvements"
  - "phase map status drift evidence fingerprint fanout audit"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-speckit/spec-authoring-and-continuity/010-hapimatic-learnings"
    last_updated_at: "2026-12-17T06:30:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Planned the five child phases and filled the phase map"
    next_safe_action: "Pick a child phase and run /speckit:implement on it"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "template-session"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: phase-parent-spec | v2.3 -->

<!-- SPECKIT_LEVEL: 2 -->
<!-- CONTENT DISCIPLINE: PHASE PARENT
  FORBIDDEN content (do NOT author at phase-parent level):
    - merge/migration/consolidation narratives (consolidate*, merged from, renamed from, collapsed, X→Y, reorganization history)
    - migrated from, ported from, originally in
    - heavy docs: plan.md, tasks.md, decision-record.md, implementation-summary.md — these belong in child phase folders only
  REQUIRED content (MUST author at phase-parent level):
    - Root purpose: what problem does this entire phased decomposition solve?
    - Sub-phase list: which child phase folders exist and what each one does
    - What needs done: the high-level outcome the phases work toward
-->

# Feature Specification: Hapimatic learnings: five spec-kit improvement phases

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Draft |
| **Created** | 2026-12-17 |
| **Branch** | `main` |
| **Parent Spec** | None (top-level packet in the `system-speckit/spec-authoring-and-continuity` track) |
| **Parent Packet** | system-speckit/spec-authoring-and-continuity |
| **Predecessor** | None |
| **Successor** | None |
| **Handoff Criteria** | Every child is planned with spec, plan, tasks, acceptance criteria and goal, and `validate.sh --recursive --strict` on this parent prints `RESULT: PASSED` |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
Spec-kit trusts several claims it never checks. A phase parent's map can say Pending for a child that is Complete. A task's Verify evidence can go stale when the files it checked change, and nothing notices. The cli fan-out path may accept what a child run reports about itself. Two parallel tasks in `/speckit:implement` can edit the same file. And the rule to stop after three failed fixes for one symptom has no hook behind it. A review of the Hapimatic project's patterns named each of these gaps, and each one costs the operator a hand check today.

### Purpose
Turn each reviewed Hapimatic learning into a small, warn-first spec-kit check that catches the drift before the operator has to.

> **Phase-parent note:** This spec.md is the ONLY authored document at the parent level. All detailed planning, task breakdowns, checklists, and decisions live in the child phase folders listed in the Phase Documentation Map below. This keeps the parent from drifting stale as phases execute and pivot.
<!-- /ANCHOR:problem -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- A validator rule that flags phase map rows whose status disagrees with the child's own spec.md.
- A per-packet watch set and a `verified_at` commit on evidence rows, with a warn-only staleness rule.
- An audit of where the cli fan-out path accepts child results, and a validation-on-write fix plan.
- A pure overlap check over `[P]` task touched-files lists before `/speckit:implement` fans out.
- An advisory hook concern that notices the same tool failing three times in one session.

### Out of Scope
- Building any of the five changes. This packet plans them, and each child is built later.
- A runner that re-executes Verify commands. Phase 002 records it as a later opt-in.
- Wiring the deep-loop write-set conflict graph into implement. Phase 004 records it as an alternative only.

### Files to Change
Audit trail only. Each child's plan.md carries the per-phase detail.

| File Path | Change Type | Phase | Description |
|-----------|-------------|-------|-------------|
| `.skilled/skills/system-spec-kit/runtime/cli/spec/` validator rules | Create | 001, 002 | New drift and evidence-staleness rules |
| `.skilled/commands/speckit/complete.md` and its assets | Modify | 001 | Sync the phase map at closeout |
| `.skilled/skills/system-cli-orchestration/shared/` and the fan-out runner | Modify | 003 | Validate child results on write |
| `.skilled/commands/speckit/implement.md` and its assets | Modify | 004 | Serialize overlapping parallel tasks |
| `.skilled/hooks/` new concern, `README.md`, `hook-flags.env.example` | Create, Modify | 005 | Retry-loop stall advisory |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:phase-map -->
## PHASE DOCUMENTATION MAP

> This spec uses phased decomposition. Each phase is an independently executable child spec folder. All implementation details (plan, tasks, checklist, decisions, continuity) live inside the phase children.

| Phase | Folder | Focus | Status |
|-------|--------|-------|--------|
| 1 | 001-phase-map-status-drift/ | Validator rule that flags phase map rows out of step with child status, plus a write-mode sync at closeout | Complete |
| 2 | 002-evidence-state-fingerprint/ | Watch set and `verified_at` commit on evidence rows, warn when watched files change after it | Complete |
| 3 | 003-cli-fanout-output-audit/ | Audit where cli fan-out accepts child results, then plan validation on write | Complete |
| 4 | 004-parallel-task-overlap-check/ | Pure overlap check over `[P]` task files before implement fans out | Complete |
| 5 | 005-retry-loop-stall-detector/ | Advisory hook concern for the same tool failing three times in a session | Complete |

### Phase Transition Rules

- Each phase MUST pass `validate.sh` independently before the next phase begins
- Parent spec tracks aggregate progress via this map
- Use `/speckit:resume [parent-folder]/[NNN-phase]/` to resume a specific phase
- Run `validate.sh --recursive` on parent to validate all phases as integrated unit

### Phase Handoff Criteria

The five phases touch separate surfaces, so no phase depends on another's build. Each handoff only asks that the earlier phase be planned and strict-valid.

| From | To | Criteria | Verification |
|------|-----|----------|--------------|
| 001-phase-map-status-drift | 002-evidence-state-fingerprint | Phase 001 is planned and strict-valid | `validate.sh <parent>/001-phase-map-status-drift --strict` prints `RESULT: PASSED` |
| 002-evidence-state-fingerprint | 003-cli-fanout-output-audit | Phase 002 is planned and strict-valid | `validate.sh <parent>/002-evidence-state-fingerprint --strict` prints `RESULT: PASSED` |
| 003-cli-fanout-output-audit | 004-parallel-task-overlap-check | Phase 003 is planned and strict-valid | `validate.sh <parent>/003-cli-fanout-output-audit --strict` prints `RESULT: PASSED` |
| 004-parallel-task-overlap-check | 005-retry-loop-stall-detector | Phase 004 is planned and strict-valid | `validate.sh <parent>/004-parallel-task-overlap-check --strict` prints `RESULT: PASSED` |
<!-- /ANCHOR:phase-map -->

---

<!-- ANCHOR:questions -->
## 4. OPEN QUESTIONS

- Which phase to build first. The phases are independent, so the order is the operator's call.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Phase children**: See sub-folders `[0-9][0-9][0-9]-*/` for per-phase spec.md, plan.md, tasks.md
- **Graph Metadata**: See `graph-metadata.json` for `derived.last_active_child_id` pointer
