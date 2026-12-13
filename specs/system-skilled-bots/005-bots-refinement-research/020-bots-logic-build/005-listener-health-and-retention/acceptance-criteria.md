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
    last_updated_at: "2026-12-13T02:50:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Marked every criterion Met with its evidence"
    next_safe_action: "Review and merge into the integration branch"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-020-005"
      parent_session_id: null
    completion_pct: 100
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
**Status:** Complete
**Date:** 2026-12-12
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one. Run each verification from the build worktree root with the variables of `tasks.md` set.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given a listener with 3 consecutive failures, When status runs, Then its row reads degraded | `status.vitest.ts -t listener` 6 passed, 0 failed; the degraded case reads `degraded` at 3 failures and `up` at 2 | Met | - |
| AC-002 | REQ-001 | Given a listener stopped by a rejected credential, When status runs, Then its row reads credential-rejected | The credential-rejected case passes in the same run, with and without the lease | Met | - |
| AC-003 | REQ-002 | Given a listener job, When it renders, Then launchd carries KeepAlive SuccessfulExit false and systemd carries Restart=on-failure | `installer.vitest.ts` and `systemd-backend.vitest.ts` pass in the 16-file run (603 passed, 0 failed); `KeepAlive` equals `{SuccessfulExit: false}` and the unit holds `Restart=on-failure` | Met | - |
| AC-004 | REQ-003 | Given an agent log over the cap, When status runs, Then the log holds at most the cap and ends with its newest line | Runs in two places, observed in both: a running listener's tick at most every 5 minutes (`channel-queue.vitest.ts -t 'retention sweep'` passes) and the status rebuild's retention pass (`status-index.vitest.ts -t 'agent log'` 4 passed, 0 failed). A plain status read applies none. The log is at most 1 MiB and ends with its newest line | Met | - |
| AC-005 | REQ-004 | Given a conversation older than conversationDays, When status runs, Then it is deleted; with 0 it stays | Same two places: the listener tick sweep test removes the old conversation and keeps all at 0 or with an unreadable config; `status-index.vitest.ts -t conversation` 4 passed, 0 failed; a 2019 conversation stays with 0 days | Met | - |
| AC-006 | REQ-005 | Given a degraded listener, When the screen draws health, Then the line names it | `cargo test --locked --lib health` 12 passed, 0 failed, with `health_degraded_and_credential_rejected_listeners_are_named`; the header flag names the same states, `cargo test --locked --lib header` 10 passed | Met | - |
| AC-007 | REQ-005 | Given a degraded listener, When /doctor:bots runs, Then it names the listener | `command-assets.vitest.ts` passes with the `/doctor:bots listener leg` cases (30 passed with cli-setup, 0 failed) | Met | - |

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

Every criterion is Met with the evidence observed on 2026-12-13, after the review fixes. The retention criteria hold in normal use: a running listener applies both bounds from its tick at most every 5 minutes, and the status rebuild applies them too. A plain status read applies no retention by the status module's design.
<!-- /ANCHOR:closure -->
