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
    recent_action: "Met every criterion in the build worktree"
    next_safe_action: "Coordinator review and merge"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-022-010"
      parent_session_id: null
    completion_pct: 100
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
**Status:** Complete
**Date:** 2026-12-12
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given a fake upstream and a run token, When the child calls the gateway, Then the upstream sees the real key and the child env has none | `.skilled/skills/system-skilled-bots/runtime/tests/gateway.vitest.ts:214` and `.skilled/skills/system-skilled-bots/runtime/tests/gateway.vitest.ts:514`: `tests/gateway.vitest.ts` 24 passed, 0 failed: the forward case sees the vault key upstream and no token, and the routed dispatch case finds no key or host marker in the child env | Met | - |
| AC-002 | REQ-002 | Given three bad tokens, When each calls, Then each gets 401 and the upstream sees nothing | `.skilled/skills/system-skilled-bots/runtime/tests/gateway.vitest.ts:234`: The token case passes: missing, unknown, expired, other-run and other-provider tokens each get 401, and the fake upstream records 0 calls | Met | - |
| AC-003 | REQ-003 | Given a 0.01 cap and a fake upstream reporting usage, When calls pass the cap, Then the next is refused and the run ends cost-capped | `.skilled/skills/system-skilled-bots/runtime/tests/gateway.vitest.ts:259`, `.skilled/skills/system-skilled-bots/runtime/tests/gateway.vitest.ts:280` and `.skilled/skills/system-skilled-bots/runtime/tests/gateway.vitest.ts:631`: The cap case and the routed bot case pass: the third call gets 402, the run ends `cost-capped` and its record shows `costSource: "gateway"` with `costUsd: 0.018`. The fan-out case passes: six calls that arrive together and reserve $0.009 each under a $0.01 cap forward one, refuse five `cap-in-flight` and settle $0.009 | Met | - |
| AC-004 | REQ-004 | Given no gateway listening, When a routed run dispatches, Then it is refused | `.skilled/skills/system-skilled-bots/runtime/tests/gateway.vitest.ts:550`: Both fail-closed cases pass: no endpoint and a stale endpoint each end `gateway-unavailable` with no child and 0 upstream calls | Met | - |
| AC-005 | REQ-005 | Given a non-loopback bind setting, When the gateway starts, Then it exits with a named error | `.skilled/skills/system-skilled-bots/runtime/tests/gateway.vitest.ts:206`: The bind case passes for five non-loopback addresses, each `gateway-bind-refused` | Met | - |
| AC-006 | REQ-006 | Given the seams, When the job installs, Then the units equal the goldens | `.skilled/skills/system-skilled-bots/runtime/tests/systemd-backend.vitest.ts:94` and `.skilled/skills/system-skilled-bots/runtime/tests/systemd-backend.vitest.ts:283`: `tests/systemd-backend.vitest.ts` 18 passed, 0 failed, the gateway plist and service goldens and the systemd install included | Met | - |
| AC-007 | REQ-007 | Given a vault holding a subscription token, When the gateway loads keys, Then it ignores it | `.skilled/skills/system-skilled-bots/runtime/tests/gateway.vitest.ts:409`: The subscription case passes: only the two API-key names are read, a login value is dropped, and an Anthropic call with no key gets 503 with 0 upstream calls | Met | - |
| AC-008 | REQ-008 | Given a queued run that ended `cost-capped`, When the drain routes it, Then it is quarantined under `cost-capped` and never retried | `.skilled/skills/system-skilled-bots/runtime/tests/request-queue.vitest.ts:459`: `tests/request-queue.vitest.ts` 58 passed, 0 failed; with `COST_CAPPED` removed from the set the row failed `expected 'retry' to be 'quarantine'` | Met | - |
| AC-009 | REQ-009 | Given a request whose first run spent its 0.01 cap, When a retry, a resume and a recovery run of that request dispatch, Then each is refused `cost-capped` before any child starts, while a direct run with no request id keeps a ledger of its own | `.skilled/skills/system-skilled-bots/runtime/tests/gateway.vitest.ts:577` and `.skilled/skills/system-skilled-bots/runtime/tests/gateway.vitest.ts:590`: The ledger cases pass: the retry, resume and recovery are each refused unstarted and a direct run spends $0.009; with a run-id key the retry dispatched and the case failed | Met | - |
| AC-010 | REQ-010 | Given `maxCostUsd` set and a model with no price entry, When the run dispatches and when the checker reads the bot, Then the run ends `cost-capped` with `unpriced:<model>` before any child starts and the checker reports the same refusal; with no cap the same model runs | `.skilled/skills/system-skilled-bots/runtime/tests/gateway.vitest.ts:611`, `.skilled/skills/system-skilled-bots/runtime/tests/definition.vitest.ts:172` and `.skilled/skills/system-skilled-bots/runtime/tests/bot-check.vitest.ts:232`: The unpriced cases in `tests/gateway.vitest.ts`, `tests/definition.vitest.ts` and `tests/bot-check.vitest.ts` pass; without the pre-run check the capped unpriced run dispatched and the case failed | Met | - |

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

Every row is Met in worktree `736-r022-010`. The targeted set of 18 files gave 678 passed, 0 failed, and the type check exited 0. The whole bots suite passed on 2026-12-21: 3,558 passed, 10 skipped, 0 failed, 148 files. AC-008 to AC-010 were added by the coordinator on 2026-12-13 from the verified Omega research, sections 2.1 and 2.2.
<!-- /ANCHOR:closure -->
