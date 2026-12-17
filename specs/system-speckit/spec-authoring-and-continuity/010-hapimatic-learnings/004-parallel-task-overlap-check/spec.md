---
title: "Feature Specification: Phase 4: parallel-task-overlap-check"
description: "Planning packet for a pure overlap rule over [P] task claims and the guard that serializes overlapping tasks before /speckit:implement fans parallel work out."
trigger_phrases:
  - "parallel task overlap check"
  - "phase 4 parallel task overlap check"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 4: parallel-task-overlap-check

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-17 |
| **Branch** | `main` |
| **Parent Spec** | ../spec.md |
| **Phase** | 4 of 5 |
| **Predecessor** | 003-cli-fanout-output-audit |
| **Successor** | 005-retry-loop-stall-detector |
| **Handoff Criteria** | `rg -c 'overlap' .skilled/commands/speckit/assets/speckit-implement.yaml` prints 1 or more inside `step_6_development`, and `npx vitest run tests/parallel-task-overlap.vitest.ts` exits 0 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 4** of the Hapimatic learnings: five spec-kit improvement phases specification.

**Scope Boundary**: The overlap rule over the `[P]` rows of a packet's `tasks.md`, the JSON command that prints its groups, and the guard in the implement workflow that serializes the tasks a group names. Nothing else in the implement workflow changes.

**Dependencies**:
- `.skilled/commands/speckit/assets/speckit-implement.yaml:479` holds `pre_phase_parallel_check`, the only place the workflow decides whether to fan out parallel work.
- `.skilled/commands/speckit/plan.md:76` defines the `touched-files` metadata the rule reads, and `:85` shows its inline form.
- Phase 1 to 3 do not gate this phase. The rule reads task metadata that already exists and adds no dependency on their output.

**Deliverables**:
- One pure rule file `.skilled/skills/system-spec-kit/runtime/cli/spec/parallel-task-overlap.mjs` holding `parseParallelTasks()` and `findOverlapGroups()`, plus a JSON command over the same file.
- One truth-table test `.skilled/skills/system-spec-kit/runtime/tests/parallel-task-overlap.vitest.ts`.
- One guard block in `speckit-implement.yaml` and one sentence in `implement.md`.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
`/speckit:implement` fans parallel work out without ever comparing the files those tasks say they will write: `.skilled/commands/speckit/assets/speckit-implement.yaml:486` opens `on_parallel_dispatch` and `:490` tells the caller to spawn agents in a single message, while the string `overlap` appears nowhere in that file. The metadata that would catch a collision is written and never read, because `touched-files` is required at `:102` and `:400` and only 9 of the 5627 `tasks.md` files under `specs/` carry it. Two `[P]` tasks that both edit one file therefore reach two agents at once, and the second write wins or the edit is lost.

### Purpose
Serializing the `[P]` tasks that claim the same file, so a parallel fan-out can never hand one file to two agents at once.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior

```text
$ rg -n 'touched-files|pre_phase_parallel_check|on_parallel_dispatch' .skilled/commands/speckit/assets/speckit-implement.yaml
102:    required_fields: [agent, deps, touched-files]
400:      rule: "Every task row carries agent, deps and touched-files. When a field cannot be set, end with reason uncertainty_blocked, as unattended_autopilot.task_metadata_contract states."
479:    pre_phase_parallel_check:
486:      on_parallel_dispatch:
$ rg -n 'overlap' .skilled/commands/speckit/assets/speckit-implement.yaml; echo "exit=$?"
exit=1
$ find specs -name tasks.md -not -path '*containment*' | wc -l
    5627
$ rg -l --no-ignore 'touched-files' specs --glob 'tasks.md' --glob '!**/containment/**' | wc -l
       9
```

The five lines are the whole fan-out surface: two places that require `touched-files` and the block that dispatches agents. The `exit=1` is the gap this packet closes, since nothing in the workflow reads the metadata those two lines demand. The last two numbers are why the guard reports what it could not check: 9 of 5627 task files carry the metadata, so on today's packets the rule mostly returns an empty group list and a named list of unchecked tasks.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add one pure rule file that parses the `[P]` rows of a `tasks.md` and returns the paths two or more tasks claim, with a severity hint.
- Add a JSON command over that rule so a workflow step can call it without importing TypeScript.
- Add a guard inside `step_6_development.pre_phase_parallel_check` that runs the command before `on_parallel_dispatch` and serializes every task a returned group names.
- Add a truth-table unit test that states the three severity rules as input and expected output rows.
- Add one row to the `cli/spec` README and one sentence to `implement.md`, because a new script in that folder is listed there.

### Out of Scope
- `.skilled/skills/system-deep-loop/runtime/lib/write-set-conflict-graph/` - its own README at `:36` says no sibling `runtime/lib` domain imports it, and it models the resources a shipped deep-loop mode declares, not the files a task row expects to touch. Wiring it would change a shipped scheduler for an input it was not built for.
- Backfilling `touched-files` into the 5627 existing task files - a separate metadata pass, and the guard names what it could not check instead of guessing.
- Making overlap a `validate.sh` rule - validation judges one packet's structure, while the fan-out decision belongs to the implement workflow.
- Reordering tasks by their `deps` - the workflow owns dependency order, and this rule reports file claims only.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| .skilled/skills/system-spec-kit/runtime/cli/spec/parallel-task-overlap.mjs | Create | `parseParallelTasks()`, `findOverlapGroups()` and the JSON command over them |
| .skilled/skills/system-spec-kit/runtime/tests/parallel-task-overlap.vitest.ts | Create | Truth table for the three severity rules and the no-overlap row |
| .skilled/skills/system-spec-kit/runtime/cli/spec/README.md | Modify | One KEY FILES row for the new script |
| .skilled/commands/speckit/assets/speckit-implement.yaml | Modify | `overlap_guard` inside `step_6_development.pre_phase_parallel_check` |
| .skilled/commands/speckit/implement.md | Modify | One sentence in section 6 naming the guard |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | `findOverlapGroups(tasks)` returns one group per path that two or more tasks claim, and each group carries the path, the claiming task ids sorted ascending, a severity of `high`, `medium` or `low` and the match kinds that produced it. |
| REQ-002 | The severity follows the match: two identical claims are `high`, a glob that covers another task's literal path is `medium`, and two different globs whose literal prefixes nest are `low`. |
| REQ-003 | Two tasks with no shared claim produce no group, and a tasks list with no shared claim of any kind returns `[]`. |
| REQ-004 | Both functions are pure: they read no file, spawn no process, read no clock or random source, and the same input returns the same groups in the same order. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-005 | The command prints one JSON object with `groups` and `unchecked`, exits 0 on any readable `tasks.md` and exits 2 with a `usage:` line on a missing argument or unreadable file. |
| REQ-006 | `speckit-implement.yaml` runs the guard inside `step_6_development.pre_phase_parallel_check` before `on_parallel_dispatch`, and serializes the tasks of every returned group in ascending id order. |
| REQ-007 | The severity hint never gates a run: group membership alone serializes, so a `low` hint serializes its tasks too. |
| REQ-008 | The unit test states the rule as a truth table whose rows cover an identical claim, a glob covering a literal path, two nesting globs, a three-task group and a no-overlap pair. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `npx vitest run tests/parallel-task-overlap.vitest.ts` from `.skilled/skills/system-spec-kit/runtime` exits 0 with every truth-table row passing.
- **SC-002**: `rg -c 'overlap_guard' .skilled/commands/speckit/assets/speckit-implement.yaml` prints at least 1, and the block sits under `workflow.step_6_development.pre_phase_parallel_check`.
- **SC-003**: `rg -n 'write-set-conflict-graph' .skilled/commands/speckit .skilled/skills/system-spec-kit/runtime --glob '!**/node_modules/**' --glob '!**/*.json'` prints no line, so the considered alternative stayed unwired.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | `node` on the machine running the workflow | Red without it, and the workflow already runs `node` for `validate.sh` and `repair-derived.cjs` | No install and no new package: the script uses Node builtins only, so a host that runs the workflow today can run it |
| Dependency | The `touched-files` field defined at `.skilled/commands/speckit/plan.md:80` | The rule reads nothing if the field's inline form changes | The parser reads the documented form at `plan.md:85` and names every row it cannot read in `unchecked` |
| Risk | A missing annotation leaves two overlapping tasks parallel | Medium, since 9 of 5627 task files carry the metadata | `unchecked` names every `[P]` task with no list, and the dispatch note records that count |
| Risk | A wrong glob match serializes work that could run in parallel | Low, because the cost is speed and never correctness | The hint is advisory and serialization is the caller's, so a false positive loses time only |
<!-- /ANCHOR:risks -->

---


---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS

### Performance
- **NFR-P01**: The command finishes in under 200 ms on a `tasks.md` holding 1000 task rows.
- **NFR-P02**: The command prints at most 32 KB of JSON for those 1000 rows in 200 groups, so a group list never becomes a task dump. The cap was 4 KB until the build measured 24320 bytes for every group of the edge case below, which no layout fits under about 17 KB.

### Security
- **NFR-S01**: No credential, token or environment variable is read, and the command takes one path argument.
- **NFR-S02**: No claim path is resolved against the filesystem, so a `touched-files` entry naming a path outside the repository opens nothing.

### Reliability
- **NFR-R01**: A `tasks.md` with no `[P]` row exits 0 with `"groups":[]`.
- **NFR-R02**: A malformed `touched-files` annotation is listed in `unchecked` and never raises, so a bad row cannot stop a workflow step.
<!-- /ANCHOR:nfr -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: a `tasks.md` with no `[P]` row prints `{"groups":[],"unchecked":[]}` and exits 0.
- Maximum input: 1000 `[P]` rows in 200 groups prints every group, stays under the NFR-P02 size cap and finishes under the NFR-P01 limit.
- Failure path: a missing argument or an unreadable file prints `usage: parallel-task-overlap <tasks.md>` and exits 2.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 9/25 | Two new files and three small edits, no directory or schema change, about 200 lines in total |
| Risk | 6/25 | One workflow guard over a documented metadata field, no auth or data path, and the worst case sends two tasks in sequence |
| Research | 5/20 | The fan-out surface, the metadata contract and the considered alternative were read in four files |
| **Total** | **20/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- Does a `low` hint serialize its tasks? Decision: yes, because membership alone serializes and a hint that could switch the guard off would be a decision the rule is not allowed to make.
- Should the 5627 existing task files gain `touched-files`? Decision: no, that is a separate metadata pass, and this packet's command reports the gap in `unchecked` instead of filling it.
<!-- /ANCHOR:questions -->

---
