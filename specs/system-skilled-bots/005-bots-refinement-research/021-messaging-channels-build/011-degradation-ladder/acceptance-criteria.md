---
title: "Acceptance Criteria: Phase 11: degradation-ladder"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "degradation ladder acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/021-messaging-channels-build/011-degradation-ladder"
    last_updated_at: "2026-12-13T07:30:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Rechecked every criterion after the review fixes"
    next_safe_action: "Coordinator reviews and merges into the integration branch"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-021-011"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 11: degradation-ladder

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 011-degradation-ladder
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
| AC-001 | REQ-001 | Given a buttons part with no fallback, When it is enqueued, Then the enqueue is refused | `npx vitest run --no-coverage tests/channel-queue.vitest.ts -t fallback` exits 0. Observed 2026-12-13: 7 passed, exit 0. A buttons part with no fallback or a blank one is refused `queue-fallback-missing`, one with no item `queue-rich-invalid`, and nothing is queued. Markdown and file parts with no fallback are refused the same way. Tests: `.skilled/skills/system-skilled-bots/runtime/tests/channel-queue.vitest.ts:1482` and `.skilled/skills/system-skilled-bots/runtime/tests/channel-queue.vitest.ts:1492` | Met | - |
| AC-002 | REQ-002 | Given a buttons part on Signal, When it is sent, Then it goes out as a numbered reply and the receipt says `numbered` | `npx vitest run --no-coverage tests/channel-transports.vitest.ts -t ladder` exits 0. Observed 2026-12-13: 8 passed, exit 0. The real Signal transport over the fake daemon posts the numbered fallback text and the part records `numbered`. The same part on Telegram posts its keyboard and records `buttons`, and a Markdown part on Signal records `plain`. Tests: `.skilled/skills/system-skilled-bots/runtime/tests/channel-transports.vitest.ts:5013`, `:5027` and `:5041` | Met | - |
| AC-003 | REQ-003 | Given Markdown with reserved characters, When Telegram sends it, Then it is escaped; When Telegram rejects the parse, Then the plain fallback goes out | `npx vitest run --no-coverage tests/channel-format.vitest.ts -t telegram` exits 0. Observed 2026-12-13: 7 passed, exit 0. `&`, `<` and `>` are escaped in text, code and link addresses, a text made only of them renders escaped, the parse mode is `HTML`, a 400 on a chunk sends it once more stripped with no parse mode and the part records `plain`. A fast-check property over 500 inputs finds no malformed output. Tests: `.skilled/skills/system-skilled-bots/runtime/tests/channel-format.vitest.ts:49`, `:56`, `:65`, `:175` and `:186` | Met | - |
| AC-004 | REQ-004 | Given a file part, When Telegram or Slack sends it, Then it is an upload; When Signal sends it, Then it is a link or host path | `npx vitest run --no-coverage tests/channel-transports.vitest.ts -t file` exits 0. Observed 2026-12-13: 6 passed, exit 0. Telegram posts `sendDocument` with the file, its name and the caption and records `upload`. Slack runs its three upload calls and shares under the thread. Signal posts the fallback naming the host path and records `link`. A refused upload and a file over the cap go out as the link, and a path outside the allowed roots is refused. Rechecked after the review: a slow Slack upload goes out as its link, an upload that may have landed ends `unknown` with its link as a separate message, a long Telegram caption sends the rest after the document, and the secret vault is refused. Tests: `.skilled/skills/system-skilled-bots/runtime/tests/channel-transports.vitest.ts:5082`, `:5101`, `:5137`, `:5178` and `:5191` | Met | - |
| AC-005 | REQ-005 | Given every adapter, When the conformance suite runs, Then each declares one thread model | `npx vitest run --no-coverage tests/channel-conformance.vitest.ts -t thread` exits 0. Observed 2026-12-13: 8 passed, exit 0. Every real transport's descriptor names one of the four models and matches the design table, and a delivery target keeps a thread only on Slack and Telegram. Tests: `.skilled/skills/system-skilled-bots/runtime/tests/channel-conformance.vitest.ts:189` and `:199` | Met | - |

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

Every criterion is met by a check that ran on the final state of the build worktree on 2026-12-13. The whole runtime suite is the coordinator's merge gate, per the builder brief, and is not one of these criteria. No live Telegram or Slack send was made.
<!-- /ANCHOR:closure -->
