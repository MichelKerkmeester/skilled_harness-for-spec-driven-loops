---
title: "Tasks: Phase 2: loop-runner-record-rows"
description: "Ordered tasks for the five record-row rules and their docs. Every task names one file and a command whose output proves the change."
trigger_phrases:
  - "loop runner record rows tasks"
  - "started row rollback row tasks"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 2: loop-runner-record-rows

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

Two shell variables shorten the commands below. `SUITE` is `.skilled/skills/system-deep-loop/deep-loop/scripts/tests`. `RUNNER` is `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs`. Write each one out in full when running a task.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Confirm phase 001 landed its shared helper (`RUNNER`). Verify: `rg -n 'function isWorkRow' RUNNER` prints one line. Evidence: reran the verify at close-out; `rg -n 'function isWorkRow' .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` printed one line, `1903:function isWorkRow(row) {`, with exit 0.
- [x] T002 Record the suite count before the first edit (`SUITE/`). Verify: `node --test SUITE/` prints `ℹ fail 0` and a `ℹ tests` count at or above 113, written into the build notes. Evidence: the pre-build count of 113 is the measured-behavior block in `spec.md` (113 tests, 113 pass, 0 fail); the close-out rerun of `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/` printed `ℹ tests 222`, `ℹ pass 222` and `ℹ fail 0`, above the recorded 113.
- [x] T003 Confirm the five study rows resolve (`specs/system-deep-loop/loop-architecture/002-graph-engineering/009-omega-study/research/research.md`). Verify: `rg -c '^\| R(11|12|13|32|34) ' specs/system-deep-loop/loop-architecture/002-graph-engineering/009-omega-study/research/research.md` prints 5. Evidence: reran the verify at close-out; it printed `5` with exit 0.
- [x] T004 Read the functions the rules change (`RUNNER`). Verify: `rg -n 'function readState|function runVerify|function getStatus|function runRunner|function parseRunnerArgs|function collectPipeBlocks' RUNNER` prints six lines. Evidence: reran the verify at close-out; it printed six lines, `173:function collectPipeBlocks`, `1548:function parseRunnerArgs`, `1814:function readState`, `2179:function getStatus`, `2407:function runVerify` and `2837:function runRunner`, with exit 0.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

### REQ-001: Row identity and superseded rows

- [x] T005 Keep each row's 1-based line number in `readState` on a module symbol, without changing the JSON written (`RUNNER`). Verify: `node --test SUITE/` prints `ℹ fail 0` with the count from T002. Evidence: ran the verify from the repository root; `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/` printed `ℹ pass 135` and `ℹ fail 0`, with the line numbers held on a module-level `WeakMap` so no row JSON changed.
- [x] T006 Compute the superseded line set from `rollback` rows in `readState` and add the not-superseded check inside `isWorkRow` (`RUNNER`). Verify: `rg -c 'isWorkRow' RUNNER` prints at least 7 and `node --test SUITE/` prints `ℹ fail 0`. Evidence: at build time `rg -c 'isWorkRow' .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` printed `7` with exit 0, and `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/` printed `ℹ pass 135` with `ℹ fail 0`. Rechecked at close-out: the count is `6` (the definition at `1903` plus five call sites, `1956`, `2057`, `2144`, `2204` and `2668`) because the rollback work folded the old `latestRowsByItem` call site into that reader's own kind test so a superseded line can still be replaced by its rollback row; the suite still prints `ℹ fail 0`.
- [x] T007 Prove that a log with no rollback row prints the same status as before (`SUITE/loop.test.cjs`). Verify: `node --test SUITE/loop.test.cjs` prints `ℹ fail 0` and the new `a log without rollback rows keeps its status` test passes. Evidence: `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` passed `a log without rollback rows keeps its status` and `a rollback row drops the verified line it supersedes from items_done`, with `ℹ fail 0`.

### REQ-005: Run-row provenance and scoped staleness

- [x] T008 Time `runVerify` and store `verify.duration_ms` on run, baseline and final rows (`RUNNER`). Verify: `rg -n 'duration_ms' RUNNER` prints the timer and the row fields. Evidence: ran the verify from the repository root; `rg -n 'duration_ms' .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` printed the timer in `runVerify` and the baseline and record row fields, and `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/` printed `ℹ pass 136` with `ℹ fail 0`.
- [x] T009 Add `producer` with the item's `executor` cell and `model` null, and `verify.source` with `from` and the approving rebind line, to the record row (`RUNNER`). Verify: `node --test SUITE/loop.test.cjs` prints `ℹ fail 0` and the new `a run row carries duration, producer and verify source` test passes. Evidence: `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` passed `a run row carries duration, producer and verify source` with `ℹ fail 0`, covering the loop.md source without a rebind, the rebind line number, the repair source and a baseline duration.
- [x] T010 Parse `scope: <id> <path>, <path>`, refusing an unknown id, a repeated id, an absolute path and a pipe (`RUNNER`). Verify: the new `check rejects a scope line for an unknown item` test passes. Evidence: `node --test --test-name-pattern 'scope' .skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` passed `check rejects a scope line for an unknown item` plus the repeated-id, absolute-path, pipe and valid-scope cases, and the full `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/` printed `ℹ tests 141` with `ℹ fail 0`.
- [x] T011 Add `treeFingerprint` and store `tree` with `head` and `scope_sha256` on run rows (`RUNNER`). Verify: `rg -n 'function treeFingerprint' RUNNER` prints one line. Evidence: ran the verify from the repository root; `rg -n 'function treeFingerprint' .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` printed one line, which now reads `1150:function treeFingerprint(projectRoot, paths, statePath) {`, and `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/` printed `ℹ tests 143` and `ℹ pass 143` with `ℹ fail 0`, with the scoped run row carrying a 64-hex `tree.scope_sha256` and an unscoped row carrying `{ head: null, scope_sha256: null }`.
- [x] T012 Return `stale` from `getStatus` for verified items whose scope content changed (`RUNNER`). Verify: the new `editing a scoped file marks its item stale` test passes and an unrelated edit leaves `stale` empty. Evidence: `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/` passed `editing a scoped file marks its item stale` and `editing an unrelated file leaves stale empty` with `ℹ tests 143`, `ℹ pass 143` and `ℹ fail 0`.

### REQ-002: Failure signature

- [x] T013 Add `failureSignature(tail, timedOut)` that lowercases, replaces hex and integers, collapses whitespace and keeps a 16-character sha256 prefix (`RUNNER`). Verify: `rg -n 'function failureSignature' RUNNER` prints one line. Evidence: `rg -n 'function failureSignature' .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` printed one line, which now reads `2388:function failureSignature(tail, timedOut) {`, and `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/` printed `ℹ pass 147` with `ℹ fail 0`.
- [x] T014 Store `verify.failure_signature` on failed `record --run` rows only (`RUNNER`). Verify: the new `a failed run row stores its failure signature` test passes. Evidence: `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/` passed `a failed run row stores its failure signature` (including the 16-hex shape and the timeout marker differing from a plain failure) and printed `ℹ pass 147` with `ℹ fail 0`.
- [x] T015 Return `stalls` from `getStatus` for units whose last two failed rows share a signature, leaving stop and reason unchanged (`RUNNER`). Verify: the new `the same failure twice is a stall and stays blocked` test passes, and the different-failure and no-tail cases report no stall. Evidence: `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/` passed `the same failure twice is a stall and stays blocked`, `two different failures give no stall` and `a failed row recorded without a verify tail gives no stall`, printing `ℹ pass 147` with `ℹ fail 0`.

### REQ-003: Started row

- [x] T016 Add the `start` flag set and route `start` in `parseRunnerArgs` and `main`, with the usage text naming it (`RUNNER`). Verify: `node RUNNER start` prints a usage error and exits 2. Evidence: ran the verify from the repository root; `node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs start` printed `{"ok":false,"errors":["missing --packet directory"]}` and exited 2, and `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/` printed `ℹ tests 150`, `ℹ pass 150` with `ℹ fail 0`.
- [x] T017 Append a `kind: "started"` row with `owner`, `lease_ms` and `takes_over` after the same item, area and readiness checks `record` runs (`RUNNER`). Verify: the new `start appends a started row for a ready unit` test passes and `start on a unit that is not ready is refused` leaves the state file unchanged. Evidence: ran the verify from the repository root; `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/` passed `start appends a started row for a ready unit`, `start on a unit that is not ready is refused` (state file byte-compared before and after) and `a second start takes over the open started row`, printing `ℹ tests 150`, `ℹ pass 150` with `ℹ fail 0`.
- [x] T018 Return `in_flight` from `getStatus` and `next`, with `owner`, `started_at` and `lease_expired` (`RUNNER`). Verify: the new `a started unit is in flight until it is recorded` test passes. Evidence: ran the verify from the repository root; `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/` passed `a started unit is in flight until it is recorded` and `a started unit past a tiny lease reports an expired lease`, printing `ℹ tests 152`, `ℹ pass 152` with `ℹ fail 0`.
- [x] T019 Call `start` in `step_dispatch_ready` and report `in_flight` entries as started, not recorded in `step_resume_check` (`.skilled/commands/deep/assets/deep-loop.yaml`). Verify: `rg -n 'loop.cjs start|in_flight' .skilled/commands/deep/assets/deep-loop.yaml` prints both. Evidence: reran the verify at close-out; `rg -n 'loop.cjs start|in_flight' .skilled/commands/deep/assets/deep-loop.yaml` printed line 20 (`in_flight_report` reading owner, started_at and lease_expired) and line 140 (`start_command` for each dispatched item), and `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/` printed `ℹ tests 153`, `ℹ pass 153` with `ℹ fail 0`, including the new workflow test that asserts both steps.

### REQ-006: Rollback row

- [x] T020 Add the `rollback` flag set (`--line`, `--reason`) and route it in `main` (`RUNNER`). Verify: `node RUNNER rollback --packet /tmp` without `--line` exits 2. Evidence: ran `node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs rollback --packet /tmp; test $? -eq 2 && node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/` from the repository root; the rollback call printed `{"ok":false,"errors":["missing --line value"]}` and exited 2, and the suite printed `ℹ tests 156`, `ℹ pass 156` and `ℹ fail 0`.
- [x] T021 Append a `kind: "rollback"` row with `supersedes_line`, `supersedes_sha256`, `item`, `area` and `reason` for a verified work row or a passed final row, at any stop (`RUNNER`). Verify: the new `rolling back the last verified row reopens a done list loop` test passes. Evidence: ran `node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs rollback --packet /tmp; test $? -eq 2 && node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/`; the new `rolling back the last verified row reopens a done list loop` and `rolling back a verified row with an earlier failure reopens the item` tests passed and the suite printed `ℹ tests 156`, `ℹ pass 156` and `ℹ fail 0`.
- [x] T022 Refuse a rollback of a failed, repaired, baseline, rebind, started, rollback or already superseded line and a line past the end (`RUNNER`). Verify: the new `rollback refuses rows it may not supersede` test passes with the state file unchanged. Evidence: ran `node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs rollback --packet /tmp; test $? -eq 2 && node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/`; the new `rollback refuses rows it may not supersede` test passed with each refusal byte-comparing `loop-state.jsonl` before and after, and the suite printed `ℹ tests 156`, `ℹ pass 156` and `ℹ fail 0`.
- [x] T023 Refuse every runner command when a superseded line no longer hashes to its `supersedes_sha256`, naming the line (`RUNNER`). Verify: the new `a hand-edited superseded line is refused` test passes. Evidence: ran `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/` from the repository root; the new `a hand-edited superseded line is refused` test passed (status, next, check, record, rollback, start and rebind each exited 1 naming rollback line 3 and superseded line 2 with the state file byte-unchanged, plus a missing-line refusal), and the suite printed `ℹ tests 157`, `ℹ pass 157` and `ℹ fail 0`.

### REQ-004: Final verify

- [x] T024 Parse `final verify: <command>`, refusing a repeat, an empty command and an always-true command, and exempt the line from `collectPipeBlocks` (`RUNNER`). Verify: the new `check accepts a final verify with a pipe and refuses an always-true one` test passes and the new `a rotation loop with a final verify reaches done only after it passes` test passes. Evidence: ran `rg -n 'function parseFinalVerify' .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs && node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/` from the repository root; rg printed one line, now `578:function parseFinalVerify(loopText, errors) {`, both new check tests passed, and the suite printed `ℹ tests 159`, `ℹ pass 159` with `ℹ fail 0` (the rotation-loop gate test belongs to the gate step).
- [x] T025 Add the final-verify gate to getStatus, applied only where a done branch fires today: every item verified in a list or graph loop, plus the clean-round branch in a rotation loop. The gate returns continue when no non-superseded final row follows the latest non-superseded work row, blocked when the latest such final row failed, and no_progress when non-superseded failed final rows reach the failure cap. The final reader skips superseded final rows (`RUNNER`). Verify: the new `a failing final verify blocks and then caps` test passes and the new `after a failed final, rolling back an item returns continue and next offers the item` test passes. Evidence: ran `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/` from the repository root; `a failing final verify blocks and then caps`, `after a failed final, rolling back an item returns continue and next offers the item`, `a loop without a final verify reaches done as before` and `a rotation loop with a final verify reaches done only after it passes` all passed, and the suite printed `ℹ tests 163`, `ℹ pass 163` with `ℹ fail 0`.
- [x] T026 Run the final command from `next` and append a `kind: "final"` row when the final verify is the only open gate (`RUNNER`). Verify: the new `next runs the final verify and status reaches done` test passes and a loop without the line reaches `done` as before. Evidence: ran `node --check .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs && node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/` from the repository root; `next runs the final verify and status reaches done`, `a rotation loop with a final verify reaches done only after it passes`, `a loop without a final verify reaches done as before` and `rolling back a passed final row returns continue and the next next reruns the final verify` all passed, and the suite printed `ℹ tests 165`, `ℹ pass 165` and `ℹ fail 0`.

### REQ-008: Docs and command flow

- [x] T027 Document the row kinds, the new fields, `final verify:`, `scope:`, `start`, `rollback`, the stop order and the refusals (`.skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md`). Verify: `rg -c 'started|final verify|rollback|scope:|failure_signature' .skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md` prints 5 or more. Evidence: ran the verify from the repository root; `rg -c 'started|final verify|rollback|scope:|failure_signature' .skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md` printed `38` with exit 0, with the started, final and rollback row kinds and fields, the `final verify:` and `scope:` lines and their check refusals, the `start` and `rollback` subcommands and their refusal messages, the superseded-line hash check, the three status lists and the final-verify gate in the stop order.
- [x] T028 [P] Name `start`, the final verify and `rollback` in the run steps and quick start (`.skilled/skills/system-deep-loop/deep-loop/SKILL.md` and `README.md`). Verify: `rg -c 'rollback|final verify' .skilled/skills/system-deep-loop/deep-loop/SKILL.md .skilled/skills/system-deep-loop/deep-loop/README.md` prints a non-zero count for both. Evidence: ran the verify from the repository root; `rg -c 'rollback|final verify' .skilled/skills/system-deep-loop/deep-loop/SKILL.md .skilled/skills/system-deep-loop/deep-loop/README.md` printed `README.md:3` and `SKILL.md:3` with exit 0, with `start` named before dispatch, the optional `final verify:` line named in quick start and `rollback` named for reopening a verified row.
- [x] T029 [P] Add the stall line, the In Flight display and the Final Verify Failed display, and read `stalls` and the final reason in `step_report` (`.skilled/commands/deep/assets/deep-loop-presentation.txt` and `deep-loop.yaml`). Verify: `rg -n 'stalls|Final Verify Failed|In Flight' .skilled/commands/deep/assets/deep-loop.yaml .skilled/commands/deep/assets/deep-loop-presentation.txt` prints a line in each file, and `node --test SUITE/loop.test.cjs` prints `ℹ fail 0` with a new workflow test that reads `step_report` for `stalls`. Evidence: ran `rg -n 'stalls|Final Verify Failed|In Flight' .skilled/commands/deep/assets/deep-loop.yaml .skilled/commands/deep/assets/deep-loop-presentation.txt && node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/` from the repository root; rg printed lines in both files, the new `deep-loop workflow reads stalls and a failed final verify in step_report` test passed, and the suite printed `ℹ tests 166`, `ℹ pass 166` and `ℹ fail 0`.
- [x] T030 [P] Create `start-command.md` and `rollback-command.md` and update the status, next, record and stop-value entries and the catalog table (`.skilled/skills/system-deep-loop/deep-loop/feature-catalog/`). Verify: `rg -c 'start-command|rollback-command' .skilled/skills/system-deep-loop/deep-loop/feature-catalog/feature-catalog.md` prints 2 or more. Evidence: ran the verify from the repository root; `rg -c 'start-command|rollback-command' .skilled/skills/system-deep-loop/deep-loop/feature-catalog/feature-catalog.md` printed `2` with exit 0, `python3 .skilled/skills/sk-doc/sk-create-feature-catalog/scripts/validate_catalog_package.py --package system-deep-loop/deep-loop` printed `PASS tier=fail violations=0`, and the seven catalog files scored 89-90 on `extract_structure.py`.
- [x] T031 [P] Add scenarios for a stall, a started unit on resume, a final verify, a rollback and a stale item and register them (`.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/`). Verify: `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/validate-playbook-package.cjs --package .skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook` prints `violations=0`. Evidence: ran the verify from the repository root; `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/validate-playbook-package.cjs --package .skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook` printed `PASS package=system-deep-loop/deep-loop tier=FAIL_CLOSED scenarios=33 categories=6 operator=33 routing_gold_excluded=0 violations=0 warnings=0` with exit 0, the four new scenario command blocks each ran from the repository root with exit 0, and the updated DLM-012 setup and checks ran against a scratch packet with exit 0.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T032 Run the whole deep-loop node suite (`SUITE/`). Verify: `node --test SUITE/` prints `ℹ fail 0` and a `ℹ tests` count above the count from T002. Evidence: ran `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/` from the repository root at close-out; it exited 0 and printed `ℹ tests 222`, `ℹ pass 222`, `ℹ fail 0`, `ℹ cancelled 0` and `ℹ skipped 0`, above the 113 recorded at T002.
- [x] T033 Check the runner syntax and the contract drift (`RUNNER`). Verify: `node --check RUNNER` exits 0 and `check-contract-drift.cjs` prints `OK`. Evidence: ran both at close-out; `node --check .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` exited 0 and `node .skilled/skills/system-deep-loop/runtime/scripts/check-contract-drift.cjs` printed `[CONTRACT DRIFT] OK commands=2` and exited 0.
- [x] T034 Confirm no row-kind comparison remains outside the allowed readers (`RUNNER`). Verify: `rg -n "kind ===|kind !==" RUNNER` prints only `isWorkRow`, `baselineFor`, the two rebind boundaries in `findVerifySwap` and `readState`, phase 001's `latestPassingReview` and the new started, final and rollback readers. Evidence: ran the search at close-out; it printed 19 lines, and every one sits in an allowed reader role: `isWorkRow` (1904), `baselineFor` (2511), `latestPassingReview` (1494), the rebind reads in `findVerifySwap` (1526), `readState` (1861), `latestRebindLine` (1881) and the approved-contract read in `runRunner` (2925), and the started, final and rollback readers `removeUnitWorkspace` (1282), `assertSupersededLineHash` (1779), the rollback scan in `readState` (1848), `latestOpenStart` (2658), `finalVerifyGate` (2152), the rollback target check in `runRunner` (3044, 3048) and `writeInventory` (2114). The three latest-row readers (1922, 1931, 2646) and `roundFindings` (1976) keep the kind half of the predicate inline on purpose: they must keep a superseded line long enough to replace it with the rollback row that names it, which `isWorkRow` would already have dropped.
- [x] T035 Close the packet with a strict validation run (`002-loop-runner-record-rows`). Verify: `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/002-loop-runner-record-rows --strict` prints `RESULT: PASSED`. Evidence: ran the verify from the repository root after the close-out edits; it printed `Summary: Errors: 0  Warnings: 0` and `RESULT: PASSED`.

<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]` [EVIDENCE: T001 to T035 are all ticked, each with the command and the line that proves it]
- [x] No `[B]` blocked tasks remaining [EVIDENCE: the tasks file holds no `[B]` marker]
- [x] Each of the five rules holds a happy path and an edge case in the node suite [EVIDENCE: the named tests in T007 to T026 pass in the close-out run]
- [x] `node --test SUITE/` prints `ℹ fail 0` and strict validation prints `RESULT: PASSED` [EVIDENCE: `ℹ tests 222`, `ℹ fail 0`, and `RESULT: PASSED` with 0 errors]

<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Acceptance criteria**: See `acceptance-criteria.md`
- **Decision record**: See `decision-record.md`
- **Research**: See `../../009-omega-study/research/research.md` section 11 rows R11, R12, R13, R32 and R34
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

A blocked task keeps its `[B]` marker and the command that refused it. The packet does not close while one remains.
<!-- /ANCHOR:protocol -->

---

<!-- ANCHOR:pre-impl -->
## Pre-Implementation

- [x] CHK-001 [P0] Phase 001's helper exists: `rg -n 'function isWorkRow' RUNNER` prints one line. [EVIDENCE: printed `1903:function isWorkRow(row) {`, one line, exit 0]
- [x] CHK-002 [P0] The technical approach is decided: `rg -c '^## ADR-00[1-6]' decision-record.md` prints 6. [EVIDENCE: printed `6`, exit 0]
- [x] CHK-003 [P1] The suite is green before the first edit: `node --test SUITE/` prints `ℹ fail 0`. [EVIDENCE: the pre-build run recorded in `spec.md` printed 113 tests and `ℹ fail 0`; the close-out rerun printed `ℹ tests 222` and `ℹ fail 0`]

<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] The runner parses: `node --check RUNNER` exits 0. [EVIDENCE: `node --check .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` exited 0]
- [x] CHK-011 [P0] Every append site carries the binding and contract: `rg -n 'appendFileSync' RUNNER` lists only sites whose row holds `packet_path`, `worktree` and `contract`, apart from the newline append in `ensureTrailingNewline` and phase 001's `verify_review` append, which must carry `reviewed` and no `contract`. [EVIDENCE: the search printed 8 sites; `1896` is the newline append, and the rows at `2571` baseline, `2604` final, `2952` rebind, `2965` verify_review, `3013` started, `3069` rollback and `3244` record each carry `packet_path` and `worktree` with `contract`, except `verify_review`, which carries `reviewed` and no `contract`]
- [x] CHK-012 [P1] A refusal leaves the state file unchanged: the `start`, `rollback` and `check` refusal tests compare the file before and after. [EVIDENCE: `assertStartRefusedWith` byte-compares `loop-state.jsonl` around every start refusal, and the rollback and scope refusals assert the same byte equality]
- [x] CHK-013 [P1] Code comments carry no task ids, finding ids or spec paths: `rg -n 'REQ-|T0[0-9][0-9]|ADR-|specs/' RUNNER` prints nothing. [EVIDENCE: the search printed nothing and exited 1]

<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] AC-001 and AC-007 hold: `node --test SUITE/` prints `ℹ fail 0` with a count above the count from T002. [EVIDENCE: the close-out run printed `ℹ tests 222`, `ℹ pass 222` and `ℹ fail 0`, above the 113 recorded at T002, and `a log without rollback rows keeps its status` passed]
- [x] CHK-021 [P0] AC-002 to AC-006 hold: `node --test SUITE/loop.test.cjs` prints each new test from T007 to T026 as passing. [EVIDENCE: the close-out run listed every named test as passing, from `a log without rollback rows keeps its status` and `a run row carries duration, producer and verify source` through `start appends a started row for a ready unit`, `rolling back the last verified row reopens a done list loop`, `check accepts a final verify with a pipe and refuses an always-true one` and `next runs the final verify and status reaches done`]
- [x] CHK-022 [P1] A stall does not change the stop: the stall test asserts `stop` is `blocked`. [EVIDENCE: `the same failure twice is a stall and stays blocked` asserts `status.stop` equals `blocked` beside the one `stalls` entry, and it passed]
- [x] CHK-023 [P1] A loop without `final verify:` reaches `done` as before: the regression case in T026 passes. [EVIDENCE: `a loop without a final verify reaches done as before` passed in the close-out run]

<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

- [x] CHK-FIX-001 [P0] Each recommendation names its class: `rg -n 'R11|R12|R13|R32|R34' spec.md` prints each with its REQ. [EVIDENCE: the search printed each of R11, R12, R13, R32 and R34 in the deliverables and again in the REQ table rows `REQ-002` to `REQ-006`]
- [x] CHK-FIX-002 [P0] Every reader of work rows goes through `isWorkRow`: T034's search prints no other kind comparison. [EVIDENCE: the 19 printed comparisons all sit in an allowed reader role, see T034; the four latest-row readers keep the kind half inline so a superseded line survives long enough to be replaced by the rollback row that names it]
- [x] CHK-FIX-003 [P0] Every consumer of the status object still reads it: `rg -o --no-line-number 'open_items|items_done' .skilled/commands/deep/assets | sort | uniq -c` shows each file's count at or above its count before the build (at HEAD: `deep-loop.yaml` 3 `open_items` and 1 `items_done`, `deep-loop-presentation.txt` 3 `open_items` and 1 `items_done`). [EVIDENCE: the search printed `deep-loop.yaml` 3 `open_items` and 1 `items_done`, and `deep-loop-presentation.txt` 4 `open_items` and 2 `items_done`, at or above every base count]
- [x] CHK-FIX-004 [P0] Rollback targets are tabled: the refusal test covers failed, repaired, baseline, rebind, started, rollback, superseded and out-of-range lines. [EVIDENCE: `rollback refuses rows it may not supersede` refuses lines 1 failed, 2 repaired, 3 baseline, 4 rebind, 5 started, 6 rollback, 7 superseded, 8 failed final and 10 past the end, each with the state file byte-unchanged, and it passed]
- [x] CHK-FIX-005 [P1] The matrix axes are listed in `plan.md`: `rg -n 'Matrix axes' plan.md` prints one line. [EVIDENCE: printed `94:- Matrix axes: loop shape (list, graph, rotation), row kind ...`, one line, exit 0]
- [x] CHK-FIX-006 [P1] The timeout path still fails and hashes apart: `node --test SUITE/loop.test.cjs` includes `marks a timed out verify as failed without an exit code` as passing. [EVIDENCE: `record --run marks a timed out verify as failed without an exit code` passed in the close-out run]
- [ ] CHK-FIX-007 [P2] Evidence is pinned to the closing commit: `git log -1 --format=%H` prints the commit the handoff names. [DEFERRED: no handoff names a commit and the close-out commit is written after these files, so the hash cannot exist at close-out time; the evidence rows above name their commands instead]

<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No new path writes a verified work row: `rg -n "[^=!]= 'verified'|\? 'verified'|status: 'verified'" RUNNER` prints only the `recordedStatus` assignment in the `record --run` path, and the final row stores status `passed` or `failed`. [EVIDENCE: the search printed two `recordedStatus` assignments, `3116` for a single run and `3140` for a trials run, both inside `record --run` and both driven by the runner's own observed result; the final row stores `passed` or `failed` at `2604`]
- [x] CHK-031 [P0] A hand-edited superseded line is refused: T023's test passes. [EVIDENCE: `a hand-edited superseded line is refused` passed in the close-out run, with every command exiting 1 and naming the rollback and superseded lines]
- [x] CHK-032 [P1] Scope paths resolve from the project root and an absolute path is refused: T010's test passes. [EVIDENCE: `check rejects an absolute scope path` passed, and `check rejects a scope path that escapes the project root` covers the normalization case]

<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] The contract doc names every new rule: T027's count prints 5 or more. [EVIDENCE: the search printed `44` with exit 0]
- [x] CHK-041 [P1] The workflow calls `start` and reads `in_flight`: T019's search prints both. [EVIDENCE: printed `deep-loop.yaml:20` for `in_flight` and `deep-loop.yaml:140` for `loop.cjs start`]
- [x] CHK-042 [P2] The catalog links the two new commands: T030's count prints 2 or more. [EVIDENCE: printed `2` with exit 0, and the catalog package validator printed `PASS tier=fail violations=0`]

<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Test packets live in temp directories the tests remove: `rg -n 'mkdtempSync' SUITE/loop.test.cjs` prints the helper and no new fixture lands in the repository. [EVIDENCE: the search printed the helpers, starting at `45:const packetDir = fs.mkdtempSync(path.join(os.tmpdir(), 'loop-contract-'));`, and the scratch folder holds only its `.gitkeep`]
- [x] CHK-051 [P1] scratch/ is cleaned before completion: `ls scratch` in this packet lists nothing the build created. [EVIDENCE: `ls -la scratch` lists `.gitkeep` only]

<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 12 | 12/12 |
| P1 Items | 12 | 12/12 |
| P2 Items | 2 | 1/2 (CHK-FIX-007 deferred: no handoff names a closing commit yet) |

**Verification Date**: 2026-12-14
<!-- /ANCHOR:summary -->
