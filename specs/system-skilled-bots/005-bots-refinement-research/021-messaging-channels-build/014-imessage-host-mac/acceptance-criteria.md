---
title: "Acceptance Criteria: Phase 14: imessage-host-mac"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "imessage host mac acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/021-messaging-channels-build/014-imessage-host-mac"
    last_updated_at: "2026-12-12T20:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Authored the acceptance criteria for this phase"
    next_safe_action: "Build the phase, then mark each row with its evidence"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-021-014"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 14: imessage-host-mac

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 014-imessage-host-mac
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
| AC-001 | REQ-001 | Given `linux`, or `darwin` without `termsReviewed: true`, When the listener starts, Then it refuses with a message naming the missing condition | `npx vitest run --no-coverage tests/channel-imessage.vitest.ts -t gate` exits 0 | Unmet | - |
| AC-002 | REQ-002 | Given a linked handle, When it sends `@bot run`, Then no run starts and a refusal goes back | `npx vitest run --no-coverage tests/channel-imessage.vitest.ts -t "no start"` exits 0 | Unmet | - |
| AC-003 | REQ-003 | Given the test files, When they are searched for the real database path, Then none is found | `rg -n "Library/Messages" .skilled/skills/system-skilled-bots/runtime/tests` prints nothing | Unmet | - |
| AC-004 | REQ-004 | Given a linked handle, When it replies with a choice number, Then the prompt resolves | `npx vitest run --no-coverage tests/channel-imessage.vitest.ts -t answer` exits 0 | Unmet | - |
| AC-005 | REQ-005 | Given a message containing quotes and AppleScript, When it is sent, Then the stub sees it as one argument and runs nothing else | `npx vitest run --no-coverage tests/channel-imessage.vitest.ts -t injection` exits 0 | Unmet | - |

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
