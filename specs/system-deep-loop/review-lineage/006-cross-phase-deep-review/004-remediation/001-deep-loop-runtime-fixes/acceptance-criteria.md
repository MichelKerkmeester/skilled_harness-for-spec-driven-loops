---
title: "Acceptance Criteria: Phase 1: deep-loop-runtime-fixes"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "deep loop runtime fixes acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-deep-loop/review-lineage/006-cross-phase-deep-review/004-remediation/001-deep-loop-runtime-fixes"
    last_updated_at: "2026-12-19T04:29:18Z"
    last_updated_by: "scaffold"
    recent_action: "Authored the acceptance criteria for this packet"
    next_safe_action: "Meet, waive or supersede the open criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-001-deep-loop-runtime-fixes"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 1: deep-loop-runtime-fixes

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA
<!-- FILL: Fill the packet id, the level, the status and the date. GOOD: `004-rotate-logs-keep`. Level 1. Draft. 2026-10-24. WEAK: Packet TBD. -->

**Packet:** `001-deep-loop-runtime-fixes`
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
| AC-001 | REQ-001 | Given a pooled Vibe lineage attempt that seeded its home from a pool, When the attempt ends with success or failure, Then the lineage `vibe-home/` holds neither `oidc_tokens.json` nor `auth_mechanism.json` and a newer run token was still copied to the pool | vitest case in `fanout-run.vitest.ts` or `vibe-account-home` test; the case fails with the clear call removed | Met | - | ef410499029:3d5be82eca1c |
| AC-002 | REQ-002 | Given a pooled Vibe single dispatch whose child exits 0, When its fresh `export.json` is missing or reads `exit_code` not 0 or `outcome` not `finished`, Then `quota-failover-run.cjs` returns non-zero, and a finished export still returns 0 | vitest cases in `quota-failover-run.vitest.ts`; they fail on the pre-fix early return | Met | - | ef410499029:93ca42f5f590 |
| AC-003 | REQ-003 | Given a lock file already held on the pool home, When `copyBackIfNewer` runs, Then it waits for the lock rather than writing, and without a holder it writes as before | vitest case for `vibe-account-home.cjs` | Met | - | ef410499029:40d7c95b9e7e |
| AC-004 | REQ-004 | Given a pool home removed before copy-back, When a pooled single dispatch attempt ends, Then the run logs the copy-back error and still reaches the failover check instead of exiting 2 | vitest case in `quota-failover-run.vitest.ts` | Met | - | ef410499029:d971c807072a |
| AC-005 | REQ-005 | Given the text `resets in 500ms`, When `parseResetInMs` reads it at time 0, Then it returns 500, and `resets in 2h 5m` returns 7500000 | vitest case in `quota-account-state.vitest.ts` | Met | - | ef410499029:dc3b2709f290 |
| AC-006 | REQ-006 | Given a lineage ledger whose frame has a wrong `record_hash` or `prev_record_hash`, When `readLineageLedgerEvents` reads it, Then that frame and every later frame return `event: null`, and frames the real gateway writes still decode | vitest case in `fanout-record-admission.vitest.ts` plus the existing admission suite | Met | - | ef410499029:360952ca2d6d |
| AC-007 | REQ-007 | Given a candidate under `.opencode/specs/`, When `locateCandidate` resolves it, Then it returns the absolute path, and a candidate outside both roots is refused | vitest case in `phased-folder.vitest.ts` | Met | - | ef410499029:4ef74617d83b |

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
