---
title: "Feature Specification: The engine as a package"
description: "The bots reach into the files of the loop engine by path, from many places. Nobody can say which engine files a separate bots repository has to carry. This phase plans one front door and a list that the code itself produces."
trigger_phrases:
  - "bots engine package"
  - "bots engine package spec"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: The engine as a package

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
| **Phase** | 16 of 19 |
| **Predecessor** | 015-nightly-backup |
| **Successor** | 017-bots-without-skilled |
| **Handoff Criteria** | The bots import the engine through its front door only, and one command prints each engine file they need |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 16** of the Bots server hosting specification, and part 1 of 4 of the public repository for the bots. The operator asked for the plan on 2026-12-28. The build waits for its own yes.

**Scope Boundary**: How the bots import the engine. What the engine does stays the same and its folder does not move.

**Dependencies**:
- A yes to the build
- `system-deep-loop/runtime`, which already is the private package `@deep-loop/runtime`

**Deliverables**:
- A front door in the package file of the engine
- A check that refuses a way around it
- One command that lists the engine files the bots need
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The bots name engine files by relative path. A change of the engine can break the bots without a sign, and a copy of the bots needs a list of engine files that nobody keeps. The first list, from a trial, leaves out the plain JavaScript files.

### Purpose
The bots use the engine through one front door, and one command lists each engine file they need.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -c "system-deep-loop" .skilled/skills/system-skilled-bots/backend -g '*.ts' --no-filename | paste -sd+ - | bc
100
$ node specs/system-skilled-bots/014-bots-server-hosting/scratch/engine-closure.mjs "$PWD/.skilled/skills/system-skilled-bots/backend" | head -1
== backend/lib: 76 outside files, 28926 lines
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Name the entry points the bots may use in the `exports` field of `@deep-loop/runtime`.
- Import the engine by its package name in the bots, tests included.
- Refuse a direct path into the engine with a test.
- List each engine file the bots need, the `.cjs` files and the imports at run time included.
- Give `wilsonInterval` a place inside the package, because `trial-stats.cjs` lies outside it today.

### Out of Scope
- Publishing on npm. The operator chose on 2026-12-28 to pack the engine inside the bots repository.
- Moving the engine out of `system-deep-loop`. The operator asked for a package without a move.
- A change to what the engine does.
- Cutting `mode-append-gateway` smaller, unless the setup trial shows that it is cheap. It brings in most of the lines and costs nothing at run time that anyone measured.

### Files to Change

| File Path | Change Type | Description |
|---|---|---|
| `.skilled/skills/system-deep-loop/runtime/package.json` | Modify | The `exports` field |
| `.skilled/skills/system-skilled-bots/backend/package.json` | Modify | The engine as a `file:` dependency |
| `.skilled/skills/system-skilled-bots/backend/lib/*.ts`, `.skilled/skills/system-skilled-bots/backend/factory/*.ts` | Modify | Imports by package name |
| `.skilled/skills/system-skilled-bots/backend/tests/` | Modify | Imports by package name and the check on the front door |
| `.skilled/skills/system-skilled-bots/backend/scripts/engine-files.mjs` | Create | Prints the engine files. Today only a trial script does, and it misses the `.cjs` files |
| `.skilled/skills/system-skilled-bots/docker/Dockerfile`, `.github/workflows/bots-runtime.yml` | Modify | The install order, when the trial asks for it |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one.

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|---|---|---|
| REQ-001 | Each import of the engine in the bots goes through the package name | The test fails on a planted direct path |
| REQ-002 | The list names each engine file that the bots load, also at run time | A copy with only the listed files runs a stub bot |
| REQ-003 | No behavior of the bots changes | Both whole suites pass |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|---|---|---|
| REQ-004 | An installation that was updated without a new install names the missing package and the command that repairs it | The case removes the link and reads the message |
| REQ-005 | The engine tests stay green | The suite of `system-deep-loop/runtime` passes |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: No file of the bots holds a path into `system-deep-loop`, comments and documents aside.
- **SC-002**: The list command prints the same list twice on one commit.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|---|---|---|---|
| Risk | Someone updates Skilled with `git pull` alone, and the new package link is missing | High | `bots setup` and the first start name the missing package. The upgrade drill runs this case |
| Risk | `exports` hides a file that another skill reads by package name | Medium | Search all of Skilled for the package name before the change |
| Dependency | Node resolves `.ts` entry points through `tsx` | The front door does not work | The trial in the setup shows it first. One forwarding file in the bots is the way back |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

- Does a `file:` dependency hold in a worktree, in the Docker image and after `git pull` alone? The trial in T002 answers it. If it does not hold, the front door becomes one forwarding file in the bots that is the only place with a path.
<!-- /ANCHOR:questions -->
