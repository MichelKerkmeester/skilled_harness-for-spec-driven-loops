---
title: "Acceptance Criteria: Phase 15: web-push-pwa"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "web push pwa acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/021-messaging-channels-build/015-web-push-pwa"
    last_updated_at: "2026-12-13T04:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Marked every criterion with its evidence"
    next_safe_action: "Review, then merge into the integration branch"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-021-015"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 15: web-push-pwa

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 015-web-push-pwa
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
| AC-001 | REQ-001 | Given a prompt, When its push is built, Then the decrypted payload holds a title and a link and no prompt text | `npx vitest run --no-coverage tests/channel-webpush.vitest.ts -t "no prompt text"` exits 0: 2 passed, 9 skipped. The fake push service decrypts the push with the device key: keys are exactly `title` and `url`, and neither the question, a choice, the item id nor a token appears | Met | - |
| AC-002 | REQ-002 | Given a valid token, When it is posted twice, Then the prompt resolves once and the second post is refused; Given a forged token, Then it is refused | `-t replay` exits 0 (1 passed): the first post records `merge` by ada, the second answers 409 `webpush-token-replayed` and the item's answer is unchanged. `-t forged` exits 0 (1 passed): a token under another key and another choice's token both answer 403 `webpush-token-forged` and record nothing. With the burn check removed, the replay case fails | Met | - |
| AC-003 | REQ-003 | Given the page server, When it starts, Then it listens on 127.0.0.1 only | `-t loopback` exits 0 (1 passed): the bound address is `127.0.0.1`, the page carries the content security policy, and the address clears after stop | Met | - |
| AC-004 | REQ-004 | Given the published vectors, When the module encrypts them, Then the output matches | `-t vectors` exits 0 (3 passed): the body equals the RFC 8291 header and ciphertext byte for byte, each derived key (ECDH secret, PRK_key, IKM, PRK, CEK, nonce) matches, the public key derives from the private one, and a VAPID token verifies under the stored key | Met | - |
| AC-005 | REQ-005 | Given an answer from an actor off the roster, When it is posted, Then it is refused | `-t roster` exits 0 (1 passed): a device linked to `mallory` gets the roster refusal line with reason `answer-not-approver`, and the item stays unanswered | Met | - |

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

Every criterion is met with a check that was run from the final state on 2026-12-13. The live push to a phone waits for operator action OA-6 and is not a criterion here.
<!-- /ANCHOR:closure -->
