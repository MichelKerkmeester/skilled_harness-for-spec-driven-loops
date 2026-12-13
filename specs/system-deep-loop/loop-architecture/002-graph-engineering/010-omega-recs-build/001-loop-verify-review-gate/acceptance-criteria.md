---
title: "Acceptance Criteria: Phase 1: loop-verify-review-gate"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record or superseded by one."
trigger_phrases:
  - "loop verify review gate acceptance criteria"
  - "verify review gate acceptance"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/001-loop-verify-review-gate"
    last_updated_at: "2026-12-13T07:30:00Z"
    last_updated_by: "spec-worker"
    recent_action: "Authored the acceptance criteria for the R5 verify review gate"
    next_safe_action: "Build WP1 in tasks.md, then meet the criteria in order"
    blockers: []
    key_files:
      - "spec.md"
      - "plan.md"
      - "tasks.md"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-001-loop-verify-review-gate"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 1: loop-verify-review-gate

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** system-deep-loop/loop-architecture/002-graph-engineering/010-omega-recs-build/001-loop-verify-review-gate
**Level:** 2
**Status:** Draft
**Date:** 2026-12-13
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given a packet with two mutating items, When `review --executor cli-codex --model <m> --output <file>` reads an answer with three yes answers for both, Then one `verify_review` row with `"verdict":"pass"` and `reviewed` digests equal to the current contract is appended and the row has no `contract` field. Given one `no`, a missing item or an empty answer, Then the verdict is `fail` with a flaw per item. Given `--executor native`, Then the command exits 1 and the state file is unchanged. | `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` with the tests from T008, T009 and T010. CHK-020 and CHK-FIX-004. | Unmet | - |
| AC-002 | REQ-002 | Given the same packet, When `review-prompt --packet <dir>` runs, Then it prints one answer template line per mutating item, the three questions and the protected paths without their contents, and an all-yes answer built from that template parses as `pass`. | `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` round-trip test from T010. CHK-032. | Unmet | - |
| AC-003 | REQ-003 | Given no review row, or a passing review of an older `loop.md`, When `rebind --require-review` runs, Then it exits 1 and appends no row. Given a passing review of the current contract, Then it appends the rebind row. Given an approved contract and a changed protected file, Then it refuses even with a passing review. Given an approved contract and a baseline-skip edit beside a verify swap, Then it refuses with `verify review authorizes only a verify cell change; run rebind after operator approval` even with a passing review. Given no approved contract and no item with `mutates` true, Then it accepts without a review row. Given `rebind` without the flag, Then it behaves as before apart from storing `loop_shape_sha256`. | `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` with the tests from T011 and T012. CHK-030 and CHK-031. | Unmet | - |
| AC-004 | REQ-004 | Given an `:auto` run whose reviewer marks a mutating verify `fails_on_wrong=no`, When the workflow reaches the pin, Then the run stops before round one and prints the flaw. Given an `:auto` run with a mutating item and no `--review-executor`, Then it stops and names `--review-executor`, `--no-review` and `:confirm`. Given a rerun after a failed or unavailable review, whose state file holds no row carrying `contract`, Then `step_resume_check` does not resume and the review and the pin run again. Given `:confirm`, Then the verdict appears in the approval display. | Workflow text test from T015 in `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs`, and the live run in T024. CHK-021. | Unmet | - |
| AC-005 | REQ-005 | Given an `:auto` run with a failed item whose verify cell is edited, When the review of the edited contract passes, Then `rebind --require-review` runs without an operator and the item is recorded with `record --run`. When it fails or is unavailable, Then the run stops with `verify change needs approval`. Given a changed protected file or goal.md, Then the operator gate runs in both modes. Given a baseline-skip edit under an approved contract, Then `rebind --require-review` refuses even with a passing review. | `rg -n 'verify change needs approval' .skilled/commands/deep/assets/deep-loop.yaml` from T014, the workflow text test from T015 and the playbook scenario `state-binding/verify-swap-needs-rebind.md` from T021. | Unmet | - |
| AC-006 | REQ-006 | Given a state log holding `verify_review` rows, When `status` and `next` run, Then their output equals the output for the same log without those rows, and the failure count is unchanged. | `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` test from T006. CHK-011, CHK-022 and CHK-FIX-003. | Unmet | - |
| AC-007 | REQ-007 | Given the gate is built, When a reader opens `loop-contract.md`, the mode docs, the command doc and assets, the catalog or the playbook, Then each names the review, its row or its refusal, and the contract doc states that the runner cannot prove who wrote the answer file. | `rg -c 'verify_review\|require-review' .skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md` prints 3 or more (T018), `rg -n 'review-executor\|no-review' .skilled/commands/deep/loop.md` prints the hint and the start rule (T016), `rg -n 'Verify Review' .skilled/commands/deep/assets/deep-loop-presentation.txt` prints both headings (T017), the mirror check prints `PASS` (T023) and the playbook validator prints `violations=0` (T021). CHK-040 to CHK-042. `check-contract-drift.cjs` printing `OK` is a no-regression check for /deep:review and /deep:research only and does not cover /deep:loop. | Unmet | - |
| AC-008 | REQ-008 | Given each work package is done, When the suite runs, Then it prints `ℹ fail 0` and never fewer than 113 tests, and at least 125 at the end. | `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/` from T022. CHK-003. | Unmet | - |
| AC-009 | REQ-009 | Given `rebind --no-review`, When it runs on a passing contract, Then it appends one pin row with `review_opt_out: true`. Given `rebind --no-review --require-review`, Then it exits 2 and the state file is unchanged. Given `:auto` with `--no-review`, Then the workflow writes no `verify_review` row, pins with `rebind --no-review` and stops a verify swap with `verify change needs approval`. | `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` with the tests from T026 and T027, the workflow branch from T028, the workflow text test extended in T029 and `rg -n 'no-review' .skilled/commands/deep/assets/deep-loop.yaml .skilled/commands/deep/loop.md`. CHK-033. | Unmet | - |

### Status values

| Value | Meaning |
|-------|---------|
| `Met` | Verified. The Verification cell names evidence that was actually observed. |
| `Unmet` | Not yet satisfied. Blocks closure. |
| `Waived` | Deliberately not pursued. Requires an ADR in the Waiver cell. |
| `Superseded` | Replaced by a different criterion or decision. Requires an ADR in the Waiver cell. |

### Waiver cell

Write `-` when the row is `Met` or `Unmet`. Write `ADR-NNN` when the row is
`Waived` or `Superseded`, naming a decision record that exists in
`decision-record.md`. A waiver naming an ADR that is not there fails validation:
the point of a waiver is that someone recorded the reasoning, so an unbacked
waiver is treated as an unmet criterion rather than as a pass.
<!-- /ANCHOR:criteria -->

---

<!-- ANCHOR:closure -->
## 3. CLOSURE STATEMENT

**Closeable:** No

Nothing is built yet, so every criterion stays Unmet until its verification command has been run against the built gate.
<!-- /ANCHOR:closure -->
