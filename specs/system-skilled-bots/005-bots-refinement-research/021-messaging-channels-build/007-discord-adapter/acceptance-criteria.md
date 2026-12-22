---
title: "Acceptance Criteria: Phase 7: discord-adapter"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "discord adapter acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/021-messaging-channels-build/007-discord-adapter"
    last_updated_at: "2026-12-22T00:00:00Z"
    last_updated_by: "claude-opus-5-6"
    recent_action: "Ticked the open criteria on the closeout runs"
    next_safe_action: "None: the phase is closed"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-021-007"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 7: discord-adapter

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 007-discord-adapter
**Level:** 2
**Status:** Complete
**Date:** 2026-12-13
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
| --- | --- | --- | --- | --- | --- |
| AC-001 | REQ-001 | Given a press on the fake Gateway, When the handler runs, Then a type 6 response is sent before the item lock and within 3 seconds | `npx vitest run --no-coverage tests/channel-discord.vitest.ts -t ack` exits 0: observed 5 passed, exit 0. The ack case's callback is `{type: 6}`, arrives under 3 s after the dispatch and finds no answer and no seen record | Met | - |
| AC-002 | REQ-002 | Given a persisted session, When the listener is killed and restarted, Then it sends resume and no identify | `npx vitest run --no-coverage tests/channel-discord.vitest.ts -t resume` exits 0: observed 3 passed, exit 0. A dropped socket and a relaunch each send op 6 with the kept session and sequence, one identify in total | Met | - |
| AC-003 | REQ-003 | Given the counter at the stop threshold, When the listener starts, Then it refuses and raises the health flag | `npx vitest run --no-coverage tests/channel-discord.vitest.ts -t "identify cap"` exits 0: observed 3 passed, exit 0. At 900 the start opens no socket and writes `discord-health.json` | Met | - |
| AC-004 | REQ-004 | Given a 401 from REST or the Gateway, When the transport sees it, Then the listener stops and does not retry | `npx vitest run --no-coverage tests/channel-discord.vitest.ts -t 401` exits 0: observed 3 passed, exit 0. A 4004 close and a REST 401 each leave one connection and a needs-you notice | Met | - |
| AC-005 | REQ-005 | Given the conformance table, When it includes Discord, Then every row passes | `npx vitest run --no-coverage tests/channel-conformance.vitest.ts` exits 0: observed 64 passed, exit 0, Discord at tier a with buttons and edit | Met | - |
| AC-006 | REQ-006 | Given a prompt 16 minutes old, When it is answered, Then the edit uses the bot-message edit | `npx vitest run --no-coverage tests/channel-discord.vitest.ts -t "late edit"` exits 0: observed 1 passed, exit 0. Sixteen minutes after the press the edit is `PATCH /channels/<chat>/messages/<id>` with the bot token | Met | - |
| AC-007 | REQ-007 | Given REST refuses the connection, When a send runs, Then the entry stays queued | `npx vitest run --no-coverage tests/channel-discord.vitest.ts -t offline` exits 0: observed 1 passed, exit 0. A refused port leaves the entry `queued` with 0 attempts and the pass stopped `channel-offline` | Met | - |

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

Every criterion is Met, each by a check run from the final state on 2026-12-13 against the fake Gateway and REST server. The whole bots suite passed on 2026-12-21: 3,558 passed, 10 skipped, 0 failed, 148 files.
<!-- /ANCHOR:closure -->
