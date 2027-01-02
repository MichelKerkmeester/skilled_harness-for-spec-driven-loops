---
title: "Implementation Plan: Phase 12: automate-the-feature-catalog"
description: "One entry point catalog.py over the validator, the converters and the layout script, with a gate, a CI job and a token budget test."
trigger_phrases:
  - "automate the feature catalog plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 12: automate-the-feature-catalog

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|---|---|
| **Language/Stack** | Python 3, Markdown, bash |
| **Framework** | None |
| **Storage** | Markdown files in git |
| **Testing** | Python tests on fixture packages, the pre-commit gate and the CI job |

### Overview
One entry point `catalog.py` sits over the tools that exist in `sk-create-skill/scripts/`: the package validator, the two converters and the layout script. Each command reuses their functions and adds only the orchestration. The old script names keep working as thin calls, because HolyArrs, Moneybird, the Transcriber and the CI call them. A pre-commit gate and a CI job call the same command, and a test measures the load of `/create:feature-catalog`.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] Phase 011 is closed and on main
- [x] The existing tools and their tests are read

### Definition of Done
- [x] Every row in `acceptance-criteria.md` is Met
- [x] The six commands work on a broken copy made by the check, and the gate refuses a commit with a planted fault
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
One entry point over existing tools

### Key Components
- **Entry point**: `sk-create-skill/scripts/catalog.py` parses the command line and calls the existing functions
- **Existing tools**: `validate_catalog_package.py` checks a package, `consolidate_catalog.py` converts to the consolidated layout, `catalog_layout.py` gives the reading layout
- **Gates**: the pre-commit gate `catalog` and the CI job call the same command

### The Six Commands

| Command | Input | Output | How it fails | Reuses |
|---|---|---|---|---|
| `check [<skill>...\|--staged\|--all] [--json]` | Skill names, or `--staged` for the packages with a staged file, or `--all`. `--json` for machine output | At most one line when all is well. One line per fault that names file, line and the repair command | Exit 1 with the fault lines | The checks of `validate_catalog_package.py`: `discover_catalog_directories`, `check_root_leaf_bijection`, `check_root_catalog_bijection`, `iter_features`, and its `--json` form |
| `sync <skill> [--write]` | One skill. `--write` writes, without it the run reports and writes nothing | The computable parts: category table and counts, feature rows (name, link, order) from the H2 headings, the feature list on top of a detail file, links after a renamed heading or file across the repository, the back links of phase 013. A new row gets an empty summary. A second run changes nothing | Refuses to invent a sentence. A part that needs a writer is left, and check names it | The parsing of `consolidate_catalog.py`: `iter_headings_with_slugs`, `parse_root_index`, `extract_md_links`. The link following of `catalog_layout.py`: `follow_links`, `outside_edits` |
| `add <skill> --category <name> --feature <name> [--file <subject>] [--source <path>...]` | The skill, a category, a feature name, an optional detail file subject and source paths | A skeleton in the right place, Source rows typed from the paths, then sync | Exit 1 with a line that names the wrong input | The builders of `catalog_layout.py`: `feature_section`, `detail_file`, and `source_type` for typing the Source rows |
| `drift <skill>\|--all` | One skill or `--all` | A short report list: features whose Source files changed after the section did (from git), and commands, scripts and modes that no feature names | Report only, exit 0 unless `--strict`, then exit 1 when the list is not empty | The feature parsing of `validate_catalog_package.py`: `iter_features`. The git comparison that `consolidate_catalog.py --check REF` uses |
| `facts <skill> --against <rev> [--accepted <file>]` | The skill, the revision to compare against, the file that lists accepted losses | Commands, paths, options, numbers, links and sentences with except, unless, only, never, at most that stood in the old text and stand nowhere now | Exit 1 until each loss is listed with a reason in the `--accepted` file | The old-versus-new comparison of `consolidate_catalog.py --check REF` and its `extract_md_links` |
| `convert <skill>` | One skill package | The consolidated layout, then the reading layout | As the converters fail today, with their own messages | `consolidate_catalog.py` `build_plan` and `catalog_layout.py` `relayout`, unchanged |

### Gates and Budget

The pre-commit gate `catalog` in `.skilled/scripts/git-hooks/pre-commit` runs `catalog.py check --staged`, only for packages with a staged file, under 5 seconds, with a repair line and a bypass variable in the `SPECKIT_SKIP_*` form the other gates use. The CI job in `.github/workflows/sk-doc-script-tests.yml` runs `catalog.py check --all`, the tests and a check that the gate and the CI call the same command. A checkout without specs/ gives the same answer, because the validator already treats specs/ as a record tree. A test measures the bytes `/create:feature-catalog` loads for an update (workflow YAML, presentation, guides and templates) and fails above 30 KB. Today that load measures 66430 bytes. The second-reader order stands at `assets/catalog/second-reader-order.md`, short, with the facts command as first step.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup reads the existing tools and their tests. Implementation writes catalog.py, keeps the old names working, adds the gate, the CI job, the budget test and the second-reader asset. Verification plants faults in a copy of a real package and runs the six commands there.

Follow the ordered tasks in `tasks.md`. It owns the phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|---|---|---|
| Unit | The six commands on fixture packages | Python tests in `scripts/tests/`, they print ALL PASS |
| Integration | Gate and CI call the same command, a checkout without specs/ | The pre-commit hook and the CI job |
| Manual | Read the one-line output and a fault line | Terminal |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|---|---|---|---|
| Phase 011 | Internal | Planned | The entry point lands after the merge |
| Python 3 and git | External | Green | No fallback, the tools need both |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: The gate refuses clean commits or sync changes a file it may not
- **Procedure**: Revert the commit that added catalog.py and the gate. The old scripts still run.
<!-- /ANCHOR:rollback -->

---

