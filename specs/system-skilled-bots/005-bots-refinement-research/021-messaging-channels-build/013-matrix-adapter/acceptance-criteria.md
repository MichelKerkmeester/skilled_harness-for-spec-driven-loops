---
title: "Acceptance Criteria: Phase 13: matrix-adapter"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "matrix adapter acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/021-messaging-channels-build/013-matrix-adapter"
    last_updated_at: "2026-12-12T20:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Authored the acceptance criteria for this phase"
    next_safe_action: "Build the phase, then mark each row with its evidence"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-021-013"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 13: matrix-adapter

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 013-matrix-adapter
**Level:** 2
**Status:** Draft
**Date:** 2026-12-12
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
| --- | --- | --- | --- | --- | --- |
| AC-001 | REQ-001 | Given an uncertain send, When it is repeated with the same transaction id, Then the fake homeserver holds one message | `npx vitest run --no-coverage tests/channel-matrix.vitest.ts -t txnId` exits 0 | Unmet | - |
| AC-002 | REQ-002 | Given a persisted `next_batch`, When the listener restarts, Then no earlier event is handled again | `npx vitest run --no-coverage tests/channel-matrix.vitest.ts -t resume` exits 0 | Unmet | - |
| AC-003 | REQ-003 | Given an encrypted room, When a prompt targets it, Then one refusal reply is sent and no plaintext prompt | `npx vitest run --no-coverage tests/channel-matrix.vitest.ts -t encrypted` exits 0 | Unmet | - |
| AC-004 | REQ-004 | Given a linked sender, When they reply with a choice number, Then the prompt resolves through the lock | `npx vitest run --no-coverage tests/channel-matrix.vitest.ts -t answer` exits 0 | Unmet | - |
| AC-005 | REQ-005 | Given the conformance table, When it includes Matrix, Then every row passes | `npx vitest run --no-coverage tests/channel-conformance.vitest.ts` exits 0 | Unmet | - |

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

Nothing is built yet, so every criterion is unmet until the phase lands and its checks run.
<!-- /ANCHOR:closure -->
