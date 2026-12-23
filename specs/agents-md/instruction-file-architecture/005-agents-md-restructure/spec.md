---
title: "Feature Specification: Restructure the shipped AGENTS.md so agents read each rule once, in the place it applies"
description: "Plan for a shorter AGENTS.md without repeats or contradictions, with the checks that guard it repaired first and its effect on agents measured before release."
trigger_phrases:
  - "agents md restructure phase parent spec"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "agents-md/instruction-file-architecture/005-agents-md-restructure"
    last_updated_at: "2026-12-23T21:51:58Z"
    last_updated_by: "claude-opus"
    recent_action: "Planned every phase"
    next_safe_action: "Start phase 001"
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

# Feature Specification: Restructure the shipped AGENTS.md so agents read each rule once, in the place it applies

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|---|---|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Draft |
| **Created** | 2026-12-23 |
| **Branch** | `worktrees/821-agents-md-restructure` |
| **Parent Spec** | None: the sub-track folder holds no spec.md |
| **Parent Packet** | agents-md/instruction-file-architecture |
| **Predecessor** | `004-prompting-guide-alignment` in the same sub-track |
| **Successor** | None |
| **Handoff Criteria** | All four phases are complete and the manifest check exits 0 after the release tag |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
Every session of every project that uses Skilled starts by reading `AGENTS.md`. It holds 28,509 bytes, states several rules more than once and contradicts itself in places, so an agent spends attention on comparing rules instead of following them. The checks that guard the file have their own faults: some of their tests skip themselves, and they enforce a byte limit that no longer serves anyone.

### Purpose
An agent reads each rule once, in the section where it applies, and a project that updates gets exactly that text.

> **Phase-parent note:** This spec.md and `goal.md` are the only authored documents at the parent level. All detailed planning, task breakdowns, checklists and decisions live in the child phase folders listed in the Phase Documentation Map below.
<!-- /ANCHOR:problem -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- The text of the shipped `AGENTS.md`
- The checks, the manifest and the `/doctor:agents-md` command that carry it to projects
- A measured comparison of the old and the new text
- The documents and the patch note that describe the change

### Out of Scope
- The reply-rule files under `.skilled/repo-rules/`, apart from one section number
- The behavior of any hook
- A project's own version of the file. The adapted state only lets such a version pass the check
- The old repository name in files other than the manifest

### Files to Change

| File Path | Change Type | Phase | Description |
|---|---|---|---|
| `AGENTS.md` | Modify | 002 | The new text |
| `.skilled/commands/doctor/assets/agents-md-manifest.json` | Modify | 001, 002, 004 | Name, states, sections and history |
| `.skilled/commands/doctor/scripts/` | Modify | 001, 002 | Check, embed, manifest and their tests |
| `.skilled/skills/sk-code/sk-code-review/scripts/check-rule-copies.js` | Modify | 001, 002 | Required clauses without byte positions |
| `rule-experiment.py` | Modify | 003 | Environment of a run |
| Two files that cite section 10 | Modify | 002 | New section numbers |
| Catalog, playbooks, README files and changelogs | Modify | 001, 004 | Counts, states and the patch note |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:phase-map -->
## PHASE DOCUMENTATION MAP

> This spec uses phased decomposition. Each phase is an independently executable child spec folder. All implementation details (plan, tasks, checklist, decisions, continuity) live inside the phase children.

| Phase | Folder | Focus | Status |
|-------|--------|-------|--------|
| 1 | 001-checks-and-contract/ | Repair the checks and add the retired and adapted states | Complete |
| 2 | 002-agents-md-rewrite/ | Put the new text in place with its manifest and citations | Complete |
| 3 | 003-behaviour-comparison/ | Compare old and new text on the same tasks | Complete |
| 4 | 004-docs-and-release/ | Correct the documents, write the note and refresh the manifest after the tag | Draft |

### Phase Transition Rules

- Each phase MUST pass `validate.sh` independently before the next phase begins
- Parent spec tracks aggregate progress via this map
- Use `/speckit:resume [parent-folder]/[NNN-phase]/` to resume a specific phase
- Run `validate.sh --recursive` on parent to validate all phases as integrated unit
- Phases run in order. Nothing reaches `main` before phase 003 passes

### Phase Handoff Criteria

| From | To | Criteria | Verification |
|------|-----|----------|--------------|
| 001-checks-and-contract | 002-agents-md-rewrite | All tests run and pass, and `AGENTS.md` is unchanged | The three doctor suites print 0 skipped and 0 failed |
| 002-agents-md-rewrite | 003-behaviour-comparison | The new text passes every check and the ledger is complete | `agents-md-check.cjs --source` prints `STATUS=OK` |
| 003-behaviour-comparison | 004-docs-and-release | The pass line is met, or failing sections have their old wording | `results.md` in phase 003 |
<!-- /ANCHOR:phase-map -->

---

<!-- ANCHOR:questions -->
## 4. OPEN QUESTIONS

- Build phase 004 as well? The operator approved phases 001 to 003 on 2026-12-23
- Should a dispatched child be barred from an action that would need a yes? Recommended: decide it apart from this packet, because it changes policy
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Phase children**: See sub-folders `[0-9][0-9][0-9]-*/` for per-phase spec.md, plan.md, tasks.md
- **Goal**: See `goal.md`
- **Graph Metadata**: See `graph-metadata.json` for `derived.last_active_child_id` pointer
