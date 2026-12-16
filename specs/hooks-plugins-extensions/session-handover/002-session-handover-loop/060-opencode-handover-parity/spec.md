---
title: "Feature Specification: Bring OpenCode in-session handover to Claude Code parity: same-request nudge delivery, then a probe-gated idle continuation"
description: "OpenCode 2.5.1 sessions get the handover nudge one request late and never continue after a final answer that crosses the threshold. Two phases bring them to Claude Code parity."
trigger_phrases:
  - "opencode handover parity phase parent spec"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "hooks-plugins-extensions/session-handover/002-session-handover-loop/060-opencode-handover-parity"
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

# Feature Specification: Bring OpenCode in-session handover to Claude Code parity: same-request nudge delivery, then a probe-gated idle continuation

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-16 |
| **Branch** | `worktrees/752-opencode-handover-parity` |
| **Parent Spec** | `../spec.md` |
| **Parent Packet** | scaffold/060-opencode-handover-parity |
| **Predecessor** | `059-handover-max-tokens` |
| **Successor** | None |
| **Handoff Criteria** | Both children pass `validate.sh --strict` and their acceptance criteria |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
On Claude Code the handover nudge reaches the model in the request right after the step that crossed the context threshold. On OpenCode 2.5.1 the plugin learns a step's usage only from a later event, so the nudge arrives one request late. When the crossing step is the final answer, the OpenCode session goes idle and waits for the operator, where Pi continues on its own through a follow-up.

### Purpose
An OpenCode session near its context limit gets the handover nudge as promptly as a Claude Code session and can act on it without an operator prompt.

> **Phase-parent note:** This spec.md is the ONLY authored document at the parent level. All detailed planning, task breakdowns, checklists, and decisions live in the child phase folders listed in the Phase Documentation Map below. This keeps the parent from drifting stale as phases execute and pivot.
<!-- /ANCHOR:problem -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- The nudge delivery timing in the bridge `context` hook and the plugin transform (phase 001).
- A continuation after an idle final answer that crossed the threshold, built only after a live 2.5.1 probe (phase 002).

### Out of Scope
- The fill math and the threshold rules in `.skilled/hooks/session-handover/lib/`.
- Claude Code, Pi and Vibe adapters. One exception: the shared keep-step wording in `nudge.cjs` also reaches the Vibe and Codex adapters outside the loop.
- OpenCode versions before 2.5.1.

### Files to Change
[Summary table of files touched across all phases — for audit trail only; per-phase detail lives in each child's plan.md]

| File Path | Change Type | Phase | Description |
|-----------|-------------|-------|-------------|
| `.opencode/plugins/lib/v2-bridge.js` | Modify | 001, 002 | lazy `readLatestUsage()` in the `context` hook; `experimental.idle` mapping |
| `.opencode/plugins/session-handover.js` | Modify | 001, 002 | apply usage before output; idle continuation |
| `.opencode/plugins/tests/*.test.cjs` | Modify | 001, 002 | ordering and continuation tests |
| `.skilled/hooks/session-handover/lib/nudge.cjs` | Modify | 002 | keep-step wording, shared with the Vibe and Codex adapters |
| `.skilled/hooks/session-handover/tests/adapter-conformance.test.cjs` | Modify | 002 | pins the keep-step wording |
| `.opencode/plugins/README.md`, `.opencode/plugins/ARCHITECTURE.md`, `.opencode/plugins/tests/README.md`, `.skilled/hooks/session-handover/README.md`, `.skilled/hooks/session-handover/handoff-protocol.md`, `.skilled/hooks/injection-contract.md` | Modify | 002 | name the stored-usage read and the idle continuation |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:phase-map -->
## PHASE DOCUMENTATION MAP

> This spec uses phased decomposition. Each phase is an independently executable child spec folder. All implementation details (plan, tasks, checklist, decisions, continuity) live inside the phase children.

| Phase | Folder | Focus | Status |
|-------|--------|-------|--------|
| 1 | 001-same-request-nudge/ | Nudge lands in the request after the crossing step | Complete |
| 2 | 002-idle-continuation/ | Continue after an idle final answer that crossed the threshold | Complete |

### Phase Transition Rules

- Each phase MUST pass `validate.sh` independently before the next phase begins
- Parent spec tracks aggregate progress via this map
- Use `/speckit:resume [parent-folder]/[NNN-phase]/` to resume a specific phase
- Run `validate.sh --recursive` on parent to validate all phases as integrated unit

### Phase Handoff Criteria

| From | To | Criteria | Verification |
|------|-----|----------|--------------|
| 001-same-request-nudge | 002-idle-continuation | Phase 001 acceptance criteria met and a live `opencode run` completes | `validate.sh --strict` on 001 prints `RESULT: PASSED` |
<!-- /ANCHOR:phase-map -->

---

<!-- ANCHOR:questions -->
## 4. OPEN QUESTIONS

- Does `experimental.idle` with `ctx.session.synthetic` on 2.5.1 start a turn without racing `ask-surface-guard` and `opencode-goal`, which both act on `session.idle`? Answered by the phase 002 live probe: the continuation runs in the same execution, and `session.execution.succeeded`, which the bridge aliases to `session.idle`, fires only after it.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Phase children**: See sub-folders `[0-9][0-9][0-9]-*/` for per-phase spec.md, plan.md, tasks.md
- **Parent Spec**: See `../spec.md`
- **Graph Metadata**: See `graph-metadata.json` for `derived.last_active_child_id` pointer
