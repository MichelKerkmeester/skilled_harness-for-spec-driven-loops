---
title: "Feature Specification: Remediate the confirmed cross-phase deep review findings"
description: "Phase parent that fixes every confirmed finding of the cross-phase deep review, six P1 and nineteen P2, across four children grouped by subsystem."
trigger_phrases:
  - "remediation phase parent spec"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-deep-loop/review-lineage/006-cross-phase-deep-review/004-remediation"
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

# Feature Specification: Remediate the confirmed cross-phase deep review findings

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-19 |
| **Branch** | `main` |
| **Parent Spec** | `../spec.md` |
| **Parent Packet** | system-deep-loop/review-lineage/006-cross-phase-deep-review |
| **Predecessor** | 003-review-wave-3-uncovered-phases |
| **Successor** | None |
| **Handoff Criteria** | All four children Complete and `validate.sh --strict --recursive` on this folder prints `RESULT: PASSED` |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The cross-phase deep review (`../review-synthesis.md` §3) confirmed six P1 and nineteen P2 defects in work shipped on main since 2026-12-17. Two P1s are security-relevant: a pooled Vibe lineage leaves a live refresh token in the synced checkout, and the bots spend cap resets per host. One P1 keeps the spec-kit runtime suite red on main, and the rest are runtime correctness gaps and docs that no longer match the code.

### Purpose
Every confirmed finding in the synthesis is fixed and verified locally, so a later review of the same range finds none of them.

> **Phase-parent note:** This spec.md is the ONLY authored document at the parent level. All detailed planning, task breakdowns, checklists, and decisions live in the child phase folders listed in the Phase Documentation Map below. This keeps the parent from drifting stale as phases execute and pivot.
<!-- /ANCHOR:problem -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Fix P1-1 to P1-6 and P2-1 to P2-19 of `../review-synthesis.md` §3, one test or check per fix.
- Group the fixes by subsystem so each child touches one runtime.

### Out of Scope
- The dropped worker findings of synthesis §4, which the orchestrator ruled out.
- The deep-loop round cap for list and graph loops, which gets its own packet.

### Files to Change
[Summary table of files touched across all phases — for audit trail only; per-phase detail lives in each child's plan.md]

| File Path | Change Type | Phase | Description |
|-----------|-------------|-------|-------------|
| `.skilled/skills/system-deep-loop/runtime/scripts/` | Modify | 001 | Pooled Vibe sign-in, export check, lock, reset parser, ledger chain, spec roots |
| `.skilled/skills/system-skilled-bots/runtime/`, `.skilled/bin/bots.cjs` | Modify | 002 | Shared spend ledger, run-state result handling, sandbox guard, comments |
| `.skilled/skills/system-spec-kit/runtime/`, `ENV-REFERENCE.md` | Modify | 003 | Env reference rows, unquoted touched-files parsing |
| `.skilled/hooks/session-handover/`, playbook and spec docs | Modify | 004 | Claim-seed detection and doc drift |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:phase-map -->
## PHASE DOCUMENTATION MAP

> This spec uses phased decomposition. Each phase is an independently executable child spec folder. All implementation details (plan, tasks, checklist, decisions, continuity) live inside the phase children.

| Phase | Folder | Focus | Status |
|-------|--------|-------|--------|
| 1 | 001-deep-loop-runtime-fixes/ | Deep-loop runtime: P1-1, P1-2, P2-1 to P2-5 | Complete |
| 2 | 002-bots-runtime-fixes/ | Bots runtime: P1-3, P1-4, P2-8 to P2-13 | Complete |
| 3 | 003-spec-kit-validator-fixes/ | Spec-kit validator: P1-5, P2-6, P2-7 | Complete |
| 4 | 004-handover-and-doc-drift-fixes/ | Handover and doc drift: P1-6, P2-14 to P2-19 | Complete |

### Phase Transition Rules

- Each phase MUST pass `validate.sh` independently before the next phase begins
- Parent spec tracks aggregate progress via this map
- Use `/speckit:resume [parent-folder]/[NNN-phase]/` to resume a specific phase
- Run `validate.sh --recursive` on parent to validate all phases as integrated unit

### Phase Handoff Criteria

| From | To | Criteria | Verification |
|------|-----|----------|--------------|
| 001-deep-loop-runtime-fixes | 002-bots-runtime-fixes | Child Complete, its acceptance rows Met | `validate.sh <child> --strict` prints `RESULT: PASSED` |
| 002-bots-runtime-fixes | 003-spec-kit-validator-fixes | Child Complete, its acceptance rows Met | `validate.sh <child> --strict` prints `RESULT: PASSED` |
| 003-spec-kit-validator-fixes | 004-handover-and-doc-drift-fixes | Child Complete, its acceptance rows Met | `validate.sh <child> --strict` prints `RESULT: PASSED` |
<!-- /ANCHOR:phase-map -->

---

<!-- ANCHOR:questions -->
## 4. OPEN QUESTIONS

- None.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Phase children**: See sub-folders `[0-9][0-9][0-9]-*/` for per-phase spec.md, plan.md, tasks.md
- **Parent Spec**: See `../spec.md`
- **Graph Metadata**: See `graph-metadata.json` for `derived.last_active_child_id` pointer
