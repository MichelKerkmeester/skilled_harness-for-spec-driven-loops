---
title: "Implementation Summary: Phase 2: loop-runner-record-rows"
description: "The loop log now records when a unit started, whether a repeat failure repeats the same failure, whether the whole loop passed, how each verify ran and which verified rows were taken back."
trigger_phrases:
  - "loop runner record rows implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/002-loop-runner-record-rows"
    last_updated_at: "2026-12-14T00:00:00Z"
    last_updated_by: "close-out-worker"
    recent_action: "Closed out the packet"
    next_safe_action: "None: the packet is closeable"
    blockers: []
    key_files:
      - "spec.md"
      - "plan.md"
      - "tasks.md"
      - "acceptance-criteria.md"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "closeout-002-loop-runner-record-rows"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.4 -->
# Implementation Summary: Phase 2: loop-runner-record-rows

<!-- SPECKIT_LEVEL: 2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 002-loop-runner-record-rows |
| **Status** | Complete |
| **Completed** | 2026-12-14 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

A loop can no longer pass an item and fail the goal without saying so. `next` now runs one whole-loop command before it calls a list or graph loop done, a rolled-back row stops counting as work while its line stays in the log, and a resumed run can name the units that started and never recorded.

### Phase 2: loop-runner-record-rows

Five rules from the omega study landed on top of phase 001's `isWorkRow` helper. A failed `record --run` row now stores `verify.failure_signature`, a 16-character digest of the normalised output tail with a timeout hashed apart, and `status` reports `stalls` for a unit whose last two failures share one signature while leaving the stop and reason untouched. A new `start` subcommand appends a `kind: "started"` row with owner, lease and `takes_over`, and `status` and `next` list units whose latest start has no later work row as `in_flight`. Run rows carry `verify.duration_ms`, `producer`, `verify.source` and a `tree` fingerprint, an optional `scope:` line names an item's files, and `status.stale` names every verified item whose scoped content changed since its row.

The last two rules close a gap the others expose. An optional `final verify:` line makes `next` run one contract-level command before `done`, recorded as a `kind: "final"` row: a failed final run blocks the loop, repeated failures reach the same cap as item failures, and a loop with no such line reaches `done` exactly as before. A new `rollback` subcommand appends a `kind: "rollback"` row that names the verified line and its sha256, so a verified row can be taken back without hand-editing the log; the line stops counting as work, the rollback row stands as the unit's latest row, its failed rows still count toward the cap, and every command refuses a log whose superseded line no longer hashes to the recorded digest.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` | Modified | Line numbers and superseded rows, `start`, `rollback`, the final-verify gate, run-row provenance, `stalls`, `in_flight` and `stale` |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` | Modified | A happy path and an edge case for each new row kind, field and subcommand |
| `.skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md` | Modified | Row kinds and fields, the two new integrity lines, the stop order, `start` and `rollback` with their refusals |
| `.skilled/skills/system-deep-loop/deep-loop/SKILL.md`, `README.md` | Modified | Run steps and quick start name `start`, the final verify and `rollback` |
| `.skilled/commands/deep/assets/deep-loop.yaml` | Modified | `start` before dispatch, `in_flight` on resume, and the stall and final-verify rules |
| `.skilled/commands/deep/assets/deep-loop-presentation.txt` | Modified | Stall line, In Flight display and Final Verify Failed display |
| `.skilled/skills/system-deep-loop/deep-loop/feature-catalog/runner-commands/start-command.md`, `rollback-command.md` | Created | Catalog the two new subcommands |
| `.skilled/skills/system-deep-loop/deep-loop/feature-catalog/runner-commands/status-command.md`, `next-command.md`, `record-command.md`, `check-command.md`, `stop-values.md`, `feature-catalog.md` | Modified | Name the new status fields, the final run in `next`, the run-row fields and the final-verify stop |
| `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/stop-and-status/repeat-failure-stall.md`, `final-verify-gate.md`, `stale-scoped-item.md`, `state-binding/rollback-superseded-line.md` | Created | Scenarios for a stall, a final verify, a stale item and a rolled-back line |
| `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/manual-testing-playbook.md`, `command-flow/resume-after-restart-conversation.md` | Modified | Register the new scenarios and read `in_flight` on resume |
| `specs/system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/002-loop-runner-record-rows/graph-metadata.json` | Modified | Regenerated for the packet |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

Two commits carry the build. `1692a25947c` gave loop runs the final verify, rollback and in-flight tracking, and `bcdc76ebfdb` closed seven review defects: a passing final row now clears a cap reached by earlier final runs, a scope path that climbs above the project root is refused, the scope hash covers ignored files a scope names and skips the packet's own log, a final-row rollback records an explicit null item, the blank-line rollback refusal became reachable, `start` quotes the owner, and three docs were corrected to match the code.

The close-out ran the checks in dependency order from the repository root: the pre-build shape (`rg` for `isWorkRow`, `readState`, `runVerify`, `getStatus`, `runRunner`, `parseRunnerArgs` and `collectPipeBlocks`), then the whole node suite, then `node --check` and the contract drift check, then the playbook and catalog validators, and last strict spec validation and the completion check.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Mark superseded lines inside phase 001's `isWorkRow` instead of editing every reader | The helper already sits on every status, readiness and count path, so one check covers them and the six denylists stay gone |
| Key a rollback by line number plus the sha256 of the line text | Old rows carry no id, and the hash turns a hand-edited log into a named refusal instead of a silently different history |
| Report a stall from two consecutive failed rows of one unit with the same signature | R2 stopped a `repaired` row from changing a verify, so the study's "repaired then failed" trigger would almost never fire; the pair is what a retry actually looks like |
| Write started rows from a new `start` subcommand with an advisory lease | `next` cannot tell which offered items were dispatched, and an enforced lease would block the resume it exists to help |
| Run the final verify from `next`, gated only where `done` fired before | `status` stays read-only, the workflow needs no new step, and a rollback after a failed final reopens the loop |
| Report staleness from a content hash of the files a `scope:` line names | A git diff hash changes when the same content is committed, and an unscoped fingerprint marks every item stale on any edit |
| Let a rollback take back a superseded unit's earlier verdicts too | A withdrawn verify means the item is open again, and only a bare minimum of rows should keep deciding its state |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Whole deep-loop node suite | PASS: `ℹ tests 222`, `ℹ pass 222`, `ℹ fail 0`, exit 0, against the 113-test baseline recorded at T002 |
| Named tests for the five rules | PASS: every test named in T007 to T026 appears as `✔` in the suite output, including the stall, in-flight, final-verify, stale and rollback cases |
| Runner syntax | PASS: `node --check .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` exit 0 |
| Contract drift | PASS: `[CONTRACT DRIFT] OK commands=2`, exit 0 |
| Playbook package | PASS: `scenarios=36`, `violations=0`, `warnings=0` |
| Feature catalog package | PASS: `PASS tier=fail violations=0` |
| Strict spec validation | PASS: `Summary: Errors: 0  Warnings: 0`, `RESULT: PASSED` |
| Completion check | PASS: `RESULT: READY` |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **A rollback changes the log only.** It never reverts a file. A rollback that must undo writes needs the item re-recorded, or the disposable-worktree revert that phase 003 owns.
2. **A stall is advisory.** Two unrelated bugs can normalise to the same signature, so the list refuses nothing and the failure cap stays the only hard bound.
3. **`status` pays for scope hashing.** Each scoped item adds one `git ls-files` call and reads its files; a log with no `scope:` line pays nothing.
4. **The task's site list undercounts the row-kind readers.** T034's list names the readers that held seven comparison sites at planning time, and the file now holds nineteen, because later phases added started-row readers and the rollback work kept the kind half of the predicate inside the three latest-row readers and `roundFindings` so a superseded line can still be replaced by the row that names it. A re-run of that search finds allowed readers, not a new decision point.
<!-- /ANCHOR:limitations -->

---
