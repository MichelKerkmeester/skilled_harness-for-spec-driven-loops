---
title: "Feature Specification: Research how to properly fix eight open spec-gate gaps recorded by packets 002 to 004 and decision-capture 018"
description: "Eight spec-gate gaps stay open after packets 002 to 004 and decision-capture 018. This packet researches, without implementing, the proper fix for each one and ranks the fixes by value over risk."
trigger_phrases:
  - "open gaps research"
  - "research how to properly fix eight open spec"
  - "spec gate open gaps fix plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Research how to properly fix eight open spec-gate gaps recorded by packets 002 to 004 and decision-capture 018

<!-- SPECKIT_LEVEL: 1 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 1 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-13 |
| **Branch** | `main` |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
Packets 002 to 004 and decision-capture 018 closed most of the spec-question noise but left eight recorded gaps. Two can bind a session to the wrong packet without anyone noticing, one leaves operator answers queued in worktree sessions, and the rest are runtime coverage holes or stale records.

### Purpose
Produce one ranked, code-verified fix plan for the eight gaps, so a later implementation packet can pick them up in order without re-deriving the root causes.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ (cd .skilled/skills/system-spec-kit/runtime/cli && npx vitest run --config ../../vitest.config.ts --project cli tests/hook-registration-sync.vitest.ts)
 Test Files  1 passed (1)
      Tests  12 passed (12)
$ (cd .skilled/skills/system-skilled-advisor/runtime && npx vitest run tests/hooks/settings-driven-invocation-parity.vitest.ts)
 Test Files  1 passed (1)
      Tests  41 passed (41)
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Run `/deep:research` as two lineages: GPT-6 Luna max on the fast tier through cli-codex, and DeepSeek Flash max through cli-mistral-vibe, five iterations each.
- Confirm each gap's root cause against `spec-gate-core.mjs` and the runtime adapters.
- Rank the eight fixes by value over risk, each with blast radius and a proving test.

### Out of Scope
- Implementing any fix - the operator asked for research only.
- Correcting the stale limitation entries in packet 002 - that is an edit to another packet and belongs to the implementation work.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `research/research.md` | Create | Ranked, verified fix plan |
| `research/lineages/**` | Create | Lineage iterations and state |
| `spec.md`, `plan.md`, `tasks.md`, `implementation-summary.md` | Modify | Packet docs |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-001 | Both lineages complete five iterations | `research/orchestration-summary.json` shows 2 succeeded, and each lineage holds `iteration-001.md` to `iteration-005.md` |
| REQ-002 | Every gap has a root cause with `file:line`, a fix, blast radius, proving test and rank | `research/research.md` sections 4 to 9 and 11 cover gaps 1 to 8 |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-003 | Lineage disagreements are settled against the code, not by majority | `research/research.md` section 10 names each disagreement and the verifying read or run |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `research/research.md` ranks all eight gaps, and each rank cites code the orchestrator checked.
- **SC-002**: Gap 8's status rests on a test run, not on a reading of the assertions.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | GPT provider quota for Luna through cli-codex | Luna lineage stops early | Stop and ask on quota exhaustion. Never move Luna to DevPass |
| Risk | A lineage finding is accepted unchecked | High | Every disputed claim checked against the code before ranking |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

- Does Cursor deliver a question-tool result to `postToolUse`? Needed before gap 5 has a proper fix.
- Should answers already queued in the main checkout migrate when gap 1 moves the root to the worktree?
- Is Windows a supported target? If not, gap 7 can be recorded as out of scope.

<!-- BEGIN GENERATED: deep-research/spec-findings -->
**Research findings (abridged from `research/research.md`):** Seven gaps have a code-confirmed root cause, and gap 8 is closed, because both registration tests pass on main. Ranked fix order:
1. Gap 3, a path-bound placement cue on the trigger turn.
2. Gap 1, one session-root resolver shared by Stop, the spec-gate hooks and the decision-capture writer.
3. Gap 4, a destination-intent check for question-tool answers, after per-runtime fixtures exist.
4. Gap 2, a one-time detection attempt independent of the deferral marker.
5. Gap 6, report provenance owned by the adapters.
6. Gap 7, separator-agnostic containment.
7. Gap 5, blocked until a Cursor event is captured.
8. Gap 8, a correction to the recorded limitation.
<!-- END GENERATED: deep-research/spec-findings -->
<!-- /ANCHOR:questions -->

---
