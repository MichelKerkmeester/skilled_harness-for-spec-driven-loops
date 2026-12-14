---
title: "Acceptance Criteria: Phase 16: teams-channel"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "teams channel acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/021-messaging-channels-build/016-teams-channel"
    last_updated_at: "2026-12-12T20:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Authored the acceptance criteria for this phase"
    next_safe_action: "Build the phase, then mark each row with its evidence"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-021-016"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 16: teams-channel

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 016-teams-channel
**Level:** 2
**Status:** Complete
**Date:** 2026-12-12
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
| --- | --- | --- | --- | --- | --- |
| AC-001 | REQ-001 | Given a token with a wrong issuer, audience, expiry or signature, When it is posted, Then the webhook answers 401 and nothing reaches the shared path | `npx vitest run --no-coverage tests/channel-teams.vitest.ts -t forged` exits 0. Observed 2026-12-13: 2 passed, exit 0. Wrong issuer, audience, expiry and signature, no header and a token for another service address each answer 401, the parser spy stays empty, and no seen record, queue entry or conversation record is written. Tests: `.skilled/skills/system-skilled-bots/runtime/tests/channel-teams.vitest.ts:345` and `.skilled/skills/system-skilled-bots/runtime/tests/channel-teams.vitest.ts:374` | Met | - |
| AC-002 | REQ-002 | Given the webhook, When it starts, Then it listens on 127.0.0.1 only | `npx vitest run --no-coverage tests/channel-teams.vitest.ts -t loopback` exits 0. Observed 2026-12-13: 1 passed, exit 0. The bound host is 127.0.0.1, and a call to the machine's non-loopback IPv4 address on the same port is refused. Test: `.skilled/skills/system-skilled-bots/runtime/tests/channel-teams.vitest.ts:414` | Met | - |
| AC-003 | REQ-003 | Given a card prompt, When a linked user submits a choice twice, Then the prompt resolves once | `npx vitest run --no-coverage tests/channel-teams.vitest.ts -t card` exits 0. Observed 2026-12-13: 2 passed, exit 0. Two submits of choice 1 record `email` once and queue M07 then M08, a redelivered submit is dropped, the answered card is replaced with no buttons, and an unlinked user's press answers nothing. Tests: `.skilled/skills/system-skilled-bots/runtime/tests/channel-teams.vitest.ts:517` and `.skilled/skills/system-skilled-bots/runtime/tests/channel-teams.vitest.ts:568` | Met | - |
| AC-004 | REQ-004 | Given an unknown key id, When two activities arrive in one minute, Then the key set is fetched at most once | `npx vitest run --no-coverage tests/channel-teams.vitest.ts -t "key refresh"` exits 0. Observed 2026-12-13: 1 passed, exit 0. Two unknown key ids 29 seconds apart draw one key set read, and a rotated key published after a minute is fetched and accepted. Test: `.skilled/skills/system-skilled-bots/runtime/tests/channel-teams.vitest.ts:594` | Met | - |
| AC-005 | REQ-005 | Given the conformance table, When it includes Teams, Then every row passes | `npx vitest run --no-coverage tests/channel-conformance.vitest.ts` exits 0. Observed 2026-12-13: 61 passed, exit 0, with `teams sendText`, `buttons` and `edit` R3 R4 R5 and `teams react` and `file` R1 R2 | Met | - |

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

Every criterion is met by a check that ran on the final state of the build worktree on 2026-12-13. The whole runtime suite is the coordinator's merge gate, per the builder brief, and is not one of these criteria. No live Teams check runs before operator action OA-7.
<!-- /ANCHOR:closure -->
