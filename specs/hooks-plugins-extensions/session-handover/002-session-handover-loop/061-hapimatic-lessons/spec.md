---
title: "Feature Specification: Hapimatic lessons for the hand-over loop"
description: "Builds two hand-over improvements and researches two more, each taken from a review of the Hapimatic agent manager and kept by a second independent review."
trigger_phrases:
  - "hapimatic lessons phase parent spec"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "hooks-plugins-extensions/session-handover/002-session-handover-loop/061-hapimatic-lessons"
    last_updated_at: "2026-12-17T06:00:00Z"
    last_updated_by: "claude-opus"
    recent_action: "All four phases complete: two drop verdicts, two builds verified"
    next_safe_action: "Operator decides the merge and push of the build worktree"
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

# Feature Specification: Hapimatic lessons for the hand-over loop

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-17 |
| **Branch** | `main` |
| **Parent Spec** | `../spec.md` |
| **Parent Packet** | 002-session-handover-loop |
| **Predecessor** | 060-opencode-handover-parity |
| **Successor** | None |
| **Handoff Criteria** | Each child passes strict validation, the two build children pass their tests and the two research children reach a build or drop verdict |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
After one or more hops, the operator's original instruction survives only as the agent's own paraphrase in the handoff note, and History Lookup can recover it for only 30 minutes after a claim. The checks that decide whether a hand-over may arm are spread through `session-handover.cjs` rather than held in one tested place. A review of the open-source Hapimatic agent manager, which solves both problems in its context-reset feature, surfaced these gaps, and a second independent review kept two build items and two research questions out of five proposals.

### Purpose
Make every hop carry the operator's own first instruction verbatim and decide arming in one tested function, and settle whether a rate-limit grace or the Codex app-server transport is worth building.

> **Phase-parent note:** This spec.md is the ONLY authored document at the parent level. All detailed planning, task breakdowns, checklists, and decisions live in the child phase folders listed in the Phase Documentation Map below. This keeps the parent from drifting stale as phases execute and pivot.
<!-- /ANCHOR:problem -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Capturing the hop-0 operator instruction once and printing it verbatim at every later claim (001).
- Moving the arm-time gates of `prepare` into one pure `decideArm` function with a truth-table test, with no change in behaviour (002).
- Researching whether any runtime exposes a rate-limit signal and whether a hop grace is worth it (003).
- Researching whether `codex exec` falls short anywhere the experimental `codex app-server` transport would fix (004).
- Hapimatic is AGPL-3.0, so only its designs are borrowed and none of its code.

### Out of Scope
- A same-session reset hop: Hapimatic resets through the Agent SDK, not keystrokes, and copying it would need a terminal-injection layer for five runtimes.
- An `HTTPS_PROXY` egress broker: any tool can ignore the variable, and Codex children already run in Codex's own sandbox.
- Driving Codex through `codex mcp-server`: Codex removed that subcommand in 0.154.0.
- A prompt-cache keep-alive: each ping would cost Skilled a model turn.

### Files to Change
Planned files. Each child's plan.md holds the detail.

| File Path | Change Type | Phase | Description |
|-----------|-------------|-------|-------------|
| `.skilled/hooks/session-handover/bin/session-handover.cjs` | Modify | 001, 002 | Capture the hop-0 instruction; call `decideArm` |
| `.skilled/hooks/session-handover/lib/relaunch-core.cjs` | Modify | 001, 002 | Carry the instruction in the relaunch record; add `decideArm` |
| `.skilled/hooks/session-handover/tests/` | Modify | 001, 002 | Hop-2 carry test; arm truth-table test |
| `003-rate-limit-signal-research/research.md` | Create | 003 | Per-runtime findings and verdict |
| `004-codex-app-server-research/research.md` | Create | 004 | Transport comparison and verdict |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:phase-map -->
## PHASE DOCUMENTATION MAP

> This spec uses phased decomposition. Each phase is an independently executable child spec folder. All implementation details (plan, tasks, checklist, decisions, continuity) live inside the phase children.

| Phase | Folder | Focus | Status |
|-------|--------|-------|--------|
| 1 | 001-carry-operator-instruction/ | Build: carry the hop-0 operator instruction verbatim | Complete |
| 2 | 002-decide-arm-truth-table/ | Build: one pure arm decision with a truth table | Complete |
| 3 | 003-rate-limit-signal-research/ | Research: rate-limit signal and hop grace | Complete |
| 4 | 004-codex-app-server-research/ | Research: Codex app-server against `codex exec` | Complete |

### Phase Transition Rules

- Each phase MUST pass `validate.sh` independently before the next phase begins
- Parent spec tracks aggregate progress via this map
- Use `/speckit:resume [parent-folder]/[NNN-phase]/` to resume a specific phase
- Run `validate.sh --recursive` on parent to validate all phases as integrated unit

### Phase Handoff Criteria

| From | To | Criteria | Verification |
|------|-----|----------|--------------|
| 001-carry-operator-instruction | 002-decide-arm-truth-table | A hop-2 claim prints the hop-0 text exactly | Hand-over test suites pass |
| 002-decide-arm-truth-table | 003-rate-limit-signal-research | `prepare` exit codes and reasons unchanged | Truth-table test plus existing suites pass |
| 003-rate-limit-signal-research | 004-codex-app-server-research | research.md holds a build or drop verdict | Strict validation passes |
<!-- /ANCHOR:phase-map -->

---

<!-- ANCHOR:questions -->
## 4. OPEN QUESTIONS

- Resolved by 003: every runtime has a signal, but only Pi and OpenCode expose it to a hook or plugin, and the old session shares the account limit. The verdict is drop, so no grace child follows.
- Resolved by 004: `codex exec --json` plus `codex exec resume` covers every fan-out need and `codex app-server` is experimental. The verdict is drop, so no transport child follows.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Phase children**: See sub-folders `[0-9][0-9][0-9]-*/` for per-phase spec.md, plan.md, tasks.md
- **Parent Spec**: See `../spec.md`
- **Graph Metadata**: See `graph-metadata.json` for `derived.last_active_child_id` pointer
