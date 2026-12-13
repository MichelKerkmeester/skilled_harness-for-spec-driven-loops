---
title: "Acceptance Criteria: Phase 17: sms-channel"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "sms channel acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/021-messaging-channels-build/017-sms-channel"
    last_updated_at: "2026-12-13T03:50:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Marked every criterion Met with evidence"
    next_safe_action: "Coordinator reviews and merges"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-021-017"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 17: sms-channel

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 017-sms-channel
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
| AC-001 | REQ-001 | Given a request with a missing or wrong signature, When it is posted, Then the webhook answers 403 and nothing reaches the shared path | `npx vitest run --no-coverage tests/channel-sms.vitest.ts -t signature` exits 0. Observed 2026-12-13: 2 passed, exit 0. A missing header, a wrong token, another URL, a tampered body and a non-base64 value each answer 403 with no seen record, no queue entry, no links change and the item still open; the same text with Twilio's signature then answers it. With the check switched off the case fails Test: `.skilled/skills/system-skilled-bots/runtime/tests/channel-sms.vitest.ts:309` | Met | - |
| AC-002 | REQ-002 | Given a linked number, When it texts `@bot run`, Then no run starts | `npx vitest run --no-coverage tests/channel-sms.vitest.ts -t "no start"` exits 0. Observed: 1 passed, exit 0. `@digest run the report` queues no request before or after a link; the linked phone gets the start refusal line, and `mayStartFromChat` returns `verb-refused` for start and chat Test: `.skilled/skills/system-skilled-bots/runtime/tests/channel-sms.vitest.ts:446` | Met | - |
| AC-003 | REQ-003 | Given the webhook, When it starts, Then it listens on 127.0.0.1 only | `npx vitest run --no-coverage tests/channel-sms.vitest.ts -t loopback` exits 0. Observed: 1 passed, exit 0, the bound address is `127.0.0.1` Test: `.skilled/skills/system-skilled-bots/runtime/tests/channel-sms.vitest.ts:298` | Met | - |
| AC-004 | REQ-004 | Given bodies `STOP`, `HELP` and `yes`, When they arrive, Then none answers a prompt | `npx vitest run --no-coverage tests/channel-sms.vitest.ts -t keyword` exits 0. Observed: 3 passed, exit 0. After the review: STOP, START, HELP, yes, no, an empty body and numbers glued to other text (`1st let me check`, `1.5`, `1-800 call me`, `1, wait no`, `2nd thoughts: no`, `1 sec`) from a linked phone holding a delivered yes or no prompt leave it open and queue no reply; the parser returns null for each Tests: `.skilled/skills/system-skilled-bots/runtime/tests/channel-sms.vitest.ts:276` and `.skilled/skills/system-skilled-bots/runtime/tests/channel-sms.vitest.ts:421` | Met | - |
| AC-005 | REQ-005 | Given a linked number, When it texts `2` twice, Then the prompt resolves once with choice 2 | `npx vitest run --no-coverage tests/channel-sms.vitest.ts -t answer` exits 0. Observed: 7 passed, exit 0. `2` resolves the item with `chat`, a Twilio retry of the same sid is dropped, a second `2` answers nothing, and one M07 reply is queued Test: `.skilled/skills/system-skilled-bots/runtime/tests/channel-sms.vitest.ts:363` | Met | - |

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

Every criterion is Met with observed evidence from the fake Twilio. The live text waits for the operator's Twilio account under OA-8.
<!-- /ANCHOR:closure -->
