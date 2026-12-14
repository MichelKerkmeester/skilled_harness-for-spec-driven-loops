---
title: "Acceptance Criteria: Phase 10: email-channel"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "email channel acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/021-messaging-channels-build/010-email-channel"
    last_updated_at: "2026-12-13T07:30:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Marked every criterion Met with the evidence observed on the build worktree"
    next_safe_action: "Coordinator reviews and merges into the integration branch"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-021-010"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 10: email-channel

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 010-email-channel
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
| AC-001 | REQ-001 | Given the genuine fixture, When it is parsed, Then the prompt resolves; Given a forged header below the real one or a wrong authserv-id, Then it is refused | `npx vitest run --no-coverage tests/channel-email.vitest.ts -t forged` and `-t genuine` exit 0. Observed 2026-12-13: 1 passed each. The genuine reply records `open a PR` once, burns its reference, and a second copy answers nothing; the forged-below fixture, the wrong authserv-id, an unaligned `header.d` and an unstamped mail are each refused with no reply, and the genuine reply still answers after them. Reading any instance but the topmost makes `forged` fail. Since the review, `-t providers` also passes (1 passed): Gmail's stamp, which names the signer by `header.i` only, and Microsoft 365's stamp with no authserv-id, pinned by `none`, are trusted, each by an aligned `dkim=pass` as REQ-001 states. Another signer, a subdomain signer, a stamp with no signer and a `dmarc=pass` with no aligned DKIM pass stay refused, among them the re-check's probe of a topmost `dkim=fail`, `spf=pass` for a bounce subdomain and `dmarc=pass`. Tests: `.skilled/skills/system-skilled-bots/runtime/tests/channel-email.vitest.ts:486`, `.skilled/skills/system-skilled-bots/runtime/tests/channel-email.vitest.ts:515` and `.skilled/skills/system-skilled-bots/runtime/tests/channel-email.vitest.ts:544` | Met | - |
| AC-002 | REQ-002 | Given a reply with no token or another prompt's token, When it is parsed, Then it is refused | `npx vitest run --no-coverage tests/channel-email.vitest.ts -t token` exits 0. Observed 2026-12-13: 1 passed. No reference, another prompt's reference on a reply to this prompt's mail, the reference sent from another linked address and two references in one reply each answer nothing, and no reference is burnt. Test: `.skilled/skills/system-skilled-bots/runtime/tests/channel-email.vitest.ts:606` | Met | - |
| AC-003 | REQ-003 | Given an email that says `@bot run`, When it is read, Then no run starts and a refusal is sent | `npx vitest run --no-coverage tests/channel-email.vitest.ts -t "no start"` exits 0. Observed 2026-12-13: 1 passed. The request inbox stays empty and the address is queued `This email chat lacks the start verb, so no run was started.` Test: `.skilled/skills/system-skilled-bots/runtime/tests/channel-email.vitest.ts:658` | Met | - |
| AC-004 | REQ-004 | Given a fake clock, When 29 minutes pass, Then IDLE is re-issued; When the connection drops, Then it reconnects | `npx vitest run --no-coverage tests/channel-email.vitest.ts -t idle` exits 0. Observed 2026-12-13: 1 passed. A 29-minute wait ends the IDLE and a new one starts on the same connection; a wake on new mail leaves no stale wait; a drop marks the health record `failed`, waits 5 s, reconnects, reads the mail it missed once and marks it `ok`; mail present before the first connect is never read. Since the review, the re-issue also reads the inbox, so a mail the server never announced is answered then. Test: `.skilled/skills/system-skilled-bots/runtime/tests/channel-email.vitest.ts:824` | Met | - |
| AC-005 | REQ-005 | Given a prompt held by a chat and email, When the chat answers, Then email gets the answered-via note | `npx vitest run --no-coverage tests/channel-approval.vitest.ts -t email` exits 0. Observed 2026-12-13: 1 passed. Both chats hold the prompt after escalation, the Telegram press records it, and the address is queued `Prompt <id> was answered via telegram: Answered merge by ada.` with no rewrite entry for the mail. Test: `.skilled/skills/system-skilled-bots/runtime/tests/channel-approval.vitest.ts:1179` | Met | - |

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

Every criterion is met by a check that ran on the final state of the build worktree on 2026-12-13, against a local fake mail client. The whole runtime suite is the coordinator's merge gate, per the builder brief, and is not one of these criteria. No live mailbox check runs before operator action OA-3, which also approves the mail library the real client binds.
<!-- /ANCHOR:closure -->
