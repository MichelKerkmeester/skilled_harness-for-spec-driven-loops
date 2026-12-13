---
title: "Acceptance Criteria: Phase 4: per-part-cursor"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "per part cursor acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/021-messaging-channels-build/004-per-part-cursor"
    last_updated_at: "2026-12-13T02:40:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Marked every criterion Met with the observed evidence"
    next_safe_action: "Coordinator review and merge"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-021-004"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 4: per-part-cursor

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 004-per-part-cursor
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
| AC-001 | REQ-001 | Given a five-part message, When part 3 fails with an uncertain error and the drain runs again after a reset, Then parts 1 and 2 were sent once and part 3 is `unknown`; and When part 3 fails offline, Then the next drain sends parts 3 to 5 only | `npx vitest run --no-coverage tests/channel-queue.vitest.ts -t "part cursor"` exits 0. Observed 2026-12-13: 10 passed, exit 0. The uncertain case ends part 3 and the entry `unknown` with parts 1 and 2 recorded and nothing posted on the next drain, and the offline case posts parts 3 to 5 only Tests: `.skilled/skills/system-skilled-bots/runtime/tests/channel-queue.vitest.ts:1105` and `.skilled/skills/system-skilled-bots/runtime/tests/channel-queue.vitest.ts:1127` | Met | - |
| AC-002 | REQ-002 | Given the v1 fixture on disk, When the drain runs, Then it delivers with the same receipt as before and the file is rewritten as v2 only after its state changes | `npx vitest run --no-coverage tests/channel-queue.vitest.ts -t migration` exits 0. Observed: 3 passed, exit 0. The fixture file is byte-identical after a listing and is schema 2 with receipt `m-1`, `m-2` after the drain Test: `.skilled/skills/system-skilled-bots/runtime/tests/channel-queue.vitest.ts:1355` | Met | - |
| AC-003 | REQ-003 | Given part 3 fails with `ECONNREFUSED`, When the drain records it, Then the entry is `queued` with its attempt count unchanged | `npx vitest run --no-coverage tests/channel-queue.vitest.ts -t "offline part"` exits 0. Observed: 1 passed, exit 0, with the entry `queued` and `attempts` 0 after `ECONNREFUSED` on part 3 Test: `.skilled/skills/system-skilled-bots/runtime/tests/channel-queue.vitest.ts:1105` | Met | - |
| AC-004 | REQ-004 | Given a delivered five-part entry, When the thread lookup runs, Then it returns part 1's id | `npx vitest run --no-coverage tests/channel-queue.vitest.ts -t thread` exits 0. Observed: 5 passed, exit 0, the follow-up's `threadId` is part 1's id `101` Test: `.skilled/skills/system-skilled-bots/runtime/tests/channel-queue.vitest.ts:1324` | Met | - |
| AC-005 | REQ-005 | Given random failure points, When the property test runs, Then no part is ever sent twice | `npx vitest run --no-coverage tests/queue-property.vitest.ts` exits 0. Observed: 2 passed, exit 0, 80 seeded runs of the parts law over random failures, crashes between parts and two drains at once. It fails when the resume rule always re-cuts from part 0, and when a stopped drain's entry is resumed instead of ended `unknown` Test: `.skilled/skills/system-skilled-bots/runtime/tests/queue-property.vitest.ts:233` | Met | - |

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

Every criterion is met by a check that ran on the final state of the build worktree on 2026-12-13. The whole runtime suite is the coordinator's merge gate, per the builder brief, and is not one of these criteria.
<!-- /ANCHOR:closure -->
