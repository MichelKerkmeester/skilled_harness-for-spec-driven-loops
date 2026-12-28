---
title: "Feature Specification: The public tree from Skilled"
description: "The bots live inside a repository with much that a bots user does not need. This phase plans one script that builds the public repository from a Skilled commit, the same each time, and a proof on a computer that knows nothing of Skilled."
trigger_phrases:
  - "bots public export"
  - "bots public export spec"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: The public tree from Skilled

<!-- SPECKIT_LEVEL: 1 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|---|---|
| **Level** | 1 |
| **Priority** | P1 |
| **Status** | In Progress |
| **Created** | 2026-12-28 |
| **Branch** | `main` |
| **Parent Spec** | ../spec.md |
| **Phase** | 18 of 19 |
| **Predecessor** | 017-bots-without-skilled |
| **Successor** | 019-public-launch |
| **Handoff Criteria** | A fresh Linux container installs the exported tree from nothing, passes its suites, builds the terminal app and runs a stub bot |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 18** of the Bots server hosting specification, and part 3 of 4 of the public repository for the bots. The operator asked for the plan on 2026-12-28. The build waits for its own yes.

**Scope Boundary**: Building and proving the tree on this Mac and in containers. Nothing leaves the Mac.

**Dependencies**:
- Phases 016 and 017
- A yes to the build

**Deliverables**:
- One script that builds the public tree
- The files that only the public repository has
- A proof from an empty container
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The bots cannot be shared on their own. A copy by hand misses files, carries links that lead nowhere and could carry a private name or a secret. The address for the ready terminal app points to Skilled.

### Purpose
One command builds a public bots repository from a Skilled commit, and an empty computer proves that it works.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -n "^const UI_RELEASE_REPO" .skilled/bin/bots.cjs
5582:const UI_RELEASE_REPO = 'MichelKerkmeester/skilled_harness-for-spec-driven-loops';
$ rg -c "26 of 1,479" specs/system-skilled-bots/014-bots-server-hosting/scratch/public-repo-trial.md
1
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Build the tree from a named Skilled commit, with the engine files that phase 016 lists.
- Keep the inner `.skilled/` paths, so that no import changes.
- Write the front page, LICENSE, notices, SECURITY and CONTRIBUTING of the public repository.
- Give it its own GitHub jobs: tests, image and terminal app.
- Stop on a secret, a private name, a broken link or a file that is not on the list.
- Read the address and the signer of the ready terminal app from one place that the export sets.

### Out of Scope
- Creating the repository on GitHub and any push. That is phase 019.
- The history of Skilled. The public repository starts with one commit per release.
- Spec packets, the factory and other skills.

### Files to Change

| File Path | Change Type | Description |
|---|---|---|
| `.skilled/skills/system-skilled-bots/scripts/public-export.mjs` | Create | Builds the tree. Today a copy is made by hand |
| `.skilled/skills/system-skilled-bots/assets/public-repo/` | Create | Front page, guides and GitHub jobs that exist only there |
| `.skilled/bin/bots.cjs` | Modify | The address of the ready terminal app |
| `.github/workflows/bots-ui-release.yml` | Modify | Works in both repositories |
| `.skilled/skills/system-skilled-bots/README.md`, `.skilled/skills/system-skilled-bots/INSTALL-GUIDE.md`, `.skilled/skills/system-skilled-bots/USER-GUIDE.md` | Modify | The links that lead outside |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one.

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|---|---|---|
| REQ-001 | Two exports of one commit are the same, byte for byte | A comparison of both trees |
| REQ-002 | The export stops on a planted secret and on a planted private name | One case each |
| REQ-003 | A tree from the export installs from nothing, passes its suites, builds the app and runs a stub bot | The container trial |
| REQ-004 | The export writes only into an empty folder and never pushes | The case with a full folder |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|---|---|---|
| REQ-005 | No relative link leads nowhere | The link check on the tree |
| REQ-006 | Each file of another author keeps its notice | `THIRD-PARTY-NOTICES.md` names them all |
| REQ-007 | The ready app is checked against the repository it came from | The release cases, once per repository |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: One command and a commit give a tree that is ready to push.
- **SC-002**: A stranger gets from the clone to a first run with the front page alone.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|---|---|---|---|
| Risk | A private name or a path of the operator becomes public | High | `gitleaks`, a list of private names that stays outside the tree, and a reading of the file list by the operator before the first push |
| Risk | A new file in Skilled is forgotten in the export | Medium | The script works from rules and stops on a file that no rule covers |
| Risk | A GitHub job fits only Skilled | Medium | The jobs of the tree are run by hand in the container first, and on GitHub in phase 019 |
| Dependency | `gitleaks` | No scan for secrets | It is installed on the Mac. The export stops without it |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

- Which names count as private? The list stays out of git. It starts with what this Mac and the server show, and the operator reads it before phase 019.
- Do manual test scenarios and benchmarks travel? Taken: the scenarios yes, the benchmarks no.
<!-- /ANCHOR:questions -->
