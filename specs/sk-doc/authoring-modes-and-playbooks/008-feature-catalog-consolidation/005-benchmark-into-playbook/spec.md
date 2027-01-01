---
title: "Feature Specification: Keep each skill's benchmark output inside its manual testing playbook"
description: "Each skill keeps its benchmark reports in manual-testing-playbook/z_benchmark instead of a separate benchmark folder."
trigger_phrases:
  - "benchmark into playbook"
  - "keep each skill s benchmark output inside"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Keep each skill's benchmark output inside its manual testing playbook

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-31 |
| **Branch** | `main`, built in a numbered worktree |
| **Parent Spec** | ../spec.md |
| **Phase** | 5 of 7 |
| **Predecessor** | 004-barter-copies-and-legacy-removal |
| **Successor** | 006-merge-into-create-skill |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
Every skill that is tested carries a `benchmark/` folder beside its `manual-testing-playbook/`. Most of its reports are playbook runs, so one subject lives in two places and each skill has a folder more than it needs.

### Purpose
A reader finds the scenarios and their results in one folder.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ git ls-files .skilled/skills, folders named benchmark per skill
skills with a benchmark folder: 25, all with a manual-testing-playbook beside it
files: about 1590
folders other than reports: sk-code/benchmark/scripts, sk-prompt/benchmark/router, system-deep-loop/benchmark/experiments
$ rg -l for the benchmark path in code, config and workflows
66 files, plus 178 Markdown files outside benchmark and changelog folders
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Move `benchmark/` to `manual-testing-playbook/z_benchmark/` with `git mv`, reports unchanged
- Save new playbook runs and skill benchmarks in the new place
- Keep `z_benchmark/` out of every reader that lists playbook scenarios or routes
- Allow the name `z_benchmark` in the naming checks, as `z_archive` is allowed today
- Do the same for `sk-git--holyarrs`, the example the operator named

### Out of Scope
- `behavior-benchmark/` and `mcp-server/benchmarks/` - they are test packages of their own, not run output
- `benchmark/` in Product Owner, Document Writer and other Barter systems - those hold gates and test code
- Deleting old reports - the operator asked for a move

### Files to Change

| File Path | Change Type | Description |
|---|---|---|
| `.skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/record-playbook-run.cjs` | Modify | Save path and its path check |
| `.skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/run-conversation-scenario.cjs` | Modify | Printed save path |
| `.skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/validate-playbook-package.cjs` | Modify | Skip z_benchmark as a category |
| `.skilled/skills/sk-doc/sk-create-manual-testing-playbook/SKILL.md and assets/` | Modify | New location |
| `.skilled/skills/sk-doc/sk-create-benchmark/` | Modify | New location for report folders |
| `.skilled/skills/sk-doc/sk-create-skill/scripts/` | Modify | New skills, packaging and route lists |
| `.skilled/skills/sk-doc/shared/` | Modify | Document types, versions and naming checks |
| `.skilled/commands/doctor/scripts/` | Modify | Skill conversion and hub checks |
| `.skilled/skills/*/benchmark/` | Modify | Moved into the playbook |
| `AI Systems/Skilled - HolyArrs x Sofa Time/sk-git--holyarrs/benchmark/` | Modify | Moved into the playbook |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:watch-set -->
### Watch Set
```text
.skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/record-playbook-run.cjs
.skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/validate-playbook-package.cjs
```
<!-- /ANCHOR:watch-set -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

### P0 - Blockers (MUST complete)

| ID | Requirement |
|---|---|
| REQ-001 | A recorded playbook run lands in `manual-testing-playbook/z_benchmark/reports/` |
| REQ-002 | No report counts as a playbook scenario in the validator, the route lists, the trigger index or the advisor |
| REQ-003 | Every report file keeps its content and its git history follows the move |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|---|---|
| REQ-004 | No current document, script or workflow outside changelogs names the old folder of a moved skill |
| REQ-005 | The public bots export withholds the moved benchmarks as it does today |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `find .skilled/skills -type d -name benchmark` lists only packages that are out of scope
- **SC-002**: The scenario count per playbook is the same before and after the move
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|---|---|---|---|
| Dependency | Phase 3 rollout | Two sessions of link changes in the same playbooks | Start after it lands |
| Risk | A reader walks the playbook and treats 1590 reports as scenarios | High | Compare scenario counts and route lists before and after |
| Risk | The bots export rule names `benchmark` by path, so the move would publish reports | High | Change the rule in the same commit and run the export suite |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: a skill without reports gets no empty folder
- Maximum input: `cli-opencode` moves 296 files in one commit
- Failure path: a skill whose scenario count changes is reverted alone
<!-- /ANCHOR:edge-cases -->

---


<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

None.
<!-- /ANCHOR:questions -->

---


