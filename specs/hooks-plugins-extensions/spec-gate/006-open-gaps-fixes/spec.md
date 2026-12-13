---
title: "Feature Specification: Fix the open spec-gate gaps from the 005 research ranking"
description: "Fix six open spec-gate gaps and correct one stale record, in the ranked order the 005 research verified against the code."
trigger_phrases:
  - "open gaps fixes phase parent spec"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "hooks-plugins-extensions/spec-gate/006-open-gaps-fixes"
    last_updated_at: "2026-04-11T00:00:00Z"
    last_updated_by: "template-author"
    recent_action: "Phase parent created, child phases own continuity"
    next_safe_action: "Plan or resume a child phase folder"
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

# Feature Specification: Fix the open spec-gate gaps from the 005 research ranking

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-13 |
| **Branch** | `worktrees/748-spec-gate-open-gaps-fixes` |
| **Parent Spec** | `../spec.md` |
| **Parent Packet** | scaffold/006-open-gaps-fixes |
| **Predecessor** | 005-open-gaps-research |
| **Successor** | None |
| **Handoff Criteria** | Every child passes `validate.sh --strict` and its gap test passes in `spec-gate-core.test.mjs` or the Stop hook suite |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The spec gate can bind a session to a packet the operator never chose: a first prompt that only quotes one packet path, or a menu answer to a question that was not about placement. In linked worktrees the Stop hook reads the main checkout, so captured answers wait for a manual save. Runtimes that relay a deferral never auto-bind a detected packet, the agent-report filter knows one literal wrapper, containment assumes POSIX separators, and one recorded limitation is stale.

### Purpose
Every gate binding comes from an operator choice, and the gate behaves the same in a worktree and on every runtime it supports.

> **Phase-parent note:** This spec.md is the ONLY authored document at the parent level. All detailed planning, task breakdowns, checklists, and decisions live in the child phase folders listed in the Phase Documentation Map below. This keeps the parent from drifting stale as phases execute and pivot.
<!-- /ANCHOR:problem -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Gaps 3, 1, 4, 2, 6 and 7 from `../005-open-gaps-research/research/research.md`, one child each, in ranked order
- Gap 8: correct the stale registration-count limitation in packet 002

### Out of Scope
- Gap 5 (Cursor answers): worktree 747 removes the Cursor runtime
- Cursor, Devin and DSH adapters: removed by worktree 747, so no child edits them
- Main-checkout auto-bind: a requirement change, not a gap fix

### Files to Change
[Summary table of files touched across all phases — for audit trail only; per-phase detail lives in each child's plan.md]

| File Path | Change Type | Phase | Description |
|-----------|-------------|-------|-------------|
| `.skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs` | Modify | 001, 003, 004, 005, 006 | Gate decisions and containment |
| `.skilled/skills/system-spec-kit/runtime/hooks/claude/session-stop.ts` | Modify | 002, 006 | Session root and bound-path rule |
| `.skilled/hooks/decision-capture/claude/decision-capture-posttooluse.mjs` | Modify | 002 | Capture queue root |
| `.skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs` | Modify | 001, 003, 004, 005, 006 | Gap tests |
| `specs/hooks-plugins-extensions/spec-gate/002-spec-gate-ask-reduction/implementation-summary.md` | Modify | 007 | Stale limitation entry |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:phase-map -->
## PHASE DOCUMENTATION MAP

> This spec uses phased decomposition. Each phase is an independently executable child spec folder. All implementation details (plan, tasks, checklist, decisions, continuity) live inside the phase children.

| Phase | Folder | Focus | Status |
|-------|--------|-------|--------|
| 1 | 001-trigger-turn-placement-cue/ | Gap 3: bind a quoted path on the trigger turn only with a placement cue | Complete |
| 2 | 002-session-root-resolver/ | Gap 1: one session root for Stop, the gate hooks and the capture writer | Complete |
| 3 | 003-question-destination-intent/ | Gap 4: bind a question-tool answer only for a destination question | Complete |
| 4 | 004-detection-attempt-flag/ | Gap 2: run detection once per session, independent of the deferral marker | Complete |
| 5 | 005-report-provenance-adapters/ | Gap 6: agent-report wrappers stripped by a named list, not one literal | Complete |
| 6 | 006-windows-path-containment/ | Gap 7: separator-agnostic containment and absolute-path checks | Complete |
| 7 | 007-stale-limitation-records/ | Gap 8: correct the stale registration-count record | Complete |

### Phase Transition Rules

- Each phase MUST pass `validate.sh` independently before the next phase begins
- Parent spec tracks aggregate progress via this map
- Use `/speckit:resume [parent-folder]/[NNN-phase]/` to resume a specific phase
- Run `validate.sh --recursive` on parent to validate all phases as integrated unit

### Phase Handoff Criteria

| From | To | Criteria | Verification |
|------|-----|----------|--------------|
| 001-trigger-turn-placement-cue | 002-session-root-resolver | The predecessor passes `validate.sh --strict` and its gap test passes | `node --test .skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs` exits 0 |
| 002-session-root-resolver | 003-question-destination-intent | The predecessor passes `validate.sh --strict` and its gap test passes | `node --test .skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs` exits 0 |
| 003-question-destination-intent | 004-detection-attempt-flag | The predecessor passes `validate.sh --strict` and its gap test passes | `node --test .skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs` exits 0 |
| 004-detection-attempt-flag | 005-report-provenance-adapters | The predecessor passes `validate.sh --strict` and its gap test passes | `node --test .skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs` exits 0 |
| 005-report-provenance-adapters | 006-windows-path-containment | The predecessor passes `validate.sh --strict` and its gap test passes | `node --test .skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs` exits 0 |
| 006-windows-path-containment | 007-stale-limitation-records | The predecessor passes `validate.sh --strict` and its gap test passes | `node --test .skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs` exits 0 |
<!-- /ANCHOR:phase-map -->

---

<!-- ANCHOR:questions -->
## 4. OPEN QUESTIONS

- None blocking. Gap 1 decides how already-queued main-checkout answers are found, inside child 002.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Phase children**: See sub-folders `[0-9][0-9][0-9]-*/` for per-phase spec.md, plan.md, tasks.md
- **Parent Spec**: See `../spec.md`
- **Graph Metadata**: See `graph-metadata.json` for `derived.last_active_child_id` pointer
