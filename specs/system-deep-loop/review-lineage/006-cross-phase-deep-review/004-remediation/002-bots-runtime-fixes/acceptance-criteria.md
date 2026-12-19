---
title: "Acceptance Criteria: Phase 2: bots-runtime-fixes"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "bots runtime fixes acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-deep-loop/review-lineage/006-cross-phase-deep-review/004-remediation/002-bots-runtime-fixes"
    last_updated_at: "2026-12-19T04:29:19Z"
    last_updated_by: "scaffold"
    recent_action: "Authored the acceptance criteria for this packet"
    next_safe_action: "Meet, waive or supersede the open criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-002-bots-runtime-fixes"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 2: bots-runtime-fixes

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA
<!-- FILL: Fill the packet id, the level, the status and the date. GOOD: `004-rotate-logs-keep`. Level 1. Draft. 2026-10-24. WEAK: Packet TBD. -->

**Packet:** `002-bots-runtime-fixes`
**Level:** 2
**Status:** Complete
**Date:** 2026-12-19
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA
<!-- FILL: Write one row per requirement. The Then clause names a command. GOOD: AC-001: When `--keep 3` runs, Then `ls logs/archive | wc -l` prints 3. WEAK: The feature works. When a row repeats a review until no P0 or P1 is left, name a round cap and the exit for a round that makes no progress in the same row. GOOD: review again after each fix, at most 3 rounds, and a round whose P1 count does not fall stops with its findings kept as follow-ups. WEAK: review again until a round reports 0 active P1. -->

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver | Verified-At |
|-------|-----|---------------------|--------------|--------|--------|-------------|
| AC-001 | REQ-001 | Given a ready run capped at $0.01 that spent $0.008 on host A and renewed its lease, When host B re-claims it and its run adds more than $0.002, Then host B's gateway refuses the call past the cap, and a renewal with a lower, negative or non-finite `spentUsd` leaves the stored value unchanged | `.skilled/skills/system-skilled-bots/runtime/tests/bridge.vitest.ts:642` shows host B's ready ledger starts at the $0.008 host A renewed, so the gateway's `capRefusal` answers `cap-reached` once the cap is spent, and `.skilled/skills/system-skilled-bots/runtime/tests/bridge.vitest.ts:607` checks each renewal sends the spend, against the real state-service module; `.skilled/skills/system-skilled-bots/runtime/tests/shared-lease.vitest.ts:237` keeps the stored value on a lower, negative, non-numeric or absent `spentUsd`; `.skilled/skills/system-skilled-bots/runtime/tests/gateway.vitest.ts:707` and `:729` cover the floor and the carried subtraction. Each failed with its fix reverted | Met | - | 65c989dbeb5:e056dae5793c |
| AC-002 | REQ-002 | Given a run whose resumed-tree or new-tree run-state write returns `{failed}`, When the runner reaches that call site, Then the unused tree is settled and the run ends with a `state-service-unavailable` refusal record | `.skilled/skills/system-skilled-bots/runtime/tests/shared-lease.vitest.ts:891` (resumed tree) and `.skilled/skills/system-skilled-bots/runtime/tests/shared-lease.vitest.ts:873` (new tree) end `refused` with `state-service-unavailable` behind a proxy that fails one write of the real service; each failed with its site's refusal disabled | Met | - | 65c989dbeb5:935f31311848 |
| AC-003 | REQ-003 | Given a host checked out on a branch other than `expected.branch`, or on a branch while `expected.branch` is null, When `applyHostBundle` runs, Then it refuses the fast-forward, and a host on the expected branch fast-forwards as before | `.skilled/skills/system-skilled-bots/runtime/tests/sandbox.vitest.ts:470` refuses a host on another branch at the same commit, `.skilled/skills/system-skilled-bots/runtime/tests/sandbox.vitest.ts:503` still fast-forwards on the expected branch; the refusal case failed with the check reverted | Met | - | 65c989dbeb5:0cfa80d0460c |
| AC-004 | REQ-004 | Given a shared spend write-back the fence refuses, When the spend window is evaluated, Then it gets `otherHosts: null` and the bot pauses closed | `.skilled/skills/system-skilled-bots/runtime/tests/shared-lease.vitest.ts:929` ends with `pausedAt` set after the proxy refuses the spend write; it failed with `.skilled/skills/system-skilled-bots/runtime/lib/runner.ts:3532` reverted | Met | - | 65c989dbeb5:c448f53871e7 |
| AC-005 | REQ-005 | Given the changed files, When they are read, Then the `writeRunStateFile` JSDoc names its three results, `rg -n 'SHARED_LEASE_TERM_MS = ' .skilled/skills/system-skilled-bots/runtime` prints one line, and the request-drain and `bots.cjs` comments match the code | `.skilled/skills/system-skilled-bots/runtime/lib/runner.ts:721` JSDoc names `'written'`, `'fenced'` and `{ failed, detail }`; the `rg` prints only `.skilled/skills/system-skilled-bots/runtime/lib/shared-lease.ts:15`; comments read at `.skilled/skills/system-skilled-bots/runtime/lib/request-drain.ts:37` and `.skilled/bin/bots.cjs:32` | Met | - | 65c989dbeb5:eda77c57bf00 |

`Verified-At` stays last because `check-completion.sh` reads Status and Waiver by position. When a row turns `Met`, write the commit its evidence was observed at, plus `:<digest12>` when the rule hands one out, so EVIDENCE_STATE_FINGERPRINT can warn once a watched path moves past it.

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
<!-- FILL: Write Yes or No and one sentence. Name a criterion by its id only when it blocks closure. Never write a count of criteria or an id range, because every added row makes it wrong. GOOD: No. AC-002 is unmet. WEAK: All eight criteria AC-001 to AC-008 are met. -->

**Closeable:** Yes

Every row is Met, each held by a test that failed with its fix reverted.
<!-- /ANCHOR:closure -->
