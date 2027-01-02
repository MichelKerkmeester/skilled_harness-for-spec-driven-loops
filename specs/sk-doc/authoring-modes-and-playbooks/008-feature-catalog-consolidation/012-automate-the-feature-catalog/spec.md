---
title: "Feature Specification: Phase 12: automate-the-feature-catalog"
description: "A tool writes and checks the parts of a feature catalog that can be computed, and a writer writes only what a feature does."
trigger_phrases:
  - "automate the feature catalog"
  - "phase 12 automate the feature catalog"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 12: automate-the-feature-catalog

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
| **Branch** | `main`, built in a numbered worktree |
| **Parent Spec** | ../spec.md |
| **Phase** | 12 of 15 |
| **Predecessor** | 011-merge-benchmark-into-playbook-skill |
| **Successor** | 013-automate-the-playbook |
| **Handoff Criteria** | The six commands of catalog.py work on every package and the gates call them |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 12** of the feature catalog consolidation.

**Scope Boundary**: How a catalog is written and checked. What a catalog says about a feature stays with the writer.

**Dependencies**:
- Phase 011 is closed and on main
- The validator, the converters and the layout script exist in `.skilled/skills/sk-doc/sk-create-skill/scripts/`

**Deliverables**:
- One entry point `.skilled/skills/sk-doc/sk-create-skill/scripts/catalog.py` with the six commands
- A pre-commit gate and a CI job that call it
- The token budget test and the second-reader order asset
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
A writer keeps counts, tables, links, feature lists and names in step by hand. The command loads about 66 KB of guide for it, and a fault shows only in the CI. Michel asked on 2027-01-01 for the feature catalog "as automated and integrated as possible with tests, checks etc".

### Purpose
A person or model writes only what a feature does, and a tool writes and checks the rest.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ wc -c .skilled/commands/create/assets/create-feature-catalog.yaml .skilled/commands/create/assets/create-feature-catalog-presentation.txt .skilled/skills/sk-doc/sk-create-skill/references/catalog/*.md .skilled/skills/sk-doc/sk-create-skill/assets/catalog/*.md | tail -1
66430 total
$ python3 .skilled/skills/sk-doc/sk-create-skill/scripts/validate_catalog_package.py > /tmp/catalog-check.txt; echo "exit: $?"; wc -c < /tmp/catalog-check.txt
exit: 0
3644
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- One entry point `sk-create-skill/scripts/catalog.py` over the tools that exist, with the commands check, sync, add, drift, facts and convert
- Output at most one line when all is well
- The old script names keep working as thin calls or stay
- A pre-commit gate `catalog` and a CI job that call the same command
- The token budget test: the guide, templates and YAML that `/create:feature-catalog` loads for an update stay below 30 KB
- The second-reader order as an asset of the skill
- The tool runs in a repository outside Skilled

### Out of Scope
- What a feature says - the writer keeps that
- The playbook side - phase 013 owns it
- Commands, READMEs and copies - phase 014 owns them

### Files to Change

| File Path | Change Type | Description |
|---|---|---|
| `.skilled/skills/sk-doc/sk-create-skill/scripts/catalog.py` | Create | The one entry point over the tools that exist |
| `.skilled/skills/sk-doc/sk-create-skill/scripts/` | Modify | validate_catalog_package.py, consolidate_catalog.py and catalog_layout.py become thin calls or stay |
| `.skilled/skills/sk-doc/sk-create-skill/scripts/tests/` | Create | Tests for the six commands and the token budget |
| `.skilled/scripts/git-hooks/pre-commit` | Modify | The gate `catalog` |
| `.github/workflows/sk-doc-script-tests.yml` | Modify | The CI job that runs check --all |
| `.skilled/skills/sk-doc/sk-create-skill/assets/catalog/second-reader-order.md` | Create | The second-reader order |
| `.skilled/commands/create/assets/` and `.skilled/skills/sk-doc/sk-create-skill/references/catalog/` | Modify | Load less, below 30 KB for an update |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:watch-set -->
### Watch Set
```text
.skilled/skills/sk-doc/sk-create-skill/scripts/catalog.py
.skilled/skills/sk-doc/sk-create-skill/scripts/validate_catalog_package.py
```
<!-- /ANCHOR:watch-set -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

### P0 - Blockers (MUST complete)

| ID | Requirement |
|---|---|
| REQ-001 | `catalog.py check [<skill>...\|--staged\|--all] [--json]` runs the package validator, proves the generated parts are current and checks the links. It prints at most one line when all is well and exits 1 with one line per fault that names file, line and the repair command |
| REQ-002 | `catalog.py sync <skill> [--write]` writes every part that can be computed: the category table and counts, the feature rows (name, link, order) from the H2 headings, the feature list on top of a detail file, the links after a renamed heading or file across the repository and the back links of phase 013. It never invents a sentence, and running it twice changes nothing |
| REQ-003 | `catalog.py add <skill> --category <name> --feature <name> [--file <subject>] [--source <path>...]` writes a skeleton in the right place with Source rows typed from the paths, then syncs |
| REQ-004 | `catalog.py drift <skill>\|--all` reports the features whose Source files changed after the section did (from git) and the commands, scripts and modes that no feature names. It is report only and exits 0 unless --strict |
| REQ-005 | `catalog.py facts <skill> --against <rev>` lists the commands, paths, options, numbers, links and sentences with except, unless, only, never, at most that stood in the old text and stand nowhere now. It exits 1 until each loss is listed with a reason in the file given by --accepted |
| REQ-006 | `catalog.py convert <skill>` runs the existing converters |
| REQ-007 | A pre-commit gate `catalog` runs `check --staged`, only for packages with a staged file, under 5 seconds, with a repair line and a bypass variable like the other gates. The CI job runs `check --all`, the tests and a check that the gate and the CI call the same command. A checkout without specs/ gives the same answer |
| REQ-008 | The old script names keep working as thin calls or stay, since HolyArrs, Moneybird, the Transcriber and the CI call them, and the tool runs in a repository outside Skilled |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|---|---|
| REQ-009 | The guide, templates and YAML that `/create:feature-catalog` loads for an update stay below 30 KB in total, and a test measures it and fails above it |
| REQ-010 | The second-reader order stands as an asset of the skill at `assets/catalog/second-reader-order.md`, short, with the facts command as first step |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `catalog.py check --all` prints at most one line and exits 0 on the current packages
- **SC-002**: A planted fault is found by check, sync repairs what it may and a second sync changes nothing
- **SC-003**: A commit with a planted catalog fault is refused by the gate in under 5 seconds
- **SC-004**: The load of `/create:feature-catalog` for an update measures below 30 KB
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|---|---|---|---|
| Dependency | Phase 011 is closed and on main | Medium | The entry point lands after the merge |
| Risk | sync invents a sentence | High | A new row gets an empty summary that check refuses |
| Risk | The gate slows every commit | Medium | It runs only for packages with a staged file and stays under 5 seconds |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: a package with no staged file makes the gate skip it
- A new feature row: sync writes an empty summary and check refuses it until a writer fills it
- Failure path: check exits 1 with one line per fault that names file, line and the repair command
- A checkout without specs/: the same answer as one with specs/
<!-- /ANCHOR:edge-cases -->

---


<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

None.
<!-- /ANCHOR:questions -->

---


