---
title: "Implementation Summary: Phase 4: parallel-task-overlap-check"
description: "/speckit:implement now runs the parallel tasks that claim one file one at a time, through a pure overlap rule over the touched-files lists of a tasks.md."
trigger_phrases:
  - "parallel task overlap check implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-speckit/spec-authoring-and-continuity/010-hapimatic-learnings/004-parallel-task-overlap-check"
    last_updated_at: "2026-12-17T11:43:50Z"
    last_updated_by: "generate-context"
    recent_action: "Built and verified the overlap rule, truth table and implement guard; strict validate passed"
    next_safe_action: "Commit phase 004, then ask the operator before pushing"
    packet_purpose: "Purpose: Serializing the `[P]` tasks that claim the same file, so a parallel fan-out can never hand one file to two agents at once."
    blockers: []
    key_files:
      - ".skilled/skills/system-spec-kit/runtime/cli/spec/parallel-task-overlap.mjs"
      - ".skilled/skills/system-spec-kit/runtime/tests/parallel-task-overlap.vitest.ts"
      - ".skilled/commands/speckit/assets/speckit-implement.yaml"
      - ".skilled/commands/speckit/implement.md"
      - ".skilled/skills/system-spec-kit/runtime/cli/spec/README.md"
    session_dedup:
      fingerprint: "sha256:083e9b9fec81b4425f9622bc6a70b3c730ff98bd9068fc23cf9901ce1aa0eb0b"
      session_id: "scaffold-004-parallel-task-overlap-check"
      parent_session_id: null
    session_ref:
      runtime: "claude"
      sessionId: "79722012-7a54-40fa-b982-ac54bccbe5f1"
      workspace: "/Users/michelkerkmeester/MEGA/Development/Skilled"
      savedAt: "2026-12-17T11:43:50Z"
      locatorKind: "transcript_path"
      version: 1
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.4 -->
# Implementation Summary: Phase 4: parallel-task-overlap-check

<!-- SPECKIT_LEVEL: 2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 004-parallel-task-overlap-check |
| **Completed** | 2026-12-17 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

`/speckit:implement` no longer hands one file to two parallel agents. Before it fans `[P]` tasks out, it runs a small command over `tasks.md`, and every task that shares a claimed file with another runs on its own, in ascending id order.

### Phase 4: parallel-task-overlap-check

The command reads the `touched-files` list of the `agent | deps | touched-files` comment that sits on a `[P]` task row or on the line above it. It prints one JSON line with `groups` and `unchecked`. A group names a path that two or more tasks claim, the task ids in ascending order, the match kinds and a severity: `high` when two tasks name one file, `medium` when a glob covers another task's literal path and `low` when two globs share a literal prefix. The severity only ranks what to read first, because membership alone serializes. A `[P]` task with no readable list lands in `unchecked`, so a packet without the metadata reads as unchecked and never as clean.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/skills/system-spec-kit/runtime/cli/spec/parallel-task-overlap.mjs` | Created | `parseParallelTasks()`, `findOverlapGroups()` and the JSON command over them |
| `.skilled/skills/system-spec-kit/runtime/tests/parallel-task-overlap.vitest.ts` | Created | Truth table for the three severities and the no-overlap row, plus parser and command rows |
| `.skilled/commands/speckit/assets/speckit-implement.yaml` | Modified | `overlap_guard` inside `step_6_development.pre_phase_parallel_check`, and `overlap_record` on `on_parallel_dispatch` |
| `.skilled/commands/speckit/implement.md` | Modified | One sentence in section 6 naming the overlap guard |
| `.skilled/skills/system-spec-kit/runtime/cli/spec/README.md` | Modified | A directory-tree line and a KEY FILES row for the script |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The rule came first and was smoke-tested on an empty file, this packet's own `tasks.md` and a hand-made file holding every match kind. The truth table followed, then the YAML guard and the two doc edits. A read-only review through cli-mistral-vibe on `deepseek-flash` returned `VERDICT: PASS` with one P2 finding: a `touched-files` comment that followed another comment on the same row was missed. That finding was reproduced, fixed and covered by a new test row, so the file now holds 17 tests. The first review run died with an infrastructure failure, because the session scratchpad was emptied mid-run. The rerun kept its files under `$TMPDIR`.

**Deviations from plan.**
- The parser also reads the comment on the line above a task row. Every annotated `tasks.md` in the corpus places it there, and `plan.md:85` shows only the inline form.
- The README gained a directory-tree line as well as the KEY FILES row, because the tree lists every script in the folder. T010 and CHK-041 now expect a count of 2.
- The check that `write-set-conflict-graph` stays unwired now excludes `*.json`. Generated path indexes such as `corpus-manifest.json` and `trigger-index.json` list every file in the repository and held the name before this change. T014, SC-003, the plan row and goal criterion 3 carry the amended command.
- The test fixtures use task ids from T101 up, so the CHK-013 comment-hygiene grep for `T0NN` stays clean.

**Skill updates.** None. **Browser testing.** Not applicable, since no page changed.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Every task named in any group runs alone, not just the tasks inside one group | A task in two groups would otherwise run beside a task of its other group, and one sequential lane is the simplest order that can never collide |
| `touched-files: []` counts as checked with no claim | The planner said the task writes nothing, which differs from saying nothing at all |
| `node:fs` loads inside the command through a dynamic import | Importing the module for the two pure functions then touches no filesystem code |
| A missing or unreadable `tasks.md` stops the fan-out | Exit 2 means the guard could not compare anything, so running in sequence is the safe answer |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| `npx vitest run tests/parallel-task-overlap.vitest.ts` | PASS: `Test Files 1 passed`, `Tests 17 passed` |
| Guard read back through a YAML parse | PASS: `True`, and the key list holds `command` and `on_groups` |
| Command on `/dev/null`, on this packet's `tasks.md`, with no argument | PASS: `{"groups":[],"unchecked":[]}` exit 0, `"groups":[]` exit 0, the usage line and `exit=2` |
| 1000 `[P]` rows in 200 groups | NFR-P01 PASS in 0.04 to 0.05 s with Node startup. NFR-P02 FAIL: 24320 bytes against a 4 KB cap |
| Full `system-spec-kit/runtime` suite (`npm test`) | 1 failed, 1317 passed, 11 skipped. The failure is `env-reference-drift`, which flags `SPECKIT_EVIDENCE_STATE_FINGERPRINT` from the earlier phase. This diff adds no `SPECKIT_` token |
| cli-mistral-vibe review | `VERDICT: PASS`, one P2 fixed and covered |
| Acceptance criteria ([acceptance-criteria.md](./acceptance-criteria.md)) | 10 criteria, 10 Met, none waived or superseded. Every tasks.md P0 and P1 item is `[x]` |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **Most packets carry no claims.** Only 9 of the 5627 `tasks.md` files under `specs/` hold `touched-files`, so on today's packets the guard mostly reports `unchecked`. Tasks with no list stay parallel. Backfilling the metadata is a separate pass.
2. **NFR-P02 cannot hold as written.** A group needs about 85 bytes, so the 200 groups of the spec's own edge case need about 17 KB against a 4 KB cap. The command prints every group, as the edge case asks. Raising the cap or dropping the edge case is the operator's call.
3. **Glob matching is lexical.** `low` fires whenever two literal prefixes nest, even where the patterns could never match one file, such as `docs/*.md` and `docs/*.txt`. The cost is speed, never correctness.
<!-- /ANCHOR:limitations -->

---
