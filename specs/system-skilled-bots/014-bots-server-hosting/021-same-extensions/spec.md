---
title: "Feature Specification: Phase 21: same-extensions"
description: "A job copy on the server holds only what git tracks. This phase gives it the packages, git hooks, plugins and extensions a checkout on the Mac has."
trigger_phrases:
  - "same extensions"
  - "phase 21 same extensions"
  - "setup of a job copy"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 21: same-extensions

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | In Progress |
| **Created** | 2026-12-29 |
| **Branch** | `main` |
| **Parent Spec** | ../spec.md |
| **Phase** | 21 of 22 |
| **Predecessor** | 020-cloud-agent-work |
| **Successor** | 022-bots-tool-updates |
| **Handoff Criteria** | A live job on the server has the packages and the project server, `scratch/live-setup.txt` |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 21** of the Bots server hosting specification.

**Scope Boundary**: What a job copy of `bots cloud` holds when its session starts. The `bots` container and its bots stay as they are.

**Dependencies**:
- The `agents` container and the verbs of phase 020

**Deliverables**:
- A setup step in `bots cloud start` for each project that tracks a setup file
- The setup file of this repository
- The guides and a changelog entry
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
A job copy on the server holds only what git tracks. An agent there works without the packages, git hooks, Claude plugin, Pi extensions and Code Mode server that a checkout on the Mac has, so its commits skip the commit checks and its tools fail.

The operator asked on 2026-12-29: "And thst they have same extensions, plugins, etc installed as we have on this mac inside skilled repo".

### Purpose
An agent in a job copy on the server works with the same packages, hooks, plugins and extensions as an agent in the checkout on the Mac.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
What a fresh copy needs, tried in a container on 2026-12-29, from `scratch/setup-trial.txt`:
```text
bun 1.3.9 through npm into ~/.local: works. No bun is in the image.
worktree-naming.sh provision: 11 installed, 6 built, 4 already present, 0 failed, 27 seconds.
Pi 1.12.0 and Pi-Bolt 1.7.3: a folder without trust loads 0 project packages.
Ignored paths after the setup: 35. Without a change "bots cloud remove" would name each as lost work.
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Run `.bots-cloud-setup.sh` of the project in each new job copy, before the session starts
- Name a failed setup in `start`, `list`, `show` and to the session, and start the job all the same
- Let the servers of `.mcp.json` in after a setup that passed
- Leave what the setup made out of the work that `remove` protects
- Write the setup file of this repository

### Out of Scope
- The hooks of Codex - a person approves them for each folder, so they stay off in a copy
- Personal settings and plugins of the Mac outside this repository - the request names the Skilled repository
- The `bots` container - its tools and packages are fixed by the image

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.bots-cloud-setup.sh` | Create | Installs what a copy of this repository needs |
| `.skilled/skills/system-skilled-bots/backend/scripts/cloud-server.cjs` | Modify | Runs the setup, records its result and what it made |
| `.skilled/skills/system-skilled-bots/backend/lib/cloud.ts` | Modify | Shows a failed setup and waits longer for a start |
| `.skilled/skills/system-skilled-bots/backend/tests/cloud.vitest.ts` | Modify | Cases for the setup |
| `.skilled/skills/system-skilled-bots/` guides and changelog | Modify | How a project opts in, and the limits |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:watch-set -->
### Watch Set
```text
.bots-cloud-setup.sh
.skilled/skills/system-skilled-bots/backend/scripts/cloud-server.cjs
.skilled/skills/system-skilled-bots/backend/lib/cloud.ts
```
<!-- /ANCHOR:watch-set -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | `bots cloud start` runs a tracked `.bots-cloud-setup.sh` in the new copy before the session, and a project without the file starts as before |
| REQ-002 | A setup that fails or passes its limit of ten minutes never stops the job, and `start`, `list` and `show` name it |
| REQ-003 | `bots cloud remove` still names every ignored file that was not there right after the setup, except inside a `node_modules` folder the setup made |
| REQ-004 | After the setup of this repository a copy has its packages, git hooks, Claude plugin, Pi extensions and Code Mode server, and `git status` is empty |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-005 | A setup that passed lets the servers of `.mcp.json` in without a question |
| REQ-006 | Copies that start at the same time share one home folder and none damages the files of another |
| REQ-007 | The guides say how a project opts in, what `remove` leaves out and that Codex hooks stay off |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: A job on the server commits with the git hooks of the repository and calls the Code Mode server.
- **SC-002**: `bots cloud remove` of that job names nothing the setup installed.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | npm, GitHub and the plugin marketplace | A part of the setup fails | The other parts still run, the job starts and the failure is named |
| Risk | The setup file runs with the logins of the `agents` container | Medium | It is a tracked file of the own repository, the same trust the agent has. The guide says to read a change first |
| Risk | Work hidden in an ignored folder that the setup made | Low | The files right after the setup are noted, so a new one is named. A changed one is not, and the guide says so |
| Risk | A slow disk on the server | Medium | The live job measures the time. The limit is ten minutes |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS

### Performance
- **NFR-P01**: The setup ends within ten minutes or is stopped with all it started

### Security
- **NFR-S01**: No added capability, no open port and no new login, as D1 of the parent asks
- **NFR-S02**: The output of the setup is readable by its owner only

### Reliability
- **NFR-R01**: A failed part never stops the other parts or the job
<!-- /ANCHOR:nfr -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: a project without `.bots-cloud-setup.sh` starts without a setup and without project servers
- Maximum input: a setup past ten minutes is stopped with its process group and counts as failed
- Failure path: a setup that exits with another code than 0 leaves a note in `start`, `(setup failed)` in `list` and its last 12 lines in `show`
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 10/25 | Three code files and the guides |
| Risk | 12/25 | Code runs on the server with its logins, and the removal rule changes |
| Research | 10/20 | How five tools load the extensions of a project |
| **Total** | **32/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

None.
<!-- /ANCHOR:questions -->

---


