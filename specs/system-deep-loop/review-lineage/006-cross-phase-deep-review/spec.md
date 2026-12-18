---
title: "Feature Specification: cross-phase deep review of work since 2026-12-17"
description: "Expanded, steered deep review of every phase built on main from 2026-12-17, run in three waves of cli-mistral-vibe lineages on pooled accounts and synthesized by the orchestrator."
trigger_phrases:
  - "cross phase deep review phase parent spec"
  - "cross phase deep review since 2026-12-17"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-deep-loop/review-lineage/006-cross-phase-deep-review"
    last_updated_at: "2026-12-18T21:00:00Z"
    last_updated_by: "orchestrator"
    recent_action: "Three review waves ran and the orchestrator wrote review-synthesis.md"
    next_safe_action: "Plan remediation for the confirmed P1 findings in review-synthesis.md"
    blockers: []
    key_files:
      - "review-synthesis.md"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "cross-phase-deep-review-2026-12-18"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: phase-parent-spec | v2.3 -->

<!-- SPECKIT_LEVEL: 2 -->

# Feature Specification: cross-phase deep review of work since 2026-12-17

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-18 |
| **Branch** | `main` |
| **Parent Spec** | None |
| **Parent Packet** | system-deep-loop/review-lineage |
| **Predecessor** | 005-vibe-review-terminal-gates |
| **Successor** | None |
| **Handoff Criteria** | Every in-scope phase is reviewed or named as a gap, and `review-synthesis.md` ranks only findings the orchestrator confirmed at their cited lines |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
About thirty phases across bots, spec-kit, session handover, the deep-loop runtime, CLI rosters and the skill advisor shipped on `main` between `cd900322f37` and `58f3c34bde9` (2026-12-17 onward). Each closed with its own checks, but nobody had compared what shipped with what each spec and acceptance table claims, or looked for bugs one phase introduced in code another phase also touched.

### Purpose
Give every phase in that range a correctness, security, traceability and maintainability review, and rank each confirmed defect with a file:line and a failure scenario.

> **Phase-parent note:** This spec.md is the only authored planning document at the parent level. Each review wave lives in its own child, and the cross-wave result is `review-synthesis.md`.
<!-- /ANCHOR:problem -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- The bots phases under `specs/system-skilled-bots/005-bots-refinement-research/` (025, 026, 027, 028, 029, 022/013-015, 024/007, 011, 012, 019/008, 021/018)
- The spec-kit phases `010-hapimatic-learnings`, `009-command-only-spec-gate/008-deep-loop-phased-folder` and `runtime-and-release/008-v4-2-2-0-release-notes-priority`
- Session handover `061-hapimatic-lessons`, deep-loop `017-quota-and-stall-recovery`, CLI rosters 012-014, Hermes residue cleanup, the retired Devin, Cursor and DSH removal, and the advisor test and routing fixes

### Out of Scope
- Fixing any finding - the review reports only
- Commits that only rebuild the trigger index or rebase last-active-child pointers - generated metadata

### Files to Change

| File Path | Change Type | Phase | Description |
|-----------|-------------|-------|-------------|
| `specs/system-deep-loop/review-lineage/006-cross-phase-deep-review/*/review/` | Create | all | Run state, iterations and review reports |
| `specs/system-deep-loop/review-lineage/006-cross-phase-deep-review/review-synthesis.md` | Create | all | Orchestrator synthesis across the three waves |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:phase-map -->
## PHASE DOCUMENTATION MAP

| Phase | Folder | Focus | Status |
|-------|--------|-------|--------|
| 1 | 001-review-wave-1-expansive-review/ | Expansive fan-out over eight grouped nodes covering every phase | Complete |
| 2 | 002-review-wave-2-targeted-follow/ | The four gaps wave 1 left: Vibe pools and failover, test slimming, arming refactor, rosters and retired CLIs | Complete |
| 3 | 003-review-wave-3-uncovered-phases/ | The phases no earlier iteration named: channel-list alignment, omega 007/011/012 with one-screen docs, fan-out output audit | Complete |

### Phase Transition Rules

- Each wave reads the previous wave's iterations and is aimed at what they left uncovered
- `review-synthesis.md` keeps only findings the orchestrator re-read at their cited lines

### Phase Handoff Criteria

| From | To | Criteria | Verification |
|------|-----|----------|--------------|
| 1 | 2 | Wave 1 iterations read and gaps named | Steer files in wave 1 lineages and the wave 2 seed |
| 2 | 3 | Coverage count over all iterations | `rg -l` over every iteration file per phase |
<!-- /ANCHOR:phase-map -->

---

<!-- ANCHOR:questions -->
## 4. OPEN QUESTIONS

- None
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Synthesis**: `review-synthesis.md`
- **Phase children**: `001-review-wave-1-expansive-review/`, `002-review-wave-2-targeted-follow/`, `003-review-wave-3-uncovered-phases/`
- **Graph Metadata**: `graph-metadata.json`
