---
title: "Feature Specification: Phase 1: homes-and-rules"
description: "Every feature page and test scenario of the bots skill stands in the mode it belongs to, and every reader of a moved page follows."
trigger_phrases:
  - "homes and rules"
  - "phase 1 homes and rules"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 1: homes-and-rules

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | In Progress |
| **Created** | 2026-12-30 |
| **Branch** | `main` |
| **Parent Spec** | ../spec.md |
| **Phase** | 1 of 7 |
| **Predecessor** | None |
| **Successor** | 002-cloud-mode |
| **Handoff Criteria** | Every criterion in `acceptance-criteria.md` is met |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 1** of 7 in the packet on mode catalogs and playbooks.

**Scope Boundary**: only the paths in the table of section 3.

**Dependencies**:
- None

**Deliverables**:
- Settle one home for each page in a map
- Move the pages and split both indexes by a script
- Repair each reader of a moved page: links, tests, guides and the capability report
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
All 240 feature pages and scenarios of the bots skill stood at the hub root. A person who opened one mode saw neither what it does nor how it is tested.

### Purpose
Each page has exactly one home, and nothing that reads a moved page is broken.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ python3 specs/system-skilled-bots/018-mode-catalogs-and-playbooks/001-homes-and-rules/scratch/count.py
feature-catalog: before 45, now 45, lost 0, double 0
manual-testing-playbook: before 195, now 195, lost 0, double 0
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Settle one home for each page in a map
- Move the pages and split both indexes by a script
- Repair each reader of a moved page: links, tests, guides and the capability report
- Give each mode its own block of new scenario ids

### Out of Scope
- New pages - phases 002 to 006 write them
- Symlinks at the root - no reader needs an old path once each is repaired

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/system-skilled-bots/skilled-bot-*/feature-catalog/` | Create | One catalog for each mode |
| `.skilled/skills/system-skilled-bots/skilled-bot-*/manual-testing-playbook/` | Create | One playbook for each mode |
| `.skilled/skills/system-skilled-bots/feature-catalog/` | Modify | Index that leads to the modes |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/` | Modify | Index that leads to the modes |
| `.skilled/skills/system-skilled-bots/backend/` | Modify | The capability report and two tests follow the new homes |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | `python3 specs/system-skilled-bots/018-mode-catalogs-and-playbooks/001-homes-and-rules/scratch/count.py` prints 0 lost and 0 double |
| REQ-002 | The capability report reads the hub catalog and the five mode catalogs |
| REQ-003 | The GitHub run of the bots suites on the move commit is green |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-004 | `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/validate-playbook-package.cjs --strict`, `python3 .skilled/skills/sk-doc/sk-create-feature-catalog/scripts/validate_catalog_package.py` and `node .skilled/skills/system-spec-kit/runtime/cli/check-markdown-links.cjs` exit 0 |
| REQ-005 | Each mode has its own block of new ids, written in the parent `goal.md` |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: Each page has exactly one home, and nothing that reads a moved page is broken.
- **SC-002**: The package, link and count checks of this phase exit 0.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | GitHub runs of the bots suites | The whole suite is not proven | Run it in a container on the server |
| Risk | A reader of an old path is missed | High | Search every reader, run the link check and read the whole suite on GitHub |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: a mode with no page of a kind still gets an index
- Maximum input: the execution mode takes 92 pages
- Failure path: the count script exits 1 and names each lost or double page
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

None.
<!-- /ANCHOR:questions -->

