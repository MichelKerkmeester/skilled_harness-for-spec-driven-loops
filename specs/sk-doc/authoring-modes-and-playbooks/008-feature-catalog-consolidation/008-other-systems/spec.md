---
title: "Feature Specification: Phase 8: other-systems"
description: "HolyArrs, Transcriber, Moneybird, Proton, Media Editor and Sync Loop get the new catalog and benchmark layout."
trigger_phrases:
  - "other systems"
  - "phase 8 other systems"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 8: other-systems

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-31 |
| **Branch** | `main`, built in a numbered worktree |
| **Parent Spec** | ../spec.md |
| **Phase** | 8 of 9 |
| **Predecessor** | 007-loop-finish-the-feature-catalog |
| **Successor** | 009-file-names |
| **Handoff Criteria** | 17 catalogs in six systems use category files and their benchmark output stands in their playbooks |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 8** of the Convert the catalogs of the other systems specification.

**Scope Boundary**: [To be defined during planning]

**Dependencies**:
- [To be defined during planning]

**Deliverables**:
- [To be defined during planning]
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
Six systems outside Skilled keep 17 feature catalogs with 622 files in the old layout. Michel chose on 2026-12-31 to convert all of them.

### Purpose
Every system that keeps a feature catalog uses one layout.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ find "AI Systems" -type d -name feature-catalog, without node_modules, .git, .build, specs and .skilled, and without the two Barter copies
17 catalogs, 622 files: HolyArrs 4 with 62, Transcriber 2 with 296, Moneybird 3 with 86, Proton 6 with 81, Media Editor 1 with 70, Sync Loop 1 with 27
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Convert the skill catalogs of the six systems into `references/`
- Merge the Transcriber app catalog of 275 files into one file per category inside `app/feature-catalog/`
- Let the converter and validator accept a catalog that keeps its folder because it describes an app
- Move each `benchmark/` folder that stands beside a playbook into `z_benchmark/`
- Update the checks, links and guides of each system

### Out of Scope
- `benchmark/` in the root of the Barter systems, Prompt Improver and Notion Health - their gates and scripts own those paths, and they hold no own catalog
- What a catalog says about a feature

### Files to Change

| File Path | Change Type | Description |
|---|---|---|
| `AI Systems/Skilled - HolyArrs x Sofa Time/` | Modify | 4 catalogs, 4 benchmark folders |
| `AI Systems/Skilled - Meeting Transcriber/` | Modify | 2 catalogs, 3 benchmark folders |
| `AI Systems/Skilled - Moneybird Accountant/` | Modify | 3 catalogs, 3 benchmark folders |
| `AI Systems/Skilled - Proton Suite/` | Modify | 6 catalogs, 1 benchmark folder |
| `AI Systems/Media Editor/` | Modify | 1 catalog |
| `AI Systems/z — Claude Project Sync Loop/` | Modify | 1 catalog, 1 benchmark folder |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:watch-set -->
### Watch Set
```text
AI Systems/Skilled - Meeting Transcriber/app/feature-catalog/
```
<!-- /ANCHOR:watch-set -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

### P0 - Blockers (MUST complete)

| ID | Requirement |
|---|---|
| REQ-001 | No line, phrase or code block of a catalog is lost |
| REQ-002 | The own checks of each system pass before its change lands |
| REQ-003 | Work of another session in a system is never overwritten |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|---|---|
| REQ-004 | Each public repository and its Barter copy hold the same state |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: The 17 catalogs pass the validator in the new layout
- **SC-002**: The app catalog of the Transcriber still stands in `app/feature-catalog/`
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|---|---|---|---|
| Dependency | Phases 3, 5 and 6 | The tools would still change | Start after the second push |
| Risk | Active sessions work in HolyArrs and the Transcriber | High | Convert each system in its own worktree and land between their joins |
| Risk | Six systems have own repositories, so a change needs two commits | Medium | Land the public repository first, then the Barter copy |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: a system without a catalog is skipped
- Maximum input: the app catalog splits by topic above 40,000 bytes
- Failure path: a failing check of one system stops that system only
<!-- /ANCHOR:edge-cases -->

---


<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

None.
<!-- /ANCHOR:questions -->

---


