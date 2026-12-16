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
    last_updated_at: "2026-12-14T07:05:00Z"
    last_updated_by: "closeout"
    recent_action: "Closed the phase with every criterion Met"
    next_safe_action: "None; the packet is closed"
    blockers: []
    key_files:
      - "spec.md"
      - "plan.md"
      - "tasks.md"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-001-loop-verify-review-gate"
      parent_session_id: null
    completion_pct: 100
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
**Status:** Complete
**Date:** 2026-12-14
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given a packet with two mutating items, When `review --executor cli-codex --model <m> --output <file>` reads an answer with three yes answers for both, Then one `verify_review` row with `"verdict":"pass"` and `reviewed` digests equal to the current contract is appended and the row has no `contract` field. Given one `no`, a missing item or an empty answer, Then the verdict is `fail` with a flaw per item. Given `--executor native`, Then the command exits 1 and the state file is unchanged. | `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` exited 0 with `ℹ tests 205`, `ℹ pass 205` and `ℹ fail 0` (T008 to T010, CHK-020 and CHK-FIX-004). The passing case is `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs:2353`, which asserts `kind: 'verify_review'`, `verdict: 'pass'`, `reviewed` equal to the current digests and no `contract` key at `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs:2374`. The fail cases pass as `review records a fail verdict and the reviewer flaw for a no answer` at line 2388, `review records a missing item as a fail` at line 2436 and `review records an empty answer file as a fail` at line 2511. `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs:2608` refuses a native reviewer with exit 1 and compares the state bytes at `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs:2625`. | Met | - |
| AC-002 | REQ-002 | Given the same packet, When `review-prompt --packet <dir>` runs, Then it prints one answer template line per mutating item, the three questions and the protected paths without their contents, and an all-yes answer built from that template parses as `pass`. | `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs:2545` passed inside the `ℹ tests 205`, `ℹ fail 0` run (T007, T010, CHK-032). It asserts one `ITEM` line for the single mutating item at lines 2558-2561, the protected path present at `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs:2562`, its contents absent at `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs:2563`, and `parseVerifyReview(answer, ['repair']).verdict === 'pass'` at line 2566. | Met | - |
| AC-003 | REQ-003 | Given no review row, or a passing review of an older `loop.md`, When `rebind --require-review` runs, Then it exits 1 and appends no row. Given a passing review of the current contract, Then it appends the rebind row. Given an approved contract and a changed protected file, Then it refuses even with a passing review. Given an approved contract and a baseline-skip edit beside a verify swap, Then it refuses with `verify review authorizes only a verify cell change; run rebind after operator approval` even with a passing review. Given no approved contract and no item with `mutates` true, Then it accepts without a review row. Given `rebind` without the flag, Then it behaves as before apart from storing `loop_shape_sha256`. | `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` exited 0 with `ℹ tests 205` and `ℹ fail 0` (T011, T012, CHK-030 and CHK-031). `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs:2643` refuses with no review and with a stale one. `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs:2670` refuses a changed protected file even after a passing review, and `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs:2694` refuses a baseline-skip edit. `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs:2717` accepts a contract with no mutating item, and `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs:2731` accepts a passing review of the current contract. Every refusal runs through `assertRequireReviewRefused` at `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs:2630`, which compares the state bytes before and after. | Met | - |
| AC-004 | REQ-004 | Given an `:auto` run whose reviewer marks a mutating verify `fails_on_wrong=no`, When the workflow reaches the pin, Then the run stops before round one and prints the flaw. Given an `:auto` run with a mutating item and no `--review-executor`, Then it stops and names `--review-executor`, `--no-review` and `:confirm`. Given a rerun after a failed or unavailable review, whose state file holds no row carrying `contract`, Then `step_resume_check` does not resume and the review and the pin run again. Given `:confirm`, Then the verdict appears in the approval display. | The workflow text test at `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs:1774` passed inside the `ℹ tests 205`, `ℹ fail 0` run and asserts the step order, `--require-review`, the `no_contract_row` route to `step_check_contract` at `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs:1788` and the absence of the old pin line at line 1790 (T013, T015, CHK-021). The T024 live run printed `runtime vibe: PASS 2/2`: its first turn recorded `review_rows=1 verdict=fail rebind_rows=0 work_rows=0 out_absent=yes` with the fixture's single `verify_review` row carrying `"verdict":"fail"` and `fails_on_wrong: "no"`, and its second turn recorded `review_rows=2 second=unavailable options_named=--review-executor,--no-review,:confirm out_absent=yes`. | Met | - |
| AC-005 | REQ-005 | Given an `:auto` run with a failed item whose verify cell is edited, When the review of the edited contract passes, Then `rebind --require-review` runs without an operator and the item is recorded with `record --run`. When it fails or is unavailable, Then the run stops with `verify change needs approval`. Given a changed protected file or goal.md, Then the operator gate runs in both modes. Given a baseline-skip edit under an approved contract, Then `rebind --require-review` refuses even with a passing review. | `.skilled/commands/deep/assets/deep-loop.yaml:110` holds the verify-change branch, and `rg -n 'verify change needs approval'` on that file printed that one line (T014). The workflow text test asserts the string at `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs:1789` and the `--no-review` swap stop at line 1801 (T015). `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/state-binding/verify-swap-needs-rebind.md:97` states the review-authorized swap and the loop-shape refusal (T021). The runner refusals are the `rebind --require-review` tests cited in AC-003, which passed. | Met | - |
| AC-006 | REQ-006 | Given a state log holding `verify_review` rows, When `status` and `next` run, Then their output equals the output for the same log without those rows, and the failure count is unchanged. | `node --test --test-name-pattern 'a non-work row leaves status unchanged' .skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` printed `✔ a non-work row leaves status unchanged`, `ℹ tests 1`, `ℹ pass 1` and `ℹ fail 0` (T006, CHK-022); the test is `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs:1300`. The filter proof holds at CHK-011 and CHK-FIX-003: the `rg` pattern that pairs the `rebind` and `baseline` kinds printed nothing, and every read that decides work goes through `isWorkRow` at `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:1904` or its call sites. | Met | - |
| AC-007 | REQ-007 | Given the gate is built, When a reader opens `loop-contract.md`, the mode docs, the command doc and assets, the catalog or the playbook, Then each names the review, its row or its refusal, and the contract doc states that the runner cannot prove who wrote the answer file. | `.skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md:339` states that the runner cannot prove the orchestrator did not write the answer file and names the fields that make the claim auditable; the `rg -c` count for the row kind and the flag on that file printed `14` (T018). `.skilled/commands/deep/loop.md:74` states that a passing check is not enough to start and names the three ways forward (T016). `.skilled/commands/deep/assets/deep-loop-presentation.txt:192` and line 206 hold the two new stop displays (T017). The mirror check printed `[runtime-mirror-sync] PASS: 279 mirrors across 10 trees are in sync.` (T023), the playbook validator printed `PASS package=system-deep-loop/deep-loop tier=FAIL_CLOSED scenarios=36 categories=6 operator=36 routing_gold_excluded=0 violations=0 warnings=0` (T021) and the catalog holds both entries (CHK-042, count 2). `check-contract-drift.cjs` printed `[CONTRACT DRIFT] OK commands=2` as a /deep:review and /deep:research no-regression check; it does not cover /deep:loop. | Met | - |
| AC-008 | REQ-008 | Given each work package is done, When the suite runs, Then it prints `ℹ fail 0` and never fewer than 113 tests, and at least 125 at the end. | `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/` exited 0 with `ℹ tests 222`, `ℹ pass 222` and `ℹ fail 0` (T022, CHK-003). That is 109 above the 113 baseline and 97 above the 125 floor; `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs:2353` is one of the tests that run. | Met | - |
| AC-009 | REQ-009 | Given `rebind --no-review`, When it runs on a passing contract, Then it appends one pin row with `review_opt_out: true`. Given `rebind --no-review --require-review`, Then it exits 2 and the state file is unchanged. Given `:auto` with `--no-review`, Then the workflow writes no `verify_review` row, pins with `rebind --no-review` and stops a verify swap with `verify change needs approval`. | `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` passed `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs:2836`, which asserts `review_opt_out === true` at `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs:2848` and no such key from a plain `rebind` at line 2858, and `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs:2861`, which asserts exit 2 at line 2872 and the unchanged bytes at line 2876 (T026, T027, CHK-033). `.skilled/commands/deep/assets/deep-loop.yaml:81` holds the pin rule and its `--no-review` variant, and `.skilled/commands/deep/loop.md:74` states the whole opt-out path (T028). The workflow text test asserts the branch at `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs:1792` (T029). | Met | - |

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

**Closeable:** Yes

Every criterion is `Met` against evidence this close-out collected: the runner suite at `ℹ tests 222` and `ℹ fail 0`, the single-file run at `ℹ tests 205` and `ℹ fail 0`, the filtered cases for status isolation and the empty answer, the drift and mirror checks, the playbook validator at `violations=0` and the live `:auto` run at `PASS 2/2`, whose state log holds one failing `verify_review` row before any pin. No criterion needed a waiver, so no decision record is named.
<!-- /ANCHOR:closure -->
