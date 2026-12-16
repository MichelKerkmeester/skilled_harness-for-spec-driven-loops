---
title: "Feature Specification: Phase 2: loop-runner-record-rows"
description: "The loop runner keeps only end rows. It never compares two failures, writes no row when work starts, declares done without a whole-loop check, stores no duration, producer or tree fingerprint and cannot reverse a verified row. This phase adds those record rows and fields to loop.cjs."
trigger_phrases:
  - "loop runner record rows"
  - "phase 2 loop runner record rows"
  - "loop failure signature started row"
  - "loop final verify rollback row"
importance_tier: "normal"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 2: loop-runner-record-rows

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P2 |
| **Status** | Complete |
| **Created** | 2026-12-13 |
| **Branch** | `worktrees/726-omega-recs-build` |
| **Parent Spec** | ../spec.md |
| **Phase** | 2 of 12 |
| **Predecessor** | 001-loop-verify-review-gate |
| **Successor** | 003-loop-scorer-isolation |
| **Handoff Criteria** | Every acceptance criterion is Met, the deep-loop node suite passes with a test count at or above 113 and no failure, and strict validation prints `RESULT: PASSED` |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 2** of the parent `010-omega-recs-build`, which builds the omega study recommendations for the system-deep-loop hub. A phase starts once every phase it depends on is built. 001 and 004 need nothing, 002 builds after 001, 003 after 002, 007 after 003, 005 and 006, and 012 after every other phase. This phase builds after 001 and is the first `loop.cjs` phase after it. The parent `../spec.md` (Build Order) holds the full order.

**Scope Boundary**: The five loop-mode recommendations R11, R12, R13, R32 and R34 from the omega study. Each one adds a row kind or row fields to `loop-state.jsonl` and teaches `status`, `next` and the resume step to read them. No recommendation outside these five comes in, and no file outside the deep-loop mode, its command assets and this packet changes.

**Dependencies**:
- Phase 001 (R5), which adds the shared `isWorkRow(row)` helper that replaces the six row-kind filters in `loop.cjs` and edits `deep-loop.yaml`. This phase builds on that helper and rebases its workflow edits on 001.
- The R1 to R4 rules already built in `loop.cjs`: protected digests, the always-true and swap refusals, baseline rows and the failure cap.
- The omega study research at `../../009-omega-study/research/research.md`, section 11 rows R11, R12, R13, R32 and R34.

**Deliverables**:
- A stored failure signature on failed run rows and a `stalls` list in `status` (R11).
- A `start` subcommand that writes `kind: "started"` rows and an `in_flight` list in `status` and `next` (R12).
- An optional `final verify:` line that `next` runs before `done` and that writes `kind: "final"` rows (R13).
- Duration, producer, verify source and a scoped tree fingerprint on run rows, with a `stale` list in `status` (R32).
- A `rollback` subcommand that writes `kind: "rollback"` rows naming the line they supersede (R34).
- Matching updates to `loop-contract.md`, the mode docs, the workflow and presentation assets, the feature catalog and the playbook.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The runner records only how a unit ended. A failed `record --run` stores the last 2000 characters of output [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:1133-1136] [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:1387-1392], but nothing compares two failures, so a fix that changed nothing looks like progress until the failure cap stops the loop [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:980-1001]. The log has no dispatch row, so after a crash a half-applied writer shows only as a ready unit [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:1238-1241] [SOURCE: .skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md:175]. A list or graph loop is `done` the moment every item is verified, with no check that the pieces work together [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:1017-1019]. A work row holds no duration, no producer and no tree fingerprint [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:1411-1432], and `runVerify` does not time the run [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:1141-1157]. A verified row can never be reversed, and `record` is refused once the loop is `done` [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:1243-1245], so reopening a finished loop means hand-editing the log.

### Purpose
Make the state log say when a unit started, whether a repeat failure is the same failure, whether the whole loop passed, how and against what each verify ran, and which verified rows were taken back.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior

```text
$ cd /Users/michelkerkmeester/worktrees/public/726-omega-recs-build && node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/
ℹ tests 113
ℹ suites 0
ℹ pass 113
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 63524.192708
```

The suite count of 113 in this packet comes from that block. At HEAD `a6bb5252db2` the runner routes only `next`, `record`, `status`, `rebind` and `check` [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:1455-1460], the only row kinds are `rebind` and `baseline` [SOURCE: .skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md:142], and a search of `loop.cjs` for `started`, `final`, `rollback` and `signature` finds nothing. The study's line numbers moved since 2026-12-12: its R11 target `loop.cjs:873` is now the end of `latestUnitRow`, its R12 target `loop.cjs:913` is now `collectReadyItems` at 1072-1113, its R13 target `loop.cjs:735` is now 1017-1019 and its R32 and R34 target `loop.cjs:1054` is now the row builder at 1411-1432.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Extend the shared `isWorkRow(row)` helper from phase 001 so it also drops a row a rollback superseded, and make `readState` keep each row's line number.
- Store a normalized failure signature on every failed run row and list units whose last two failures share it in a `stalls` field of `status` (R11).
- Add a `start` subcommand that appends a `kind: "started"` row with owner and lease, and report started, unrecorded units as `in_flight` in `status` and `next` (R12).
- Add an optional `final verify: <command>` line that `next` runs once every item is verified or a rotation round is clean, recorded as `kind: "final"`, and that `done` requires (R13).
- Add `verify.duration_ms`, `producer`, `verify.source` and a `tree` fingerprint to run rows, an optional `scope: <id> <paths>` line and a `stale` list in `status` (R32).
- Add a `rollback` subcommand that appends a `kind: "rollback"` row naming the line and line hash of the verified row it supersedes (R34).
- Rewrite the contract doc, mode docs, workflow and presentation assets, feature catalog and playbook to describe the new rows.

### Out of Scope
- File reverts on rollback - a rollback row changes the state log only. Reverting files in a disposable worktree is R35 in phase 003.
- An independent verify review and the `isWorkRow` helper itself - both belong to phase 001 (R5).
- Pinned scorer copies and outcome rows (R27, R33) - phase 003.
- Write inventories on stop rows (R36) and single-executor retry lineage (R37) - phase 007.
- Any change to `/deep:research` or `/deep:review` - neither reads the loop contract.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs | Modify | Line tracking, superseded rows in `isWorkRow`, failure signature, `start`, `final verify:`, `scope:`, run-row provenance, `rollback`, status fields `stalls`, `in_flight` and `stale` |
| .skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs | Modify | A happy path and an edge case for each new row kind, field and subcommand |
| .skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md | Modify | Row kinds and fields, the two new integrity lines, the stop order, `start` and `rollback` and their refusals |
| .skilled/skills/system-deep-loop/deep-loop/SKILL.md | Modify | Run steps name `start`, the final verify and `rollback` |
| .skilled/skills/system-deep-loop/deep-loop/README.md | Modify | Quick start names the final verify and rollback |
| .skilled/commands/deep/assets/deep-loop.yaml | Modify | `start` before dispatch, `in_flight` on resume, the final verify and the stall display |
| .skilled/commands/deep/assets/deep-loop-presentation.txt | Modify | Stall line, In Flight on resume and Final Verify Failed displays |
| .skilled/skills/system-deep-loop/deep-loop/feature-catalog/runner-commands/start-command.md | Create | Catalog the `start` subcommand |
| .skilled/skills/system-deep-loop/deep-loop/feature-catalog/runner-commands/rollback-command.md | Create | Catalog the `rollback` subcommand |
| .skilled/skills/system-deep-loop/deep-loop/feature-catalog/runner-commands/status-command.md, next-command.md, record-command.md, stop-values.md and feature-catalog.md | Modify | Document the new status fields, the final run in `next`, the run-row fields and the final-verify stop |
| .skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/stop-and-status/ and state-binding/ (new scenarios), command-flow/resume-after-restart-conversation.md and manual-testing-playbook.md | Create and Modify | Scenarios for a stall, a started unit on resume, a final verify, a rollback and a stale item |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | Shared row identity. `readState` records the 1-based line number of every row and computes the set of lines a `rollback` row supersedes. The `isWorkRow(row)` helper phase 001 adds returns false for a superseded row as well as for every row that carries a `kind`. With no rollback row in the log, `status` and `next` print exactly what they print before this phase. |
| REQ-007 | The deep-loop node suite passes with no failures after every work package, its test count never falls below 113, and no existing test is deleted or weakened to fit a new rule. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-002 | R11 failure signature. A failed `record --run` row carries `verify.failure_signature`, a 16-character hex digest of the normalized output tail, with a timeout hashed apart from a plain failure. `status` prints `stalls`, one entry per unit whose last two failed rows share a non-null signature. The stop value and reason do not change. |
| REQ-003 | R12 started row. `loop.cjs start --packet <dir> --item <id> [--area <name>] [--owner <text>] [--lease-ms <n>]` accepts only a unit `record` would accept and appends one `kind: "started"` row with `owner`, `lease_ms` and `takes_over`. `status` and `next` print `in_flight`, one entry per unit whose latest started row has no later work row. The resume step reports each entry as started, not recorded. |
| REQ-004 | R13 final verify. `loop.md` may carry one `final verify: <command>` line, refused at `check` when empty, repeated or always true, and allowed to contain a pipe. When it is present, a final-verify gate in `getStatus` applies only where a `done` branch fires today: every item verified in a list or graph loop, and the clean-round branch in a rotation loop. In a rotation loop the final verify gates the rotation `done` branch the same way. The gate returns `continue` when no non-superseded final row follows the latest non-superseded work row, `blocked` when the latest such final row failed and `no_progress` when the non-superseded failed final rows reach the failure cap. `next` runs the command when the gate returns `continue` or `blocked`. A final row stores `status` as `passed` or `failed`. |
| REQ-005 | R32 run-row provenance. Every row `runVerify` feeds carries `verify.duration_ms`. Run rows carry `producer` with the item's `executor` cell and `model` null, `verify.source` with `from` set to `loop.md` or `repair` and `approved_line`, the line of the latest rebind row or null when none exists, and `tree` with the git `head` and a `scope_sha256`. An optional `scope: <id> <path>, <path>` line names an item's files, and `status` prints `stale`, one entry per verified item whose scope content changed since its row. |
| REQ-006 | R34 rollback row. `loop.cjs rollback --packet <dir> --line <n> --reason <text>` appends one `kind: "rollback"` row with `supersedes_line`, `supersedes_sha256`, `item`, `area` and `reason`. Only a verified work row or a passed final row that is not already superseded can be rolled back. Every runner command refuses a log whose superseded line no longer hashes to `supersedes_sha256`. For the latest-row readers, a rollback row stands as the latest row of its unit. Rows of that unit before the rollback no longer make the unit failed or verified, and its failed rows still count toward the failure cap. |
| REQ-008 | `loop-contract.md`, the mode `SKILL.md` and `README.md`, `deep-loop.yaml`, `deep-loop-presentation.txt`, the feature catalog and the playbook describe each new row kind, field, line and subcommand with its refusal messages. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

## Rule Decisions

Each design choice below is argued in `decision-record.md` with the options weighed.

| ADR | Rule | Choice and reason |
|-----|------|-------------------|
| ADR-001 | Row identity and superseded rows | Phase 001 owns `isWorkRow(row)`. This phase marks superseded rows during `readState` and adds that check inside the helper, so its signature and its call sites stay the ones 001 wrote. A row is named by its line number plus a hash of the line text, because old rows have no id. |
| ADR-002 | When a repeat failure counts as a stall | Two consecutive failed rows of one unit with the same signature, reported in `stalls` only. Since R2 a `repaired` row cannot change the verify, so the normal retry carries no repaired row and the study's "repaired then failed" trigger would almost never fire. |
| ADR-003 | How a started unit is recorded | A new `start` subcommand with an advisory lease. `next` cannot tell which offered items the AI actually dispatched, and an enforced lease would block the resume it exists to help. |
| ADR-004 | Who runs the final verify | `next`, the same way it already runs a baseline. `status` stays read-only and the workflow needs no new step. The gate applies only where a `done` branch fires, so a rollback after a failed final reopens the loop. |
| ADR-005 | What makes a verified row stale | A content hash of the files an optional `scope:` line names, reported as advisory `stale`. A git diff hash would change when the same content is committed, and an unscoped fingerprint would mark every item stale on any edit. |
| ADR-006 | What a rollback may target | Verified work rows and passed final rows only. Rolling back a failed row would reset the failure cap and rolling back a baseline would reset the vacuity guard. |

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: A unit whose verify prints the same failure twice, with only a number changed, appears once in `status.stalls` while its stop stays `blocked`.
- **SC-002**: A unit started and never recorded appears in `status.in_flight` with its owner and start time, and leaves the list after `record --run`.
- **SC-003**: A list loop with a failing `final verify:` line never reaches `done` until the final command passes.
- **SC-004**: Editing a file named in an item's `scope:` line puts that item in `status.stale`, and editing an unrelated file does not.
- **SC-005**: Rolling back the last verified row of a `done` list loop returns `status` to `continue` and offers that item again from `next`, including an item whose history holds an earlier failed row.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | Phase 001 adds `isWorkRow(row)` and edits `deep-loop.yaml` | Without it this phase would have to touch the six row-kind filters itself | Build after 001 is built, per the parent `../spec.md` Build Order, read its helper before editing, and add the superseded check inside it instead of a second helper |
| Dependency | Phase 003 builds after this phase and 007 after 003, both on `loop.cjs` | A changed row shape here moves their row kinds and fields | Keep every new field optional and every new kind excluded by `isWorkRow`, and name the new symbols in the contract doc so 003 and 007 reuse them |
| Dependency | The R4 failure cap | The final verify counts its failures under the same cap | Reuse the cap count in `getStatus` and test the cap on final rows |
| Risk | Two different bugs normalize to the same signature | A false stall is reported | The stall is advisory and refuses nothing, and R4 stays the hard bound |
| Risk | The workflow never calls `start` | No started row is written and `in_flight` stays empty | The workflow edit in `step_dispatch_ready` is part of this phase, and old logs keep today's behavior |
| Risk | A slow final verify lengthens runs | Each `next` after the last item runs one more command | The final run uses the same 120-second ceiling as every verify |
| Risk | Hashing a large scope slows `status` | `status` gains one `git ls-files` and file reads per scoped item | Only items with a `scope:` line pay, and the build measures `status` time on a test packet before claiming cost |
| Risk | A rolled-back item leaves its dependents verified | A dependent may rest on work that was taken back | Scoped dependents show up in `stale`, the final verify gates `done`, and the contract doc states the rule |
| Risk | Phase 012 (doc truth) builds after every other phase and edits `loop-contract.md` | Its doc edits may collide with the contract sections this phase writes | Keep this phase's doc edits to the sections it owns, name them in the contract doc, and let 012 rebase on them |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS
<!-- /ANCHOR:nfr -->

### Performance
- **NFR-P01**: `status` on a log with no `scope:` line runs no new subprocess. Each scoped item adds one `git ls-files` call.
- **NFR-P02**: The final verify adds at most one verify run per `next` call, under the same 120-second ceiling as a record run.

### Security
- **NFR-S01**: No caller-supplied value can mark a unit verified. `start`, `rollback` and the final run never write a `verified` work row, and the final status comes only from the runner's own run.
- **NFR-S02**: A hand-edited superseded line is refused by every runner command, because its text no longer matches `supersedes_sha256`.

### Reliability
- **NFR-R01**: Every new row carries `packet_path`, `worktree` and `contract`, so the binding check and the approved-contract read in `runRunner` treat it like a baseline row.
- **NFR-R02**: A log written before this phase prints the same `stop`, `reason`, `items_done` and `open_items` after it, with empty `stalls`, `in_flight` and `stale` lists.

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: a failed row with no output tail gets no signature and never stalls, an empty `final verify:` or `scope:` line is a `check` error, and `rollback` without `--line` or `--reason` exits 2.
- Maximum input: the signature reads the whole 2000-character tail, a scope may name any number of files and directories, and a log of any length keeps line numbers stable because it is append-only.
- Failure path: `start` on a unit that is not ready, `rollback` of a failed, baseline, rebind, started or already superseded line and `rollback --line` past the end of the log each exit 1 and leave the state file unchanged.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 12/25 | One runner script with two new subcommands, two new integrity lines and three status fields, plus its tests, docs, workflow asset, catalog and playbook |
| Risk | 10/25 | Every change touches the state log a live loop reads, and two siblings build on the row shape |
| Research | 6/20 | The omega study, the runner at HEAD, the contract doc, the workflow and four omega sources were read before authoring |
| **Total** | **28/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- Is omega's 600000 ms default lease right for loop items, which can run longer? Decision: keep it, because the lease is advisory and a short one only flags `lease_expired` early.
- Should a stale item ever block `done`? Decision: no in this phase. The final verify is the whole-loop gate, and a later phase may add a blocking option.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- Parent packet: ../spec.md
- Research: ../../009-omega-study/research/research.md, section 11 rows R11, R12, R13, R32 and R34
- Contract: .skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md
- Runner: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs
- Workflow: .skilled/commands/deep/assets/deep-loop.yaml
