---
title: "Acceptance Criteria: Phase 3: run-cost-capture"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "run cost capture acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/003-run-cost-capture"
    last_updated_at: "2026-12-12T20:30:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Authored the acceptance criteria for this phase"
    next_safe_action: "Build the phase in its own worktree, then meet each criterion"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-022-003"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 3: run-cost-capture

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 003-run-cost-capture
**Level:** 2
**Status:** Draft
**Date:** 2026-12-12
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given the claude fixture, When a fixture run records, Then costUsd is 0.0421 and costSource is executor | `(cd $R && npx vitest run tests/run-cost.vitest.ts)` prints 0 failed, the claude case included | Unmet | - |
| AC-002 | REQ-002 | Given the codex fixture, When it is priced, Then the cost equals the hand-computed figure | The codex pricing case in `tests/run-cost.vitest.ts` prints 0 failed | Unmet | - |
| AC-003 | REQ-003 | Given output with no usage, When the record is written, Then costUsd is null and costSource is unreported | The unreported case prints 0 failed, and `rg -n 'costUsd: 0' $L` prints nothing | Unmet | - |
| AC-004 | REQ-004 | Given an old record with null cost, When `bots runs` reads it, Then it prints cost - | The runner suite prints 0 failed with the old-record fixture | Unmet | - |
| AC-005 | REQ-005 | Given tokens for an unknown model, When priced, Then the source names the model | The unpriced case prints 0 failed | Unmet | - |
| AC-006 | REQ-006 | Given the table, When read, Then it carries a URL and a date | `rg -n 'pricedAt' $L/run-cost.ts` prints one line with a date | Unmet | - |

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

Every row is Unmet until the phase is built in its own worktree and each criterion's command prints the stated result there.
<!-- /ANCHOR:closure -->
