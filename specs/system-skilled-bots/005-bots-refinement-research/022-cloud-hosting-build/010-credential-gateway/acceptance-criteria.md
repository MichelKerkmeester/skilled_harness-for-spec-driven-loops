---
title: "Acceptance Criteria: Phase 10: credential-gateway"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "credential gateway acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/022-cloud-hosting-build/010-credential-gateway"
    last_updated_at: "2026-12-12T20:30:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Authored the acceptance criteria for this phase"
    next_safe_action: "Build the phase in its own worktree, then meet each criterion"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-022-010"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 10: credential-gateway

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 010-credential-gateway
**Level:** 3
**Status:** Draft
**Date:** 2026-12-12
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given a fake upstream and a run token, When the child calls the gateway, Then the upstream sees the real key and the child env has none | `(cd $R && npx vitest run tests/gateway.vitest.ts)` prints 0 failed, the forward and env cases included | Unmet | - |
| AC-002 | REQ-002 | Given three bad tokens, When each calls, Then each gets 401 and the upstream sees nothing | The token cases print 0 failed | Unmet | - |
| AC-003 | REQ-003 | Given a 0.01 cap and a fake upstream reporting usage, When calls pass the cap, Then the next is refused and the run ends cost-capped | The cap case prints 0 failed | Unmet | - |
| AC-004 | REQ-004 | Given no gateway listening, When a routed run dispatches, Then it is refused | The fail-closed case prints 0 failed | Unmet | - |
| AC-005 | REQ-005 | Given a non-loopback bind setting, When the gateway starts, Then it exits with a named error | The bind case prints 0 failed | Unmet | - |
| AC-006 | REQ-006 | Given the seams, When the job installs, Then the units equal the goldens | `(cd $R && npx vitest run tests/systemd-backend.vitest.ts)` prints 0 failed with the gateway golden | Unmet | - |
| AC-007 | REQ-007 | Given a vault holding a subscription token, When the gateway loads keys, Then it ignores it | The subscription case prints 0 failed | Unmet | - |
| AC-008 | REQ-008 | Given a queued run that ended `cost-capped`, When the drain routes it, Then it is quarantined under `cost-capped` and never retried | `(cd $R && npx vitest run tests/request-queue.vitest.ts)` prints 0 failed with the `cost-capped` row; on the code before this phase that row routes to `retry` and fails | Unmet | - |
| AC-009 | REQ-009 | Given a request whose first run spent its 0.01 cap, When a retry, a resume and a recovery run of that request dispatch, Then each is refused `cost-capped` before any child starts, while a direct run with no request id keeps a ledger of its own | The ledger cases in `tests/gateway.vitest.ts` print 0 failed; on the code before this phase there is no ledger and they fail | Unmet | - |
| AC-010 | REQ-010 | Given `maxCostUsd` set and a model with no price entry, When the run dispatches and when the checker reads the bot, Then the run ends `cost-capped` with `unpriced:<model>` before any child starts and the checker reports the same refusal; with no cap the same model runs | The unpriced cases in `tests/gateway.vitest.ts` and `tests/bot-check.vitest.ts` print 0 failed; on the code before this phase the capped run dispatches and they fail | Unmet | - |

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

Every row is Unmet until the phase is built in its own worktree and each criterion's command prints the stated result there. AC-008 to AC-010 were added by the coordinator on 2026-12-13 from the verified Omega research, sections 2.1 and 2.2.
<!-- /ANCHOR:closure -->
