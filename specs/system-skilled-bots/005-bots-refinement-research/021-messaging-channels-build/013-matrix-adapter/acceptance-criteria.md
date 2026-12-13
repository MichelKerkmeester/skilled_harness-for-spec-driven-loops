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
    last_updated_at: "2026-12-13T07:30:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Marked every criterion with the evidence the build observed"
    next_safe_action: "Review, then merge into the integration branch"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-021-013"
      parent_session_id: null
    completion_pct: 95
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
**Status:** Complete
**Date:** 2026-12-13
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
| --- | --- | --- | --- | --- | --- |
| AC-001 | REQ-001 | Given an uncertain send, When it is repeated with the same transaction id, Then the fake homeserver holds one message | `npx vitest run --no-coverage tests/channel-matrix.vitest.ts -t txnId` exits 0. Observed 2026-12-13: 5 passed, exit 0, and after the review fixes 7 passed, with five uncertain tries and a retry refused 403 each ending `unknown`, never `failed`, and the prompt kept in the answer index. A send that timed out after the fake homeserver stored the event ends `queued` with `mayHaveLanded` (may have landed, safe to repeat), the next drain repeats the PUT under the same id and the room holds one message; a lost answer on part 2 resumes at part 2 under its own id and part 1 is posted once Tests: `.skilled/skills/system-skilled-bots/runtime/tests/channel-matrix.vitest.ts:319` and `.skilled/skills/system-skilled-bots/runtime/tests/channel-matrix.vitest.ts:346` | Met | - |
| AC-002 | REQ-002 | Given a persisted `next_batch`, When the listener restarts, Then no earlier event is handled again | `npx vitest run --no-coverage tests/channel-matrix.vitest.ts -t resume` exits 0. Observed: 5 passed, exit 0. A new transport's first sync sends the saved `since`, and an event the homeserver hands over again is dropped by its seen record, so one reply exists per event Test: `.skilled/skills/system-skilled-bots/runtime/tests/channel-matrix.vitest.ts:407` | Met | - |
| AC-003 | REQ-003 | Given an encrypted room, When a prompt targets it, Then one refusal reply is sent and no plaintext prompt | `npx vitest run --no-coverage tests/channel-matrix.vitest.ts -t encrypted` exits 0. Observed: 2 passed, exit 0. The prompt ends `failed` with `room-encrypted`, the fake homeserver holds only the one refusal line after two prompts, and no posted event carries the prompt text Tests: `.skilled/skills/system-skilled-bots/runtime/tests/channel-matrix.vitest.ts:487` and `.skilled/skills/system-skilled-bots/runtime/tests/channel-matrix.vitest.ts:517` | Met | - |
| AC-004 | REQ-004 | Given a linked sender, When they reply with a choice number, Then the prompt resolves through the lock | `npx vitest run --no-coverage tests/channel-matrix.vitest.ts -t answer` exits 0. Observed: 7 passed, exit 0. A linked sender's quoted reply `2` records `open a PR` by ada on `channel:matrix` through the answer path, queues M07 and rewrites the prompt with an `m.replace` of its event Test: `.skilled/skills/system-skilled-bots/runtime/tests/channel-matrix.vitest.ts:549` | Met | - |
| AC-005 | REQ-005 | Given the conformance table, When it includes Matrix, Then every row passes | `npx vitest run --no-coverage tests/channel-conformance.vitest.ts` exits 0. Observed: passed whole inside the 19-file gate run (806 passed, exit 0), and again after the merge with the integration branch inside the 19-file gate run (875 passed, exit 0, 60 driver cases across every channel), with 5 Matrix driver cases (buttons, react and file refused before any call; sendText and edit return a receipt under one key) and Matrix in the IO-02, IO-14, IO-19, IO-20 and IO-38 chat-transport checks | Met | - |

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

Every criterion is met by a check that ran on the final state of the build worktree on 2026-12-13, against a fake homeserver on a loopback port. The whole runtime suite is the coordinator's merge gate, per the builder brief, and is not one of these criteria. The live room check waits for the operator's account and token under OA-4.
<!-- /ANCHOR:closure -->
