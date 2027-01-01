---
title: "Implementation Plan: Phase 14: commands-readmes-and-copies"
description: "The three commands become thin callers of the two entry points. A test compares their option texts with --help. Every README, text and copy is brought level."
trigger_phrases:
  - "commands readmes and copies plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 14: commands-readmes-and-copies

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Markdown command texts and YAML workflow assets, Node.js and Python 3 for the entry points |
| **Framework** | None |
| **Storage** | Markdown files in git |
| **Testing** | The options test, the catalog and playbook validators, the changelog shape check and the spec validator |

### Overview
The three commands stop carrying rules of their own and call the two entry points instead. A test compares the options in their texts with `--help` and fails when they differ. Then every README, skill and agent text, the sk-doc catalog and playbook, the changelogs and the copies are brought level with the tools. The sibling repositories keep working through the old script names.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] Phase 012 has landed `catalog.py` and phase 013 has landed `playbook.cjs`
- [ ] Phase 011 has landed the benchmark mode that `playbook.cjs benchmark` calls
- [ ] The three command texts and their assets are read

### Definition of Done
- [ ] Every row in `acceptance-criteria.md` is Met
- [ ] The options test exits 0 for all three commands
- [ ] The sibling repository checks exit 0 through the old script names
- [ ] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Thin routers over one entry point.

### Key Components
- **The three command routers**: `.skilled/commands/create/feature-catalog.md`, `manual-testing-playbook.md` and `benchmark.md`, with their YAML and presentation assets under `.skilled/commands/create/assets/`. They resolve the operation and the mode and call the entry point. They carry no rule of their own that a tool checks.
- **The two entry points**: `catalog.py` of phase 012 in `.skilled/skills/sk-doc/sk-create-skill/scripts/` and `playbook.cjs` of phase 013 in `.skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/`.
- **The options test**: compares the options in each command text with the `--help` of the entry point it calls and exits 1 naming the command file when they differ.

Which command calls which entry point:

| Command | Calls | Today it loads |
|---------|-------|----------------|
| /create:feature-catalog | `catalog.py` | `create-feature-catalog.yaml` and its presentation text |
| /create:manual-testing-playbook | `playbook.cjs` | `create-manual-testing-playbook.yaml` and its presentation text |
| /create:benchmark | `playbook.cjs benchmark`, which calls the two benchmark families of phase 011 | `create-benchmark.yaml` and its presentation text |

### Data Flow
A reader or a model opens a command text. The text names only the options that `--help` names. The options test fails when they differ. A README names the entry point its skill owns and no option that `--help` does not name. A copy is compared with its public repository as a tree, so every copy is level. The old script names keep working as thin calls or stay, so the sibling repositories need no change to keep passing.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup reads the three command texts and the `--help` of both entry points. Implementation rewrites the command texts, writes the options test and brings the READMEs, the texts, the changelogs and the copies level. Verification runs the options test, the sibling checks and the spec validator.

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | The options test over the three command texts against `--help` | The test itself, run from the repository root |
| Integration | The sibling repository checks through the old script names and the copy comparisons | The own checks of each system and a tree comparison |
| Manual | One README read against the tool it names | The reader |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| Phase 012 `catalog.py` | Internal | Planned | /create:feature-catalog has nothing to call |
| Phase 013 `playbook.cjs` | Internal | Planned | /create:manual-testing-playbook and /create:benchmark have nothing to call |
| Phase 011 benchmark mode | Internal | Planned | `playbook.cjs benchmark` has no family to call |
| The sibling repositories and their own checks | External | Green | REQ-003 cannot be proven |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A sibling repository check fails after this phase lands, or the options test fails on a text this phase wrote
- **Procedure**: Revert the commit of this phase. The old script names still work, so the sibling repositories keep passing while the texts are reworked.
<!-- /ANCHOR:rollback -->

---

