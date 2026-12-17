---
title: "Tasks: Phase 4: parallel-task-overlap-check"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "parallel task overlap check tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 4: parallel-task-overlap-check

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:notation -->
## Task Notation

| Prefix | Meaning |
|--------|---------|
| `[ ]` | Pending |
| `[x]` | Completed |
| `[P]` | Parallelizable |
| `[B]` | Blocked |

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`

**Path variables**: `S` is `.skilled/skills/system-spec-kit/runtime/cli/spec`, `T` is `.skilled/skills/system-spec-kit/runtime/tests`, `Y` is `.skilled/commands/speckit/assets/speckit-implement.yaml` and `P` is `specs/system-speckit/spec-authoring-and-continuity/010-hapimatic-learnings/004-parallel-task-overlap-check`. Set them once per shell before running a verify command.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [ ] T001 Read the fan-out block and record where the guard goes (`.skilled/commands/speckit/assets/speckit-implement.yaml`). Verify: `rg -n 'pre_phase_parallel_check|on_parallel_dispatch' $Y` prints 2 lines, at 479 and 486.
- [ ] T002 Confirm no overlap check exists today (`.skilled/commands/speckit/assets/speckit-implement.yaml`). Verify: `rg -c 'overlap' $Y; echo "exit=$?"` prints `exit=1`.
- [ ] T003 [P] Confirm the test runner collects the new test path (`.skilled/skills/system-spec-kit/runtime/vitest.config.ts`). Verify: `rg -c 'runtime/tests' .skilled/skills/system-spec-kit/runtime/vitest.config.ts` prints 1.
- [ ] T004 Read the metadata contract the rule parses (`.skilled/commands/speckit/plan.md`). Verify: `rg -n 'touched-files' .skilled/commands/speckit/plan.md` prints 2 lines, at 80 and 85.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [ ] T005 Write `parseParallelTasks()` and `findOverlapGroups()` with the three severity rules (`$S/parallel-task-overlap.mjs`). Verify: `node --check $S/parallel-task-overlap.mjs` exits 0 and `rg -c '^export function (parseParallelTasks|findOverlapGroups)' $S/parallel-task-overlap.mjs` prints 2.
- [ ] T006 Add the JSON command over the rule, printing `groups` and `unchecked` (`$S/parallel-task-overlap.mjs`). Verify: `node $S/parallel-task-overlap.mjs /dev/null` prints `{"groups":[],"unchecked":[]}` and exits 0.
- [ ] T007 [P] Write the truth table for the four match rows and the negative row (`$T/parallel-task-overlap.vitest.ts`). Verify: `cd .skilled/skills/system-spec-kit/runtime && npx vitest run tests/parallel-task-overlap.vitest.ts` prints a `1 passed` line and exits 0.
- [ ] T008 [P] Add the `overlap_guard` block naming the command inside `step_6_development.pre_phase_parallel_check` (`$Y`). Verify: `python3 -c "import yaml;d=yaml.safe_load(open('$Y'));print('overlap_guard' in d['workflow']['step_6_development']['pre_phase_parallel_check'])"` prints `True`.
- [ ] T009 Wire the serialization rule and the dispatch-note record beside `on_parallel_dispatch` (`$Y`). Verify: `rg -c 'severity_is_advisory' $Y` prints 1.
- [ ] T010 [P] Add the KEY FILES row for the new script (`$S/README.md`). Verify: `rg -c 'parallel-task-overlap.mjs' $S/README.md` prints 1.
- [ ] T011 [P] Add one sentence naming the guard to section 6 (`.skilled/commands/speckit/implement.md`). Verify: `rg -c 'overlap guard' .skilled/commands/speckit/implement.md` prints 1.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T012 Run the command over this packet's own task file (`$S/parallel-task-overlap.mjs`). Verify: `node $S/parallel-task-overlap.mjs $P/tasks.md` prints `"groups":[]` and exits 0.
- [ ] T013 Prove the usage exit path (`$S/parallel-task-overlap.mjs`). Verify: `node $S/parallel-task-overlap.mjs; echo "exit=$?"` prints `usage: parallel-task-overlap <tasks.md>` then `exit=2`.
- [ ] T014 Prove the considered alternative stayed unwired (`$Y`). Verify: `rg -n 'write-set-conflict-graph' .skilled/commands/speckit .skilled/skills/system-spec-kit/runtime/cli --glob '!**/node_modules/**'` prints no line and exits 1.
- [ ] T015 Read the guard back through a YAML parse (`$Y`). Verify: `python3 -c "import yaml;d=yaml.safe_load(open('$Y'));g=d['workflow']['step_6_development']['pre_phase_parallel_check']['overlap_guard'];print(sorted(g))"` prints a list holding `command` and `on_groups`.
- [ ] T016 Run strict validation on this packet (`spec.md`). Verify: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh $P --strict --quiet` prints `RESULT: PASSED`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] Manual verification passed
- [ ] The guard block sits inside `step_6_development` and the truth-table file exits 0
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Acceptance criteria**: See `acceptance-criteria.md`
<!-- /ANCHOR:cross-refs -->

---

## Verification Checklist

<!-- ANCHOR:protocol -->
## Verification Protocol

| Priority | Handling | Completion Impact |
|----------|----------|-------------------|
| **[P0]** | HARD BLOCKER | Cannot claim done until complete |
| **[P1]** | Required | Must complete OR get user approval |
| **[P2]** | Optional | Can defer with documented reason |
<!-- /ANCHOR:protocol -->

---

<!-- ANCHOR:pre-impl -->
## Pre-Implementation

- [ ] CHK-001 [P0] The spec carries REQ-001 to REQ-008. Verify: `rg -c 'REQ-00[1-8]' $P/spec.md` prints 8.
- [ ] CHK-002 [P0] The plan names the command path and the three phases. Verify: `rg -c 'parallel-task-overlap.mjs' $P/plan.md` prints 1 or more.
- [ ] CHK-003 [P1] Node and vitest are available. Verify: `cd .skilled/skills/system-spec-kit/runtime && npx vitest --version` prints a version line.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [ ] CHK-010 [P0] The rule file parses. Verify: `node --check $S/parallel-task-overlap.mjs` exits 0.
- [ ] CHK-011 [P0] The file imports `node:fs` once, inside the command. Verify: `rg -c "node:fs" $S/parallel-task-overlap.mjs` prints 1.
- [ ] CHK-012 [P1] The usage path exits 2 with a message. Verify: `node $S/parallel-task-overlap.mjs; echo "exit=$?"` prints `exit=2`.
- [ ] CHK-013 [P1] No spec path or task id in a code comment. Verify: `rg -n 'T0[0-9][0-9]|specs/' $S/parallel-task-overlap.mjs $T/parallel-task-overlap.vitest.ts` prints no line.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [ ] CHK-020 [P0] Every truth-table row passes. Verify: `cd .skilled/skills/system-spec-kit/runtime && npx vitest run tests/parallel-task-overlap.vitest.ts` exits 0.
- [ ] CHK-021 [P0] Every REQ has an acceptance row. Verify: `rg -o 'REQ-00[1-8]' $P/acceptance-criteria.md | sort -u | wc -l` prints 8.
- [ ] CHK-022 [P1] The empty and malformed rows are covered. Verify: `rg -c 'malformed|empty' $T/parallel-task-overlap.vitest.ts` prints 1 or more.
- [ ] CHK-023 [P1] The missing-argument path is covered. Verify: `rg -c 'usage' $T/parallel-task-overlap.vitest.ts` prints 1 or more.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:security -->
## Security

- [ ] CHK-030 [P0] No environment variable is read. Verify: `rg -n 'process\.env' $S/parallel-task-overlap.mjs` prints no line.
- [ ] CHK-031 [P0] No claim path is resolved on disk. Verify: `rg -n 'realpathSync|existsSync|statSync' $S/parallel-task-overlap.mjs` prints no line.
- [ ] CHK-032 [P1] The command reads exactly one path argument. Verify: `rg -c 'process\.argv' $S/parallel-task-overlap.mjs` prints 1.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [ ] CHK-040 [P1] Spec, plan and tasks name the same script. Verify: `rg -l 'parallel-task-overlap.mjs' $P/spec.md $P/plan.md $P/tasks.md` prints 3 paths.
- [ ] CHK-041 [P1] The `cli/spec` README lists the script. Verify: `rg -c 'parallel-task-overlap.mjs' $S/README.md` prints 1.
- [ ] CHK-042 [P2] `implement.md` names the guard. Verify: `rg -c 'overlap guard' .skilled/commands/speckit/implement.md` prints 1.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [ ] CHK-050 [P1] The two new code files are the only ones the change adds. Verify: `rg --files $S $T | rg -c 'parallel-task-overlap'` prints 2.
- [ ] CHK-051 [P1] `scratch/` is cleaned before completion. Verify: `ls $P/scratch` lists no leftover file.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 8 | [ ]/8 |
| P1 Items | 10 | [ ]/10 |
| P2 Items | 1 | [ ]/1 |

**Verification Date**: 2026-12-17
<!-- /ANCHOR:summary -->

---
