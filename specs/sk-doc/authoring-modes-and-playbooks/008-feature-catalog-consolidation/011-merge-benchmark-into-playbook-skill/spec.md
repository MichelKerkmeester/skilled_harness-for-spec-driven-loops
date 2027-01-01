---
title: "Feature Specification: Phase 11: merge-benchmark-into-playbook-skill"
description: "One skill owns scenarios, their runs and their benchmarks. The benchmark skill merges into the playbook skill."
trigger_phrases:
  - "merge benchmark into playbook skill"
  - "phase 11 merge benchmark into playbook skill"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 11: merge-benchmark-into-playbook-skill

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | In Progress |
| **Created** | 2027-01-01 |
| **Branch** | `main`, built in a numbered worktree |
| **Parent Spec** | ../spec.md |
| **Phase** | 11 of 15 |
| **Predecessor** | 010-reading-layout |
| **Successor** | 012-automate-the-feature-catalog |
| **Handoff Criteria** | The old folder is gone and every old phrase and option reaches the new owner |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 11** of the feature catalog consolidation.

**Scope Boundary**: Which skill owns benchmark authoring. No measurement contract changes and no report changes.

**Dependencies**:
- Phase 010 is closed and on main
- A script has already moved the guide, the templates, the scenarios and the release notes into the owner

**Deliverables**:
- The old folder `.skilled/skills/sk-doc/sk-create-benchmark/` is gone
- The mode `sk-create-manual-testing-playbook-benchmark` owns every old phrase, with `/create:benchmark` unchanged
- The hub, the command and the advisor name the owner
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
Benchmark output already stands in the playbook folder of a skill (`z_benchmark`), yet the skill that writes it is another one. That skill has its own router, README, playbook and release notes, so one subject lives in two skills and every routing table names both. Michel asked on 2027-01-01 to "deprecate sk create benchmark and integrate it into sk create playbook".

### Purpose
One skill owns scenarios, their runs and their benchmarks.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ git ls-tree -r --name-only HEAD .skilled/skills/sk-doc/sk-create-benchmark | wc -l
32
$ git show HEAD:.skilled/skills/sk-doc/mode-registry.json, read with python3 json
modes: 14
sk-create-benchmark | /create:benchmark | sk-create-benchmark
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Move the guide, the templates, the scenarios and the release notes into `.skilled/skills/sk-doc/sk-create-manual-testing-playbook/`
- The mode becomes `sk-create-manual-testing-playbook-benchmark`, a second mode of the packet `sk-create-manual-testing-playbook`
- `/create:benchmark` stays with its options, and every trigger phrase still leads there
- The old folder goes
- The hub files, the command files, the advisor and the agent copies name the owner

### Out of Scope
- Measurement contracts owned by system-deep-loop - they keep their own home
- Old reports and release notes - they record the past and are never edited

### Files to Change

| File Path | Change Type | Description |
|---|---|---|
| `.skilled/skills/sk-doc/sk-create-benchmark/` | Delete | The old skill folder, 32 files at HEAD |
| `.skilled/skills/sk-doc/sk-create-manual-testing-playbook/` | Modify | The owner: references/benchmark/, assets/benchmark/, changelog/benchmark/, the scenarios, SKILL.md, ROUTER.md, README.md |
| `.skilled/skills/sk-doc/` | Modify | Hub files: mode-registry.json, hub-router.json, command-metadata.json, leaf-scopes.json, SKILL.md, README.md, ROUTER.md |
| `.skilled/commands/create/` | Modify | benchmark.md, create-benchmark.yaml and the presentation text |
| `.skilled/skills/system-skilled-advisor/` and the agent copies | Modify | Routing to the owner |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:watch-set -->
### Watch Set
```text
.skilled/skills/sk-doc/mode-registry.json
.skilled/skills/sk-doc/sk-create-manual-testing-playbook/ROUTER.md
```
<!-- /ANCHOR:watch-set -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

### P0 - Blockers (MUST complete)

| ID | Requirement |
|---|---|
| REQ-001 | Every alias and intent keyword of the old mode `sk-create-benchmark` stands on the mode `sk-create-manual-testing-playbook-benchmark`, and the advisor reaches the owner for each old phrase |
| REQ-002 | `/create:benchmark` keeps every option it has today |
| REQ-003 | No rule, table or template of the old skill is lost: every file of the old folder has a counterpart in the owner |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|---|---|
| REQ-004 | No current file outside changelogs, specs, dated reports and fixtures names the old skill |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `ls .skilled/skills/sk-doc/sk-create-benchmark` prints that the folder does not exist
- **SC-002**: The advisor probe reports no old phrase that fails to reach the owner
- **SC-003**: `/create:benchmark` runs with the same options as before the merge
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|---|---|---|---|
| Dependency | Phase 010 is closed and on main | Medium | The merge waits for its landing |
| Risk | A trigger phrase is lost in the move | High | The alias list moves whole and the advisor probe checks each phrase |
| Risk | Workers edit the same files at the same time | Medium | Each dispatch names its own files |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- A file that stands in two places during the move: the owner wins and the old copy goes in the same commit
- A phrase that names both skills: it leads to the owner
- Failure path: a routing check that fails stops the landing, not the phrase
<!-- /ANCHOR:edge-cases -->

---


<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

None.
<!-- /ANCHOR:questions -->

---


