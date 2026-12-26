---
title: "Feature Specification: Secret over several lines"
description: "A stored secret of one line is not found when a text shows it broken over several lines, so an answer or a prompt can carry it past the check. This phase makes the shared check find it."
trigger_phrases:
  - "secret over lines"
  - "secret over lines spec"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Secret over several lines

<!-- SPECKIT_LEVEL: 1 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 1 |
| **Priority** | P1 |
| **Status** | In Progress |
| **Created** | 2026-12-26 |
| **Branch** | `main` |
| **Parent Spec** | ../spec.md |
| **Phase** | 1 of 7 |
| **Predecessor** | None |
| **Successor** | 002-design-bot-guard |
| **Handoff Criteria** | A stored value broken over lines is refused in an answer and in a conversation, and the secret suites pass |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 1** of the Bots open items specification.

**Scope Boundary**: The check `findSecretLiteral` and the code that joins lines. Which texts are checked stays as it is.

**Dependencies**:
- None

**Deliverables**:
- One join of lines that the factory and the bots share
- Cases for an answer and for a conversation
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
A terminal, a mail or a model can break a long line. The factory already joins the lines of its own texts before it looks for stored values. The shared check of the bots does not, and the phase that repaired values of several lines left this case out by name.

### Purpose
A stored value is refused in a prompt, an answer or a message no matter where its line was broken.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -n 'joinLines' .skilled/skills/system-skilled-bots/runtime/lib .skilled/skills/system-skilled-bots/runtime/factory
.skilled/skills/system-skilled-bots/runtime/factory/outgoing-text.ts:88:    const joined = findSecretLiteral(joinLines(text), joinedKnown);
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Prove the miss with a failing case for the shared check, an answer and a conversation.
- Move the join of the factory to the shared check, so one version serves both.
- Match joined text against stored values only and never against the prefix patterns.

### Out of Scope
- Cleaning output - that path has its own redactor, which an earlier phase repaired
- A stored value under the length the check already needs - ordinary words would match by accident

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts` | Modify | The shared check also looks at joined lines |
| `.skilled/skills/system-skilled-bots/runtime/lib/secret-matcher.ts` | Modify | The join, when it belongs beside the matcher |
| `.skilled/skills/system-skilled-bots/runtime/factory/outgoing-text.ts` | Modify | Use the shared join |
| `.skilled/skills/system-skilled-bots/runtime/tests/dispatch.vitest.ts` | Modify | The broken value and the false alarms |
| `.skilled/skills/system-skilled-bots/runtime/tests/answer.vitest.ts, .skilled/skills/system-skilled-bots/runtime/tests/conversation.vitest.ts` | Modify | One refusal each |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one.

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-001 | A stored value broken over two or more lines is found | The case `stored value broken over several lines` in `dispatch.vitest.ts` passes and fails on the old code |
| REQ-002 | An answer and a conversation refuse such a text | One case each in `answer.vitest.ts` and `conversation.vitest.ts` |
| REQ-003 | Ordinary text over many lines is not refused | The case `no false alarm` holds prose, a list and a diff |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-004 | The factory gives the same results as before | `factory-outgoing-text.vitest.ts` passes unchanged |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: The three refusal cases fail on the old code and pass on the new.
- **SC-002**: One function joins lines in the runtime.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Risk | Joined words form a stored value by accident | Med | Only stored values of the length the check already needs count, and the false alarm case covers a list and a diff |
| Dependency | `findSecretLiteral` has eleven callers | A caller refuses more than today | Its suites run with this change |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

- None.
<!-- /ANCHOR:questions -->
