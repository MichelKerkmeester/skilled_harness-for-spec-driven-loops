---
title: "Tasks: Phase 3: cli-fanout-output-audit"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "cli fanout output audit tasks"
  - "fanout record admission tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 3: cli-fanout-output-audit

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

Two paths this list uses: `S` is `.skilled/skills/system-deep-loop/runtime/scripts` and `P` is `specs/system-speckit/spec-authoring-and-continuity/010-hapimatic-learnings/003-cli-fanout-output-audit`. Every `Verify` command below is written in full and runs from the repository root unless it names the runtime directory.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 [P] Confirm neither read-path script references a ledger schema (`S/fanout-run.cjs`, `S/fanout-merge.cjs`). Verify: `rg -c --include-zero 'ledger-schema' .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs .skilled/skills/system-deep-loop/runtime/scripts/fanout-merge.cjs` prints `:0` for both paths. Evidence: printed `:0` for both before the change. It now prints `fanout-run.cjs:2` by design, because `loadLedgerSchemas` imports both schemas.
- [x] T002 [P] Confirm the read path holds no record-identity comparison (`S/fanout-run.cjs`). Verify: `rg -n 'record\.sessionId|record\.session_id|payload\.run_id' .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs | wc -l` prints 0. Evidence: printed 0.
- [x] T003 [P] Confirm the dispatch module compares the identity it records (`lib/deep-loop/fanout-effect-dispatch.ts`). Verify: `rg -n 'run_id !== sessionId' .skilled/skills/system-deep-loop/runtime/lib/deep-loop/fanout-effect-dispatch.ts` prints one match at line 247. Evidence: `247:    if (payload.run_id !== sessionId ...`.
- [x] T004 [P] Confirm the append gateway validates on write (`lib/mode-append-gateway/append-mode-event.ts`). Verify: `rg -n 'Provenance: refuse' .skilled/skills/system-deep-loop/runtime/lib/mode-append-gateway/append-mode-event.ts` prints one match at line 493. Evidence: printed `493: * 3b. Provenance: refuse ...`.
- [x] T005 [P] Confirm the minted session id reaches the lane worker (`S/fanout-run.cjs`). Verify: `rg -n 'fanout-\$\{lineage.label\}-\$\{runId\}|buildLineageDispatch\(' .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs` prints four matches, the first at line 5439. Evidence: matches at 5439, 5555, 5742 and 6007. The audit cited 5195, before commit `946feae2e12` moved the runner.
- [x] T006 [P] Confirm the iteration-completed rule declares no session field (`lib/deep-research-ledger-schema/deep-research-ledger-schema.ts`). Verify: `sed -n '326,333p' .skilled/skills/system-deep-loop/runtime/lib/deep-research-ledger-schema/deep-research-ledger-schema.ts | rg -c 'sessionId' || echo 0` prints 0. Evidence: printed 0.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T007 Write the eleven acceptance-point rows into the plan, each with a `file:line`, a verdict and the failure it admits (`P/plan.md`). Verify: `rg -c '^\| A[0-9]+ \|' specs/system-speckit/spec-authoring-and-continuity/010-hapimatic-learnings/003-cli-fanout-output-audit/plan.md` prints 11. Evidence: printed 11.
- [x] T008 Add `admitLineageRecords` with the event-key lookup and field-rule check, called before the acceptance row is written (`S/fanout-run.cjs`). Verify: `rg -c 'admitLineageRecords' .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs` prints 2 or more. Evidence: printed 3.
- [x] T009 Bind each admitted row to the dispatched session and add `countIterationFrames` beside `countLineageLedgerFrames` (`S/fanout-run.cjs`). Verify: `rg -c 'countIterationFrames' .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs` prints 2 or more, and `rg -c 'countLineageLedgerFrames' .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs` prints 2. Evidence: printed 3 and 2. The task first expected 3 for the old counter, but the change left its definition and its one caller unchanged.
- [x] T010 Fail the lane with `record_admission_failed` before its acceptance row is written, carrying the event name and the field (`S/fanout-run.cjs`). Verify: `rg -c 'record_admission_failed' .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs` prints 2 or more. Evidence: printed 2.
- [x] T011 Remove the merge trust default so a lineage absent from the runner summary is named, not trusted (`S/fanout-merge.cjs`). Verify: `rg -n ": 'succeeded'" .skilled/skills/system-deep-loop/runtime/scripts/fanout-merge.cjs` prints no match and exits 1. Evidence: no match, exit 1.
- [x] T012 Reject a finding row that fails admission instead of synthesizing an id for it (`S/fanout-merge.cjs`). Verify: `rg -c 'delta-finding-' .skilled/skills/system-deep-loop/runtime/scripts/fanout-merge.cjs` prints 0 after the change, from 1 today. Evidence: printed 0.
- [x] T013 Add one case per rejection class: schema field, foreign session id, missing frame, unknown lineage at merge (`tests/unit/fanout-record-admission.vitest.ts`). Verify: `cd .skilled/skills/system-deep-loop/runtime && npm test -- tests/unit/fanout-record-admission.vitest.ts` exits 0 and prints `Test Files  1 passed`. Evidence: `Test Files  1 passed (1)`, `Tests  6 passed (6)`.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T014 Dry-run admission over one existing packet's `lineages/` state logs and record the rejection count (`P/scratch/admission-dry-run.cjs`). Verify: `find specs -type d -name lineages | xargs node specs/system-speckit/spec-authoring-and-continuity/010-hapimatic-learnings/003-cli-fanout-output-audit/scratch/admission-dry-run.cjs` prints one line starting `rejections=` and exits 0. Evidence: `rejections=632 lanes=1087 field_rules=0 foreign_session=197 missing_frame=435 skipped=162 unparseable=3`, recorded in `goal.md`. The script ran over every `lineages/` dir rather than one, and was deleted afterwards per CHK-051.
- [x] T015 Run the three fan-out suites the change touches (`tests/unit/fanout-run.vitest.ts`, `tests/unit/fanout-merge.vitest.ts`, `tests/unit/fanout-merge-lineage-trust.vitest.ts`). Verify: `cd .skilled/skills/system-deep-loop/runtime && npm test -- tests/unit/fanout-run.vitest.ts tests/unit/fanout-merge.vitest.ts tests/unit/fanout-merge-lineage-trust.vitest.ts` exits 0 and prints `Test Files  3 passed`. Evidence: `Test Files  3 passed (3)`, `Tests  382 passed (382)`, the same as the 382 baseline. The full runtime suite also passed: 250 files, 4,534 tests, 0 failed, after five fixture files were brought onto the new contract.
- [x] T016 Record the rejection count and the audit verdicts in the packet, then re-validate it (`P/plan.md`, `P/goal.md`). Verify: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-speckit/spec-authoring-and-continuity/010-hapimatic-learnings/003-cli-fanout-output-audit --strict` prints `RESULT: PASSED`. Evidence: the count and the verdicts are in `goal.md` and `plan.md`, and strict validation printed `RESULT: PASSED`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed
- [x] `plan.md` holds 11 acceptance-point rows and its row count command prints 11
- [x] The rejection count from T014 is recorded in `goal.md`, and a zero count carries its explanation
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`, which owns the acceptance-point inventory and the four edits
- **Acceptance Criteria**: See `acceptance-criteria.md`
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

- [x] CHK-001 [P0] The inventory holds 11 rows: `rg -c '^\| A[0-9]+ \|' specs/system-speckit/spec-authoring-and-continuity/010-hapimatic-learnings/003-cli-fanout-output-audit/plan.md` prints 11. Evidence: printed 11
- [x] CHK-002 [P0] A cited line opens to the symbol its row names: `sed -n '2093p' .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs` prints `function retainIterationRecords(records) {`. Evidence: printed that line
- [x] CHK-003 [P1] Both schema modules are present: `ls .skilled/skills/system-deep-loop/runtime/lib/deep-research-ledger-schema/index.ts .skilled/skills/system-deep-loop/runtime/lib/deep-review-ledger-schema/index.ts` exits 0. Evidence: exit 0
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] `node --check .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs` exits 0. Evidence: exit 0
- [x] CHK-011 [P0] `node --check .skilled/skills/system-deep-loop/runtime/scripts/fanout-merge.cjs` exits 0. Evidence: exit 0
- [x] CHK-012 [P1] `cd .skilled/skills/system-deep-loop/runtime && npm run typecheck` exits 0. Evidence: exit 0
- [x] CHK-013 [P1] No new dependency is added: `rg -c '"dependencies"' .skilled/skills/system-deep-loop/runtime/package.json` prints 1. Evidence: printed 1, and `package.json` is not in the diff
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] The admission test covers four rejection classes and exits 0: `cd .skilled/skills/system-deep-loop/runtime && npm test -- tests/unit/fanout-record-admission.vitest.ts` prints `Test Files  1 passed`. Evidence: 1 file, 6 tests passed
- [x] CHK-021 [P0] The three fan-out suites pass: `cd .skilled/skills/system-deep-loop/runtime && npm test -- tests/unit/fanout-run.vitest.ts tests/unit/fanout-merge.vitest.ts tests/unit/fanout-merge-lineage-trust.vitest.ts` prints `Test Files  3 passed`. Evidence: 3 files, 382 tests passed
- [x] CHK-022 [P1] The dry-run count is recorded: `rg -c 'Dry-run rejection count' specs/system-speckit/spec-authoring-and-continuity/010-hapimatic-learnings/003-cli-fanout-output-audit/goal.md` prints 1. Evidence: printed 1
- [x] CHK-023 [P1] The adversarial cases are listed before implementation: `rg -c 'with a forbidden field' specs/system-speckit/spec-authoring-and-continuity/010-hapimatic-learnings/003-cli-fanout-output-audit/plan.md` prints 1. Evidence: printed 1
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

- [x] CHK-FIX-001 [P0] Each actionable finding has a finding class: `instance-only`, `class-of-bug`, `cross-consumer`, `algorithmic`, `matrix/evidence`, or `test-isolation`. The eleven inventory points are `class-of-bug`: one read path with no admission. Evidence: the class is recorded here and in the `plan.md` inventory
- [x] CHK-FIX-002 [P0] Same-class producer inventory completed: `rg -n 'readLineageStateRecords|readStateLog|loadDeltaFindings|extractTextFromOpencodeJson' .skilled/skills/system-deep-loop/runtime/scripts` lists every reader. Evidence: 25 lines, every reader site maps to an inventory row
- [x] CHK-FIX-003 [P0] Consumer inventory completed: `rg -n 'retainIterationRecords|forcedDepthIterationViolation|findUnledgeredStateLog|readLineageTrust' .skilled/skills/system-deep-loop/runtime` lists every consumer of a changed symbol. Evidence: 28 lines. `readLineageTrust` is the only changed symbol among them, and its consumers are covered by `fanout-merge-lineage-trust.vitest.ts`
- [x] CHK-FIX-004 [P0] The identity and schema cases exist as adversarial cases: the four matrix rows in `plan.md` become four test cases. Evidence: `fanout-record-admission.vitest.ts` holds six cases, the four classes plus a valid lane and the delta-row rejection
- [x] CHK-FIX-005 [P1] Matrix axes and row count are listed before completion is claimed: loop type by identity by frame by record validity. Evidence: the axes are listed in `plan.md`
- [x] CHK-FIX-006 [P1] No process-wide state is read by the new check, so the hostile-env variant is `N/A`: admission reads only the records passed to it. Evidence: `admitLineageRecords` takes records, frames, session id and schema as arguments and reads no environment
- [x] CHK-FIX-007 [P1] Evidence is pinned to the commit that carries the change, never to a moving branch range. Evidence: every row cites a commit by hash (`946feae2e12`, `6c903fc629d`, `b9314f36890`), none cites a branch range, and the change's own commit is the one that closes this packet
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] A record-supplied value never selects a path: `rg -n 'path\.(join|resolve)\([^)]*record' .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs` prints no match. Evidence: no match, exit 1
- [x] CHK-031 [P0] Input validation is implemented at the acceptance point: `rg -c 'admitLineageRecords' .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs` prints 2 or more. Evidence: printed 3
- [x] CHK-032 [P1] A rejected record's text is redacted before it reaches the message: `rg -c 'redactProviderText' .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs` prints 5 or more. Evidence: printed 6
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec, plan and tasks agree on the rejection classes: `rg -c 'foreign session' specs/system-speckit/spec-authoring-and-continuity/010-hapimatic-learnings/003-cli-fanout-output-audit/spec.md specs/system-speckit/spec-authoring-and-continuity/010-hapimatic-learnings/003-cli-fanout-output-audit/plan.md specs/system-speckit/spec-authoring-and-continuity/010-hapimatic-learnings/003-cli-fanout-output-audit/tasks.md` prints one line per file, each 1 or more. Evidence: 2, 2 and 2 before this evidence was added
- [x] CHK-041 [P1] No task id reaches the code: `rg -c 'T0[0-9][0-9]' .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs` prints 0. Evidence: 0 in all four touched code files
- [x] CHK-042 [P2] The skill still describes the runner, so no skill edit is owed: `rg -c 'fanout' .skilled/skills/system-deep-loop/SKILL.md` prints 1 or more. Evidence: printed 1
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] The dry-run script lives in the packet's scratch folder: `ls specs/system-speckit/spec-authoring-and-continuity/010-hapimatic-learnings/003-cli-fanout-output-audit/scratch` lists `admission-dry-run.cjs`. Evidence: listed while the dry-run ran, then removed per CHK-051
- [x] CHK-051 [P1] The scratch copy is gone before closure: `ls specs/system-speckit/spec-authoring-and-continuity/010-hapimatic-learnings/003-cli-fanout-output-audit/scratch | rg -c 'admission' || echo 0` prints 0. Evidence: printed 0
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 12 | 12/12 |
| P1 Items | 13 | 13/13 |
| P2 Items | 1 | 1/1 |

**Verification Date**: 2026-12-17
<!-- /ANCHOR:summary -->

---
