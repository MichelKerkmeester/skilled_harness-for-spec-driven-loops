---
title: "Feature Specification: hapimatic-core recommendations build for system-skilled-bots"
description: "Four ideas from the hapimatic-core research, each checked against the bots code on the integration branch, built as independent child phases: report a lost chain step, wait for a provider's stated reset time, search chat text across wrapped rows, and record the model a token cost was priced as."
trigger_phrases:
  - "hapimatic recs build phase parent spec"
  - "hapimatic-core recommendations build"
  - "chain step loss notice provider reset delay"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/026-hapimatic-recs-build"
    last_updated_at: "2026-12-17T08:30:00Z"
    last_updated_by: "claude-opus"
    recent_action: "Phase parent planned from the hapimatic-core research; four children scoped"
    next_safe_action: "Author each child phase, then build them in worktrees off the integration branch"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-026-parent"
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

# Feature Specification: Build the four verified hapimatic-core recommendations for Skilled bots

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P2 |
| **Status** | Complete |
| **Created** | 2026-12-17 |
| **Branch** | `main` (built in worktrees off `worktrees/679-bots-claude-code-dark-match`) |
| **Parent Spec** | `../spec.md` |
| **Parent Packet** | specs/system-skilled-bots/005-bots-refinement-research |
| **Predecessor** | 025-hapimatic-core-research |
| **Successor** | None |
| **Handoff Criteria** | Every child is merged into the integration branch, the whole bots vitest suite, typecheck and the bots-tui cargo test and clippy pass there, and `validate.sh --strict --recursive` prints `RESULT: PASSED` on this folder |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The hapimatic-core research (`../025-hapimatic-core-research/research/research.md` section 2) ranked five gaps in Skilled bots, each found by comparing how hapimatic-core handles the same case. A chain step whose queue file cannot be written is skipped with no line saying so. A provider that names its reset time is retried on a fixed timer anyway. The terminal chat search misses a phrase split by line wrapping. A cost priced from token counts does not say which model's rate priced it. The research read the bots code on `main`; the integration branch has moved on since, so each gap was checked again against that branch before it became a phase here. The fifth gap, spend read from an unreadable records folder, is already closed there: the spend window refuses with `spend-records-unreadable` instead of counting zero (`.skilled/skills/system-skilled-bots/runtime/lib/spend-window.ts:247-254` on the integration branch).

### Purpose
Close the four gaps that still hold on the integration branch, each as a small independent change built from the idea alone, since hapimatic-core is AGPL-3.0 and no code from it may be copied into this MIT repository.

> **Phase-parent note:** This spec.md is the ONLY authored document at the parent level. All detailed planning, task breakdowns, checklists, and decisions live in the child phase folders listed in the Phase Documentation Map below. This keeps the parent from drifting stale as phases execute and pivot.
<!-- /ANCHOR:problem -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Research recommendations R1, R2, R4 and R5, one child phase each.
- Tests that fail on the integration branch before each change and pass after it.
- The user-facing guide lines each change alters.

### Out of Scope
- R3: already closed on the integration branch by the cross-run spend window.
- Every observation in research section 3, such as messaging across machines, automatic deadline picks and account rotation.
- Copying any hapimatic-core code or text: the repository is AGPL-3.0-only, so each phase builds the idea independently.

### Files to Change

| File Path | Change Type | Phase | Description |
|-----------|-------------|-------|-------------|
| `.skilled/skills/system-skilled-bots/runtime/lib/request-drain.ts` | Modify | 001, 002 | Report a failed successor enqueue; defer to a stated reset time |
| `.skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts` | Modify | 002 | Carry a provider's reset time onto the failed outcome |
| `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts` | Modify | 002 | Record a reset time on the dispatch failure row when the executor states one |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/layout/chat.rs` | Modify | 003 | Match search on message text, then map a hit to its first row |
| `.skilled/skills/system-skilled-bots/runtime/lib/run-cost.ts` | Modify | 004 | Name the model whose rate priced a token cost |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:phase-map -->
## PHASE DOCUMENTATION MAP

> This spec uses phased decomposition. Each phase is an independently executable child spec folder. All implementation details (plan, tasks, checklist, decisions, continuity) live inside the phase children.

| Phase | Folder | Focus | Status |
|-------|--------|-------|--------|
| 1 | 001-chain-step-loss-notice/ | A chain step whose enqueue fails prints one notice line instead of vanishing (R1) | Complete |
| 2 | 002-provider-reset-delay/ | A provider-unavailable defer waits until a checked reset time the provider stated (R2) | Complete |
| 3 | 003-chat-search-wrapped-rows/ | Terminal chat search finds a phrase that wrapping split across rows (R4) | Complete |
| 4 | 004-cost-pricing-model/ | A token-priced cost records the model whose rate priced it (R5) | Complete |
| 5 | 005-open-ends/ | The open ends phases 1 to 4 left: a test type fix, the two review P2s and the budget record | Complete |

### Phase Transition Rules

- Each phase MUST pass `validate.sh` independently before the next phase begins
- Parent spec tracks aggregate progress via this map
- Use `/speckit:resume [parent-folder]/[NNN-phase]/` to resume a specific phase
- Run `validate.sh --recursive` on parent to validate all phases as integrated unit

### Phase Handoff Criteria

The four phases share no behavior, so each can be built and merged on its own. 001 and 002 both touch `request-drain.ts` in different functions, so the second of them to merge expects a textual merge there.

| From | To | Criteria | Verification |
|------|-----|----------|--------------|
| 001-chain-step-loss-notice | 002-provider-reset-delay | 001 merged and the whole bots suite passes on the integration branch | `npx vitest run --no-coverage` in the bots runtime prints 0 failed |
| 002-provider-reset-delay | 003-chat-search-wrapped-rows | None: independent | `validate.sh --strict` on 003 |
| 003-chat-search-wrapped-rows | 004-cost-pricing-model | None: independent | `validate.sh --strict` on 004 |
| 004-cost-pricing-model | 005-open-ends | Phases 1 to 4 merged into main | `validate.sh --strict` on 005 |
<!-- /ANCHOR:phase-map -->

---

<!-- ANCHOR:questions -->
## 4. OPEN QUESTIONS

- R2 needs the executor's failure row to carry a reset time, which lives in the deep-loop runtime. Whether every executor states one in a parseable form is UNKNOWN; 002 starts by recording what codex, Claude Code and OpenCode print on a usage limit.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Phase children**: See sub-folders `[0-9][0-9][0-9]-*/` for per-phase spec.md, plan.md, tasks.md
- **Research**: `../025-hapimatic-core-research/research/research.md`
- **Parent Spec**: See `../spec.md`
- **Graph Metadata**: See `graph-metadata.json` for `derived.last_active_child_id` pointer
