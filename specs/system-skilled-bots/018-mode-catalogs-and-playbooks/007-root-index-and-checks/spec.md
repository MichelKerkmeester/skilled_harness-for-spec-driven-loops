---
title: "Feature Specification: Phase 7: root-index-and-checks"
description: "The hub root leads to all five modes, the version and changelog say what changed and every check is green."
trigger_phrases:
  - "root index and checks"
  - "phase 7 root index and checks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 7: root-index-and-checks

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-30 |
| **Branch** | `main` |
| **Parent Spec** | ../spec.md |
| **Phase** | 7 of 7 |
| **Predecessor** | 006-status-mode |
| **Successor** | None |
| **Handoff Criteria** | Every criterion in `acceptance-criteria.md` is met |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 7** of 7 in the packet on mode catalogs and playbooks.

**Scope Boundary**: only the paths in the table of section 3.

**Dependencies**:
- Phases 002 to 006, which write the pages

**Deliverables**:
- Bring the words and counts of both root indexes up to date
- Raise the version and write the changelog entry
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The new pages of phases 002 to 006 change what the hub offers. The root index, the version and the compiled route manifest do not say so yet.

### Purpose
The root leads to every mode, and one release note says what each mode gained.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ ls .skilled/skills/system-skilled-bots/skilled-bot-*/manual-testing-playbook/manual-testing-playbook.md | wc -l
5
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Bring the words and counts of both root indexes up to date
- Raise the version and write the changelog entry
- Refresh the compiled route manifest and the trigger index
- Close the parent with its evidence

### Out of Scope
- A release or a tag - each needs its own yes of the operator
- New scenarios - they belong to phases 002 to 006

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/system-skilled-bots/feature-catalog/feature-catalog.md` | Modify | Words and counts of the root index |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/manual-testing-playbook.md` | Modify | Words and counts of the root index |
| `.skilled/skills/system-skilled-bots/SKILL.md` | Modify | Version |
| `.skilled/skills/system-skilled-bots/changelog/` | Create | The entry of this packet |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/validate-playbook-package.cjs --strict`, `python3 .skilled/skills/sk-doc/sk-create-feature-catalog/scripts/validate_catalog_package.py` and `node .skilled/skills/system-spec-kit/runtime/cli/check-markdown-links.cjs` exit 0 |
| REQ-002 | `python3 specs/system-skilled-bots/018-mode-catalogs-and-playbooks/001-homes-and-rules/scratch/count.py` prints 0 lost and 0 double |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-003 | The changelog holds an entry that names what each mode gained |
| REQ-004 | The GitHub job `playbook-operator-contract` is green on the last commit |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: The root leads to every mode, and one release note says what each mode gained.
- **SC-002**: The package, link and count checks of this phase exit 0.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | Phases 002 to 006 | The counts are not final | Wait for each of them |
| Risk | A generated file is stale after the version change | Medium | Refresh the manifest and run the two freshness scripts before the commit |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: does not apply, each mode holds pages
- Maximum input: the root index names modes and counts, never each page of a mode
- Failure path: a red GitHub job keeps the parent open
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

None.
<!-- /ANCHOR:questions -->

