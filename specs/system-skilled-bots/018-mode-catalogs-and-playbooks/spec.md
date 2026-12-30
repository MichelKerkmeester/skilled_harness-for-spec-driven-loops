---
title: "Feature Specification: Mode catalogs and playbooks"
description: "Each of the five modes of the bots skill gets its own feature catalog and its own manual testing playbook, and the hub root keeps what serves them all."
trigger_phrases:
  - "mode catalogs and playbooks phase parent spec"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/018-mode-catalogs-and-playbooks"
    last_updated_at: "2026-12-30T19:35:00Z"
    last_updated_by: "claude"
    recent_action: "Wrote the parent spec and goal, four researchers run"
    next_safe_action: "Review the four research reports, then write phase 001"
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

# Feature Specification: Mode catalogs and playbooks

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Draft |
| **Created** | 2026-12-30 |
| **Branch** | `main` |
| **Parent Spec** | `../spec.md` |
| **Parent Packet** | system-skilled-bots |
| **Predecessor** | 017-bots-keep-the-thread |
| **Successor** | None |
| **Handoff Criteria** | Every mode holds both packages, the playbook and catalog checks pass and the parent validates |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The bots skill has five modes: cloud, creation, execution, scheduling and status. None of them holds a feature catalog or a manual testing playbook. All 242 pages of both stand at the hub root, so a person or an agent that works in one mode cannot see what that mode does, how it is tested and what is missing. Every other parent skill gives its modes at least a playbook.

### Purpose
Whoever opens one mode of the bots skill finds what it does and how to test it there, and the hub root still leads to all of it.

> **Phase-parent note:** This spec.md is the ONLY authored document at the parent level. All detailed planning, task breakdowns, checklists, and decisions live in the child phase folders listed in the Phase Documentation Map below. This keeps the parent from drifting stale as phases execute and pivot.
<!-- /ANCHOR:problem -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- One home for each of the 242 pages of today: a mode or the hub root
- A feature catalog and a manual testing playbook in each of the five modes, by the rules of `sk-create-feature-catalog` and `sk-create-manual-testing-playbook`
- Testing scenarios, and conversation scenarios where a person and an agent talk
- New pages for features and refusals that no page covers today
- The root packages: an index that leads to the modes, and the pages that serve several modes, the hub routing or the terminal app
- Every reader of a moved page: links, manifests, routers, route gold, counts, indexes and checks

### Out of Scope
- New behaviour of the bots, their backend or the terminal app. A fault found on the way is written down and handled on its own
- Paid runs, runs on the live server and real channel messages without a yes of the operator
- The packages of other parent skills. They are read as examples only

### Files to Change
| File Path | Change Type | Phase | Description |
|-----------|-------------|-------|-------------|
| `.skilled/skills/system-skilled-bots/skilled-bot-*/feature-catalog/` | Create | 002 to 006 | One catalog for each mode |
| `.skilled/skills/system-skilled-bots/skilled-bot-*/manual-testing-playbook/` | Create | 002 to 006 | One playbook for each mode |
| `.skilled/skills/system-skilled-bots/feature-catalog/` | Modify | 002 to 007 | Mode pages leave, the root index stays |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/` | Modify | 002 to 007 | Mode scenarios leave, the root index stays |
| `.skilled/skills/system-skilled-bots/` | Modify | 007 | Routers, manifests, README tables, changelog and version lines |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:phase-map -->
## PHASE DOCUMENTATION MAP

> This spec uses phased decomposition. Each phase is an independently executable child spec folder. All implementation details (plan, tasks, checklist, decisions, continuity) live inside the phase children.

| Phase | Folder | Focus | Status |
|-------|--------|-------|--------|
| 1 | 001-homes-and-rules/ | The home of every page, the root form (index or symlink), the id rules and the list of readers | Draft |
| 2 | 002-cloud-mode/ | Both packages of `skilled-bot-cloud` | Draft |
| 3 | 003-creation-mode/ | Both packages of `skilled-bot-creation` | Draft |
| 4 | 004-execution-mode/ | Both packages of `skilled-bot-execution` | Draft |
| 5 | 005-scheduling-mode/ | Both packages of `skilled-bot-scheduling` | Draft |
| 6 | 006-status-mode/ | Both packages of `skilled-bot-status` | Draft |
| 7 | 007-root-index-and-checks/ | The root packages, every reader of a moved page, the checks and the release notes | Draft |

### Phase Transition Rules

- Each phase MUST pass `validate.sh` independently before the next phase begins
- Parent spec tracks aggregate progress via this map
- Use `/speckit:resume [parent-folder]/[NNN-phase]/` to resume a specific phase
- Run `validate.sh --recursive` on parent to validate all phases as integrated unit

### Phase Handoff Criteria

| From | To | Criteria | Verification |
|------|-----|----------|--------------|
| 001-homes-and-rules | 002-cloud-mode | The pages of the phase stand in their home and no link is broken | The playbook, catalog and link checks named in phase 001 pass |
| 002-cloud-mode | 003-creation-mode | The pages of the phase stand in their home and no link is broken | The playbook, catalog and link checks named in phase 001 pass |
| 003-creation-mode | 004-execution-mode | The pages of the phase stand in their home and no link is broken | The playbook, catalog and link checks named in phase 001 pass |
| 004-execution-mode | 005-scheduling-mode | The pages of the phase stand in their home and no link is broken | The playbook, catalog and link checks named in phase 001 pass |
| 005-scheduling-mode | 006-status-mode | The pages of the phase stand in their home and no link is broken | The playbook, catalog and link checks named in phase 001 pass |
| 006-status-mode | 007-root-index-and-checks | The pages of the phase stand in their home and no link is broken | The playbook, catalog and link checks named in phase 001 pass |
<!-- /ANCHOR:phase-map -->

---

<!-- ANCHOR:questions -->
## 4. OPEN QUESTIONS

None for the operator now. The operator left the choice of move, symlink or separate packages to the lead on 2026-12-30. Phase 001 settles these from the research:

- Whether a symlink from the root survives the validators, the trigger index, the leaf manifest and the public export. UNKNOWN until the fourth report
- Whether the scenarios of the terminal app belong to `skilled-bot-status` or stay at the hub root. UNKNOWN until the reports are read
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Phase children**: See sub-folders `[0-9][0-9][0-9]-*/` for per-phase spec.md, plan.md, tasks.md
- **Parent Spec**: See `../spec.md`
- **Graph Metadata**: See `graph-metadata.json` for `derived.last_active_child_id` pointer
