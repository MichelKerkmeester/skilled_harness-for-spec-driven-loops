---
title: "Goal: Phase 1: phase-map-status-drift"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "phase map status drift goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-speckit/spec-authoring-and-continuity/010-hapimatic-learnings/001-phase-map-status-drift"
    last_updated_at: "2026-12-17T07:40:00Z"
    last_updated_by: "markdown-agent"
    recent_action: "Authored the durable directive and recorded the census baseline"
    next_safe_action: "Execute the ordered tasks in tasks.md"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "markdown-agent-001-phase-map-status-drift"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Phase 1: phase-map-status-drift

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** A phase parent's status map never states a status its child contradicts, and no one repairs one by hand.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | The comparison is delegated to `runtime/cli/spec/sync-phase-map-status.ts` run with `--dry-run`. The rule parses no map table of its own, so the rule and the script cannot disagree about which rows differ. |
| D2 | A row is drift only when the map cell and the child's own `spec.md` Status classify to different buckets through `runtime/cli/lib/status-classifier.sh`. The script's `implementation-summary` route never promotes a child whose own `spec.md` is not complete. |
| D3 | Ship warn-only. `SPECKIT_PHASE_MAP_STATUS_ENFORCE` unset warns and never fails, `=true` makes `--strict` fail, `=false` silences to an advisory pass, and an unrecognized value keeps the configured state while naming itself. The default stays unset until the census backlog reaches zero. |
| D4 | `/speckit:complete` runs the sync in write mode on the parent, and only when the completed folder is a phase child whose parent `spec.md` carries a `PHASE DOCUMENTATION MAP` table. A leaf packet triggers no call. |
| D5 | The census precedes enforcement. No recorded count set means the switch is not enabled, whatever the code supports. |

<!-- /ANCHOR:directive -->

---


<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `ls .skilled/skills/system-spec-kit/runtime/cli/rules/check-phase-map-status-drift.sh` prints the path.
- [x] `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-speckit/spec-authoring-and-continuity/010-hapimatic-learnings/001-phase-map-status-drift --strict` prints a `RESULT: PASSED` line.
- [x] `npx vitest run --config .skilled/skills/system-spec-kit/vitest.config.ts --project cli tests/phase-map-status-drift.vitest.ts` prints `Test Files  1 passed (1)`.
- [x] On the drifted fixture the `PHASE_MAP_STATUS_DRIFT` entry reads `warn` with the switch unset and `error` with `SPECKIT_PHASE_MAP_STATUS_ENFORCE=true --strict`, and the clean fixture reads `pass` under both.
- [x] `rg -c 'PARENTS_BUCKET_DRIFT=[0-9]' specs/system-speckit/spec-authoring-and-continuity/010-hapimatic-learnings/001-phase-map-status-drift/goal.md` prints 4, one filtered and one unfiltered pair before the rule and the same pair after it.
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
| Planning docs | Done | `spec.md`, `plan.md`, `tasks.md`, `acceptance-criteria.md` and this file, all filled with no placeholder tokens |
| Planning validation | Done | `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh <packet> --strict` prints `RESULT: PASSED`, `Summary: Errors: 0  Warnings: 1`, and the one warning is the six value tokens still in the scaffolded `implementation-summary.md` that this planning pass leaves alone |
| Census before, real packets only | Done | `CLEAN_PARENTS_WITH_MAP=336`, `CLEAN_PARENTS_RAW_DRIFT=124`, `CLEAN_TOTAL_RAW_ROWS=534`, `CLEAN_PARENTS_BUCKET_DRIFT=111` |
| Census before, unfiltered | Done | `PARENTS_WITH_MAP=408`, `PARENTS_RAW_DRIFT=155`, `TOTAL_RAW_ROWS=645`, `PARENTS_BUCKET_DRIFT=126`, counting the windows under `review/`, `scratch/`, `containment/` and `z_archive/` that the filtered run excludes |
| Rule, registry row, dist entry, fixtures, suite, closeout | Done | T007 to T014 in `tasks.md`; `tests/phase-map-status-drift.vitest.ts` prints `Test Files  1 passed (1)`, `Tests  13 passed (13)` |
| Strict validation | Done | `validate.sh <packet> --strict` prints `RESULT: PASSED` (Errors 0, Warnings 1); recursive strict on the 010 parent passes all six folders |
| Code review | Done | DeepSeek Flash through cli-mistral-vibe with the review persona, `export.json` `exit_code` 0, `outcome` `finished`; verdict FAIL on one P1, fixed, plus four of six P2 fixed |
| Census after, real packets only | Done | `CLEAN_PARENTS_WITH_MAP=312`, `CLEAN_PARENTS_RAW_DRIFT=123`, `CLEAN_TOTAL_RAW_ROWS=527`, `CLEAN_PARENTS_BUCKET_DRIFT=89` |
| Census after, unfiltered | Done | `PARENTS_WITH_MAP=509`, `PARENTS_RAW_DRIFT=191`, `TOTAL_RAW_ROWS=846`, `PARENTS_BUCKET_DRIFT=134`, over every git-visible `spec.md` with the map heading; bucket drift is the rule's own `warn` verdict with the switch unset |

The census loop, run from the repository root, has this shape:

```text
source .skilled/skills/system-spec-kit/runtime/cli/lib/status-classifier.sh
for every spec.md under specs/ with a `## PHASE DOCUMENTATION MAP` table:
  node .skilled/skills/system-spec-kit/runtime/cli/dist/spec/sync-phase-map-status.js --dry-run <parent>
  for each `phaseMapChanges:` row:
    compare classify_status(<map cell>) with classify_status(<child spec.md Status row>)
    count the parent when any row differs
```

### Deviations and findings

| Item | Note |
|------|------|
| The parent `010-hapimatic-learnings/spec.md` map rows moved from `Pending` to `Draft` during planning | Another writer owns that file and this packet writes only its own folder. The dry-run quoted in `spec.md` is the later reading, and both readings show the sync offering a change the child's own `spec.md` does not support. |
| The raw sync over-reports on a scaffolded child | All five rows on this packet's parent come from a scaffolded `Completed` date in `implementation-summary.md` against a child whose `spec.md` says `Draft`. D2 discards that class. |
| 111 of 336 real phase parents carry bucket drift today | Enforcement by default would turn `--strict` red across a third of the tree. D3 holds it behind the switch, and the follow-up sweep owns the backlog. |
| `node runtime/cli/lib/dist-freshness.cjs check --package system-spec-kit/runtime/cli --entry sync-phase-map-status` exits 1 today | The message is `Unknown dist entry "sync-phase-map-status"`. T007 adds the scoped entry beside `is-phase-parent`; without it the copied guard would warn on every packet rather than guard anything. |
| The `--json` Verify commands in T015, T016 and T019 assumed one JSON document | On a fixture parent `validate.sh` recurses and prints one JSON line per folder, and other rules fail on the bare fixtures, so the run exits 2. The commands now read the first line, the parent's own entry, with `json.loads(sys.stdin.read().splitlines()[0])`; reading the whole stream also avoids the EPIPE a closed `readline` pipe raised. The verdicts are unchanged: `warn`, `error`, `pass`. |
| The before-census script was not saved, so the after-census uses a rebuilt script | The rebuilt loop follows the shape above, over the `spec.md` files `rg` sees with git ignores honoured. Its scope differs from the unsaved one (509 unfiltered parents against 408), and the tree grew between the runs, so the two count sets record the backlog at each point rather than a delta the rule caused. The rule writes nothing, so it cannot move these counts. |
| The code review ran through cli-mistral-vibe, not an Agent-tool worker | `speckit-implement.yaml` step 7 dispatches a review agent, and the operator's standing rule bars Agent-tool workers. The review ran as one DeepSeek Flash print-mode run with the `.vibe/agents/review.toml` persona inlined, over copies of the changed files in a scratch folder outside the checkout. |
| Review P1, fixed: a map the sync could not fully read passed as clean | A blank line inside the table, or a header without `Folder` and `Status` cells, left rows unread while the rule said the map agreed or was not applicable. The rule now warns `phase map could not be fully read` with each skipped-row sync line as an `unread:` detail, and keeps not applicable for a parent whose `spec.md` has no map heading. 57 of the 509 git-visible parents carry such a map today. |
| CHK-011 wording versus the P1 fix | The rule now holds one case-insensitive heading test, written in lower case, so the checklist's literal `rg` prints 0. The test reads no rows; it only separates "no map" from "a map the sync cannot read", so D1 still holds. |
| Review P2s fixed | The parent path now splits on its last ` :: `; the closeout command derives the parent with `dirname [SPEC_FOLDER]` instead of an undefined `[PARENT_FOLDER]`; the closeout wording says the sync rewrites every drifting row of the parent, and that the rule warns only on a bucket difference; the suite gained the unset-`STRICT_MODE` and broken-sync cases. |
| Review P2s declined | Asserting a change count from the sync's printer needs a sync output change outside this scope, and the fixture cases already fail if the format moves. Guarding the suite against an unbuilt `dist/` is the same setup every other dist-backed suite in this package assumes, and the stale-build branch already names `npm run build`. |
<!-- /ANCHOR:log -->
