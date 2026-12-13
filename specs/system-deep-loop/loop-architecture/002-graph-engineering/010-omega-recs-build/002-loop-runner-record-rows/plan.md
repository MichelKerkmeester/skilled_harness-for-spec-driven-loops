---
title: "Implementation Plan: Phase 2: loop-runner-record-rows"
description: "This phase adds five record-row rules to the loop runner: a failure signature, a started row, a final verify, run-row provenance with scoped staleness and a rollback row. It builds on the isWorkRow helper from phase 001 and proves each rule in the existing node suite."
trigger_phrases:
  - "loop runner record rows plan"
  - "started row and rollback row plan"
  - "final verify and failure signature plan"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 2: loop-runner-record-rows

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Node.js CommonJS, YAML and Markdown |
| **Framework** | Node test runner |
| **Storage** | `loop-state.jsonl`, one append-only JSON line per row |
| **Testing** | `node --test` over the deep-loop script tests, then strict spec validation |

### Overview
`loop.cjs` gains three row kinds (`started`, `final`, `rollback`), new optional fields on run rows, two optional `loop.md` lines (`final verify:` and `scope:`), two subcommands (`start` and `rollback`) and three always-present status lists (`stalls`, `in_flight`, `stale`). Every new kind stays out of the item count through the `isWorkRow(row)` helper phase 001 adds, and a rollback works by marking a row superseded inside that same helper. Each rule lands with a happy path and an edge case in `loop.test.cjs`, and the suite count of 113 never falls. Code comments carry no task ids, finding ids or spec paths.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] Phase 001 has landed: `rg -n 'function isWorkRow' .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` prints one line.
- [ ] `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/` prints `ℹ fail 0` and a test count at or above 113 before the first edit.
- [ ] The five study rows resolve: `rg -c '^\| R(11|12|13|32|34) ' specs/system-deep-loop/loop-architecture/002-graph-engineering/009-omega-study/research/research.md` prints 5.

### Definition of Done
- [ ] Every acceptance criterion in `acceptance-criteria.md` is `Met`.
- [ ] `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/` exits 0 with `ℹ fail 0` and a test count above the count recorded at the start.
- [ ] `node --check .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` exits 0.
- [ ] `node .skilled/skills/system-deep-loop/runtime/scripts/check-contract-drift.cjs` prints `OK`.
- [ ] Strict validation of this packet prints `RESULT: PASSED`.
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Append-only state log with typed rows.

### Key Components
- **`readState`** (`loop.cjs:796-843`): keeps each row's 1-based line number on a module symbol, computes the superseded line set from `rollback` rows and checks each superseded line's hash. Without the line number a rollback has nothing stable to name.
- **`isWorkRow(row)`** (added by phase 001): gains one check that a row is not superseded. Every reader that already calls it (`latestRowsByItem`, `latestUnitRow`, `completedRounds`, `roundFindings`, the failure count in `getStatus`, `latestUnitRowFor`) then skips rolled-back rows with no further edit.
- **`runVerify`** (`loop.cjs:1141-1157`): times the run and returns `duration_ms`.
- **`failureSignature(tail, timedOut)`** (new): normalizes the whole tail with omega's `normalizeFailureSignature` steps (lowercase, hex and integers replaced, whitespace collapsed) but without its 140-character cut, and returns a 16-character sha256 prefix.
- **`treeFingerprint(projectRoot, paths)`** (new): returns `{ head, scope_sha256 }`.
- **`parseFinalVerify` and `parseScopes`** (new, beside `parseFailureCap` at `loop.cjs:380`): read the two new integrity lines. `collectPipeBlocks` (`loop.cjs:126-141`) treats a line that starts with `final verify:` as a non-table line so the command may hold a pipe. checkPacket returns them as `finalVerify` and `scopes`, each set only when its line is present, so phase 001's loop shape covers them and an older contract keeps its shape hash.
- **`getStatus`** (`loop.cjs:960-1060`): adds the final-verify gate where a `done` branch fires today (list and graph item `done` and rotation clean-round `done`), counts failed final rows under the cap and returns `stalls`, `in_flight` and `stale`.
- **`runRunner`** (`loop.cjs:1310-1451`) and **`main`** (`loop.cjs:1453-1476`): route `start` and `rollback`, run the final verify from `next` and add provenance fields to the record row.
- **`parseRunnerArgs`** (`loop.cjs:667-748`): flag sets for `start` (`--item`, `--area`, `--owner`, `--lease-ms`) and `rollback` (`--line`, `--reason`).

### Data Flow
`check` reads the table, the integrity lines and now `final verify:` and `scope:`. `next` reads the state, reports `in_flight`, captures a baseline when a writer is offered and, when every item is verified (or a rotation round is clean) and the final verify has not passed, runs the final command and appends a `final` row. The workflow calls `start` before it dispatches an item, so a `started` row exists while the executor works. `record --run` runs the verify, times it and appends a work row with `producer`, `verify.source`, `tree` and, on failure, `verify.failure_signature`. `status` reads every row once, drops superseded and kinded rows through `isWorkRow`, picks the stop and adds the three lists. `rollback` appends a row that supersedes one verified line, and the next `readState` drops that line from every computation.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `deep-loop/scripts/loop.cjs` | Owns the state log, the stop values and every runner subcommand | Update | Node tests per REQ |
| `deep-loop/scripts/tests/loop.test.cjs` | Proves every runner rule | Update | `node --test` prints `ℹ fail 0` |
| `deep-loop/references/loop-contract.md` | Declares the row fields, integrity lines and stop order | Update | `rg -n 'started|final verify|rollback|scope:' loop-contract.md` prints each |
| `commands/deep/assets/deep-loop.yaml` | Resume, dispatch, record and close steps | Update | rg for `loop.cjs start`, `in_flight` and `stalls`, plus the suite's WORKFLOW_PATH tests |
| `commands/deep/assets/deep-loop-presentation.txt` | Result displays | Update | `rg -n 'Final Verify Failed|In Flight' deep-loop-presentation.txt` prints both |
| `commands/deep/loop.md` | Routes the mode | Unchanged | No new route is added, so the runtime mirrors stay in sync |
| `deep-loop/feature-catalog` and `deep-loop/manual-testing-playbook` | Feature index and scenarios | Update | Playbook package validator prints `violations=0` |

Required inventories:
- Same-class producers of a row: `rg -n 'appendFileSync' .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs`. Every append site carries `packet_path`, `worktree` and `contract`, apart from the newline append in `ensureTrailingNewline` and phase 001's `verify_review` append, whose row carries `reviewed` and never `contract` so that it cannot approve a contract.
- Consumers of row kinds: `rg -n "kind ===|kind !==|isWorkRow" .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs`. After the build no row-kind comparison remains outside `isWorkRow`, `baselineFor`, the two rebind boundaries in `findVerifySwap` and `readState`, phase 001's `latestPassingReview` and the new started, final and rollback readers.
- Consumers of the status object: `rg -n 'open_items|items_done' .skilled/commands/deep/assets .skilled/skills/system-deep-loop/deep-loop`. The new lists are additive, so no consumer has to change.
- Matrix axes: loop shape (list, graph, rotation), row kind (work, rebind, baseline, started, final, rollback, phase 001's `verify_review`), unit state (no row, started, failed, repaired, verified, rolled back), final verify (absent, not run, failed, passed, invalidated by a later work row), scope (absent, unchanged, changed, outside git).
- Algorithm invariant: a unit's state is decided only by its non-superseded rows that carry no `kind`, and `done` with a declared final verify needs a passed final row after the last such row.
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.

Setup confirms phase 001's helper landed, records the suite count and reads the functions each rule changes. Implementation runs in this order, because each step reads what the one before it settled:

1. REQ-001 line identity and superseded rows, with no behavior change. The suite must stay green before anything else lands.
2. REQ-005 run-row provenance, then `scope:` and `stale`.
3. REQ-002 failure signature and `stalls`.
4. REQ-003 `start` and `in_flight`, then the workflow dispatch and resume edits.
5. REQ-006 `rollback`.
6. REQ-004 final verify, last, because its failure path relies on `rollback` to reopen an item.
7. REQ-008 docs, presentation, catalog and playbook.

Verification reruns the node suite, the syntax check, the contract drift check and the playbook validator, then closes with strict validation.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | Signature, started row, final verify, provenance, scope staleness and rollback, each with a happy path and an edge case | `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` |
| Regression | Every existing runner rule keeps its refusal message, exit code and stop value | `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/` |
| Syntax | The runner parses | `node --check .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` |
| Contract | The deep research and review contracts stay unchanged (the check does not cover /deep:loop) | `node .skilled/skills/system-deep-loop/runtime/scripts/check-contract-drift.cjs` |
| Scenario | The new playbook scenarios parse and link | `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/validate-playbook-package.cjs --package .skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook` |
| Packet | This folder passes its own gates | `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/002-loop-runner-record-rows --strict` |

Tests to add, one row per rule:
- REQ-001: a log with no rollback row prints the same status as before, and a superseded line drops out of `items_done` and `findings`.
- REQ-002: two failures whose output differs only in a number give one `stalls` entry with stop `blocked`. Two different failures give none. A `--status failed` row with no tail gives none.
- REQ-003: `start` on a ready unit adds it to `in_flight` without changing `items_done`, `record --run` removes it, `start` on a unit that is not ready is refused, and a second `start` names the first in `takes_over`.
- REQ-004: a passing final verify moves `continue` to `done` through `next`. A failing one gives `blocked` with `final verify failed` and `no_progress` at the cap. `check` refuses two lines, an empty line and `final verify: true`, and accepts a line with a pipe. A loop without the line reaches `done` as today. After a failed final, rolling back an item returns `continue` and `next` offers the item. A rotation loop with the line reaches `done` only after a clean round and a passed final row.
- REQ-005: a run row carries a non-negative `verify.duration_ms`, `producer` and `verify.source`. Editing a scoped file adds the item to `stale`, and editing an unrelated file does not. `check` refuses a scope line for an unknown item and a repeated one.
- REQ-006: rolling back the last verified row of a done list loop returns `continue` and offers the item again. Rolling back a failed, baseline, rebind or already superseded line, or a line past the end, is refused with the state file unchanged. A hand-edited superseded line makes `status` refuse and name the line. An item whose history is failed then verified returns `continue` after the verified row is rolled back and is offered by `next`. Rolling back a passed final row returns `continue` and the next `next` reruns the final verify.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| Phase 001 `isWorkRow(row)` helper and its `deep-loop.yaml` edits | Internal | Yellow, 002 builds after 001 per the parent `../spec.md` Build Order | REQ-001 would have to edit the six row-kind filters itself and the workflow edits would conflict |
| R1 to R4 runner rules in `loop.cjs` | Internal | Green, built | The final verify reuses the failure cap and the always-true detector |
| Node.js and the deep-loop node suite | Internal | Green | No rule can close without its tests |
| Git on the host | External | Green | Outside git, `tree.head` is null and scope paths are hashed directly |
| Contract drift check and playbook validator | Internal | Green | Workflow and scenario edits stay unverified |

No new package dependency is planned. The new code uses `node:crypto`, `node:fs` and `node:child_process`, which `loop.cjs` already loads.
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A log written before this phase prints a different `stop`, `reason`, `items_done` or `open_items` after it, or any existing runner rule changes its message or exit code.
- **Procedure**: Revert the `loop.cjs` and `loop.test.cjs` commit, then the doc and asset commit, and rerun the node suite and the contract drift check. After the revert, 001's isWorkRow ignores started, final and rollback rows, so a rolled-back verified row counts as verified again. Remove the superseded rows or re-record those items in any packet that must keep running on the reverted runner.
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► REQ-001 ──► REQ-005 ──► REQ-002 ──► REQ-003 ──► REQ-006 ──► REQ-004 ──► REQ-008 ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | Phase 001 built (the only phase 002 depends on, see the parent `../spec.md` Build Order) | REQ-001 |
| REQ-001 row identity | Setup | Every later work package and sibling phase 003, which builds after 002 |
| REQ-005 provenance and scope | REQ-001 | REQ-002 |
| REQ-002 failure signature | REQ-005, which adds the timed `runVerify` result | REQ-003 |
| REQ-003 started row | REQ-002 | REQ-006 |
| REQ-006 rollback | REQ-003 | REQ-004 |
| REQ-004 final verify | REQ-006 | REQ-008 |
| REQ-008 docs and flow | All runner work | Verification |
| Verification | REQ-008 | Phase 003, which builds after 002, then 007 after 003, 005 and 006 |
<!-- /ANCHOR:phase-deps -->
