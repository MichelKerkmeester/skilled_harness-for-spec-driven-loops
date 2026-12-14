---
title: "Feature Specification: Phase 1: trigger-turn-placement-cue"
description: "A first prompt that quotes one existing packet in passing, such as a pasted review report, binds the gate to that packet with no question asked. Self-binding should need a placement cue tied to the path."
trigger_phrases:
  - "trigger turn placement cue"
  - "phase 1 trigger turn placement cue"
  - "self-bind placement cue"
  - "pasted report binds spec gate"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 1: trigger-turn-placement-cue

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-13 |
| **Branch** | `worktrees/748-spec-gate-open-gaps-fixes` |
| **Parent Spec** | ../spec.md |
| **Phase** | 1 of 7 |
| **Predecessor** | None |
| **Successor** | 002-session-root-resolver |
| **Handoff Criteria** | `validate.sh --strict` passes on this child and `node --test` on `spec-gate-core.test.mjs` exits 0 with the new placement-cue tests |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 1** of the Fix the open spec-gate gaps from the 005 research ranking specification. It fixes gap 3, ranked first in research section 11.

**Scope Boundary**: The trigger-turn self-bind branch inside `classifyIntent` in `spec-gate-core.mjs` and its tests. No adapter, no other gate branch.

**Dependencies**:
- Research section 6 of `../../005-open-gaps-research/research/research.md` for the root cause and the fix shape.

**Deliverables**:
- A placement-cue check bound to the quoted path, applied before the trigger turn binds.
- Tests for a pasted report that stays open and for the cue forms that still bind.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The trigger-turn self-bind takes the first spec path in the prompt and binds when the prompt names at most one folder and that folder exists (`spec-gate-core.mjs:2297-2315`). The count stands in for intent, so a pasted review report that quotes exactly one live packet binds the gate to it silently, and the operator is never asked where the work goes.

### Purpose
A trigger prompt binds on its own turn only when the path carries a placement cue, so a prompt that merely mentions a packet leaves the gate open and the question is asked.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ node scratchpad/repro-gap3.mjs <worktree>/.skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs
# prompt: "fix the login bug, details below.\n\n## Review report\nScope: .opencode/specs/999-test-folder\n- P1: the parser drops the last line."
{"status":"satisfied"}

$ node --test .skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs
ℹ tests 166
ℹ pass 163
ℹ fail 0
ℹ skipped 3
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add a placement-cue check for the quoted path on the trigger turn: a destination phrase directly before the path (`use`, `in`, `under`, `into`, `put it in`, `bind to`, `for this work`), or the path closing the prompt after a comma, as in `implement the export pipeline, 997-name`.
- Keep `countFolderReferences` as the ambiguity check and keep path validation as it is.
- Add tests: a pasted report quoting one packet stays open, and the cue forms bind.

### Out of Scope
- The typed-rebind shape `extractTypedRebindPath` - research section 6 shows it would reject the existing `fix the login bug, use <folder>` case.
- Report wrapper stripping - gap 6, child 005.
- Question-tool answers - gap 4, child 003.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs` | Modify | Add the placement-cue helper and require it in the trigger-turn self-bind branch |
| `.skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs` | Modify | Add the pasted-report and cue-form tests |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | A trigger prompt that quotes one existing packet with no placement cue, such as a review report line `Scope: <path>`, leaves the gate `open` with the SPEC FOLDER QUESTION. |
| REQ-002 | The existing self-bind tests still pass: `fix the login bug, use <folder>` and `implement the export pipeline, <NNN-name>` both return `satisfied`. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-003 | Each listed cue phrase directly before an existing folder path binds, and the two-folder and missing-folder controls stay `open`. |
| REQ-004 | The whole `spec-gate-core.test.mjs` suite passes with no new failure against the 163-pass baseline. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: The reproduction prompt above returns `{"status":"open"}` after the change.
- **SC-002**: `node --test .skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs` reports 0 failures.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | Every runtime's classify adapter calls the shared `classifyIntent` | A wrong cue check changes binding on all runtimes at once | The core suite covers the branch; adapters pass the prompt through unchanged |
| Risk | The cue `in` also appears in report prose such as `a bug in specs/x/file.ts` | Med | Recorded as a residual in the implementation summary; the folder count still blocks a two-packet report |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS
<!-- /ANCHOR:nfr -->

### Performance
- **NFR-P01**: The cue check is one regular-expression test on the prompt and adds no file or git access.

### Security
- **NFR-S01**: N/A: the change reads no credential and widens no write permission. It can only turn a bind into an open gate.

### Reliability
- **NFR-R01**: A prompt the cue check cannot read leaves the gate open, the existing fail-safe direction.

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: an empty prompt does not trigger Gate 3, so the branch is not reached.
- Maximum input: a long pasted report with one quoted packet and no cue stays open. A report quoting two packets stays open through the count check.
- Failure path: a cue before a path to a missing folder stays open through the existing validation.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 5/25 | One branch and one helper in one file, plus tests |
| Risk | 9/25 | Shared by every runtime's classify adapter |
| Research | 3/20 | Done in packet 005 |
| **Total** | **17/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- Does a trailing appositive (`task, <path>`) count as a cue? Decision: yes, because the existing bare-name self-bind test uses that form and is a real operator pattern.
<!-- /ANCHOR:questions -->
