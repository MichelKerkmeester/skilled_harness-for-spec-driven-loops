---
title: "Implementation Plan: Phase 4: parallel-task-overlap-check"
description: "Plan for a pure overlap rule over the [P] task claims of a tasks.md and the implement-workflow guard that serializes the tasks a group names."
trigger_phrases:
  - "parallel task overlap check plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 4: parallel-task-overlap-check

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | JavaScript ESM under `runtime/cli/spec` and TypeScript for the vitest test, Node 26.13.0 in this checkout |
| **Framework** | None, a Node script and vitest 4.1.12 |
| **Storage** | None |
| **Testing** | vitest, one truth-table file under `runtime/tests` |

### Overview
Add one pure file holding a parser and an overlap rule, add a JSON command over them, and call that command from the implement workflow before it fans parallel tasks out. Prove the rule with a truth table, then prove the wiring with a YAML parse and a grep for the block.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] Problem statement clear and scope documented
- [x] Success criteria measurable
- [x] Dependencies identified

### Definition of Done
- [ ] All acceptance criteria met
- [ ] `cd .skilled/skills/system-spec-kit/runtime && npx vitest run tests/parallel-task-overlap.vitest.ts` prints `Test Files  1 passed` and `Tests  N passed` with no failure
- [ ] `python3 -c "import yaml;d=yaml.safe_load(open('.skilled/commands/speckit/assets/speckit-implement.yaml'));print('overlap_guard' in d['workflow']['step_6_development']['pre_phase_parallel_check'])"` prints `True`
- [ ] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Pure rule, thin caller.

### Key Components
- **`parseParallelTasks()`** in `.skilled/skills/system-spec-kit/runtime/cli/spec/parallel-task-overlap.mjs`: turns `tasks.md` text into `{ id, touchedFiles }` rows for the `[P]` tasks, and collects the `[P]` rows it could not read. It exists because no module in `runtime/lib/parsing` reads task rows today, so a caller would otherwise hand-roll the parse.
- **`findOverlapGroups()`** in the same file: compares every pair of tasks, groups the matches by the claimed path and attaches the severity that the match kind earns. It takes rows and returns groups, so it holds no file or process access.
- **The JSON command** in the same file: reads one `tasks.md`, prints `{ "groups": [...], "unchecked": [...] }` and sets the exit code. It exists because a workflow step runs a shell command and cannot import a module.
- **`overlap_guard`** in `.skilled/commands/speckit/assets/speckit-implement.yaml`: the caller. It runs the command before `on_parallel_dispatch`, serializes the tasks of each group in ascending id order and keeps the remaining `[P]` tasks parallel.

### Data Flow
`tasks.md` text → `parseParallelTasks()` → one claim list per task → `findOverlapGroups()` compares each pair → groups keyed by claimed path with a severity → JSON on stdout → `overlap_guard` reads the groups → the serialized task ids join the dispatch note, and every `[P]` task outside a group still fans out in one message.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `.skilled/skills/system-spec-kit/runtime/cli/spec/parallel-task-overlap.mjs` | producer of the groups | create | `cd .skilled/skills/system-spec-kit/runtime && npx vitest run tests/parallel-task-overlap.vitest.ts` exits 0 |
| `.skilled/commands/speckit/assets/speckit-implement.yaml` | consumer, it fans out at `:486` and requires the metadata at `:102` and `:400` | update | `python3 -c "import yaml;d=yaml.safe_load(open('.skilled/commands/speckit/assets/speckit-implement.yaml'));print('overlap_guard' in d['workflow']['step_6_development']['pre_phase_parallel_check'])"` prints `True` |
| `.skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh` | judges one packet's structure | not a consumer | `rg -n 'overlap' .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh` prints no line |
| `.skilled/skills/system-spec-kit/runtime/cli/spec/README.md` | lists each script in its KEY FILES table | update | `rg -c 'parallel-task-overlap.mjs' .skilled/skills/system-spec-kit/runtime/cli/spec/README.md` prints 1 |
| `.skilled/skills/system-deep-loop/runtime/lib/write-set-conflict-graph/` | considered alternative, shipped and unused per its README `:36` | not a consumer | `rg -n 'write-set-conflict-graph' .skilled/commands/speckit .skilled/skills/system-spec-kit/runtime --glob '!**/node_modules/**' --glob '!**/*.json'` prints no line |

Required inventories:
- Same-class producers: `rg -n 'touched-files' .skilled/commands/speckit` prints the four declaration lines in `plan.md` and the three asset YAMLs, and none of them is a checker.
- Consumers of changed symbols: `rg -n 'parallel-task-overlap|findOverlapGroups' .skilled --glob '!**/node_modules/**'` names the test, the README row and the guard command, so no other caller has to change.
- Matrix axes: claim kind (`literal`, `glob`), pair shape (two tasks, three tasks), match kind (identical, glob covers a literal, two nesting globs) and the negative row where nothing matches.
- Algorithm invariant: a group holds two or more distinct task ids, a task appears in a group only when another task claims the same effective path, and no claim path is ever opened or resolved on disk.
<!-- /ANCHOR:affected-surfaces -->


---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup reads the fan-out block in `.skilled/commands/speckit/assets/speckit-implement.yaml` and confirms no overlap check exists. Implementation adds the rule and its command in `parallel-task-overlap.mjs`, the truth table in `parallel-task-overlap.vitest.ts`, and the guard in `speckit-implement.yaml`. Verification runs the truth table, runs the command over a real packet and re-reads the guard through a YAML parse.

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | `findOverlapGroups()` and `parseParallelTasks()` against the truth table, one row per match kind plus the negative row | vitest, `npx vitest run tests/parallel-task-overlap.vitest.ts` |
| Integration | The command over this packet's own `tasks.md`, and the guard block read back through a YAML parse | `node`, `python3 -c "import yaml..."` |
| Manual | `node .skilled/skills/system-spec-kit/runtime/cli/spec/parallel-task-overlap.mjs /specs/.../tasks.md` and read the printed groups | Terminal |

The unit file states the rule as a table: each row is one input task list and the exact groups expected, so a rule change that breaks a row names the row that failed.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| `node` | Internal | Green | Nothing runs, and the workflow already needs `node` for `validate.sh` and `repair-derived.cjs` |
| `vitest` 4.1.12 under `.skilled/skills/system-spec-kit/runtime` | Internal | Green | No unit proof, so SC-001 cannot be met |
| `python3` with pyyaml | Internal | Green | The YAML read-back check moves to a `node` one-liner over `js-yaml`, which the `cli` package already depends on |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: The guard serializes a packet whose `[P]` rows claim no shared file, or the command exits non-zero on a readable `tasks.md`.
- **Procedure**: Delete `parallel-task-overlap.mjs` and `parallel-task-overlap.vitest.ts`, remove the `overlap_guard` block from `step_6_development.pre_phase_parallel_check`, remove the KEY FILES row and the `implement.md` sentence. The YAML keeps parsing at every step, so a partial revert cannot break the workflow.
<!-- /ANCHOR:rollback -->

---


---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | None, it reads the fan-out block and the metadata contract | Implementation |
| Implementation | Setup, which fixes the command path and the metadata shape | Verification |
| Verification | Implementation, which supplies the rule and the guard | The handoff criteria in `spec.md` |
<!-- /ANCHOR:phase-deps -->

---
