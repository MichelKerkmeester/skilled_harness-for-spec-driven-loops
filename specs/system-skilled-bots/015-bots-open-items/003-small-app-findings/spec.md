---
title: "Feature Specification: Small app findings"
description: "Two finished phases of the terminal app left six small faults open. This phase checks each against the app of today and repairs the ones that still happen."
trigger_phrases:
  - "small app findings"
  - "small app findings spec"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Small app findings

<!-- SPECKIT_LEVEL: 1 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 1 |
| **Priority** | P2 |
| **Status** | In Progress |
| **Created** | 2026-12-26 |
| **Branch** | `main` |
| **Parent Spec** | ../spec.md |
| **Phase** | 3 of 7 |
| **Predecessor** | 002-design-bot-guard |
| **Successor** | 004-old-open-boxes |
| **Handoff Criteria** | Each of the six findings has a test that passes, and the report says which ones still happened |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 3** of the Bots open items specification.

**Scope Boundary**: The drawing of the conversation page and of the bots list. No key, no command and no stored data changes.

**Dependencies**:
- None

**Deliverables**:
- One test per finding
- A repair for each finding that still happens
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
Picture reviews of the app closed with six known limits: an edit that shows only its head, a reply cut to one line beside blank rows, a coloured row without words, a thought that starts in the middle of a sentence, a list that lags behind the chat and three wordings for one hint. Later phases rebuilt parts of the page, so nobody knows which ones are left.

### Purpose
The small faults an operator still sees are gone, and each has a test that keeps it so.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -c '^[0-9]\. \*\*' specs/system-skilled-bots/010-pi-bolt-app-design/003-pi-look/implementation-summary.md specs/system-skilled-bots/010-pi-bolt-app-design/004-live-thoughts-and-text/implementation-summary.md
003-pi-look: 5
004-live-thoughts-and-text: 8
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Limits 1 to 4 of the phase that gave the app its look.
- Limits 6 and 7 of the phase that shows live thoughts.
- Write a test per finding first, so a finding that is already gone shows as such.

### Out of Scope
- The findings of the third picture review - phases 014 and 015 of packet 010 closed them
- Limits that are a choice of design or of a program outside - the report names them
- A release of the app - it waits for the operator

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/src/` | Modify | Only the files that draw a finding that still happens |
| `.skilled/skills/system-skilled-bots/runtime/bots-tui/tests/small_findings.rs` | Create | One test per finding |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one.

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-001 | Every finding has a test that passes on the app after this phase | `cargo test --test small_findings` prints six passed tests |
| REQ-002 | A finding that still happened has a test that fails on the old code | The checker runs the tests on the old source and finds at least one red |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-003 | No other frame of the app changes without a reason in the report | The golden suite passes, or the report names each changed frame |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: Six tests, one per finding, pass.
- **SC-002**: The report has a row per finding with still happened or already gone.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Risk | A repair moves rows on other pages | Med | The golden frames show it |
| Dependency | The Rust build | A slow build on a busy machine | Its own build folder and four jobs |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

- None.
<!-- /ANCHOR:questions -->
