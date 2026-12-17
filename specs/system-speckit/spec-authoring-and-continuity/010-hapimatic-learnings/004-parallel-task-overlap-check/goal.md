---
title: "Goal: Phase 4: parallel-task-overlap-check"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "parallel task overlap check goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-speckit/spec-authoring-and-continuity/010-hapimatic-learnings/004-parallel-task-overlap-check"
    last_updated_at: "2026-12-17T06:18:21Z"
    last_updated_by: "spec-doc"
    recent_action: "Authored the durable directive and its completion criteria"
    next_safe_action: "Execute against the completion criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-004-parallel-task-overlap-check"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 4: parallel-task-overlap-check

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Stop `/speckit:implement` handing one file to two parallel agents by serializing the `[P]` tasks that claim it.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | The rule is one pure file at `.skilled/skills/system-spec-kit/runtime/cli/spec/parallel-task-overlap.mjs` exporting `parseParallelTasks()` and `findOverlapGroups()`, plus a command over the same file that prints JSON groups. No new package and no TypeScript build step. |
| D2 | Severity is `high` for an identical claim, `medium` for a glob that covers another task's literal path and `low` for two globs whose literal prefixes nest. The hint ranks attention and never gates. |
| D3 | Group membership alone serializes: the tasks of a group run one after another in ascending id order, so a `low` hint serializes its group too. |
| D4 | `.skilled/skills/system-deep-loop/runtime/lib/write-set-conflict-graph/` stays unwired. Its README at `:36` records that no sibling domain imports it, and it models the resources a shipped deep-loop mode declares, not the files a task row expects to touch. |
| D5 | A `[P]` task with no `touched-files` list is named in `unchecked` and counted in the dispatch note. The packet does not backfill metadata into existing task files. |
| D6 | The guard lives inside `workflow.step_6_development.pre_phase_parallel_check` before `on_parallel_dispatch`, not in `validate.sh`, because the fan-out decision belongs to the implement workflow. |

<!-- /ANCHOR:directive -->

---


<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `cd .skilled/skills/system-spec-kit/runtime && npx vitest run tests/parallel-task-overlap.vitest.ts` exits 0.
- [x] `python3 -c "import yaml;d=yaml.safe_load(open('.skilled/commands/speckit/assets/speckit-implement.yaml'));print('overlap_guard' in d['workflow']['step_6_development']['pre_phase_parallel_check'])"` prints `True`.
- [x] `rg -n 'write-set-conflict-graph' .skilled/commands/speckit .skilled/skills/system-spec-kit/runtime/cli --glob '!**/node_modules/**' --glob '!**/*.json'` prints no line.
- [x] `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-speckit/spec-authoring-and-continuity/010-hapimatic-learnings/004-parallel-task-overlap-check --strict --quiet` prints `RESULT: PASSED`.
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:log -->
## 4. LOG

Everything below is VOLATILE. It is not part of the directive, it is not copied
into the objective, and it is expected to grow. Progress, evidence, deviations
and findings belong here.

### Progress

| Item | State | Evidence |
|------|-------|----------|
| Planning docs authored | Done | `spec.md`, `plan.md`, `tasks.md`, `acceptance-criteria.md` and this file carry no unfilled value token |
| Fan-out surface read | Done | `.skilled/commands/speckit/assets/speckit-implement.yaml:479` and `:486`, with no `overlap` match in that file |
| Metadata contract read | Done | `.skilled/commands/speckit/plan.md:80` names `touched-files` and `:85` shows its inline form |
| Considered alternative read | Done | `.skilled/skills/system-deep-loop/runtime/lib/write-set-conflict-graph/README.md:36` records no sibling importer |
| Rule, command, test and guard | Done | `tests/parallel-task-overlap.vitest.ts` 17 passed, the guard parses back as `True`, the review returned `VERDICT: PASS` |

### Deviations and findings

| Item | Note |
|------|------|
| Unwired check excludes `*.json` | Generated path indexes list every file in the repository and held `write-set-conflict-graph` before this change, so criterion 3 now passes `--glob '!**/*.json'` |
| NFR-P02 raised to 32 KB | 200 groups printed 24320 bytes, which no layout fits under the old 4 KB cap, and the operator chose to raise the cap over truncating |
| The guard reports `unchecked` as well as groups | Only 9 of the 5627 `tasks.md` files under `specs/` carry `touched-files`, so a groups-only answer would have read as a clean pass |
| Severity names consequence, not confidence | `high` means two tasks name one file, `medium` that a pattern covers a named path, `low` that two patterns share a prefix and may collide |
<!-- /ANCHOR:log -->
