---
title: "Feature Specification: Phase 6: project-code-hubs"
description: "Each project code skill is a flat surface skill, so a request to improve a screen finds no frontend design guidance inside the project. This phase turns the code skills of the transcriber app and HolyArrs into parent hubs with a pinned copy of sk-code-frontend."
trigger_phrases:
  - "project code hubs"
  - "phase 6 project code hubs"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 6: project-code-hubs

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
| **Branch** | `main` |
| **Parent Spec** | ../spec.md |
| **Phase** | 6 of 6 |
| **Predecessor** | 005-move-into-frontend |
| **Successor** | None |
| **Handoff Criteria** | Each hub passes the parent skill check and pins sk-code-frontend to a commit on main |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 6** of the Move the useful improver parts into sk-code-frontend and give two projects a code hub specification.

**Scope Boundary**: This phase changes the code skill folders of two project repositories: Skilled - Meeting Transcriber and Skilled - HolyArrs x Sofa Time. One change in Skilled turned out to be needed after all. Two guides of sk-code-frontend did not have the standard reference form, so a pinned copy could not pass the strict check. They were repaired at the source in Skilled and landed on main as 01946d214265d281aacbba4d8f40eb8df0d811f1. Both hubs pin that commit.

**Dependencies**:
- The phase 5 change on main, so each project can pin that commit
- The `.skilled` link in each repository, which points at a checkout of Skilled and holds the parent skill check and the hub pattern to copy

**Deliverables**:
- Two parent hubs, each with the modes sk-code-app and sk-code-frontend, both packetKind surface
- A repin script with its pin file in each hub
- The files outside each skill that name a path inside the moving content carry the new path
- Passing checks in both repositories
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The code skill of each project is a flat surface skill. A request to improve a screen in either project finds no frontend design guidance inside the project's own skill. The operator said on 2027-01-01: "make their sk-code a parent hub, and add sk-code-frontend in there as a mode. We need to be able to easily repin from skilled sources tho for those repo's".

### Purpose
Turn the code skill of each project into a parent hub whose sk-code-frontend mode carries design guidance and stays a pinned copy of the Skilled source.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
Skilled - Meeting Transcriber, branch main:
$ git ls-files sk-code--skilled-transcriber | wc -l
      64
$ ls sk-code--skilled-transcriber/mode-registry.json
ls: sk-code--skilled-transcriber/mode-registry.json: No such file or directory

Skilled - HolyArrs x Sofa Time, branch sofa-time:
$ git ls-files sk-code--holyarrs | wc -l
      99
$ ls sk-code--holyarrs/mode-registry.json
ls: sk-code--holyarrs/mode-registry.json: No such file or directory
```

Each folder is flat today: 64 and 99 tracked files and no mode-registry.json, so neither folder is a parent hub.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Turn `sk-code--skilled-transcriber` in Skilled - Meeting Transcriber into a parent hub with the modes sk-code-app and sk-code-frontend
- Turn `sk-code--holyarrs` in Skilled - HolyArrs x Sofa Time into a parent hub the same way
- One change in Skilled turned out to be needed: two guides of sk-code-frontend (`references/generic-design-signs.md` and `references/improve-existing-screen.md`) did not have the standard reference form, so a pinned copy could not pass the strict check. They were repaired at the source in Skilled and landed on main as 01946d214265d281aacbba4d8f40eb8df0d811f1. Both hubs pin that commit
- Move the present content of each skill into sk-code-app with git mv and keep the folder names and the skill names
- Add `scripts/repin-frontend.sh` and `scripts/frontend-pin.json` to each hub so the sk-code-frontend copy stays pinned to a Skilled commit
- Give the files outside each skill that name a path inside the moving content the new path

### Out of Scope
- The app code of both repositories - the change touches the skill folders and the files that name them
- The other skills of both repositories - only the two code skills become hubs
- The compiled routing in Skilled - the project hubs are not compiled into it
- A push of either repository - HolyArrs is a public fork and a push needs the word of the owner and first a check on private details
- The link `.skilled/skills/local-sk-code--holyarrs` named in the HolyArrs CLAUDE.md - it does not exist on this machine
- `/doctor:overlay repin` - it is made for a repository that copies the whole `.skilled` tree and these two link `.skilled` to a checkout

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `sk-code--skilled-transcriber/` in Skilled - Meeting Transcriber | Modify | Becomes a parent hub. The present content moves to `sk-code-app/` with git mv |
| `sk-code--skilled-transcriber/sk-code-app/` | Create | The present content of the skill as the sk-code-app mode |
| `sk-code--skilled-transcriber/sk-code-frontend/` | Create | A pinned copy of sk-code-frontend from Skilled |
| `sk-code--skilled-transcriber/mode-registry.json` | Create | Two modes, both packetKind surface |
| `sk-code--skilled-transcriber/hub-router.json` | Create | How a request picks a mode |
| `sk-code--skilled-transcriber/description.json` | Create | The hub description |
| `sk-code--skilled-transcriber/scripts/repin-frontend.sh` | Create | Copies sk-code-frontend from a Skilled commit and records the pin |
| `sk-code--skilled-transcriber/scripts/frontend-pin.json` | Create | The pinned commit and the content hash |
| `sk-code--holyarrs/` in Skilled - HolyArrs x Sofa Time | Modify | Becomes a parent hub the same way |
| `sk-code--holyarrs/sk-code-app/` and `sk-code--holyarrs/sk-code-frontend/` | Create | The same two modes |
| `sk-code--holyarrs/mode-registry.json`, `hub-router.json` and `description.json` | Create | The same hub files |
| `sk-code--holyarrs/scripts/repin-frontend.sh` and `scripts/frontend-pin.json` | Create | The same repin script and pin file |
| `scripts/checks/test_design_skill_router.py` and `app/native/tests/transcriber-tests/design-skill-router-tests.swift` in the transcriber repository | Modify | Read the hub under its new layout and must pass |
| The files outside each skill that name a path inside the moving content | Modify | Carry the new path. 42 files outside the skill name the transcriber folder and 12 name the HolyArrs folder |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-001 | Each code skill folder becomes a parent hub with two modes, sk-code-app and sk-code-frontend, both packetKind surface | `node .skilled/commands/doctor/scripts/parent-skill-check.cjs <copy of the hub under its skill name>` exits 0 in each repository. The check includes leaf-manifest freshness, so leaf-manifest.json is generated and not edited by hand |
| REQ-002 | The present content of each skill moves to sk-code-app with git mv and the folder names and skill names stay | `ls sk-code--skilled-transcriber/sk-code-app/SKILL.md` and `ls sk-code--holyarrs/sk-code-app/SKILL.md` exit 0 and `git status` lists the moved files as renames |
| REQ-003 | Each hub pins sk-code-frontend to a Skilled commit with `scripts/repin-frontend.sh` and records the commit and a content hash in `scripts/frontend-pin.json` | `bash sk-code--skilled-transcriber/scripts/repin-frontend.sh --check` and `bash sk-code--holyarrs/scripts/repin-frontend.sh --check` exit 0, each run in its own repository root |
| REQ-004 | The repin script reads committed files with git and never the work tree, and turns the three linked doctrine files references/workflow-implement.md, workflow-debug.md and workflow-verify.md into real files | `test -f sk-code--skilled-transcriber/sk-code-frontend/references/workflow-implement.md && test ! -L sk-code--skilled-transcriber/sk-code-frontend/references/workflow-implement.md` exits 0, and the same for workflow-debug.md and workflow-verify.md in each hub |
| REQ-005 | The copy leaves manual-testing-playbook/ out, since those scenarios test the Skilled hub, and points the few links that leave the folder at the public Skilled repository on the pinned commit | `ls sk-code--skilled-transcriber/sk-code-frontend/manual-testing-playbook` and `ls sk-code--holyarrs/sk-code-frontend/manual-testing-playbook` print "No such file or directory" |
| REQ-006 | The repin script detects a hand edit and refuses to overwrite it without `--force` | After one changed byte in the copy, `bash scripts/repin-frontend.sh --check` exits 1 in each hub and a plain run without `--force` refuses to overwrite |
| REQ-007 | The router of each hub selects the right mode | "improve the design of the About page" selects sk-code-frontend in the router of each hub and "add a migration" selects sk-code-app in HolyArrs |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-008 | The hub root keeps SKILL.md (routing only), ROUTER.md, README.md, graph-metadata.json with its surface_detection block, the changelog, manual-testing-playbook, leaf-manifest.json and scripts/ with repin-frontend.sh and frontend-pin.json, and gains mode-registry.json, hub-router.json and description.json. In HolyArrs the root also keeps file-labels.json and references/feature-catalog | `ls sk-code--skilled-transcriber/SKILL.md sk-code--skilled-transcriber/ROUTER.md sk-code--skilled-transcriber/README.md sk-code--skilled-transcriber/graph-metadata.json sk-code--skilled-transcriber/leaf-manifest.json sk-code--skilled-transcriber/mode-registry.json sk-code--skilled-transcriber/hub-router.json sk-code--skilled-transcriber/description.json sk-code--skilled-transcriber/scripts/repin-frontend.sh sk-code--skilled-transcriber/scripts/frontend-pin.json` exits 0 and the same list for `sk-code--holyarrs` exits 0, plus `ls sk-code--holyarrs/file-labels.json sk-code--holyarrs/references/feature-catalog` exits 0 in HolyArrs |
| REQ-009 | The transcriber router tests pass on the hub layout | `python3 scripts/checks/test_design_skill_router.py` exits 0 in the transcriber repository and `swift test --filter DesignSkillRouterTests` run in `app/native` exits 0 |
| REQ-010 | The HolyArrs skill check passes for the hub | `bash fork/check-skills.sh sk-code--holyarrs` exits 0 in the HolyArrs repository |
| REQ-011 | The files outside each skill that name a path inside the moving content get the new path. 42 files outside the skill name the transcriber folder and 12 name the HolyArrs folder, not counting the historical records in specs, changelogs, meeting notes, docs and releases. Measured today: 26 transcriber files name an assets/ path and 10 name a references/ path, and those paths move to sk-code-app | `git grep -l "sk-code--skilled-transcriber/sk-code-app" \| grep -v "^sk-code--skilled-transcriber/"` prints the updated files in the transcriber repository and the same grep with `sk-code--holyarrs/sk-code-app` prints the updated files in the HolyArrs repository. Both greps print nothing today |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: The parent skill check exits 0 for a copy of each hub under its skill name
- **SC-002**: `repin-frontend.sh --check` exits 0 in each hub and exits 1 after one changed byte
- **SC-003**: "improve the design of the About page" selects sk-code-frontend in the router of each hub and "add a migration" selects sk-code-app in HolyArrs
- **SC-004**: The transcriber router tests and the HolyArrs skill check pass on the hub layout
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | The phase 5 change on main | A project cannot pin a commit that does not exist | Land phase 5 first and pin its sha |
| Dependency | The `.skilled` link in each repository | The parent skill check and the hub pattern are unreachable | Each repository already links `.skilled` to a checkout of Skilled |
| Risk | A hand edit in the pinned copy drifts from the Skilled source | The design guidance silently differs from the source | The pin file records a content hash, `--check` exits 1 on a drift and overwriting needs `--force` |
| Risk | A push of the HolyArrs fork exposes private details | The public fork shows something private | This phase pushes nothing. A push needs the word of the owner and first a check on private details |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

- With which command does one request replay against the router of a project hub? Answered: routeSkillResources in `.skilled/skills/sk-code/sk-code-skilled/assets/scripts/router-replay-lib.cjs` replays one request against a hub. It takes the hub root and the request text. Run from the repository root: `node -e 'const {routeSkillResources}=require("./.skilled/skills/sk-code/sk-code-skilled/assets/scripts/router-replay-lib.cjs"); const r=routeSkillResources({skillRoot:"sk-code--holyarrs",taskText:"add a migration"}); console.log(JSON.stringify(r.routeTelemetry.workflowMode))'` prints the selected mode. Measured in both hubs: "improve the design of the About page" and "make the About screen look less generic" pick sk-code-frontend only, "add a migration" picks sk-code-app in HolyArrs and selects no mode in the transcriber, and "fix the crash on the about page" does not pick sk-code-frontend in either hub.
<!-- /ANCHOR:questions -->

---
