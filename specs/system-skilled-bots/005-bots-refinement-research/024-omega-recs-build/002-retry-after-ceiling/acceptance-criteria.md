---
title: "Acceptance Criteria: Phase 2: retry-after-ceiling"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "retry after ceiling acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/024-omega-recs-build/002-retry-after-ceiling"
    last_updated_at: "2026-12-13T08:27:19Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Authored the acceptance criteria for this phase"
    next_safe_action: "Build the phase in its own worktree, then meet each criterion"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-024-002"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 2: retry-after-ceiling

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 002-retry-after-ceiling
**Level:** 2
**Status:** Draft
**Date:** 2026-12-13
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

Every Verification cell names a case in `$R/tests/channel-queue-retry-ceiling.vitest.ts` (or a doc check) that fails on the code before the change, and passes after it. `$R` is `.skilled/skills/system-skilled-bots/runtime` and `$S` is `.skilled/skills/system-skilled-bots`. Every case uses `fakeTransport`, so no real provider is reached.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given a queued entry and a fake send that fails retryable with `retryAfterMs` one above the ceiling, When one drain runs, Then the entry reads `failed`, `nextAttemptAt` null, kind `retry-after-too-long`, the report's `failed` is 1 and `listDeadLetters` lists the key | Case `fails a send whose asked wait is above the ceiling`. Before the change the entry stays `queued` with a far `nextAttemptAt`, so it fails. `(cd $R && npx vitest run tests/channel-queue-retry-ceiling.vitest.ts)` prints 0 failed after | Pending | - |
| AC-002 | REQ-002 | Given asked waits of exactly the ceiling and of 9,000 ms, When one drain runs for each, Then both stay `queued` with `nextAttemptAt` at `now + wait` | Case `honours an asked wait at or below the ceiling`. It reads `RETRY_AFTER_CEILING_MS`, which does not exist before the change, so it fails there | Pending | - |
| AC-003 | REQ-003 | Given two entries for one chat and a fake whose first send asks for two hours, When two drains run at the same instant, Then the second entry is sent and carries no `waits for` note | Case `frees the chat behind a send failed by the ceiling`. Before the change the second entry stays queued behind the head, so it fails | Pending | - |
| AC-004 | REQ-004 | Given the module, When the test imports `RETRY_AFTER_CEILING_MS`, Then it equals `3_600_000` | Case `pins the ceiling at one hour`. The export is missing before the change, so it fails | Pending | - |
| AC-005 | REQ-005 | Given an entry with an item id and an `afterFailed` spy, When the ceiling fails it, Then the spy is called once with that entry | Case `runs the failed hook for a prompt failed by the ceiling`. Before the change the entry is queued and the spy is never called, so it fails | Pending | - |
| AC-006 | REQ-006 | Given the failed entry from AC-001 read back from disk, When its error is inspected, Then it holds exactly the five fields, `retryable` false, `sentBeforeError` false, and the message equals `rate-limited: HTTP 429 (the provider asked to wait 3601 s, above the 3600 s ceiling)` | Case `stores the ceiling error without the asked wait`. Before the change the stored kind is `rate-limited`, so it fails | Pending | - |
| AC-007 | REQ-007 | Given the dead letter from AC-001, When `resendDeadLetter` runs for its key, Then it returns ok and a fresh `queued` entry exists | Case `resends a dead letter failed by the ceiling`. Before the change the entry is no dead letter and the call returns `queue-not-dead-letter`, so it fails | Pending | - |
| AC-008 | REQ-008 | Given the docs after the change, When they are searched, Then the reference page names the kind twice and the tests README names the new file | `rg -c 'retry-after-too-long' $S/skilled-bot-execution/references/messaging-channels.md` prints 2 and `rg -c 'channel-queue-retry-ceiling' $R/tests/README.md` prints 1. Both print nothing before the change | Pending | - |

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

Every row is Pending until the phase is built in its own worktree and each criterion's check prints the stated result there.
<!-- /ANCHOR:closure -->
