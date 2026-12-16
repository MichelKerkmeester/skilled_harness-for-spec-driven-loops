---
title: "Feature Specification: Remove the cli-devin, cli-cursor and cli-deepseek-harness executors and the .devin, .cursor and .dsh runtimes from Skilled"
description: "Remove the cli-devin, cli-cursor and cli-deepseek-harness executors, the .devin, .cursor and .dsh runtime folders and every live reference to them, because the operator no longer uses these integrations."
trigger_phrases:
  - "cli devin cursor dsh deprecation phase parent spec"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-cli-orchestration/runtime-lifecycle/005-cli-devin-cursor-dsh-deprecation"
    last_updated_at: "2026-12-13T00:00:00Z"
    last_updated_by: "claude-opus-5-5"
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

# Feature Specification: Remove the cli-devin, cli-cursor and cli-deepseek-harness executors and the .devin, .cursor and .dsh runtimes from Skilled

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-13 |
| **Branch** | `worktrees/747-deprecate-devin-cursor-dsh` |
| **Parent Spec** | `../spec.md` |
| **Parent Packet** | system-cli-orchestration/runtime-lifecycle/005-cli-devin-cursor-dsh-deprecation |
| **Predecessor** | `004-cli-mistral-vibe-creation` (the previous runtime-lifecycle packet) |
| **Successor** | None |
| **Handoff Criteria** | The residue checker reports zero hits repo-wide outside `specs/`, released changelogs and pinned fixtures, and every touched suite matches its baseline |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
Skilled ships three integrations the operator no longer uses. `cli-devin` and `cli-cursor` are executor modes in the system-cli-orchestration hub, and DeepSeek Harness is both the `cli-deepseek-harness` executor mode and the `.dsh/` runtime folder. Cursor and Devin also ship as hosting runtimes in `.cursor/` and `.devin/`. Together they cost steady upkeep across the three mode packets, the deep-loop executor tables, bots, the advisor's executor scorer, a per-runtime adapter under almost every hook, sync scripts, doctor checks, a pre-commit mirror gate, CI, agent mirrors and the docs. The residue checker measured 9,756 live reference lines on main before this work began.

### Purpose
Remove Devin, Cursor and DeepSeek Harness from Skilled completely, so nothing routes to, mirrors, checks or advertises them, with git as the only backup.

> **Phase-parent note:** This spec.md is the ONLY authored document at the parent level. All detailed planning, task breakdowns, checklists, and decisions live in the child phase folders listed in the Phase Documentation Map below. This keeps the parent from drifting stale as phases execute and pivot.
<!-- /ANCHOR:problem -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- The executor modes `cli-devin`, `cli-cursor` and `cli-deepseek-harness`, and their integration in system-deep-loop, system-skilled-bots, system-skilled-advisor and the cli-dispatch hook
- The runtime folders `.devin/`, `.cursor/` and `.dsh/`, their hook adapters, session readers, sync scripts, doctor checks, git hooks, launcher arms and CI jobs
- Every live document: the hub surfaces, the cross-CLI doc, sibling cli-* docs, root README, AGENTS.md, SECURITY.md, the install docs, agent mirrors, skill docs, feature catalogs and playbooks
- New changelog entries under `.skilled/changelog/` that record the removal
- Regeneration of compiled routing, deep command contracts, the trigger index, retrieval fixtures and the advisor skill graph

### Out of Scope
- `specs/` history, including the packets that built these integrations
- Released changelog entries, which record past releases and stay as written
- Pinned test fixtures whose counts or hashes freeze historical text
- User-level installs (`~/.cursor`, `~/.devin`, the dsh binary) and the operator's private `~/.claude/CLAUDE.md`

### Files to Change
Summary of the files touched across all phases. Per-phase detail lives in each child plan.md.

| File Path | Change Type | Phase | Description |
|-----------|-------------|-------|-------------|
| `.skilled/skills/system-deep-loop/**`, `.skilled/skills/system-skilled-bots/runtime/**`, `.skilled/skills/system-skilled-advisor/runtime/**`, `.skilled/hooks/cli-dispatch/**` | Modify | 001 | Executor kinds, adapters, scorer and dispatch rules |
| `.skilled/hooks/**`, `.skilled/skills/system-spec-kit/runtime/{hooks,cli}/**`, `.skilled/commands/doctor/**`, `.skilled/scripts/**`, `.skilled/bin/**`, `.github/workflows/**` | Modify/Delete | 002 | Runtime hosting support |
| `.skilled/skills/system-cli-orchestration/cli-{devin,cursor,deepseek-harness}/`, `.devin/`, `.cursor/`, `.dsh/` | Delete | 003 | The three mode packets and three runtime folders |
| `README.md`, `AGENTS.md`, hub registries, skill docs, agent mirrors | Modify | 003 | Live references |
| `.skilled/changelog/**`, trigger index, compiled routing, skill graph | Create/Regenerate | 004 | New entries and derived indexes |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:phase-map -->
## PHASE DOCUMENTATION MAP

> This spec uses phased decomposition. Each phase is an independently executable child spec folder. All implementation details (plan, tasks, checklist, decisions, continuity) live inside the phase children.

| Phase | Folder | Focus | Status |
|-------|--------|-------|--------|
| 1 | 001-executor-runtime-code/ | Remove the three executor kinds from deep-loop, bots, the advisor scorer and cli-dispatch rules | Pending |
| 2 | 002-runtime-hosting-support/ | Remove the cursor, devin and dsh hosting support from hooks, sync scripts, doctor, git hooks, launcher and CI | Pending |
| 3 | 003-packets-folders-and-docs/ | Delete the mode packets and runtime folders, cut the hub to five modes and clear every document | Pending |
| 4 | 004-regeneration-changelog-and-sweep/ | Regenerate derived indexes, write changelog entries and run the residue sweep and alignment review | Pending |

### Phase Transition Rules

- Phases 001 and 002 touch disjoint files and may run in parallel. Phase 003 starts after both, and 004 after 003
- Each phase MUST pass `validate.sh` independently before the phase that depends on it begins
- Parent spec tracks aggregate progress via this map
- Use `/speckit:resume [parent-folder]/[NNN-phase]/` to resume a specific phase
- Run `validate.sh --recursive` on parent to validate all phases as integrated unit

### Phase Handoff Criteria

| From | To | Criteria | Verification |
|------|-----|----------|--------------|
| 001-executor-runtime-code | 003-packets-folders-and-docs | Executor residue is zero and the touched suites match baseline | Residue checker areas `deep-loop` and `bots-advisor-dispatch` plus the suites named in the child plan |
| 002-runtime-hosting-support | 003-packets-folders-and-docs | Hosting residue is zero and the touched suites match baseline | Residue checker areas `hooks` and `tooling` plus the suites named in the child plan |
| 003-packets-folders-and-docs | 004-regeneration-changelog-and-sweep | The six folders are gone and the hub gate passes with five modes | Residue checker area `docs` and the hub conformance gate |
<!-- /ANCHOR:phase-map -->

---

<!-- ANCHOR:questions -->
## 4. OPEN QUESTIONS

- None. The operator chose full removal of executors and runtimes, a hard delete, new changelog entries with released entries kept, and a graph-shaped `/deep:loop` run on 2026-12-13.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Phase children**: See sub-folders `[0-9][0-9][0-9]-*/` for per-phase spec.md, plan.md, tasks.md
- **Parent Spec**: See `../spec.md`
- **Graph Metadata**: See `graph-metadata.json` for `derived.last_active_child_id` pointer
