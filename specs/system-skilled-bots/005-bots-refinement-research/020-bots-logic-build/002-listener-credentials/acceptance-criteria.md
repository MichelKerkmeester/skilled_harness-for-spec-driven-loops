---
title: "Acceptance Criteria: Phase 2: listener-credentials"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "listener credentials acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/020-bots-logic-build/002-listener-credentials"
    last_updated_at: "2026-12-12T20:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Marked every criterion Met with observed evidence"
    next_safe_action: "Review and merge into the integration branch"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-020-002"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 2: listener-credentials

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 002-listener-credentials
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
| AC-001 | REQ-001 | Given a Telegram fixture that answers getUpdates with 401, When the listener starts, Then it raises one item and returns with no second poll | `npx vitest run --no-coverage tests/listener-credentials.vitest.ts -t 'telegram'` prints 0 failed Observed 2026-12-12: `Tests  2 passed | 4 skipped (6)`; the case asserts one `getUpdates` call, no wait, one open `failure-notice` with bot id `listen:telegram`. | Met | - |
| AC-002 | REQ-002 | Given a Slack fixture whose apps.connections.open answers token_revoked, When the listener starts, Then it raises one item and returns | `npx vitest run --no-coverage tests/listener-credentials.vitest.ts -t 'slack'` prints 0 failed Observed 2026-12-12: `Tests  2 passed | 4 skipped (6)`; the case asserts one `apps.connections.open` call and one open notice naming both Slack secrets. | Met | - |
| AC-003 | REQ-003 | Given an open rejection item, When the listener restarts with the same token, Then no second item opens | The restart case in the same file passes Observed 2026-12-12: `-t restart` printed `Tests  1 passed | 5 skipped (6)`; a second listener reuses the open notice, and after `dismiss` a third raises a fresh one. The CLI restart through the probe is covered by the `rejected` case of AC-005. | Met | - |
| AC-004 | REQ-004 | Given ten transient failures, When the listener retries, Then the waits double to at most 60 s and two log lines are written | `npx vitest run --no-coverage tests/listener-credentials.vitest.ts -t 'backoff'` prints 0 failed Observed 2026-12-12: `Tests  3 passed | 3 skipped (6)`; waits `5000, 10000, 20000, 40000, 60000` then `60000` five more times, and two log lines. | Met | - |
| AC-005 | REQ-005 | Given a rejection, When the listen verb ends, Then it exits 0 and prints one line naming the channel and item id | `npx vitest run --no-coverage tests/cli-channel.vitest.ts -t 'rejected'` prints 0 failed Observed 2026-12-12 after the review fixes: `Tests  2 passed | 24 skipped (26)`; exit 0 and the line `bots: telegram rejected the credential: set a new one with bots secret set telegram; needs-you item <id>`, both mid-loop and on the restart probe, and exit 1 with the no-item line when the notice cannot be written. | Met | - |
| AC-006 | REQ-004 | Given the Signal listener, When it moves onto the shared backoff, Then its reconnect tests pass unchanged | `npx vitest run --no-coverage tests/channel-transports.vitest.ts -t 'signal'` prints 0 failed Observed 2026-12-12: `Tests  9 passed | 75 skipped (84)`, the Signal reconnect waits `[2000, 4000, 8000]` assertion unchanged. | Met | - |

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

Every criterion is met with the evidence observed in this worktree on 2026-12-12.
<!-- /ANCHOR:closure -->
