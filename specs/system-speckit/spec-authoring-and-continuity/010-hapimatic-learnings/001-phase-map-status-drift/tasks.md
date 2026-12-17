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

- [ ] T001 Run the whole-tree census over every phase parent that carries a `## PHASE DOCUMENTATION MAP` table and record the four counts before any code changes (`goal.md`). Verify: `rg -c 'CLEAN_PARENTS_WITH_MAP=[0-9]' specs/system-speckit/spec-authoring-and-continuity/010-hapimatic-learnings/001-phase-map-status-drift/goal.md` prints 1.
- [ ] T002 [P] Confirm the sync build answers a dry-run, so the rule has something to call (`R/dist/spec/sync-phase-map-status.js`). Verify: `node .skilled/skills/system-spec-kit/runtime/cli/dist/spec/sync-phase-map-status.js --dry-run specs/system-speckit/spec-authoring-and-continuity/009-command-only-spec-gate | head -1` prints `sync-phase-map-status (dry-run)`.
- [ ] T003 [P] Read the stale-dist guard and the flag-only shape to copy, at the three warn sites (`R/rules/check-graph-metadata-child-drift.sh`). Verify: `rg -c 'RULE_STATUS="warn"' .skilled/skills/system-spec-kit/runtime/cli/rules/check-graph-metadata-child-drift.sh` prints 3.
- [ ] T004 [P] Confirm the bucket authority puts `Complete` and `Done` in one bucket, so the rule compares buckets rather than raw words (`R/lib/status-classifier.sh`). Verify: `bash -c 'source .skilled/skills/system-spec-kit/runtime/cli/lib/status-classifier.sh; classify_status Done; classify_status Complete'` prints `complete` twice.
- [ ] T005 [P] Confirm a rule receives strict mode through the wrapper, which is how `--strict` can escalate (`R/../lib/validation/orchestrator.ts`). Verify: `rg -n 'STRICT_MODE="\$5"' .skilled/skills/system-spec-kit/runtime/lib/validation/orchestrator.ts` prints one line holding `:140`.
- [ ] T006 [P] Record the registry size before the change (`R/lib/validator-registry.json`). Verify: `node -e "console.log(require('./.skilled/skills/system-spec-kit/runtime/cli/lib/validator-registry.json').length)"` prints `43`.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

### Guard and rule

- [ ] T007 Add the scoped dist entry `sync-phase-map-status` beside the existing `is-phase-parent` entry, with `entrySourceCandidates` naming only `package.json`, `tsconfig.json`, `spec/sync-phase-map-status.ts` and `lib/esm-entry.ts` (`R/lib/dist-freshness.cjs`). Verify: `node .skilled/skills/system-spec-kit/runtime/cli/lib/dist-freshness.cjs check --package system-spec-kit/runtime/cli --entry sync-phase-map-status; echo $?` prints `0`.
- [ ] T008 Create the rule: applicability, dist guard, dry-run parse, bucket filter, `RULE_STATUS` for warn, fail under strict, and the env switch (`R/rules/check-phase-map-status-drift.sh`). Verify: `bash -n .skilled/skills/system-spec-kit/runtime/cli/rules/check-phase-map-status-drift.sh` exits 0.
- [ ] T009 Register `PHASE_MAP_STATUS_DRIFT` at severity `error`, category `authored_template`, so a `fail` becomes an error while a `warn` stays a warning (`R/lib/validator-registry.json`). Verify: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh --help | rg -c 'PHASE_MAP_STATUS_DRIFT'` prints 1.

### Docs and closeout

- [ ] T010 [P] Update both `43-rule registry` claims to the new count (`/.skilled/skills/system-spec-kit/README.md`). Verify: `rg -c '44-rule registry' .skilled/skills/system-spec-kit/README.md` prints 2.
- [ ] T011 [P] Add the write-mode call to `step_12_completion`, guarded to run only when the completed folder is a phase child whose parent carries the map table (`/.skilled/commands/speckit/assets/speckit-complete.yaml`). Verify: `rg -c 'sync-phase-map-status' .skilled/commands/speckit/assets/speckit-complete.yaml` prints 1.
- [ ] T012 [P] Name the parent sync in the workflow summary so the router states what the YAML does (`/.skilled/commands/speckit/complete.md`). Verify: `rg -c 'phase map' .skilled/commands/speckit/complete.md` prints 1.

### Fixtures and suite

- [ ] T013 Create two fixture parents with five `spec.md` files in total: `drifted-parent/` with `001-complete-stale/` (child complete, row `Pending`), and `clean-parent/` with `001-complete-current/` (row `Complete`) and `002-done-current/` (child `Done`, row `Complete`) (`F/`). Verify: `find .skilled/skills/system-spec-kit/runtime/cli/tests/fixtures/phase-map-status-drift -name spec.md | wc -l` prints 5.
- [ ] T014 Add the suite: drifted parent warns and never writes, clean parent passes, `Done` against `Complete` does not fire, strict escalates, the env switch silences, and a leaf folder is not applicable (`R/tests/phase-map-status-drift.vitest.ts`). Verify: `npx vitest run --config .skilled/skills/system-spec-kit/vitest.config.ts --project cli tests/phase-map-status-drift.vitest.ts` prints `Test Files  1 passed (1)`.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [ ] T015 With the switch unset, run the rule on the drifted fixture and confirm the verdict is a warning that leaves the run passing (`R/rules/check-phase-map-status-drift.sh`). Verify: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh .skilled/skills/system-spec-kit/runtime/cli/tests/fixtures/phase-map-status-drift/drifted-parent --json | python3 -c "import json,sys; d=json.load(sys.stdin); print([e['status'] for e in d['entries'] if e['rule']=='PHASE_MAP_STATUS_DRIFT'][0])"` prints `warn`.
- [ ] T016 With `SPECKIT_PHASE_MAP_STATUS_ENFORCE=true` and `--strict`, confirm the same fixture reports an error (`R/rules/check-phase-map-status-drift.sh`). Verify: `SPECKIT_PHASE_MAP_STATUS_ENFORCE=true bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh .skilled/skills/system-spec-kit/runtime/cli/tests/fixtures/phase-map-status-drift/drifted-parent --strict --json | python3 -c "import json,sys; d=json.load(sys.stdin); print([e['status'] for e in d['entries'] if e['rule']=='PHASE_MAP_STATUS_DRIFT'][0])"` prints `error`.
- [ ] T017 Set `SPECKIT_PHASE_MAP_STATUS_ENFORCE=false` and confirm the rule reports a pass whose message says ADVISORY, even under strict (`R/rules/check-phase-map-status-drift.sh`). Verify: `SPECKIT_PHASE_MAP_STATUS_ENFORCE=false bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh .skilled/skills/system-spec-kit/runtime/cli/tests/fixtures/phase-map-status-drift/drifted-parent --strict 2>&1 | rg -c 'ADVISORY'` prints 1.
- [ ] T018 Confirm an unrecognized switch value keeps enforcement on and names itself, rather than silently disabling the rule (`R/rules/check-phase-map-status-drift.sh`). Verify: `SPECKIT_PHASE_MAP_STATUS_ENFORCE=maybe bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh .skilled/skills/system-spec-kit/runtime/cli/tests/fixtures/phase-map-status-drift/drifted-parent --strict 2>&1 | rg -c 'maybe'` prints 1 or more.
- [ ] T019 Confirm the clean fixture passes under every setting, including its `Done` child against a `Complete` row (`F/clean-parent/`). Verify: `SPECKIT_PHASE_MAP_STATUS_ENFORCE=true bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh .skilled/skills/system-spec-kit/runtime/cli/tests/fixtures/phase-map-status-drift/clean-parent --strict --json | python3 -c "import json,sys; d=json.load(sys.stdin); print([e['status'] for e in d['entries'] if e['rule']=='PHASE_MAP_STATUS_DRIFT'][0])"` prints `pass`.
- [ ] T020 Confirm the rule writes nothing: take the fixture digest, run strict, take it again (`R/rules/check-phase-map-status-drift.sh`). Verify: `shasum -a 256 .skilled/skills/system-spec-kit/runtime/cli/tests/fixtures/phase-map-status-drift/drifted-parent/spec.md` prints the same digest before and after a `--strict` run.
- [ ] T021 Run the underlying dry-run on a real parent that was hand-fixed and confirm it now reports nothing to correct (`specs/system-speckit/spec-authoring-and-continuity/009-command-only-spec-gate/spec.md`). Verify: `node .skilled/skills/system-spec-kit/runtime/cli/dist/spec/sync-phase-map-status.js --dry-run specs/system-speckit/spec-authoring-and-continuity/009-command-only-spec-gate | rg -c '^phaseMapRowsCorrected: 0$'` prints 1.
- [ ] T022 Rerun the whole-tree census after the rule lands and record the after counts beside the before counts (`goal.md`). Verify: `rg -c 'PARENTS_BUCKET_DRIFT=[0-9]' specs/system-speckit/spec-authoring-and-continuity/010-hapimatic-learnings/001-phase-map-status-drift/goal.md` prints 4, the filtered and unfiltered pair before the rule and the same pair after it.
- [ ] T023 Run the two neighbouring suites to prove the registry count and the module contract still hold (`R/tests/`). Verify: `npx vitest run --config .skilled/skills/system-spec-kit/vitest.config.ts --project cli tests/validator-registry-doc-count.vitest.ts tests/sync-phase-map-status.vitest.ts` prints `Test Files  2 passed (2)`.
- [ ] T024 Validate this packet in strict mode (`spec.md`). Verify: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-speckit/spec-authoring-and-continuity/010-hapimatic-learnings/001-phase-map-status-drift --strict` prints a `RESULT: PASSED` line.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] The census ran twice, before and after, and both count sets are in `goal.md`
- [ ] `npx vitest run --config .skilled/skills/system-spec-kit/vitest.config.ts --project cli tests/phase-map-status-drift.vitest.ts` printed `Test Files  1 passed (1)`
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

- [ ] CHK-001 [P0] Requirements documented in spec.md
- [ ] CHK-002 [P0] Technical approach defined in plan.md
- [ ] CHK-003 [P1] The census output is quoted in `goal.md` with its command, so the enforcement decision rests on a measured number
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [ ] CHK-010 [P0] `bash -n .skilled/skills/system-spec-kit/runtime/cli/rules/check-phase-map-status-drift.sh` exits 0
- [ ] CHK-011 [P0] The rule parses no phase-map table itself: `rg -c 'PHASE DOCUMENTATION MAP' .skilled/skills/system-spec-kit/runtime/cli/rules/check-phase-map-status-drift.sh` prints 1 or fewer, and any hit is a comment
- [ ] CHK-012 [P1] The rule sets `RULE_DETAILS` with the child folder and both statuses for every row it reports
- [ ] CHK-013 [P1] The rule carries a `shellcheck source=` line for each file it sources, matching `check-status-cross-doc-consistency.sh:15`
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [ ] CHK-020 [P0] Drifted fixture: the `PHASE_MAP_STATUS_DRIFT` entry reads `warn` with the switch unset
- [ ] CHK-021 [P0] Drifted fixture with `SPECKIT_PHASE_MAP_STATUS_ENFORCE=true --strict`: the entry reads `error`
- [ ] CHK-022 [P1] Clean fixture under `--strict` exits 0, and its `Done` child against a `Complete` row is not drift
- [ ] CHK-023 [P1] `SPECKIT_PHASE_MAP_STATUS_ENFORCE=false` reports an advisory pass; `=maybe` keeps enforcement and names the value
- [ ] CHK-024 [P1] A leaf packet is not applicable: `validate.sh specs/system-speckit/spec-authoring-and-continuity/010-hapimatic-learnings/002-evidence-state-fingerprint` reports the rule as not applicable
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

- [ ] CHK-FIX-001 [P0] Each actionable finding has a finding class: `instance-only`, `class-of-bug`, `cross-consumer`, `algorithmic`, `matrix/evidence`, or `test-isolation`
- [ ] CHK-FIX-002 [P0] Same-class producer inventory completed, or instance-only status proven by grep: `rg -n -uu 'PHASE DOCUMENTATION MAP' .skilled/skills/system-spec-kit/runtime --glob '!**/dist/**'` names only `spec/sync-phase-map-status.ts` and the `spec/create.sh:1962` comment
- [ ] CHK-FIX-003 [P0] Consumer inventory completed for `classify_status`: `rg -n -uu 'classify_status|extract_status_table_value' .skilled/skills/system-spec-kit/runtime/cli --glob '!**/dist/**'` names every reader, and none of them change
- [ ] CHK-FIX-004 [P0] The adversarial table exists in the suite: unknown status on either side, missing child `spec.md`, a map row with no folder, and a folder with no row
- [ ] CHK-FIX-005 [P1] Matrix axes and row count are listed before completion is claimed: folder kind, status pair, env switch, strict mode, dist state and child `spec.md` presence
- [ ] CHK-FIX-006 [P1] The hostile env variant ran: an unrecognized `SPECKIT_PHASE_MAP_STATUS_ENFORCE` value keeps enforcement and is reported
- [ ] CHK-FIX-007 [P1] Evidence is pinned to a fix SHA or an explicit diff range, not a moving branch-relative range
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [ ] CHK-030 [P0] No hardcoded secrets: `rg -c 'SPECKIT_|token|secret' .skilled/skills/system-spec-kit/runtime/cli/rules/check-phase-map-status-drift.sh` prints only the documented switch names
- [ ] CHK-031 [P0] The rule passes the folder to the sync as an argument and never builds a shell string from a file's contents
- [ ] CHK-032 [P1] The rule writes no file: its only node call passes `--dry-run`
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [ ] CHK-040 [P1] Spec, plan and tasks name the same file paths and the same switch name
- [ ] CHK-041 [P1] The rule's header comment names the guard, the flag, the census precondition and the `--strict` behaviour
- [ ] CHK-042 [P2] `.skilled/skills/system-spec-kit/runtime/cli/spec/README.md` names the sync's new caller, if the row exists to extend
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [ ] CHK-050 [P1] Temp files in scratch/ only
- [ ] CHK-051 [P1] scratch/ cleaned before completion
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 12 | 0/12 |
| P1 Items | 14 | 0/14 |
| P2 Items | 1 | 0/1 |

**Verification Date**: 2026-12-17
<!-- /ANCHOR:summary -->

---
