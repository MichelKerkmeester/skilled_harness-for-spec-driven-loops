---
title: "Feature Specification: build review commands"
description: "A new /review command family with /review:design and /review:code, planned by one loop phase."
trigger_phrases:
  - "design and code review commands phase parent spec"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "sk-code/quality-and-review-modes/006-design-and-code-review-commands"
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

# Feature Specification: build review commands

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2027-01-01 |
| **Branch** | `main` |
| **Parent Spec** | `../spec.md` |
| **Parent Packet** | sk-code/quality-and-review-modes |
| **Predecessor** | 005-compiled-routing-module-headers |
| **Successor** | None |
| **Handoff Criteria** | Phase 001 closes with its loop done and both commands tried with and without a spec folder |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
Skilled has a review agent and a design agent. No command starts either one outside the orchestrator and the ship or workflow paths. The operator wants a command that triggers a design review and a command that triggers a code review. Both should work with and without a spec folder.

### Purpose
One /review command family gives an on-demand design review and code review in any repository, with or without a spec folder.

> **Phase-parent note:** This spec.md is the ONLY authored document at the parent level. All detailed planning, task breakdowns, checklists, and decisions live in the child phase folders listed in the Phase Documentation Map below. This keeps the parent from drifting stale as phases execute and pivot.
<!-- /ANCHOR:problem -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- A new command family /review with /review:design and /review:code
- A review-design agent that reviews design and stays read-only
- A small change to the review agent so it names the shared contract
- A Figma reader step that /review:design runs as a second agent through mcp-tooling
- Both commands written through /create:command and both agents through /create:agent, so the commands follow sk-create-command and the agents follow sk-create-agent in full
- Routing, runtime mirrors and docs for the new commands, the root README.md and every surface that lists commands or agents included
- One /local-alignment run over the whole change as the last work before landing
- One loop phase that builds all of this and proves it with a real trial

### Out of Scope
- Changes to /deep:review - it stays the long loop version
- A new checker script - the loop verifies use checkers that exist and plain commands
- Asking for a spec folder just to review - a review without a folder reports in the chat and writes nothing

### Files to Change
Summary only. Per-phase detail lives in the child plan.md.

| File Path | Change Type | Phase | Description |
|-----------|-------------|-------|-------------|
| .skilled/commands/review/design.md | Create | 001 | The /review:design command |
| .skilled/commands/review/code.md | Create | 001 | The /review:code command |
| .skilled/commands/review/assets/ | Create | 001 | A presentation asset and a workflow asset per command |
| .skilled/skills/sk-code/sk-code-review/references/review-contract.md | Create | 001 | The contract both reviews share, in the review skill's references |
| .skilled/agents/review-design.md | Create | 001 | The read-only design review agent |
| .skilled/agents/review.md | Modify | 001 | Names the shared contract |
| .skilled/agents/agent-registry.json | Modify | 001 | Registers the new agent |
| Command indexes, runtime mirrors and docs | Modify | 001 | The catalog, the mirrors, the root README.md and every surface that lists commands or agents name the new commands or the new agent, counts included |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:phase-map -->
## PHASE DOCUMENTATION MAP

> This spec uses phased decomposition. Each phase is an independently executable child spec folder. All implementation details (plan, tasks, checklist, decisions, continuity) live inside the phase children.

| Phase | Folder | Focus | Status |
|-------|--------|-------|--------|
| 1 | 001-loop-build-review-commands/ | Plan and run the loop that builds both review commands | Complete |

### Phase Transition Rules

- Each phase MUST pass `validate.sh` independently before the next phase begins
- Parent spec tracks aggregate progress via this map
- Use `/speckit:resume [parent-folder]/[NNN-phase]/` to resume a specific phase
- Run `validate.sh --recursive` on parent to validate all phases as integrated unit

### Phase Handoff Criteria

| From | To | Criteria | Verification |
|------|-----|----------|--------------|
| (single phase - no handoffs) | | | |
<!-- /ANCHOR:phase-map -->

---

<!-- ANCHOR:questions -->
## 4. OPEN QUESTIONS

- Does /review collide with a built-in command of a runtime? Answered: no collision with Codex's built-in /review. OpenCode lists its built-in `review` beside `review/code` and `review/design`. Claude Code lists review:code and review:design as skills. For Vibe it is UNKNOWN.
- Does the normal review agent need changes beyond naming the shared contract for use without a spec folder? Answered: the review agent needed only the contract and its target order.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Phase children**: See sub-folders `[0-9][0-9][0-9]-*/` for per-phase spec.md, plan.md, tasks.md
- **Parent Spec**: See `../spec.md`
- **Graph Metadata**: See `graph-metadata.json` for `derived.last_active_child_id` pointer
- **Related work**: `specs/system-skilled-bots/007-software-factory/012-design-check-review` plans a design review for a bot and is a draft. Reuse it, do not copy it.
