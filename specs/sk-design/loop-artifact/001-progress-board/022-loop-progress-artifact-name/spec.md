---
title: "Feature Specification: Phase 22: loop-progress-artifact-name"
description: "The docs name the page the loop progress artifact where they said progress board. The command /design:board, the script board.cjs and every file name stay."
trigger_phrases:
  - "loop progress artifact name"
  - "phase 22 loop progress artifact name"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 22: loop-progress-artifact-name

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Implemented and tested, landing open |
| **Created** | 2027-01-02 |
| **Branch** | `worktrees/837-remove-create-benchmark-command` |
| **Parent Spec** | ../spec.md |
| **Phase** | 22 of 22 |
| **Predecessor** | 021-board-and-list-in-one |
| **Successor** | None |
| **Handoff Criteria** | The routing check prints that a plain request for a loop progress artifact returns `/design:board`, the generated routing files are rebuilt, the one test stage is green and sk-git finish lands the work on main |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 22** of the loop artifact packet `001-progress-board`. The packet built the page, and this phase gives it one name in every doc, the name the release notes of v4.2.3.0 already use.

**Scope Boundary**: The words the docs use for the page. The command, the script, the file names, the view named Board and the old keywords stay.

**Dependencies**:
- Phase 021 is closed, and the one-view page stands

**Deliverables**:
- The docs say "loop progress artifact" where they said "progress board": the mode `sk-design-loop-artifact`, the hub `sk-design`, its feature catalog and playbook prose, the commands that offer it, the root README and the docs of system-deep-loop, system-spec-kit and sk-create-goal
- The question the program prints is `Do you want a loop progress artifact for this work?`, in `board.cjs`, its test and the commands
- The extra keyword "loop progress artifact" stands beside every old keyword
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The release notes of v4.2.3.0 call the page the loop progress artifact, but the README and the skill docs still used the old name, so one thing had two names. The operator wrote on 2027-01-02: "In skilled v4230 make review commands and board major highlight now title only says board also name it loop progress artifact instead", and answered "Yes, rename in docs (Recommended)" when asked whether the README and the skill docs use that name too.

### Purpose
One name for the page in every doc, while the command, the file names and the old words keep working.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ grep -n "Do you want a loop progress artifact" .skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs
317:    console.log('question: Do you want a loop progress artifact for this work?');
$ python3 json read of .skilled/skills/sk-design/mode-registry.json, the mode with the command /design:board
mode: sk-design-loop-artifact
aliases: ['progress board', 'loop progress artifact', 'progress board for this loop', 'make a progress board', 'update the progress board', 'progress board of this packet', 'board for this loop', 'goal phases']
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Rename the prose in the mode docs, the hub `sk-design`, the feature catalog and the playbook of `sk-design-loop-artifact`, the commands that offer the artifact, the root README and the docs of system-deep-loop, system-spec-kit and sk-create-goal
- Print the question `Do you want a loop progress artifact for this work?` in `board.cjs`, its test and the commands
- Add the keyword "loop progress artifact" beside every old keyword in `mode-registry.json`

### Out of Scope
- `/design:board`, `board.cjs`, `board.html`, `board.json`, `board-notes.json`, the option `--board` and every file and folder name - they stay, because runtimes and saved links call them
- The view named Board beside Overview, Graph and Decisions, and its lanes and cards - the view keeps its name
- The old keywords, the typed prompts in test scenarios, the handover line that starts with `Board:` and old records - people still type the old words, and records record the past

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/sk-design/sk-design-loop-artifact/` SKILL.md and references | Modify | The mode docs name the loop progress artifact |
| `.skilled/skills/sk-design/` hub files | Modify | The hub names the artifact |
| `.skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs` and `scripts/tests/board.test.cjs` | Modify | The printed question and its test |
| `.skilled/commands/design/board.md`, `.skilled/commands/deep/loop.md`, `.skilled/commands/create/goal.md` and the `/speckit` commands | Modify | The commands that offer the artifact |
| `README.md` | Modify | The root README |
| `.skilled/skills/system-deep-loop/`, `.skilled/skills/system-spec-kit/` and `.skilled/skills/sk-doc/sk-create-goal/` | Modify | Their docs name the artifact |
| `.skilled/skills/sk-design/mode-registry.json` | Modify | The extra keyword beside the old ones |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:watch-set -->
### Watch Set
```text
.skilled/skills/sk-design/sk-design-loop-artifact/scripts/board.cjs
.skilled/skills/sk-design/mode-registry.json
```
<!-- /ANCHOR:watch-set -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | The docs named in the scope say "loop progress artifact" where they said "progress board", and the question the program prints is `Do you want a loop progress artifact for this work?` |
| REQ-002 | The keyword "loop progress artifact" stands beside every old keyword in `mode-registry.json`, and the old keywords stay |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-003 | `/design:board`, `board.cjs`, `board.html`, `board.json`, `--board`, every file and folder name, the view named Board and the typed prompts in test scenarios stay exactly as they are |
| REQ-004 | The compiled route manifests, the routing baseline and the trigger index are rebuilt, and the check that "make a loop progress artifact for this packet" returns `/design:board` runs |
| REQ-005 | The one test stage runs green and the work lands on main through sk-git finish, after v4.2.3.0 |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `grep -n "Do you want a loop progress artifact" board.cjs` prints line 317 with the new question
- **SC-002**: A json read of `mode-registry.json` prints "loop progress artifact" beside "progress board" in the aliases of `sk-design-loop-artifact`
- **SC-003**: The routing check prints that a plain request for a loop progress artifact returns `/design:board`, and the rebuild, the one test stage and the landing on main are done
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | Phase 021 is closed | Low | The rename builds on the one-view page, and the parent map marks phase 021 Complete |
| Risk | A doc keeps the old name where it means the whole page | Medium | The name search in `tasks.md` lists every remaining hit, and each hit is a kept name, a typed prompt or an old record |
| Risk | A renamed heading breaks a link to its anchor | Medium | Every link to a changed anchor changes with it, and the link check in the one test stage catches what slips through |
<!-- /ANCHOR:risks -->

---


---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS

N/A: this phase renames prose in documents and one printed question. It runs no service, so it sets no performance, security or reliability limit.

### Performance
- **NFR-P01**: N/A, no service runs in this change
- **NFR-P02**: N/A, no throughput target applies

### Security
- **NFR-S01**: N/A, the change reads no credential and adds no auth surface
- **NFR-S02**: N/A, no data protection surface changes

### Reliability
- **NFR-R01**: N/A, no uptime target applies to documents
- **NFR-R02**: N/A, no error rate target applies
<!-- /ANCHOR:nfr -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- A reader types the old words, such as "make a progress board": the old keywords stay, so the request still returns `/design:board`
- A doc means the view named Board beside Overview, Graph and Decisions: the view keeps the name Board, and only the name of the whole page changes
- Failure path: a link to a renamed heading anchor breaks, and the link check in the one test stage catches it
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

N/A: the scaffold fixed the level at 2, and this phase renames prose across the docs of one mode. No score is earned here.

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | N/A | Prose in the mode docs, the hub, the commands, the README and three other skills, plus one printed question |
| Risk | N/A | No auth, no API and no contract change, because the command and the file names stay |
| Research | N/A | The wording rules and the operator answer were already decided |
| **Total** | **N/A** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

None. The open work is the landing on main, and `tasks.md` holds it.
<!-- /ANCHOR:questions -->

---

