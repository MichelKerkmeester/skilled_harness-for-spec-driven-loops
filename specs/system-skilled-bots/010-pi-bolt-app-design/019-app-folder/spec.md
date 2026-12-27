---
title: "Feature Specification: Phase 19: app-folder"
description: "The bots skill splits into app for the terminal app, backend for the engine and scripts for the skill itself."
trigger_phrases:
  - "app folder"
  - "phase 19 app folder"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 19: app-folder

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|---|---|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | In Progress |
| **Created** | 2026-12-27 |
| **Branch** | `main` |
| **Parent Spec** | ../spec.md |
| **Phase** | 19 of 21 |
| **Predecessor** | 018-design-system-folder |
| **Successor** | 020-readme-and-commands |
| **Handoff Criteria** | Every criterion is Met and the change is on main |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 19** of the Pi-Bolt design for the bots terminal app specification.

**Scope Boundary**: Folders, paths and the words that name them. No bot, command or screen acts differently, apart from the printed paths.

**Dependencies**:
- Phase 18, whose design system folder moves along
- The seven bots jobs on GitHub, whose paths change

**Deliverables**:
- `.skilled/skills/system-skilled-bots/app/` with the terminal app and its scripts
- `.skilled/skills/system-skilled-bots/backend/` with the engine, its tests and the server scripts
- `.skilled/skills/system-skilled-bots/scripts/` with only what the skill itself uses
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE
### Problem Statement

The skill mixes three things. The terminal app lies two levels deep in `runtime/bots-tui`, inside the engine. The word runtime also names the AI tools that a bot runs on, so a reader cannot tell them apart. The folder `scripts` holds tools of the app, tools for a server and tools of the skill side by side.

### Purpose

A person who opens the skill sees at once where the app, the engine and the scripts of the skill are, as in the Skilled Transcriber.
<!-- /ANCHOR:problem -->
<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ git ls-files .skilled/skills/system-skilled-bots/runtime | wc -l
1105
$ git ls-files .skilled/skills/system-skilled-bots/runtime/bots-tui | wc -l
568
$ ls .skilled/skills/system-skilled-bots/scripts
bot-check.cjs
bots-ui-release.cjs
capability-report.cjs
cloud-spike-fakes
cloud-spike.cjs
component_pictures.py
contact_sheet.py
factory.cjs
fixtures
mac-unlock.sh
README.md
recipe-instantiate.cjs
server-vault.sh
setup-bootstrap.cjs
upgrade-drill.cjs
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE
### In Scope

- Move the content of `runtime/bots-tui` straight into `app/`, without a `bots-tui` folder
- Rename the rest of `runtime` to `backend`
- Sort the files of `scripts` by who uses them
- Repair every path in code, tests, CI, commands and documents that leads to an old place
- Let the upgrade drill read the old layout of v4.2.2.2 and the new one
- Tell an existing host what to run once after the update

### Out of Scope

- A new name for the crate `bots-tui`, the program `bots-ui`, the GitHub workflow names or the checkout path - other programs and checks know them
- The word runtime where it names an AI tool, such as the field `runtime.kind` of a bot - that is its right meaning
- Old changelogs, release notes of closed versions and other spec folders - they describe their own time
- The rented server before its 24 hours are over - its count may not be disturbed

### What Goes Where

| Today | New place | Why |
|---|---|---|
| `runtime/bots-tui/*` | `app/*` | The operator asked for the folder to be grouped inside `app` |
| `runtime/*` without the app | `backend/*` | One level deep as before, so its relative imports hold |
| `component_pictures.py`, `contact_sheet.py`, `bots-ui-release.cjs` | `app/scripts/` | They draw or release the app |
| `server-vault.sh`, `mac-unlock.sh`, `upgrade-drill.cjs`, `setup-bootstrap.cjs`, `cloud-spike.cjs`, `cloud-spike-fakes/` | `backend/scripts/` | They serve the engine on a host |
| `bot-check.cjs`, `recipe-instantiate.cjs`, `capability-report.cjs`, `fixtures/` | stay in `scripts/` | The modes and the doctor command of the skill use them |
| `factory.cjs` | stays in `scripts/` | Installed jobs name this path, so a move would stop them |

### Hosts That Are Already Set Up

- A job starts `.skilled/bin/bots.cjs` or `scripts/factory.cjs`. Both stay, so no job has to be installed again.
- The packages and the built screen are not in git. After the update they lie in the old folders. `bots setup` installs and builds them at the new place, and the guide says so.
- The old folders `runtime/node_modules` and `runtime/bots-tui/target` may then be deleted by hand. No command deletes them.

### Files to Change

| File Path | Change Type | Description |
|---|---|---|
| `.skilled/skills/system-skilled-bots/app/` | Create | The terminal app with its sources, tests, design folders and scripts |
| `.skilled/skills/system-skilled-bots/backend/` | Create | The engine with its tests and server scripts |
| `.skilled/skills/system-skilled-bots/runtime/` | Delete | Empty in git after the two moves |
| `.skilled/skills/system-skilled-bots/scripts/` | Modify | Keeps the four programs of the skill, their fixtures and its README |
| `.skilled/skills/system-skilled-bots/docker/` | Modify | Copies the app and starts the engine from the new places |
| Documents, catalogue, playbook and assets under `.skilled/skills/system-skilled-bots/` | Modify | Name the new places |
| `.skilled/bin/bots.cjs` | Modify | Loads the engine and finds the screen at the new place |
| `.github/workflows/bots-*.yml`, `.github/actions/setup/action.yml`, `.gitignore` | Modify | New paths and caches |
| `.skilled/commands/doctor/` | Modify | The hub check allows `app` and `backend`, the doctor for bots names the new places |
| `.skilled/skills/sk-git/scripts/worktree-provision-paths.txt` | Modify | Installs the packages at the new place |
| `.skilled/skills/sk-doc/`, `.skilled/skills/sk-code/` | Modify | Recorded folder lists, redirects and one rule text |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|---|---|
| REQ-001 | `app/`, `backend/` and `scripts/` hold what the table in section 3 says, and git tracks no file under `runtime/` |
| REQ-002 | Both whole suites pass from the final state on macOS and Linux, with no fewer tests than before |
| REQ-003 | The upgrade drill from v4.2.2.2 passes on the way to the new layout and back |
| REQ-004 | The image builds from the new layout and `docker/check-image.sh` passes |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|---|---|
| REQ-005 | Nothing outside `specs/`, old changelogs and the redirect list leads to an old place |
| REQ-006 | A host with packages and a screen at the old place gets a clear message that names `bots setup`, and the guide has the step |
| REQ-007 | The hub check and the document checks pass |
| REQ-008 | Git shows the moved files as renames, so their history stays readable |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `git ls-files .skilled/skills/system-skilled-bots/runtime | wc -l` prints 0.
- **SC-002**: Both whole suites end with no failed test on macOS and Linux.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|---|---|---|---|
| Risk | A path is put together from parts in code, so a plain search misses it | High | Search for the parts too, and let both whole suites and the image check find the rest |
| Risk | An updated host has no packages at the new place, so its next scheduled run fails | High | The message names the one command, and the update guide puts it before the next run |
| Risk | The word runtime is replaced where it means an AI tool | Med | Replace paths by rule and read each prose change |
| Risk | The next push trips the gate for many deleted files | Low | Ask for it in the same question as the push |
| Dependency | The change of phase 18 on GitHub | Low | Its jobs run now |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS

- **NFR-P01**: The start of a `bots` command does not get slower, since it loads the same files.
- **NFR-S01**: No permission, sandbox or hidden path gets wider by the move.
- **NFR-R01**: The image and the plain host use the same layout.
<!-- /ANCHOR:nfr -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: a checkout without installed packages prints the setup hint, as today
- Maximum input: a bot copy made before the update keeps its old layout until its run ends
- Failure path: a checkout with only the old build of the screen says that the screen is not built and names the build command
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Triggers |
|---|---|---|
| Scope | 24/25 | About 1,100 moved files and 300 files that name them |
| Risk | 14/25 | Hosts, image, CI and release paths |
| Research | 6/20 | The callers are listed, two layouts in the drill |
| **Total** | **44/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- None. The operator chose the split on 2026-12-27.
<!-- /ANCHOR:questions -->
