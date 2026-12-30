---
title: "Feature Specification: Phase 3: single-recovery-instruction"
description: "Give a compacted Claude or Pi session one resume instruction instead of two."
trigger_phrases:
  - "single recovery instruction"
  - "phase 3 single recovery instruction"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 3: single-recovery-instruction

<!-- SPECKIT_LEVEL: 1 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 1 |
| **Priority** | P2 |
| **Status** | Complete |
| **Created** | 2026-12-30 |
| **Branch** | `main` |
| **Parent Spec** | ../spec.md |
| **Phase** | 3 of 3 |
| **Predecessor** | 002-operator-messages |
| **Successor** | None |
| **Handoff Criteria** | Its acceptance criteria are met in its own commit |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 3** of the session handover changes. It ships on its own and needs no other phase.

**Scope Boundary**: only the files listed below.

**Dependencies**: none

**Deliverables**: the change, its tests and its documents
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
After a compaction, a Claude or Pi session with an open handoff note is told how to recover by two separate hooks. No harm was measured, so this is tidiness.

### Purpose
A compacted session gets one recovery instruction.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
N/A: the counts come from local session logs, read 2026-12-30 by the research packet `z_other/016-in-session-handover-upgrades`.

64 of 310 Claude compactions received both recovery messages. Pi was read in code only.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Leave the resume line out of the compaction brief when the handover pointer already gives it

### Out of Scope
- Merging the two hooks - leaving one line out is enough
- Codex, OpenCode and Vibe - no second resume line was found there

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/hooks/session-handover/lib/nudge.cjs` | Modify | One shared check whether the pointer gives the resume line |
| `.skilled/skills/system-spec-kit/runtime/hooks/claude/session-prime.ts` | Modify | Leave out the second resume instruction |
| `.skilled/skills/system-spec-kit/runtime/hooks/pi/session-compact-context.ts` | Modify | Same for Pi |
<!-- /ANCHOR:scope -->

---


<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-001 | After a compaction with an open handoff note, a Claude or Pi session gets one resume instruction. Without such a note the brief stays as it is | Given an open note, When Claude or Pi compacts, Then one resume instruction is given, and without a note the brief is unchanged |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: A compacted session gets one recovery instruction.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Risk | The brief loses its instruction when no note is open | Medium | Any error or missing note keeps today's text |
<!-- /ANCHOR:risks -->

---


---


---



<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- None. The operator kept this phase on 2026-12-30. It ships last.
<!-- /ANCHOR:questions -->

---


