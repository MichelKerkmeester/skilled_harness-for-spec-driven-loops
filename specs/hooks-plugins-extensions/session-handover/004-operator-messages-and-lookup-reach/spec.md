---
title: "Feature Specification: Carry operator messages across hops and make the history lookup reach"
description: "Four session handover changes, one phase each: lookup reach, carried operator messages, a single recovery instruction and a live test on every runtime."
trigger_phrases:
  - "operator messages and lookup reach phase parent spec"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "hooks-plugins-extensions/session-handover/004-operator-messages-and-lookup-reach"
    last_updated_at: "2026-04-11T00:00:00Z"
    last_updated_by: "template-author"
    recent_action: "All four phases are complete"
    next_safe_action: "None, all phases are complete"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "template-session"
      parent_session_id: null
    completion_pct: 100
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

# Feature Specification: Carry operator messages across hops and make the history lookup reach

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-30 |
| **Branch** | `main` |
| **Parent Spec** | `../spec.md` |
| **Parent Packet** | scaffold/004-operator-messages-and-lookup-reach |
| **Predecessor** | 003-relaunch-from-repo-root |
| **Successor** | None |
| **Handoff Criteria** | Validator + template + generator changes ship so parent validates under tolerant policy |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
A fresh session after a handover misses what the operator typed later, cannot always look it up, and after a compaction is told twice how to recover.

### Purpose
The next session receives what the operator said, can look up the rest for a full day from any folder, and gets one recovery instruction after a compaction.

> **Phase-parent note:** This spec.md is the ONLY authored document at the parent level. All detailed planning, task breakdowns, checklists, and decisions live in the child phase folders listed in the Phase Documentation Map below. This keeps the parent from drifting stale as phases execute and pivot.
<!-- /ANCHOR:problem -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- History lookup reach and lifetime
- Operator messages carried across hops
- One recovery instruction after a compaction
- A live lookup test on every runtime

### Out of Scope
- Bot continuity, planned in the bots track
- Porting a paging engine

### Files to Change
Each child lists its own files.

| File Path | Change Type | Phase | Description |
|-----------|-------------|-------|-------------|
| `.skilled/hooks/session-handover/` | Modify | 001, 002, 003, 004 | Lookup, carried messages and the Pi relaunch |
| `.skilled/hooks/shared/session-readers/` | Modify | 002, 004 | Messages typed while a turn runs, Vibe tool calls |
| `.skilled/skills/system-spec-kit/runtime/hooks/` | Modify | 003, 004 | Compaction brief, Pi hook start |
| `.skilled/hooks/goal/pi/`, `.skilled/skills/system-skilled-advisor/hooks/lib/` | Modify | 004 | Helper starts under a compiled Pi |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:phase-map -->
## PHASE DOCUMENTATION MAP

> This spec uses phased decomposition. Each phase is an independently executable child spec folder. All implementation details (plan, tasks, checklist, decisions, continuity) live inside the phase children.

| Phase | Folder | Focus | Status |
|-------|--------|-------|--------|
| 1 | 001-lookup-reach/ | Lookup works from any folder for 24 hours (Level 1) | Complete |
| 2 | 002-operator-messages/ | Later operator messages reach every later session (Level 2) | Complete |
| 3 | 003-single-recovery-instruction/ | One resume instruction after a compaction (Level 1) | Complete |
| 4 | 004-live-lookup-on-every-runtime/ | The lookup proven live on all five runtimes (Level 1) | Complete |

### Phase Transition Rules

- Each phase MUST pass `validate.sh` independently before the next phase begins
- Parent spec tracks aggregate progress via this map
- Use `/speckit:resume [parent-folder]/[NNN-phase]/` to resume a specific phase
- Run `validate.sh --recursive` on parent to validate all phases as integrated unit

### Phase Handoff Criteria

| From | To | Criteria | Verification |
|------|-----|----------|--------------|
| 001-lookup-reach | 002-operator-messages | None, phases are independent | Each phase passes its own checks |
| 002-operator-messages | 003-single-recovery-instruction | None, phases are independent | Each phase passes its own checks |
| 003-single-recovery-instruction | 004-live-lookup-on-every-runtime | None, phases are independent | Each phase passes its own checks |
<!-- /ANCHOR:phase-map -->

---

<!-- ANCHOR:questions -->
## 4. OPEN QUESTIONS

- None at parent level. Each child names its own defaults.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Phase children**: See sub-folders `[0-9][0-9][0-9]-*/` for per-phase spec.md, plan.md, tasks.md
- **Parent Spec**: See `../spec.md`
- **Graph Metadata**: See `graph-metadata.json` for `derived.last_active_child_id` pointer
