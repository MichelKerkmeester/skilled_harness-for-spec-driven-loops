---
title: "Feature Specification: Phase 13: automate-the-playbook"
description: "One entry point playbook.cjs checks and syncs the playbook packages, so a writer writes a scenario and a tool keeps the counts, lists and links."
trigger_phrases:
  - "automate the playbook"
  - "phase 13 automate the playbook"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 13: automate-the-playbook

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2027-01-01 |
| **Branch** | `worktrees/835-benchmark-into-playbook` |
| **Parent Spec** | ../spec.md |
| **Phase** | 13 of 15 |
| **Predecessor** | 012-automate-the-feature-catalog |
| **Successor** | 014-commands-readmes-and-copies |
| **Handoff Criteria** | playbook.cjs runs its commands on every playbook package, the pre-commit gate and the CI call it, the pilot root playbook keeps every fact and Michel approved the rollout |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 13** of the Automate the catalog and playbook skills specification.

**Scope Boundary**: One entry point script for the playbook skill, its gates and one pilot root playbook. No command text, README or copy changes.

**Dependencies**:
- Phase 011 lands the benchmark mode in the playbook skill, because `benchmark` calls its two families
- Phase 012 lands `catalog.py`, because `sync` writes the catalog side through it

**Deliverables**:
- `playbook.cjs` with the commands check, sync, add, drift, run, record, benchmark and facts
- The pre-commit gate `playbook` and the CI job that call the same command
- A test that measures the token budget of /create:manual-testing-playbook
- One pilot root playbook with its generated index, which Michel sees before the other 60 change
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
61 root playbooks repeat counts, lists and scenario texts by hand. Two thirds of the scenarios stand in no catalog row. Only the CI checks it. The phase plan measured this on commit 615281006f4: 61 playbooks with 1791 scenarios. 934 link a catalog and 1382 are named by no catalog row. The largest playbook root has 1497 lines. No commit hook runs either validator, so a fault in a count or a link reaches main and shows only in the CI.

### Purpose
The same split as the catalog phase: a writer writes a scenario and a tool keeps the rest.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ grep -c "validate-playbook-package\|validate_catalog_package" .skilled/scripts/git-hooks/pre-commit
0
$ grep -l "validate-playbook-package" .github/workflows/*.yml
.github/workflows/playbook-operator-contract.yml
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- One entry point `.skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/playbook.cjs` over the tools that exist, with the commands check, sync, add, drift, run, record, benchmark and facts
- The generated index block in a root playbook between two markers, with all counts, the next free ID, the prompt copies that must match and the links both ways between a scenario and its catalog feature
- The pre-commit gate `playbook` and the CI job, under the same rules as phase 012
- A test that measures the token budget of /create:manual-testing-playbook below 60 KB for one scenario
- One pilot root playbook of average size, which Michel sees before the other 60 change

### Out of Scope
- The other root playbooks - the loop of phase 015 lands them after Michel approves the pilot
- Command texts, READMEs and copies - phase 014 owns them
- The measurement contracts of the behavior benchmark family - they stay with system-deep-loop, as the skill ROUTER.md states

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/playbook.cjs` | Create | The one entry point over the existing tools |
| `.skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/tests/` | Modify | Tests for the new commands and the token budget |
| `.skilled/scripts/git-hooks/pre-commit` | Modify | The playbook gate with its repair line and bypass variable |
| `.skilled/scripts/git-hooks/lib/gates.tsv` | Modify | The gate row and its bypass variable |
| `.github/workflows/` | Modify | The CI job that calls the same command |
| One `manual-testing-playbook.md` root under `.skilled/skills/` | Modify | The pilot with its generated index |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:watch-set -->
### Watch Set
```text
.skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/validate-playbook-package.cjs
.skilled/scripts/git-hooks/pre-commit
.skilled/scripts/git-hooks/lib/gates.tsv
```
<!-- /ANCHOR:watch-set -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | One entry point `playbook.cjs` runs the commands check, sync, add, drift, run, record, benchmark and facts over the tools that exist. `run`, `record` and `benchmark` call the existing runner `run-conversation-scenario.cjs`, the recorder `record-playbook-run.cjs` and the two benchmark families of phase 011 |
| REQ-002 | `check` takes one or more skills, `--staged` or `--all`. It also takes optional `--json`. It prints at most one line when all is well and exits 1 with one line per fault that names file, line and the repair command |
| REQ-003 | `sync <skill> [--write]` writes the generated index block in the root between two markers, all counts, the next free ID, the prompt copies that must match and the links both ways between a scenario and its catalog feature. The catalog side goes through `catalog.py` so each file has one writer |
| REQ-004 | No fact leaves a root playbook without a home. Prose that a scenario file already holds goes. Prose that stands nowhere else moves into the scenario file first. `playbook.cjs facts` with the same code as the catalog proves it and exits 1 until each loss is listed with a reason in the file given by `--accepted` |
| REQ-005 | Michel sees the pilot root playbook before the other 60 change. The steps that do not touch those others do not wait for them |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-006 | `add` takes a skill, `--category <name>` and `--name <name>`, with optional `--style single` or `--style conversation` and `--feature <catalog link>`. It writes a skeleton with the next free ID |
| REQ-007 | `drift` takes one skill or `--all` and reports features without a scenario, scenarios whose feature is gone, scenarios whose sources changed after their last recorded run and expired benchmark reports |
| REQ-008 | A pre-commit gate `playbook` runs `check --staged` only for packages with a staged file, under 5 seconds, with a repair line and a bypass variable like the other gates. The CI runs the same command |
| REQ-009 | The token budget of /create:manual-testing-playbook stays below 60 KB for one scenario. A test measures it |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/playbook.cjs check --all` exits 0 on every playbook package after sync
- **SC-002**: The pilot root playbook carries the generated index between the two markers and `facts` lists no loss that the `--accepted` file does not explain
- **SC-003**: A commit with a planted fault in a playbook package is refused by the gate in under 5 seconds and a clean commit passes
- **SC-004**: The token budget test prints the loaded size for one scenario and exits 0 below 60 KB
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | Phase 012 lands `catalog.py` | High | `sync` cannot write the catalog side until it lands. The playbook side still syncs and the catalog links wait |
| Dependency | Phase 011 lands the benchmark mode | Med | `benchmark` has no family to call until it lands |
| Risk | `sync` rewrites root prose and loses a fact | High | `facts` exits 1 until each loss is listed with a reason in the `--accepted` file. The pilot waits for Michel |
| Risk | Two tools write the same catalog file | Med | The catalog side goes through `catalog.py` so each file has one writer |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS

### Performance
- **NFR-P01**: The pre-commit gate `playbook` runs under 5 seconds, the same rule as the catalog gate of phase 012
- **NFR-P02**: /create:manual-testing-playbook loads below 60 KB for one scenario. A test measures it

### Security
- **NFR-S01**: N/A - the phase runs local scripts over markdown files in the repository and reads no credential

### Reliability
- **NFR-R01**: `facts` exits 1 until each loss is listed with a reason in the `--accepted` file, so no rewrite by a model loses a fact silently
- **NFR-R02**: N/A - the phase runs no service, so there is no uptime or error rate target
<!-- /ANCHOR:nfr -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: a root playbook with no scenarios yet gets an empty generated index block and the next free ID is the first one
- Maximum input: the largest root playbook has 1497 lines and `sync` rewrites only the block between the two markers
- Failure path: `facts` exits 1 until each loss is listed with a reason in the file given by `--accepted`
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

None. The lead settled these on 2027-01-01:

- The markers are `<!-- playbook-index:start, written by playbook.cjs sync -->` and `<!-- playbook-index:end -->`.
- `drift` is report only and exits 1 only with `--strict`, the same as in phase 012.
- The bypass variables of the gates are `SPECKIT_SKIP_CATALOG_CHECK` and `SPECKIT_SKIP_PLAYBOOK_CHECK`.
- The pilot is `mcp-browser-use/mcp-chrome-devtools`: 31 scenarios, a root of 509 lines and a feature catalog of its own.
<!-- /ANCHOR:questions -->

---

