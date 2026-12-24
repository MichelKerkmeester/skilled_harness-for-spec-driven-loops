---
title: "Feature Specification: Phase 4: docs-and-release"
description: "Several documents state counts and rules of the old AGENTS.md, and each release tag makes the manifest history go stale again."
trigger_phrases:
  - "docs and release"
  - "phase 4 docs and release"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 4: docs-and-release

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|---|---|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | In Progress |
| **Created** | 2026-12-23 |
| **Branch** | `worktrees/821-agents-md-restructure` |
| **Parent Spec** | ../spec.md |
| **Phase** | 4 of 4 |
| **Predecessor** | 003-behaviour-comparison |
| **Successor** | None |
| **Handoff Criteria** | The branch is ready to land, the note is written and the step after the tag is recorded |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 4** of the AGENTS.md restructure. It makes the documents agree with what shipped and hands the change to a release.

**Scope Boundary**: Documents, the changelog and the release steps. No rule changes and no script changes.

**Dependencies**:
- Phase 003: the text met its pass line

**Deliverables**:
- Documents that match the new counts and states
- The next patch note
- A manifest refresh after the release tag
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
A reader who follows the documents today finds the wrong number of sections and of canary clauses, because they were not updated with earlier changes. The restructure would make more of them wrong. The manifest keeps the bodies of the last six release tags, so every new tag pushes old ones out and its check turns red until somebody refreshes it. That is how it became red unnoticed.

### Purpose
A reader of the documents and a project that updates both see what really ships.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -n -o "the 44 sections" .skilled/skills/system-spec-kit/feature-catalog/doctor-commands/category-overview.md
72:the 44 sections
$ rg -c "21 delivery-prefix anchor" .skilled/skills/sk-code/sk-code-review
.skilled/skills/sk-code/sk-code-review/README.md:1
.skilled/skills/sk-code/sk-code-review/scripts/README.md:1
.skilled/skills/sk-code/sk-code-review/manual-testing-playbook/efficiency-and-restraint/rule-invariant-canary.md:3
$ git tag --list "v*" --sort=-v:refname | head -1
v4.2.2.1
(The manifest holds 43 sections and the canary prints 20 anchors at the same commit.)
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Correct the documents that count sections or clauses or describe the prefix
- Describe the retired and adapted states where the doctor command is documented
- Write the next patch note, with what an updating project will see
- Run the full gates of the repository
- Refresh the manifest after the release tag and say so in the release steps

### Out of Scope
- Publishing the release - the operator decides when
- Notes of versions that are already tagged - they stay closed
- Replacing the old repository name elsewhere - reported, not requested

### Files to Change

| File Path | Change Type | Description |
|---|---|---|
| `.skilled/skills/system-spec-kit/feature-catalog/doctor-commands/category-overview.md` | Modify | Section count, row descriptions, the two states |
| `.skilled/skills/sk-code/sk-code-review/README.md` | Modify | The expected line of the canary |
| `.skilled/skills/sk-code/sk-code-review/manual-testing-playbook/efficiency-and-restraint/rule-invariant-canary.md` | Modify | The three expected lines and the prefix table |
| `.skilled/skills/system-skilled-doctor/manual-testing-playbook/doctor-commands/doctor-agents-md-check.md` and `doctor-agents-md-embed-restore.md` | Modify | The A6 row, a retired case and an adapted case |
| `.skilled/skills/sk-doc/sk-create-repo-rule/references/agents-md-integration.md` | Modify | Only if a statement about Gate 6 is no longer true |
| `.skilled/changelog/skilled/` | Create or modify | The note that follows `v4.2.2.1` |
| `.skilled/skills/sk-doc/sk-create-changelog/SKILL.md` and `.skilled/commands/create/assets/create-changelog.yaml` | Modify | The refresh after the tag |
| `SKILL.md` of the seven changed skills, and the version in the JSON files of `system-cli-orchestration` | Modify | The version of the new entry |
| Changelogs of the skills that changed | Create | One entry per skill, as `sk-create-changelog` says |
| `.skilled/commands/doctor/assets/agents-md-manifest.json` | Modify | `--write` after the release tag |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|---|---|
| REQ-001 | No document outside `specs/` and past changelogs states a count or a rule of the old file or canary. |
| REQ-002 | The next patch note tells an updating project what changes for it: a shorter file, retired sections removed, the adapted marker and the behavior changes of the ledger. |
| REQ-003 | Every check of the repository that covers the changed files passes on the final commit. |
| REQ-004 | After the release tag exists, `agents-md-manifest.cjs --write` ran and `--check` exits 0. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|---|---|
| REQ-005 | The step after the tag is written where a release is prepared, so the next one does not depend on memory. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: The searches for the old counts find no line about this file or its canary.
- **SC-002**: The three workflows that read these files are green on the pull request or on `main`.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|---|---|---|---|
| Risk | The refresh after the tag is forgotten | Med | It is a requirement with its own row, and phase 004 stays open until it ran |
| Risk | The next note already exists when this phase starts | Low | Read the newest tag and file first. Add to an untagged note, never to a tagged one |
| Dependency | The operator lands and tags | Phase 004 cannot close | Leave the last row unmet and say so |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- The version after `v4.2.2.1` is taken by other work: use the next untagged note.
- The tag is made from a commit without this change: the refresh waits for the tag that holds it.
- The advisory workflow is report-only: read its log, because a green mark does not prove the manifest is current.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- None. Whether and when to land and release is the operator's, and is listed in the parent `spec.md`
<!-- /ANCHOR:questions -->

---
