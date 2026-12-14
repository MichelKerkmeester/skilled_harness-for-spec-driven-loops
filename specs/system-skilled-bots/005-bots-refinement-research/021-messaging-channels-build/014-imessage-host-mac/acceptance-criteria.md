---
title: "Acceptance Criteria: Phase 14: imessage-host-mac"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "imessage host mac acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/021-messaging-channels-build/014-imessage-host-mac"
    last_updated_at: "2026-12-13T05:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Marked every criterion Met with the evidence from the final state"
    next_safe_action: "Coordinator review and merge"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-021-014"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 14: imessage-host-mac

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 014-imessage-host-mac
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
| AC-001 | REQ-001 | Given `linux`, or `darwin` without `termsReviewed: true`, When the listener starts, Then it refuses with a message naming the missing condition | `npx vitest run --no-coverage tests/channel-imessage.vitest.ts -t gate` exits 0: 4 passed. Each refusal names `darwin` and `termsReviewed: true`, and the CLI run exits 4; cases at `.skilled/skills/system-skilled-bots/runtime/tests/channel-imessage.vitest.ts:253` | Met | - |
| AC-002 | REQ-002 | Given a linked handle, When it sends `@bot run`, Then no run starts and a refusal goes back | `npx vitest run --no-coverage tests/channel-imessage.vitest.ts -t "no start"` exits 0: 1 passed. The refusal reply is queued and the request inbox stays empty; case at `.skilled/skills/system-skilled-bots/runtime/tests/channel-imessage.vitest.ts:516` | Met | - |
| AC-003 | REQ-003 | Given the test files, When they are searched for the real database path, Then none is found | `rg -n "Library/Messages" .skilled/skills/system-skilled-bots/runtime/tests` prints nothing and exits 1; every test builds its fixture under the system temp folder; fixture builder at `.skilled/skills/system-skilled-bots/runtime/tests/channel-imessage.vitest.ts:252`. After review: the transport has no default database or sender, the CLI alone passes the real ones, and `-t "I/O guard"` exits 0, 1 passed: both real calls throw `imessage-real-io-refused-under-test` under the runner. After the re-check: under a test marker the opener refuses every database path that does not resolve inside the system temp folder, before any open; `-t "I/O guard"` exits 0, 2 passed | Met | - |
| AC-004 | REQ-004 | Given a linked handle, When it replies with a choice number, Then the prompt resolves | `npx vitest run --no-coverage tests/channel-imessage.vitest.ts -t answer` exits 0: 3 passed. A prompt drained to the linked handle resolves on a bare `1` and the handle is queued the answered line. After review, an SMS row, `yes`, `Y`, `no`, `n`, `1st`, `1.5`, `1 sec` and a `1` dated before the prompt answer nothing, and a yes or no prompt reads `Reply 1 for YES or 2 for NO.`; cases at `.skilled/skills/system-skilled-bots/runtime/tests/channel-imessage.vitest.ts:540` and `.skilled/skills/system-skilled-bots/runtime/tests/channel-imessage.vitest.ts:586` | Met | - |
| AC-005 | REQ-005 | Given a message containing quotes and AppleScript, When it is sent, Then the stub sees it as one argument and runs nothing else | `npx vitest run --no-coverage tests/channel-imessage.vitest.ts -t injection` exits 0: 2 passed. The text is the last argument, after `--`, and in no script line, a part starting `-e` sits after `--` too, and the real sender uses `execFile` with no shell; cases at `.skilled/skills/system-skilled-bots/runtime/tests/channel-imessage.vitest.ts:598` | Met | - |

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

Every criterion is met by a check that ran on the final state in worktree `715-r021-014`. The live run on a Mac is operator action OA-5 and is not one of these criteria.
<!-- /ANCHOR:closure -->
