---
title: "Feature Specification: Phase 16: remove-create-benchmark-command"
description: "The command /create:benchmark is gone. Its work stays as the benchmark operation of /create:manual-testing-playbook, and two hub modes share that one command."
trigger_phrases:
  - "remove create benchmark command"
  - "phase 16 remove create benchmark command"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 16: remove-create-benchmark-command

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
| **Phase** | 16 of 16 |
| **Predecessor** | 015-loop-automate-catalog-and-playbook |
| **Successor** | None |
| **Handoff Criteria** | The compiled route manifests, the routing baseline and the trigger index are rebuilt, the one test stage is green and sk-git finish lands the work on main |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 16** of the feature catalog consolidation. Phase 011 merged the benchmark skill into the playbook skill and kept the command, and this phase removes the command the operator still saw.

**Scope Boundary**: Which command owns benchmark authoring. The playbook skill, its mode and its options stay as phase 011 left them.

**Dependencies**:
- Phase 015 is closed, and the benchmark work stands in the playbook skill

**Deliverables**:
- `/create:benchmark` and its four runtime copies are deleted
- The benchmark work runs as the third operation `benchmark` of `/create:manual-testing-playbook`, with the same options
- The two command assets are renamed to `create-manual-testing-playbook-benchmark.yaml` and `create-manual-testing-playbook-benchmark-presentation.txt`
- The hub mode `sk-create-manual-testing-playbook-benchmark` names the playbook command, so two hub modes share one command
- The root README, the command READMEs, the agent file `markdown.md` and its mirrors, the command bridges and the prompts name the owner
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
Phase 011 merged the benchmark skill into the playbook skill but kept `/create:benchmark` as its own entry point, so benchmark authoring still had a second command next to the playbook command. The operator wrote on 2027-01-02: "Btw i still see create benchmark which should have been deleted as its part of playbook now".

### Purpose
One command owns playbook and benchmark authoring, and the benchmark work runs as an operation of `/create:manual-testing-playbook`.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ ls .skilled/commands/create/benchmark.md
ls: .skilled/commands/create/benchmark.md: No such file or directory
$ find .skilled/commands -mindepth 2 -name "*.md" -not -path "*fixtures*" | wc -l
52
$ find .skilled/commands/create -name "*.md" | wc -l
11
$ python3 json read of .skilled/skills/sk-doc/mode-registry.json
mode: sk-create-manual-testing-playbook | command: /create:manual-testing-playbook | packet: sk-create-manual-testing-playbook
mode: sk-create-manual-testing-playbook-benchmark | command: /create:manual-testing-playbook | packet: sk-create-manual-testing-playbook
total modes: 14
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Delete `/create:benchmark` and its four runtime copies in `.claude`, `.codex`, `.pi` and `.vibe`
- Keep the benchmark work as the third operation `benchmark` of `/create:manual-testing-playbook`, with the same options
- Rename the two command assets to `create-manual-testing-playbook-benchmark.yaml` and `create-manual-testing-playbook-benchmark-presentation.txt`
- Point the hub mode `sk-create-manual-testing-playbook-benchmark` at the playbook command, so two modes share one command
- Key the small-edit gate in `system-skilled-advisor/runtime/lib/command-attach.ts` on the mode instead of the command
- Update the root README, the command READMEs, the agent file `markdown.md` and its mirrors, the command bridges and the prompts

### Out of Scope
- The class name `create-benchmark-aliases` in `hub-router.json`, a made-up list in a test and the forbidden token in `emitted-name-contract.json` - they stay on purpose, because fixtures and old records record the past
- Old records, `z_benchmark/`, changelogs and captured question screens - they record the past and are never edited
- The playbook skill itself and its other operations - phase 011 owns them

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/commands/create/benchmark.md` and the copies in `.claude/commands/create/`, `.codex/prompts/`, `.pi/prompts/` and `.vibe/prompts/` | Delete | The old command and its four runtime copies |
| `.skilled/commands/create/manual-testing-playbook.md` | Modify | The benchmark operation with the same options |
| `.skilled/commands/create/assets/create-manual-testing-playbook-benchmark.yaml` and `create-manual-testing-playbook-benchmark-presentation.txt` | Modify | The renamed command assets |
| `.skilled/skills/sk-doc/mode-registry.json` and `hub-router.json` | Modify | The mode names the playbook command |
| `.skilled/skills/system-skilled-advisor/runtime/lib/command-attach.ts` | Modify | The small-edit gate keys on the mode |
| `README.md`, the command READMEs, `.skilled/agents/markdown.md` and its mirrors, the command bridges and the prompts | Modify | They name the owner |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:watch-set -->
### Watch Set
```text
.skilled/commands/create/manual-testing-playbook.md
.skilled/skills/sk-doc/mode-registry.json
.skilled/skills/system-skilled-advisor/runtime/lib/command-attach.ts
```
<!-- /ANCHOR:watch-set -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | `/create:benchmark` and its four runtime copies are gone, and `ls .skilled/commands/create/benchmark.md` prints that the file does not exist |
| REQ-002 | The benchmark work runs as the third operation `benchmark` of `/create:manual-testing-playbook` with the same options, and the two command assets carry the names `create-manual-testing-playbook-benchmark.yaml` and `create-manual-testing-playbook-benchmark-presentation.txt` |
| REQ-003 | The hub mode `sk-create-manual-testing-playbook-benchmark` names the command `/create:manual-testing-playbook`, so two hub modes share one command, and the small-edit gate in `command-attach.ts` keys on the mode instead of the command |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-004 | The root README, the command READMEs, the agent file `markdown.md` and its mirrors, the command bridges and the prompts name the playbook command and its benchmark operation, and no current file outside old records and fixtures offers `/create:benchmark` |
| REQ-005 | The compiled route manifests, the routing baseline and the trigger index are rebuilt, so no generated file names `/create:benchmark` as a live command |
| REQ-006 | The one test stage runs green and the work lands on main through sk-git finish, after v4.2.3.0 |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `ls .skilled/commands/create/benchmark.md` prints that the file does not exist, and no runtime copy stands in `.claude`, `.codex`, `.pi` or `.vibe`
- **SC-002**: A json read of `mode-registry.json` prints both playbook modes with the command `/create:manual-testing-playbook`
- **SC-003**: The rebuild, the one test stage and the landing on main are done, and the phase ships after v4.2.3.0
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | Phase 015 is closed | Medium | The removal builds on the merge it corrects, and the parent map marks phase 015 Complete |
| Risk | A current file still offers `/create:benchmark` | High | The name search in `tasks.md` lists every remaining hit, and each hit is a changelog, a fixture or an old record |
| Risk | Two modes share one command and a gate keys on the command | Medium | The small-edit gate keys on the mode, and the comment in `command-attach.ts` says why |
<!-- /ANCHOR:risks -->

---


---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS

N/A: this phase removes a command and updates the documents and registries that name it. It runs no service, so it sets no performance, security or reliability limit.

### Performance
- **NFR-P01**: N/A, no service runs in this change
- **NFR-P02**: N/A, no throughput target applies

### Security
- **NFR-S01**: N/A, the change reads no credential and adds no auth surface
- **NFR-S02**: N/A, no data protection surface changes

### Reliability
- **NFR-R01**: N/A, no uptime target applies to command documents
- **NFR-R02**: N/A, no error rate target applies
<!-- /ANCHOR:nfr -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- A prompt that still types `/create:benchmark`: the old phrases stay in the routing tables, and the benchmark mode answers them with the playbook command
- A correction request inside a benchmark request: the small-edit gate keys on the mode, so it is no small edit even though the command is the playbook's
- Failure path: a current file that still offers the deleted command fails the name search in `tasks.md` and blocks the landing
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

N/A: the scaffold fixed the level at 2, and this phase removes one command and updates the files that name it. No score is earned here.

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | N/A | One command deleted, its operation kept in the playbook command, and the naming files updated |
| Risk | N/A | No auth, no API and no breaking contract beyond the removed command |
| Research | N/A | The facts were already established in phase 011 and in the operator request |
| **Total** | **N/A** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

None. The open work is the landing on main, and `tasks.md` holds it.
<!-- /ANCHOR:questions -->

---

