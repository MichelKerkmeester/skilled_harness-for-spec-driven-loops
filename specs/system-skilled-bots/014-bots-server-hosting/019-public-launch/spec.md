---
title: "Feature Specification: The public launch"
description: "A tree that works on this Mac is not a public project yet. This phase plans the repository on GitHub, the first release and the way an outside change comes back into Skilled. Each step outside the Mac has its own yes."
trigger_phrases:
  - "bots public launch"
  - "bots public launch spec"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: The public launch

<!-- SPECKIT_LEVEL: 1 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|---|---|
| **Level** | 1 |
| **Priority** | P1 |
| **Status** | Draft |
| **Created** | 2026-12-28 |
| **Branch** | `main` |
| **Parent Spec** | ../spec.md |
| **Phase** | 19 of 19 |
| **Predecessor** | 018-public-export |
| **Successor** | 020-cloud-agent-work |
| **Handoff Criteria** | A stranger installs the first release from the public repository, and one outside change has come back into Skilled once as a trial |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 19** of the Bots server hosting specification, and part 4 of 4 of the public repository for the bots. The operator asked for the plan on 2026-12-28. The build waits for its own yes.

**Scope Boundary**: The steps on GitHub and the way back. The tree itself comes from phase 018.

**Dependencies**:
- Phase 018
- A name from the operator
- A yes for each step that leaves the Mac

**Deliverables**:
- The public repository with its first release
- A written way for each later release and each outside change
- A line in the READMEs of Skilled
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The public repository is built from Skilled, so a change made there would be lost at the next export. GitHub also has settings, checks and a signed app build that can only be proven there.

### Purpose
Anyone can install the bots from their own public repository, and a change from outside finds its way back into Skilled.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
N/A: the repository does not exist yet, so no command can show its behavior.
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Create the repository under the name the operator picks, private first.
- Push the first tree and run its GitHub jobs.
- Build and sign the terminal app there and install it from there.
- Make it public and publish the first release.
- Write how an outside change is carried back into Skilled, and try it once.
- Name the repository in the READMEs of Skilled.

### Out of Scope
- Announcing it anywhere. That is up to the operator.
- Automatic releases. Each release has its own yes.
- The factory. It gets a later phase once it is proven live.

### Files to Change

| File Path | Change Type | Description |
|---|---|---|
| `PUBLIC-RELEASE.md` | Modify | The bots release and the way back for an outside change |
| `README.md` | Modify | One line that names the repository |
| `.skilled/skills/system-skilled-bots/README.md` | Modify | Where to get the bots alone |
| `.skilled/skills/system-skilled-bots/assets/public-repo/` | Modify | What the first run on GitHub shows |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one.

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|---|---|---|
| REQ-001 | No step outside the Mac happens without its own yes | The log holds the question and the answer of each |
| REQ-002 | The repository becomes public only after its jobs are green and the operator read the file list | The log names the run and the answer |
| REQ-003 | The ready app is signed by the public repository and refuses another signer | `bots ui --download` in a container, once right and once wrong |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|---|---|---|
| REQ-004 | An outside change comes into Skilled with its author and is in the next export | One trial change |
| REQ-005 | A stranger gets from the release to a first run | A fresh container with the release alone |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: The first release installs on macOS and Linux.
- **SC-002**: The second export replaces the first without losing the trial change.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|---|---|---|---|
| Risk | Something private is public once and stays in copies | High | Private first, the scans of phase 018 and the reading by the operator before the switch |
| Risk | An outside change is lost at the next export | Medium | The export compares the tree with the last one it made and stops on a difference |
| Risk | Two places to answer questions cost time | Medium | The public repository says that Skilled is the source |
| Dependency | GitHub build attestations | No proof where the app came from | They work for public repositories, so the app is signed after the switch |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

- What is the name? Proposed: `skilled-bots`.
- Under which account, and does the version follow the bots skill? Proposed: the account of Skilled and the version of the bots skill.
<!-- /ANCHOR:questions -->
