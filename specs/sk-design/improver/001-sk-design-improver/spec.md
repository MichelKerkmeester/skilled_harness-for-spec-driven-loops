---
title: "Feature Specification: Merge unslop-anything and apple-design-skill into one new sk-design mode called sk-design-improver"
description: "A new sk-design mode that improves an existing screen from diagnosis to checked fix."
trigger_phrases:
  - "sk design improver phase parent spec"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "sk-design/improver/001-sk-design-improver"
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
    - heavy docs: plan.md, tasks.md, decision-record.md, implementation-summary.md - these belong in child phase folders only
  REQUIRED content (MUST author at phase-parent level):
    - Root purpose: what problem does this entire phased decomposition solve?
    - Sub-phase list: which child phase folders exist and what each one does
    - What needs done: the high-level outcome the phases work toward
-->

# Feature Specification: Merge unslop-anything and apple-design-skill into one new sk-design mode called sk-design-improver

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | In Progress |
| **Created** | 2027-01-01 |
| **Branch** | `main` |
| **Parent Spec** | None |
| **Parent Packet** | scaffold/001-sk-design-improver |
| **Predecessor** | None |
| **Successor** | None |
| **Handoff Criteria** | Each phase passes validation before the next one starts |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
Someone who asks to make an existing screen look less generic gets design rules, but no fixed way to diagnose, fix and check the screen. Two external skills offer such a way.

### Purpose
Give an agent that improves an existing screen the guidance and the order of work inside sk-code-frontend, and bring that into the code skills of two projects.

> **Phase-parent note:** This spec.md is the ONLY authored document at the parent level. All detailed planning, task breakdowns, checklists, and decisions live in the child phase folders listed in the Phase Documentation Map below. This keeps the parent from drifting stale as phases execute and pivot.
<!-- /ANCHOR:problem -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Research on both external skills
- A blind test on two real screens
- The move of the useful parts into sk-code-frontend
- Parent hubs for the code skills of the transcriber app and HolyArrs with a pinned copy of sk-code-frontend

### Out of Scope
- Apple's guideline pages, which the MIT License does not cover
- Charts, diagrams and boards, which keep their own rules
- The separate mode and its command, which the operator took out on 2027-01-01

### Files to Change
| File Path | Change Type | Phase | Description |
|-----------|-------------|-------|-------------|
| `001-research-merge-unslop-anything-and/research/research.md` | Create | 1 | The recommendation |
| `.skilled/skills/sk-design/sk-design-improver/` | Create | 2 | The mode |
| `.skilled/skills/sk-code/sk-code-frontend/references/web-visual-hierarchy.md` | Modify | 2 | The missing tells |
| `.skilled/skills/sk-code/sk-code-frontend/references/` | Create | 5 | The two references and the three mobile guides |
| `.skilled/skills/sk-code/sk-code-frontend/assets/scripts/check-lost-controls.cjs` | Create | 5 | The lost-control check with its tests |
| `.skilled/skills/sk-code/sk-code-frontend/ROUTER.md` and `.skilled/skills/sk-code/ROUTER.md` | Modify | 5 | Four new intents with the same keywords in the hub table |
| `.skilled/skills/sk-code/sk-code-frontend/manual-testing-playbook/` | Modify | 5 | Four new scenarios |
| `sk-code--skilled-transcriber/` in the repository Skilled - Meeting Transcriber | Modify | 6 | A parent hub with a pinned copy of sk-code-frontend |
| `sk-code--holyarrs/` in the repository Skilled - HolyArrs x Sofa Time | Modify | 6 | A parent hub with a pinned copy of sk-code-frontend |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:phase-map -->
## PHASE DOCUMENTATION MAP

> This spec uses phased decomposition. Each phase is an independently executable child spec folder. All implementation details (plan, tasks, checklist, decisions, continuity) live inside the phase children.

| Phase | Folder | Focus | Status |
|-------|--------|-------|--------|
| 1 | 001-research-merge-unslop-anything-and/ | Research on both skills | Complete |
| 2 | 002-build-improver-mode/ | The missing tells, the mode and its routing | Built, taken out again |
| 3 | 003-two-screen-test/ | A blind test against plain `sk-code` | Complete, test failed |
| 4 | 004-improve-and-retest/ | Five workflow changes and a second blind test | Complete, both About retests failed on point 4 |
| 5 | 005-move-into-frontend/ | Move the useful improver parts into sk-code-frontend | In progress |
| 6 | 006-project-code-hubs/ | Turn the code skills of the transcriber app and HolyArrs into parent hubs with a pinned copy of sk-code-frontend | Planned |

### Phase Transition Rules

- Each phase MUST pass `validate.sh` independently before the next phase begins
- Parent spec tracks aggregate progress via this map
- Use `/speckit:resume [parent-folder]/[NNN-phase]/` to resume a specific phase
- Run `validate.sh --recursive` on parent to validate all phases as integrated unit

### Phase Handoff Criteria

| From | To | Criteria | Verification |
|------|-----|----------|--------------|
| 001-research-merge-unslop-anything-and | 002-build-improver-mode | The research recommendation is written and the operator has made the scope decisions | The recommendation sits at `001-research-merge-unslop-anything-and/research/research.md` and the operator decisions are recorded in section 3 of the phase 2 spec |
| 002-build-improver-mode | 003-two-screen-test | The mode is reachable by routing and its checks pass | The routing replay sends improve requests to the mode, the 13 mode tests print fail 0 and the parent hub gate exits 0 |
| 003-two-screen-test | 004-improve-and-retest | The first test has run to its end and the operator has answered the retest questions | The four verdicts sit in `003-two-screen-test/implementation-summary.md` and the operator answers of 2027-01-01 name the retest screen and the rule for `:auto` on a heavy screen |
| 004-improve-and-retest | 005-move-into-frontend | The second blind test has run to its end and the operator has chosen the new direction | Both About retest verdicts sit in the phase 4 records and the operator decision of 2027-01-01 names sk-code-frontend as the target of the useful parts |
| 005-move-into-frontend | 006-project-code-hubs | The change is on main, so a project can pin that commit | The landing commit sits on main and a project can pin its sha |
<!-- /ANCHOR:phase-map -->

---

<!-- ANCHOR:questions -->
## 4. OPEN QUESTIONS

- None. The operator decided on 2027-01-01 that the separate mode goes and its useful parts move into `sk-code-frontend`.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Phase children**: See sub-folders `[0-9][0-9][0-9]-*/` for per-phase spec.md, plan.md, tasks.md
- **Parent Spec**: See `../spec.md`
- **Graph Metadata**: See `graph-metadata.json` for `derived.last_active_child_id` pointer
