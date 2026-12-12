---
title: "Acceptance Criteria: Phase 5: listener-health-and-retention"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "listener health and retention acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/020-bots-logic-build/005-listener-health-and-retention"
    last_updated_at: "2026-12-12T20:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Authored the acceptance criteria for this phase"
    next_safe_action: "Build the phase, then mark each row with its evidence"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-020-005"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 5: listener-health-and-retention

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 005-listener-health-and-retention
**Level:** 2
**Status:** Draft
**Date:** 2026-12-12
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one. Run each verification from the build worktree root with the variables of `tasks.md` set.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given a listener with 3 consecutive failures, When status runs, Then its row reads degraded | `npx vitest run --no-coverage tests/status.vitest.ts -t 'listener'` prints 0 failed | Unmet | - |
| AC-002 | REQ-001 | Given a listener stopped by a rejected credential, When status runs, Then its row reads credential-rejected | The credential-rejected case in the same test passes | Unmet | - |
| AC-003 | REQ-002 | Given a listener job, When it renders, Then launchd carries KeepAlive SuccessfulExit false and systemd carries Restart=on-failure | `npx vitest run --no-coverage tests/installer.vitest.ts tests/systemd-backend.vitest.ts` prints 0 failed | Unmet | - |
| AC-004 | REQ-003 | Given an agent log over the cap, When status runs, Then the log holds at most the cap and ends with its newest line | `npx vitest run --no-coverage tests/status-index.vitest.ts -t 'agent log'` prints 0 failed | Unmet | - |
| AC-005 | REQ-004 | Given a conversation older than conversationDays, When status runs, Then it is deleted; with 0 it stays | `npx vitest run --no-coverage tests/status-index.vitest.ts -t 'conversation'` prints 0 failed | Unmet | - |
| AC-006 | REQ-005 | Given a degraded listener, When the screen draws health, Then the line names it | `cargo test --locked --lib health` prints 0 failed | Unmet | - |
| AC-007 | REQ-005 | Given a degraded listener, When /doctor:bots runs, Then it names the listener | `npx vitest run --no-coverage tests/command-assets.vitest.ts` prints 0 failed with the doctor asset case | Unmet | - |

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
