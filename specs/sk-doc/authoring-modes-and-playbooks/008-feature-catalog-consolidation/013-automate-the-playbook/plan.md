---
title: "Implementation Plan: Phase 13: automate-the-playbook"
description: "One entry point playbook.cjs over the existing runner, recorder and validator, then the gate, the CI job and one pilot root playbook."
trigger_phrases:
  - "automate the playbook plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 13: automate-the-playbook

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Node.js CommonJS for playbook.cjs, Python 3 for catalog.py of phase 012 |
| **Framework** | None |
| **Storage** | Markdown files in git |
| **Testing** | node --test suites beside the scripts, the package validator and the spec validator |

### Overview
One new script `playbook.cjs` sits over the tools that exist and takes over the hand-kept parts of a root playbook. A writer writes a scenario and the tool keeps the index block, the counts, the next free ID, the prompt copies and the links. The gate, the CI job and one pilot root playbook prove it. Michel sees the pilot before the other 60 change.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] Phase 011 has landed the benchmark mode in the playbook skill
- [x] Phase 012 has landed `catalog.py` in `.skilled/skills/sk-doc/sk-create-skill/scripts/`
- [x] The pilot root playbook of average size is chosen and recorded in the phase scratch

### Definition of Done
- [x] Every row in `acceptance-criteria.md` is Met
- [x] `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/playbook.cjs check --all` exits 0
- [x] The token budget test prints the loaded size for one scenario below 60 KB
- [x] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
One entry point over existing tools.

### Key Components
- **playbook.cjs**: the one entry point in `.skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/`. It owns no rule of its own that a tool does not check.
- **The existing tools**: `validate-playbook-package.cjs` is the package validator, `run-conversation-scenario.cjs` is the runner and `record-playbook-run.cjs` is the recorder. The two benchmark families of phase 011 answer `benchmark`.
- **catalog.py of phase 012**: the only writer of the catalog side, so each file has one writer.

Each command states its input, its output and how it fails:

| Command | Input | Output | How it fails |
|---------|-------|--------|--------------|
| `check` | One or more skills, `--staged` or `--all`, optional `--json` | At most one line when all is well. It runs the package validator, checks that the generated parts are current and checks the links | Exit 1 with one line per fault that names file, line and the repair command |
| `sync` | One skill, optional `--write` | The generated index block in the root between two markers, all counts, the next free ID, the prompt copies that must match and the links both ways. The catalog side goes through `catalog.py` | Without `--write` it writes nothing and exits 1 when a part is not current. Exit 2 when the markers stand twice or only once, or when two files carry one ID |
| `add` | A skill, `--category <name>`, `--name <name>`, optional `--style single` or `--style conversation`, optional `--feature <catalog link>` | A skeleton with the next free ID. The style selects `assets/manual-testing-playbook-snippet-template.md` for single and `assets/manual-testing-playbook-conversation-snippet-template.md` for conversation | Exit 2 and no file when the category folder, the catalog link or the skill does not exist, or when the file is there already |
| `drift` | One skill or `--all` | A short list of features without a scenario, scenarios whose feature is gone, scenarios whose sources changed after their last recorded run and expired benchmark reports | Report only. Exit 0, and exit 1 with `--strict` when the list is not empty |
| `run` | The runner `run-conversation-scenario.cjs` with `--scenario <file.md>`, `--runtime <id[,id...]>`, `--scratch <dir>` and `--out <dir>` | Screens, checks and a matrix as evidence, one subfolder per runtime under `--out` | Exit 0 when every runtime PASS or SKIP, 1 on any FAIL, 2 on usage error or refusal, as the runner usage states |
| `record` | The recorder `record-playbook-run.cjs` with `--playbook PATH --results FILE --label SUBJECT--VARIANT` or `--runner-out PATH --label SUBJECT--VARIANT` | Writes `<skill>/manual-testing-playbook/z_benchmark/reports/<date>--<label>/` with results.csv, README.md and source.md, then adds the run to the reports README | Exit 0 recorded, 1 refused, 2 usage error, as the recorder usage states |
| `benchmark` | The two benchmark families of phase 011, MCP promotion and behavior | MCP promotion writes into `<skill>/mcp-server/benchmarks/benchmark-<YYYY-MM-DD>/`. Behavior writes a `<mode>/behavior-benchmark/` package | The families of phase 011 own this. That phase has not landed yet |
| `facts` | The same code as the catalog `facts` of phase 012: a skill, `--against <rev>` and `--accepted <file>` | Commands, paths, options, numbers, links and sentences with except, unless, only, never, at most that stood in the old text and stand nowhere now | Exit 1 until each loss is listed with a reason in the file given by `--accepted` |

### Data Flow
`sync` writes the generated index block in the root between two markers. Each row carries the category, the ID, the name as a link, what it checks and the style. The exact form, with a real example from the playbook of sk-create-manual-testing-playbook:

```text
<!-- playbook-index:start, written by playbook.cjs sync -->
| Category | ID | Name | What it checks | Style |
| package-authoring | MTP-001 | [Create a reusable package](package-authoring/create-a-reusable-package.md) | reusable playbook selection | single |
<!-- playbook-index:end -->
```

`sync` also renews all counts, the next free ID, the prompt copies that must match and the links both ways between a scenario and its catalog feature. The existing validator already warns PROMPT_UNSYNCED when the execution table, the conversation chain, the root summary or the conversation script differ from the contract prompt, so `sync` makes those copies match.

Text leaves a root playbook without loss in four steps:
1. Prose that a scenario file already holds goes from the root.
2. Prose that stands nowhere else moves into the scenario file first.
3. `playbook.cjs facts` with the same code as the catalog proves it. It exits 1 until each loss is listed with a reason in the file given by `--accepted`.
4. The pilot runs on one playbook of average size. Michel sees it before the other 60 change. The steps that do not touch those others do not wait for them.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup reads the existing tools and chooses the pilot. Implementation writes `playbook.cjs`, the gate, the CI job and the token budget test, then runs the pilot. Verification runs `check --all`, the gate drill and the spec validator.

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | Each command of `playbook.cjs` over a fixture package with a planted fault | node --test beside the scripts |
| Integration | The pre-commit gate, the CI job and the parity check that both call the same command | A commit drill and the workflow run |
| Manual | The pilot root playbook, read by Michel before the rollout | The pilot diff and the `facts` output |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| Phase 011 benchmark mode | Internal | Planned | `benchmark` has no family to call |
| Phase 012 `catalog.py` | Internal | Planned | `sync` cannot write the catalog side |
| `validate-playbook-package.cjs`, `run-conversation-scenario.cjs`, `record-playbook-run.cjs` | Internal | Green | The entry point has no tools to call |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: The pilot loses a fact that the `--accepted` file does not explain, or the gate refuses a clean commit
- **Procedure**: Revert the commit of this phase. The root playbooks keep their hand-kept text until the pilot is reworked, because `sync` writes only between the two markers.
<!-- /ANCHOR:rollback -->

---

