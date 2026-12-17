---
title: "Tasks: Phase 1: phase-map-status-drift"
description: "Ordered work for the phase-map drift rule: Setup reads the sync module and runs the census, Implementation writes the rule and the closeout call, Verification proves both fixtures and the real tree."
trigger_phrases:
  - "phase map status drift tasks"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 1: phase-map-status-drift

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

Two shell variables shorten the commands below. `R` is `.skilled/skills/system-spec-kit/runtime/cli` and `F` is `.skilled/skills/system-spec-kit/runtime/cli/tests/fixtures/phase-map-status-drift`. Every `Verify:` line spells both out in full, so no line depends on an earlier export.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Run the whole-tree census over every phase parent that carries a `## PHASE DOCUMENTATION MAP` table and record the four counts before any code changes (`goal.md`). Verify: `rg -c 'CLEAN_PARENTS_WITH_MAP=[0-9]' specs/system-speckit/spec-authoring-and-continuity/010-hapimatic-learnings/001-phase-map-status-drift/goal.md` prints 1. Evidence: Before counts sit in `goal.md`; the rg now prints 2, because the after row added by T022 carries the same key.
- [x] T002 [P] Confirm the sync build answers a dry-run, so the rule has something to call (`R/dist/spec/sync-phase-map-status.js`). Verify: `node .skilled/skills/system-spec-kit/runtime/cli/dist/spec/sync-phase-map-status.js --dry-run specs/system-speckit/spec-authoring-and-continuity/009-command-only-spec-gate | head -1` prints `sync-phase-map-status (dry-run)`. Evidence: Printed `sync-phase-map-status (dry-run)`.
- [x] T003 [P] Read the stale-dist guard and the flag-only shape to copy, at the three warn sites (`R/rules/check-graph-metadata-child-drift.sh`). Verify: `rg -c 'RULE_STATUS="warn"' .skilled/skills/system-spec-kit/runtime/cli/rules/check-graph-metadata-child-drift.sh` prints 3. Evidence: Printed 3.
- [x] T004 [P] Confirm the bucket authority puts `Complete` and `Done` in one bucket, so the rule compares buckets rather than raw words (`R/lib/status-classifier.sh`). Verify: `bash -c 'source .skilled/skills/system-spec-kit/runtime/cli/lib/status-classifier.sh; classify_status Done; classify_status Complete'` prints `complete` twice. Evidence: Printed `complete` twice.
- [x] T005 [P] Confirm a rule receives strict mode through the wrapper, which is how `--strict` can escalate (`R/../lib/validation/orchestrator.ts`). Verify: `rg -n 'STRICT_MODE="\$5"' .skilled/skills/system-spec-kit/runtime/lib/validation/orchestrator.ts` prints one line holding `:140`. Evidence: Printed `140:STRICT_MODE="$5"`.
- [x] T006 [P] Record the registry size before the change (`R/lib/validator-registry.json`). Verify: `node -e "console.log(require('./.skilled/skills/system-spec-kit/runtime/cli/lib/validator-registry.json').length)"` prints `43`. Evidence: `git show HEAD:` of the registry has length 43; the working copy now has 44 after T009.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

### Guard and rule

- [x] T007 Add the scoped dist entry `sync-phase-map-status` beside the existing `is-phase-parent` entry, with `entrySourceCandidates` naming only `package.json`, `tsconfig.json`, `spec/sync-phase-map-status.ts` and `lib/esm-entry.ts` (`R/lib/dist-freshness.cjs`). Verify: `node .skilled/skills/system-spec-kit/runtime/cli/lib/dist-freshness.cjs check --package system-spec-kit/runtime/cli --entry sync-phase-map-status; echo $?` prints `0`. Evidence: Printed `@spec-kit/cli dist is fresh` and `0`.
- [x] T008 Create the rule: applicability, dist guard, dry-run parse, bucket filter, `RULE_STATUS` for warn, fail under strict, and the env switch (`R/rules/check-phase-map-status-drift.sh`). Verify: `bash -n .skilled/skills/system-spec-kit/runtime/cli/rules/check-phase-map-status-drift.sh` exits 0. Evidence: Exited 0; shellcheck reports only SC1091 info and the SC2034 notes every rule carries for its RULE_* outputs.
- [x] T009 Register `PHASE_MAP_STATUS_DRIFT` at severity `error`, category `authored_template`, so a `fail` becomes an error while a `warn` stays a warning (`R/lib/validator-registry.json`). Verify: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh --help | rg -c 'PHASE_MAP_STATUS_DRIFT'` prints 1. Evidence: Printed 1.

### Docs and closeout

- [x] T010 [P] Update both `43-rule registry` claims to the new count (`/.skilled/skills/system-spec-kit/README.md`). Verify: `rg -c '44-rule registry' .skilled/skills/system-spec-kit/README.md` prints 2. Evidence: Printed 2.
- [x] T011 [P] Add the write-mode call to `step_12_completion`, guarded to run only when the completed folder is a phase child whose parent carries the map table (`/.skilled/commands/speckit/assets/speckit-complete.yaml`). Verify: `rg -c 'sync-phase-map-status' .skilled/commands/speckit/assets/speckit-complete.yaml` prints 1. Evidence: Printed 1; the `parent_phase_map_sync` block names the phase-child condition, and the YAML still parses.
- [x] T012 [P] Name the parent sync in the workflow summary so the router states what the YAML does (`/.skilled/commands/speckit/complete.md`). Verify: `rg -c 'phase map' .skilled/commands/speckit/complete.md` prints 1. Evidence: Printed 1.

### Fixtures and suite

- [x] T013 Create two fixture parents with five `spec.md` files in total: `drifted-parent/` with `001-complete-stale/` (child complete, row `Pending`), and `clean-parent/` with `001-complete-current/` (row `Complete`) and `002-done-current/` (child `Done`, row `Complete`) (`F/`). Verify: `find .skilled/skills/system-spec-kit/runtime/cli/tests/fixtures/phase-map-status-drift -name spec.md | wc -l` prints 5. Evidence: Printed 5.
- [x] T014 Add the suite: drifted parent warns and never writes, clean parent passes, `Done` against `Complete` does not fire, strict escalates, the env switch silences, and a leaf folder is not applicable (`R/tests/phase-map-status-drift.vitest.ts`). Verify: `npx vitest run --config .skilled/skills/system-spec-kit/vitest.config.ts --project cli tests/phase-map-status-drift.vitest.ts` prints `Test Files  1 passed (1)`. Evidence: Printed `Test Files  1 passed (1)`, `Tests  13 passed (13)` after the review fixes added the unread-table, unset-strict and broken-sync cases.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T015 With the switch unset, run the rule on the drifted fixture and confirm the verdict is a warning that leaves the run passing (`R/rules/check-phase-map-status-drift.sh`). Verify: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh .skilled/skills/system-spec-kit/runtime/cli/tests/fixtures/phase-map-status-drift/drifted-parent --json | python3 -c "import json,sys; d=json.loads(sys.stdin.read().splitlines()[0]); print([e['status'] for e in d['entries'] if e['rule']=='PHASE_MAP_STATUS_DRIFT'][0])"` prints `warn`. Evidence: Printed `warn`.
- [x] T016 With `SPECKIT_PHASE_MAP_STATUS_ENFORCE=true` and `--strict`, confirm the same fixture reports an error (`R/rules/check-phase-map-status-drift.sh`). Verify: `SPECKIT_PHASE_MAP_STATUS_ENFORCE=true bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh .skilled/skills/system-spec-kit/runtime/cli/tests/fixtures/phase-map-status-drift/drifted-parent --strict --json | python3 -c "import json,sys; d=json.loads(sys.stdin.read().splitlines()[0]); print([e['status'] for e in d['entries'] if e['rule']=='PHASE_MAP_STATUS_DRIFT'][0])"` prints `error`. Evidence: Printed `error`.
- [x] T017 Set `SPECKIT_PHASE_MAP_STATUS_ENFORCE=false` and confirm the rule reports a pass whose message says ADVISORY, even under strict (`R/rules/check-phase-map-status-drift.sh`). Verify: `SPECKIT_PHASE_MAP_STATUS_ENFORCE=false bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh .skilled/skills/system-spec-kit/runtime/cli/tests/fixtures/phase-map-status-drift/drifted-parent --strict 2>&1 | rg -c 'ADVISORY'` prints 1. Evidence: Printed 1.
- [x] T018 Confirm an unrecognized switch value keeps enforcement on and names itself, rather than silently disabling the rule (`R/rules/check-phase-map-status-drift.sh`). Verify: `SPECKIT_PHASE_MAP_STATUS_ENFORCE=maybe bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh .skilled/skills/system-spec-kit/runtime/cli/tests/fixtures/phase-map-status-drift/drifted-parent --strict 2>&1 | rg -c 'maybe'` prints 1 or more. Evidence: Printed 1.
- [x] T019 Confirm the clean fixture passes under every setting, including its `Done` child against a `Complete` row (`F/clean-parent/`). Verify: `SPECKIT_PHASE_MAP_STATUS_ENFORCE=true bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh .skilled/skills/system-spec-kit/runtime/cli/tests/fixtures/phase-map-status-drift/clean-parent --strict --json | python3 -c "import json,sys; d=json.loads(sys.stdin.read().splitlines()[0]); print([e['status'] for e in d['entries'] if e['rule']=='PHASE_MAP_STATUS_DRIFT'][0])"` prints `pass`. Evidence: Printed `pass`.
- [x] T020 Confirm the rule writes nothing: take the fixture digest, run strict, take it again (`R/rules/check-phase-map-status-drift.sh`). Verify: `shasum -a 256 .skilled/skills/system-spec-kit/runtime/cli/tests/fixtures/phase-map-status-drift/drifted-parent/spec.md` prints the same digest before and after a `--strict` run. Evidence: Digest `13da5425…44482` before and after the strict run.
- [x] T021 Run the underlying dry-run on a real parent that was hand-fixed and confirm it now reports nothing to correct (`specs/system-speckit/spec-authoring-and-continuity/009-command-only-spec-gate/spec.md`). Verify: `node .skilled/skills/system-spec-kit/runtime/cli/dist/spec/sync-phase-map-status.js --dry-run specs/system-speckit/spec-authoring-and-continuity/009-command-only-spec-gate | rg -c '^phaseMapRowsCorrected: 0$'` prints 1. Evidence: Printed 1.
- [x] T022 Rerun the whole-tree census after the rule lands and record the after counts beside the before counts (`goal.md`). Verify: `rg -c 'PARENTS_BUCKET_DRIFT=[0-9]' specs/system-speckit/spec-authoring-and-continuity/010-hapimatic-learnings/001-phase-map-status-drift/goal.md` prints 4, the filtered and unfiltered pair before the rule and the same pair after it. Evidence: Printed 4.
- [x] T023 Run the two neighbouring suites to prove the registry count and the module contract still hold (`R/tests/`). Verify: `npx vitest run --config .skilled/skills/system-spec-kit/vitest.config.ts --project cli tests/validator-registry-doc-count.vitest.ts tests/sync-phase-map-status.vitest.ts` prints `Test Files  2 passed (2)`. Evidence: Printed `Test Files  3 passed (3)` with the new suite included, `Tests  24 passed (24)`.
- [x] T024 Validate this packet in strict mode (`spec.md`). Verify: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-speckit/spec-authoring-and-continuity/010-hapimatic-learnings/001-phase-map-status-drift --strict` prints a `RESULT: PASSED` line. Evidence: `RESULT: PASSED`, `Errors: 0  Warnings: 1` (DECISION_CARRIED_BY on five operator answers that no requirement carries).
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] The census ran twice, before and after, and both count sets are in `goal.md`
- [x] `npx vitest run --config .skilled/skills/system-spec-kit/vitest.config.ts --project cli tests/phase-map-status-drift.vitest.ts` printed `Test Files  1 passed (1)`
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Acceptance**: See `acceptance-criteria.md`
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

A `[B]` task blocks close even when every other task is `[x]`, and its reason is written in `goal.md` under Deviations and findings.
<!-- /ANCHOR:protocol -->

---

<!-- ANCHOR:pre-impl -->
## Pre-Implementation

- [x] CHK-001 [P0] Requirements documented in spec.md Evidence: spec.md REQ-001 to REQ-011.
- [x] CHK-002 [P0] Technical approach defined in plan.md Evidence: plan.md names the delegation, the bucket filter and the switch.
- [x] CHK-003 [P1] The census output is quoted in `goal.md` with its command, so the enforcement decision rests on a measured number Evidence: goal.md log quotes the loop shape and both count sets.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] `bash -n .skilled/skills/system-spec-kit/runtime/cli/rules/check-phase-map-status-drift.sh` exits 0 Evidence: Exit 0.
- [x] CHK-011 [P0] The rule parses no phase-map table itself: `rg -c 'PHASE DOCUMENTATION MAP' .skilled/skills/system-spec-kit/runtime/cli/rules/check-phase-map-status-drift.sh` prints 1 or fewer, and any hit is a comment Evidence: No row parsing: the only map-related read is a case-insensitive heading test that tells a parent with no map from one whose map the sync cannot read, added for the review's P1. The checklist's literal rg prints 0; the deviation is in goal.md.
- [x] CHK-012 [P1] The rule sets `RULE_DETAILS` with the child folder and both statuses for every row it reports Evidence: Each drift detail reads `<child>: phase map says '<cell>' (<bucket>) but its spec.md says '<status>' (<bucket>)`.
- [x] CHK-013 [P1] The rule carries a `shellcheck source=` line for each file it sources, matching `check-status-cross-doc-consistency.sh:15` Evidence: Lines 29 and 31.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] Drifted fixture: the `PHASE_MAP_STATUS_DRIFT` entry reads `warn` with the switch unset Evidence: T015 printed `warn`.
- [x] CHK-021 [P0] Drifted fixture with `SPECKIT_PHASE_MAP_STATUS_ENFORCE=true --strict`: the entry reads `error` Evidence: T016 printed `error`.
- [x] CHK-022 [P1] Clean fixture under `--strict` exits 0, and its `Done` child against a `Complete` row is not drift Evidence: T019 printed `pass`; the suite's `Done` case passes.
- [x] CHK-023 [P1] `SPECKIT_PHASE_MAP_STATUS_ENFORCE=false` reports an advisory pass; `=maybe` keeps enforcement and names the value Evidence: T017 printed 1 and T018 printed 1.
- [x] CHK-024 [P1] A leaf packet is not applicable: `validate.sh specs/system-speckit/spec-authoring-and-continuity/010-hapimatic-learnings/002-evidence-state-fingerprint` reports the rule as not applicable Evidence: The entry reads `pass` with `phase map status check not applicable; not a phase parent with a phase map`.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

- [x] CHK-FIX-001 [P0] Each actionable finding has a finding class: `instance-only`, `class-of-bug`, `cross-consumer`, `algorithmic`, `matrix/evidence`, or `test-isolation` Evidence: Review P1 (unread table reported clean) is `class-of-bug`: every sync warning that skips rows now maps to an unverified warning, not one instance.
- [x] CHK-FIX-002 [P0] Same-class producer inventory completed, or instance-only status proven by grep: `rg -n -uu 'PHASE DOCUMENTATION MAP' .skilled/skills/system-spec-kit/runtime --glob '!**/dist/**'` names only `spec/sync-phase-map-status.ts` and the `spec/create.sh:1962` comment Evidence: The inventory also names `spec/create.sh` (which writes the heading) and `utils/template-structure.js` (header schema). Neither compares a map cell with a child status, so the sync stays the one comparator.
- [x] CHK-FIX-003 [P0] Consumer inventory completed for `classify_status`: `rg -n -uu 'classify_status|extract_status_table_value' .skilled/skills/system-spec-kit/runtime/cli --glob '!**/dist/**'` names every reader, and none of them change Evidence: Eight files name the helpers; `git diff --stat` shows none of the existing readers changed.
- [x] CHK-FIX-004 [P0] The adversarial table exists in the suite: unknown status on either side, missing child `spec.md`, a map row with no folder, and a folder with no row Evidence: Suite case `skips unknown statuses, a child with no spec.md, a row with no folder and a folder with no row` passes.
- [x] CHK-FIX-005 [P1] Matrix axes and row count are listed before completion is claimed: folder kind, status pair, env switch, strict mode, dist state and child `spec.md` presence Evidence: Axes: folder kind (leaf, no map, unreadable map, parent), status pair (agree, Done/Complete, drift, unknown), switch (unset, true, false, maybe), strict (on, off, unset), dist (fresh, stale, broken), child spec.md (present, absent): 13 cases.
- [x] CHK-FIX-006 [P1] The hostile env variant ran: an unrecognized `SPECKIT_PHASE_MAP_STATUS_ENFORCE` value keeps enforcement and is reported Evidence: T018 and the suite's `maybe` case.
- [x] CHK-FIX-007 [P1] Evidence is pinned to a fix SHA or an explicit diff range, not a moving branch-relative range Evidence: Evidence is pinned to the diff against base `087a2cbcd33`, named in implementation-summary.md.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No hardcoded secrets: `rg -c 'SPECKIT_|token|secret' .skilled/skills/system-spec-kit/runtime/cli/rules/check-phase-map-status-drift.sh` prints only the documented switch names Evidence: Only `SPECKIT_PHASE_MAP_STATUS_ENFORCE` and `SPECKIT_FLAG_UNRECOGNIZED`.
- [x] CHK-031 [P0] The rule passes the folder to the sync as an argument and never builds a shell string from a file's contents Evidence: The folder reaches node as one quoted argument; no eval.
- [x] CHK-032 [P1] The rule writes no file: its only node call passes `--dry-run` Evidence: `rg -c -- '--dry-run'` on the rule prints 2, the call and the header comment.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec, plan and tasks name the same file paths and the same switch name Evidence: All three name `rules/check-phase-map-status-drift.sh` and `SPECKIT_PHASE_MAP_STATUS_ENFORCE`.
- [x] CHK-041 [P1] The rule's header comment names the guard, the flag, the census precondition and the `--strict` behaviour Evidence: Header lines 5 to 24.
- [x] CHK-042 [P2] `.skilled/skills/system-spec-kit/runtime/cli/spec/README.md` names the sync's new caller, if the row exists to extend Evidence: `runtime/cli/spec/README.md` sync row names both callers.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temp files in scratch/ only Evidence: Census and review scratch live in the session scratchpad, outside the checkout.
- [x] CHK-051 [P1] scratch/ cleaned before completion Evidence: The packet scratch/ holds no file from this build.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 12 | 12/12 |
| P1 Items | 14 | 14/14 |
| P2 Items | 1 | 1/1 |

**Verification Date**: 2026-12-17
<!-- /ANCHOR:summary -->

---
