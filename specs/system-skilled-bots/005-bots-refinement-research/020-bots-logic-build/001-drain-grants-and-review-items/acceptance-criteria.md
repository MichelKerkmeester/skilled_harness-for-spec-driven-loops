---
title: "Acceptance Criteria: Phase 1: drain-grants-and-review-items"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "drain grants and review items acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/020-bots-logic-build/001-drain-grants-and-review-items"
    last_updated_at: "2026-12-12T20:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Marked every criterion Met with observed evidence"
    next_safe_action: "Review and merge the phase"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-020-001"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 1: drain-grants-and-review-items

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 001-drain-grants-and-review-items
**Level:** 1
**Status:** Complete
**Date:** 2026-12-12
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one. Run each verification from the build worktree root with the variables of `tasks.md` set.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given a failed outcome with reason maxDurationReached, When the drain routes it, Then the route is quarantine | `npx vitest run --no-coverage tests/request-queue.vitest.ts -t 'routeOutcome'` prints 0 failed and holds that row. Observed: `-t 'routeOutcome'` printed 28 passed, 0 failed; the maxDurationReached rows route to quarantine and failed before the fix | Met | - |
| AC-002 | REQ-001 | Given every failed reason listed in scratch, When the table runs, Then each reason has exactly one row | `rg -c 'maxDurationReached\|timeout\|postcheck' $R/tests/request-queue.vitest.ts` prints a number above 2, and the test fails on a reason with no row. Observed: the table holds 30 rows; every entry of the exported `FAILED_RUN_REASONS` has one, and a second test scans dispatch.ts and runner.ts failure objects (one line or many, literals and constants) plus the executor-audit reason unions and fails on any reason missing from that list; dropping four entries made it fail | Met | - |
| AC-003 | REQ-002 | Given a timeout, When the bot has not opted in, Then the request is quarantined; When it has, Then it retries within three attempts | The two timeout rows of the routeOutcome table pass. Observed: The two timeout rows pass (quarantine without the key, retry with it), and a drain test over two bots quarantines the plain one and retries the opted-in one | Met | - |
| AC-004 | REQ-003 | Given a live grant for the kind and a request with a high warning, When the action comes up, Then the run asks and the grant is not used | `npx vitest run --no-coverage tests/runner.vitest.ts -t 'injection'` prints 0 failed. Observed: `-t 'injection'` printed 5 passed, 0 failed. A queued run records its stored warnings joined with the scan of the prompt it is given (chat transcript included), and a resume carries those warnings; the resume and chat cases failed against the first version of the guard, and a clean resume of a bot whose body trips a rule still lets the grant answer. The skipped-grant row is written only when a live grant was in play | Met | - |
| AC-005 | REQ-004 | Given memory at its entry cap, When a run proposes a fact, Then no review item is written and an observation names memory-full | `npx vitest run --no-coverage tests/runner.vitest.ts -t 'memory proposal'` prints 0 failed. Observed: `-t 'memory proposal'` printed 3 passed, 0 failed: 60 entries raise no item, the record holds `memory-proposal-full` and the stream `reason: memory-full`; the room check drafts under the run's actor, and a file with room for `unknown` but not for the long actor raises no item (fails with the placeholder) | Met | - |
| AC-006 | REQ-004 | Given a fact already stored or already proposed, When a run proposes it again, Then no second item is written | The repeated-fact case in the same test passes. Observed: The same run: a stored fact (shared file, other case) and a repeated proposal each raise no item; one item stays, from the first run | Met | - |
| AC-007 | REQ-005 | Given a drifted definition, When the operator runs the bot by hand, Then stderr lists the drifted files and the run record holds approval-renewed-over-drift | `npx vitest run --no-coverage tests/approval.vitest.ts tests/cli-run.vitest.ts -t drift` prints 0 failed. Observed: `tests/approval.vitest.ts tests/cli-run.vitest.ts -t drift` printed 3 passed: one stderr line names `bots/manual-ok/BOT.md`, one `approval-renewed-over-drift` row; a clean run prints nothing | Met | - |
| AC-008 | REQ-006 | Given the shipped recipes, When the checker runs, Then none fails on the new key | `node $K/scripts/bot-check.cjs .` prints no new failure against the baseline. Observed: `bot-check.cjs .` exits 2 on `definitions-missing` before and after (no `bots/` folder here); the template with `retry_timeout: true` checks clean, exit 0; the recipe gate passes | Met | - |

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

Every criterion is Met with the evidence observed in the build worktree.
<!-- /ANCHOR:closure -->
