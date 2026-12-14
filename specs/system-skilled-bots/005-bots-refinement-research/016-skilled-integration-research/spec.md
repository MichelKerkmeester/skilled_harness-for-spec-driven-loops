---
title: "Feature Specification: Phase 16: Skilled integration research"
description: "Ten Opus medium deep-research iterations on how to improve system-skilled-bots across its own logic and its integration into Skilled, ending in ranked, evidence-backed recommendations with effort and risk."
trigger_phrases:
  - "skilled integration research"
  - "bots skilled integration research"
  - "system-skilled-bots improvement research"
importance_tier: "normal"
contextType: "research"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 16: Skilled integration research

<!-- SPECKIT_LEVEL: 1 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 1 |
| **Priority** | P2 |
| **Status** | Complete |
| **Created** | 2026-12-12 |
| **Branch** | `worktrees/682-bots-deep-research` |
| **Parent Spec** | ../spec.md |
| **Phase** | 16 |
| **Predecessor** | 015-alignment-residuals |
| **Successor** | None |
| **Handoff Criteria** | `research/research.md` ranks improvement recommendations with evidence, effort and risk, and the packet passes strict validation |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 16** of the bots refinement research. Phases 1 to 15 researched and fixed specific defects. This phase steps back and asks where the whole skill, and its seams with the rest of Skilled, can improve.

**Scope Boundary**: read-only research over `system-skilled-bots`, its commands, its runtime and the Skilled surfaces it touches. No bots code changes.

**Dependencies**:
- The repository at this worktree, read as the system under study.
- The reference repositories listed in `REFERENCE-REPOS.md` under the primary checkout's `specs/system-skilled-bots/context/repositories/`, read as untrusted data.

**Deliverables**:
- `research/research.md` in this child, with ranked recommendations, each carrying evidence, effort and risk.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
Earlier phases fixed defects one area at a time, so nobody has yet weighed the bots skill as a whole: its definition format, runtime, approvals, memory, channels, screen, CLI, commands and its seams with advisor routing, hooks, spec-kit, goals and the other Skilled skills. Without that view, the next round of work is chosen by whatever surfaced last rather than by value.

### Purpose
A ranked list of improvements, each backed by `file:line` evidence and sized for effort and risk, that the next planning packet can pick from.

### Research Findings
<!-- BEGIN GENERATED: deep-research/spec-findings -->
Source of truth: `research/research.md`, re-synthesized 2026-12-12 from the same ten iterations (v1 kept in `research/research.v1.md`). Stop reason maxIterationsReached, 5 of 5 questions answered. Wave 1, stop silent harm, all small and low risk:

- The drain re-runs a queued run that used its whole time budget. Quarantine `maxDurationReached`, make a `timeout` retry opt-in, and pin the routing in a table test.
- A standing grant approves actions of a run whose request tripped a `high` injection rule. Skip grants for such runs.
- A revoked Telegram or Slack token loops forever while status shows `up`. Make a rejected credential terminal, raise one needs-you item, and share Signal's capped backoff.
- Unknown runtime keys are dropped silently, and a git-hook bot with the hook trigger off or a missing `spec_folder` passes the checker. Refuse all three by name.
- Memory proposals skip the room and duplicate checks, and a manual run re-approves a drifted definition without a word. Check first, then print and record the drift.
- Wave 2 makes status tell the truth (runner signal handler, listener health, skill-proposal fixes, retention). Wave 3 is integration (generated advisor bridges, skill pin references, author loop, CLI contracts, `/bots:status` reads). Wave 4 is design work. Section 19 of the synthesis lists the changes from v1.
<!-- END GENERATED: deep-research/spec-findings -->
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
N/A: research only. No command measures the whole skill; the iterations cite the code they read.
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Survey every facet of `system-skilled-bots`: definition format and checker, runtime, inbox, approvals and grants, memory and skill proposals, chat and channels, screen, CLI, commands and doctor.
- Trace its integration with advisor routing, hooks, spec-kit, goals and the skills sk-code, sk-git, deep-loop and cli-external-orchestration.
- Weigh reliability, security, observability and test coverage.
- Rank recommendations by value against effort and risk, with cited evidence.

### Out of Scope
- Changing bots code - this packet only researches.
- Running, building or installing anything from the reference repositories - they are read as untrusted data.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `016-skilled-integration-research/research/` | Create | The ten-iteration run and its synthesis |
| `016-skilled-integration-research/*.md` | Modify | Child scope, the research context note and the generated findings fence |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-001 | Run ten iterations through `/deep:research` on the native executor with stop policy max-iterations | `ls research/iterations/iteration-*.md \| wc -l` prints 10 |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-002 | Rank recommendations with evidence, effort and risk | `research/research.md` holds a ranked table where every row names a `file:line` source, an effort and a risk |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `validate.sh <this folder> --strict` prints `RESULT: PASSED`.
- **SC-002**: Each top recommendation cites code the orchestrator can re-open.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | The native `deep-research` agent on Opus | The run cannot iterate | Stop and report; do not swap the executor |
| Risk | The topic is broad, so iterations skim | Med | Each iteration takes one facet cluster, and the strategy tracks which clusters remain |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

- None blocking. The research questions live in `research/deep-research-strategy.md`.
- Deep research topic: how to improve system-skilled-bots across every facet of its logic and its integration into skilled, with ranked, evidence-backed recommendations carrying effort and risk.

### Research Context
Deep research is active for this topic. `research/research.md` in this folder stays the canonical record.
<!-- /ANCHOR:questions -->

---
