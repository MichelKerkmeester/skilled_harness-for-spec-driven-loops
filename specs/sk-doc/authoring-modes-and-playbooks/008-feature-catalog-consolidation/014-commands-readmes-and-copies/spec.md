---
title: "Feature Specification: Phase 14: commands-readmes-and-copies"
description: "The three create commands call the two entry points and carry no rule of their own. Every README, text and copy says the same as the tools."
trigger_phrases:
  - "commands readmes and copies"
  - "phase 14 commands readmes and copies"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 14: commands-readmes-and-copies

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
| **Phase** | 14 of 15 |
| **Predecessor** | 013-automate-the-playbook |
| **Successor** | 015-loop-automate-catalog-and-playbook |
| **Handoff Criteria** | The three commands call the two entry points, the options test passes, every README, text and copy says the same as the tools and the sibling repositories still work |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 14** of the Automate the catalog and playbook skills specification.

**Scope Boundary**: The command texts, the READMEs, the skill and agent texts, the sk-doc catalog and playbook, the changelogs and the copies. No tool changes.

**Dependencies**:
- Phase 012 lands `catalog.py` and phase 013 lands `playbook.cjs`, because the three commands call them
- Phase 011 lands the benchmark mode, because /create:benchmark calls it through `playbook.cjs`

**Deliverables**:
- The three commands call the two entry points and carry no rule of their own that a tool checks
- A test that compares the options in the command texts with `--help`
- The READMEs, the skill and agent texts and the sk-doc catalog and playbook, level with the tools
- A changelog entry per changed skill
- The sibling repositories keep working through the old script names. Product Owner and Document Writer take the new vendor state. The Barter copies and the Sync Loop catalog land
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The command texts, the READMEs and the copies are written by hand. Nothing compares them with the tools. A reader or a model can open text that says something other than what the tools do. The phase plan measured about 60 second-reader repairs in 88 files on commit 615281006f4: lost exceptions, changed actors, invented claims and examples that cannot run.

### Purpose
Everything a reader or a model opens says the same as the tools. Every copy is level.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ wc -c .skilled/commands/create/assets/create-feature-catalog.yaml .skilled/commands/create/assets/create-feature-catalog-presentation.txt .skilled/commands/create/assets/create-manual-testing-playbook.yaml .skilled/commands/create/assets/create-manual-testing-playbook-presentation.txt .skilled/skills/sk-doc/sk-create-manual-testing-playbook/SKILL.md
   28725 .skilled/commands/create/assets/create-feature-catalog.yaml
    5930 .skilled/commands/create/assets/create-feature-catalog-presentation.txt
   27723 .skilled/commands/create/assets/create-manual-testing-playbook.yaml
    5608 .skilled/commands/create/assets/create-manual-testing-playbook-presentation.txt
   35102 .skilled/skills/sk-doc/sk-create-manual-testing-playbook/SKILL.md
  103088 total
```
The phase plan measured the full load of /create:feature-catalog at about 66 KB and of /create:manual-testing-playbook at about 141 KB on commit 615281006f4, including the guides and templates these five files do not cover.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- /create:feature-catalog, /create:manual-testing-playbook and /create:benchmark call the two entry points and carry no rule of their own that a tool checks
- A test that compares the options in the command texts with `--help`
- The READMEs of both skills, of `commands/`, of `commands/create/` and of the root. The skill and agent texts. The sk-doc catalog and playbook
- A changelog entry per changed skill
- The old script names keep working for the sibling repositories: HolyArrs `fork/check-skills.sh`, the Transcriber checks, Moneybird and Proton checks
- Product Owner and Document Writer take the new vendor state. The Barter copies and the Sync Loop catalog land

### Out of Scope
- The tools themselves - phases 012 and 013 own them
- The benchmark merge - phase 011 owns it
- Changelog entries that exist and dated reports under `z_benchmark/reports/` - they record the past

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/commands/create/feature-catalog.md`, `manual-testing-playbook.md`, `benchmark.md` | Modify | The three routers call the entry points |
| `.skilled/commands/create/assets/create-feature-catalog.yaml`, `create-manual-testing-playbook.yaml`, `create-benchmark.yaml` and their presentation texts | Modify | No rule of their own that a tool checks |
| `.skilled/skills/sk-doc/sk-create-skill/README.md` and `.skilled/skills/sk-doc/sk-create-manual-testing-playbook/README.md` | Modify | Name the tools |
| `.skilled/commands/README.txt`, `.skilled/commands/create/README.txt` and `README.md` | Modify | Say the same as the tools |
| The SKILL.md files and the agent texts under `.skilled/agents/` | Modify | Say the same as the tools |
| `.skilled/skills/sk-doc/references/feature-catalog/` and `.skilled/skills/sk-doc/manual-testing-playbook/` | Modify | The sk-doc catalog and playbook |
| The changelog folders of the changed skills | Create | One entry per changed skill |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:watch-set -->
### Watch Set
```text
.skilled/commands/create/feature-catalog.md
.skilled/commands/create/manual-testing-playbook.md
.skilled/commands/create/benchmark.md
```
<!-- /ANCHOR:watch-set -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | /create:feature-catalog, /create:manual-testing-playbook and /create:benchmark call the two entry points, `catalog.py` of phase 012 and `playbook.cjs` of phase 013. They carry no rule of their own that a tool checks |
| REQ-002 | The text of the three commands names the same options as `--help`. A test compares them |
| REQ-003 | The sibling repositories that call the old script names keep working: HolyArrs `fork/check-skills.sh`, the Transcriber checks, Moneybird and Proton checks |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-004 | The READMEs of both skills, of `commands/`, of `commands/create/` and of the root. The skill and agent texts. The sk-doc catalog and playbook. They say the same as the tools |
| REQ-005 | A changelog entry per changed skill |
| REQ-006 | Product Owner and Document Writer take the new vendor state |
| REQ-007 | The Barter copies and the Sync Loop catalog land |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: The options test exits 0 for all three commands and exits 1 naming the command file when an option differs from `--help`
- **SC-002**: The old script names still exit 0 in the sibling repositories
- **SC-003**: Every changed skill has a changelog entry that passes `check_changelog_shape.py`
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | Phases 012 and 013 land the entry points | High | The commands have nothing to call until they land. The README work that names no option can start |
| Risk | A sibling repository breaks on a renamed script | High | The old script names keep working as thin calls or stay |
| Risk | A Barter copy drifts from its public repository | Med | Each copy is compared with its public repository as a tree |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: a changed skill with no changelog folder yet gets its entry in the shared layout, which the changelog gate checks
- Maximum input: the options test compares all three commands in one run and names every option that differs, not only the first
- Failure path: the options test exits 1 and names the command file and the option that differs
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

None. The lead settled these on 2027-01-01:

- The options test is `.skilled/commands/create/assets/tests/test_command_options.py`. The sk-doc CI runs it.
- The vendor state is the Skilled main commit that `land-tools` proved. Each system takes it with its own vendor script.
<!-- /ANCHOR:questions -->

---

