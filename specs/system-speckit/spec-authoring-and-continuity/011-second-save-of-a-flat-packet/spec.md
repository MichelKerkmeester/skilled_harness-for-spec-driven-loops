---
title: "Feature Specification: Second save of a packet directly under specs"
description: "The save tool refuses the name that its own first save stored for a packet directly under specs."
trigger_phrases:
  - "second save of a flat packet"
  - "second save of a packet directly under specs"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Second save of a packet directly under specs

<!-- SPECKIT_LEVEL: 1 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 1 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2027-01-01 |
| **Branch** | `worktrees/834-loop-unstable-test` |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
A project may keep its packets directly under `specs/`. The first full-auto save of such a packet stores its name without a slash, and the second save refuses that name with `MEMORY_003`. The validator of the spec docs already accepts such a name, but the save tool kept its own older copy of the pattern.

### Purpose
A packet directly under `specs/` can be saved as often as any other packet.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
node .skilled/skills/system-spec-kit/runtime/cli/dist/continuity/generate-context.js --full-auto <payload> specs/001-board-loop
Error: Continuity rejected for specs/001-board-loop: MEMORY_003 packet_pointer: packet_pointer does not match the canonical packet-path shape
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Accept one path segment as a `packet_pointer` in the save tool
- Keep every other guard: no leading slash, no `..`, no backslash, only safe characters
- Seed the board scenario `save-refresh` with the short name, so it covers this case

### Out of Scope
- The pattern of the spec-doc validator - it accepts the short name since 2026-09-02
- The way a packet name is derived - the short name is right

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/system-spec-kit/runtime/lib/continuity/thin-continuity-record.ts` | Modify | One or more segments in the pattern |
| `.skilled/skills/system-spec-kit/runtime/tests/thin-continuity-record.vitest.ts` | Modify | One case for the short name and the unsafe paths |
| `.skilled/skills/sk-design/sk-design-loop-artifact/manual-testing-playbook/building/save-refresh.md` | Modify | Seed the short name |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-001 | A second full-auto save of a packet directly under `specs/` works | Two saves in a row exit 0 and write the continuity block |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-002 | Unsafe paths stay refused | `..`, `../other`, `/absolute`, a backslash and capitals still give `MEMORY_003` |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `thin-continuity-record.vitest.ts` passes, and its new case fails with the old pattern.
- **SC-002**: `save-refresh` passes as a real session with the short name in its seed.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | The compiled runtime | An old build keeps the fault | Build it again with `npm run build` |
| Risk | A pattern that accepts too much | Low | The new test case also holds the unsafe paths |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

None.
<!-- /ANCHOR:questions -->

---


