---
title: "Feature Specification: Phase 7: stale-limitation-records"
description: "Packet 002's Known Limitations still report two registration tests as failing, though both pass, and describe gaps that this packet's children close. The recorded state should match what runs."
trigger_phrases:
  - "stale limitation records"
  - "phase 7 stale limitation records"
  - "registration count limitation stale"
  - "002 known limitations correction"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 7: stale-limitation-records

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P2 |
| **Status** | In Progress |
| **Created** | 2026-12-13 |
| **Branch** | `worktrees/748-spec-gate-open-gaps-fixes` |
| **Parent Spec** | ../spec.md |
| **Phase** | 7 of 7 |
| **Predecessor** | 006-windows-path-containment |
| **Successor** | None |
| **Handoff Criteria** | `validate.sh --strict` passes on this child and on packet 002 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 7** of the Fix the open spec-gate gaps from the 005 research ranking specification. It closes gap 8 and records the limitations children 001 to 006 resolved.

**Scope Boundary**: The Known Limitations sections of `../../002-spec-gate-ask-reduction/implementation-summary.md` and `../../004-agent-report-prompt-filter/implementation-summary.md`. No code.

**Dependencies**:
- Children 002 to 006 committed, so each correction points at landed work.

**Deliverables**:
- Packet 002 limitation 12 rewritten with the current counts and passing runs.
- Packet 002 limitations 5, 8 and 13 and packet 004 limitation 1 marked resolved, each naming the child that resolved it and what still holds.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
Packet 002 limitation 12 says `hook-registration-sync.vitest.ts` pins 119 bindings and the advisor settings parity test expects 9 SessionStart entries, and that both fail. Both tests now pin 124 and 10 and pass. Limitations 5, 8 and 13 and packet 004 limitation 1 describe gaps 2, 7, 4 and 6, which this packet closes, so they will read as open after the merge.

### Purpose
Every limitation these two packets record describes behavior that is true at the merge commit.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ cd .skilled/skills/system-spec-kit/runtime && npx vitest run cli/tests/hook-registration-sync.vitest.ts --config ../vitest.config.ts
      Tests  12 passed (12)

$ cd .skilled/skills/system-skilled-advisor/runtime && npx vitest run tests/hooks/settings-driven-invocation-parity.vitest.ts
      Tests  41 passed (41)
```
Both ran on the worktree branch after child 002 on 2026-12-13.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Rewrite packet 002 limitation 12 with the 124 and 10 counts and the passing runs.
- Mark packet 002 limitations 5, 8 and 13 and packet 004 limitation 1 resolved, naming the child and any residual.

### Out of Scope
- Deriving the pinned counts in the tests instead of literals - an optional hardening per research section 9.
- Any code change.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `specs/hooks-plugins-extensions/spec-gate/002-spec-gate-ask-reduction/implementation-summary.md` | Modify | Correct limitations 5, 8, 12 and 13 |
| `specs/hooks-plugins-extensions/spec-gate/004-agent-report-prompt-filter/implementation-summary.md` | Modify | Correct limitation 1 |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | Packet 002 limitation 12 names 124 bindings and 10 SessionStart entries and says both tests pass, and both test runs pass on the final branch. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-002 | Packet 002 limitations 5, 8 and 13 and packet 004 limitation 1 each say which child resolved them and what still holds. |
| REQ-003 | `validate.sh --strict` passes on packets 002 and 004 after the edits. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: No limitation in packets 002 or 004 contradicts a test run on the final branch.
- **SC-002**: Both packets validate strict.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | Children 002 to 006 | A correction would point at work that did not land | Edit only after their commits |
| Risk | Rewriting history in a closed packet | Low | Keep each original sentence's meaning and add the resolution, rather than deleting the record |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS
<!-- /ANCHOR:nfr -->

### Performance
- **NFR-P01**: N/A: documentation only.

### Security
- **NFR-S01**: N/A: documentation only.

### Reliability
- **NFR-R01**: Each correction cites a command or a commit a reader can rerun or open.

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: N/A, every edited limitation exists today.
- Maximum input: five limitations across two files.
- Failure path: a child that did not land leaves its limitation unchanged.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 3/25 | Two documentation files |
| Risk | 2/25 | No code |
| Research | 2/20 | Counts verified by run |
| **Total** | **7/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- None.
<!-- /ANCHOR:questions -->
