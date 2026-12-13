---
title: "Acceptance Criteria: Phase 12: grants-and-secrets"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "grants and secrets acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/020-bots-logic-build/012-grants-and-secrets"
    last_updated_at: "2026-12-12T20:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Authored the acceptance criteria for this phase"
    next_safe_action: "Build the phase, then mark each row with its evidence"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-020-012"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 12: grants-and-secrets

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 012-grants-and-secrets
**Level:** 2
**Status:** Draft
**Date:** 2026-12-12
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one. Run each verification from the build worktree root with the variables of `tasks.md` set.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given this phase, When its decision record is read, Then ADR-001 to ADR-003 exist | `rg -c '^### ADR-00[123]' $P/decision-record.md` prints 3 | Unmet | - |
| AC-002 | REQ-002 | Given a send grant for channel A, When the bot sends to channel B, Then it asks | `npx vitest run --no-coverage tests/answer.vitest.ts -t 'target'` prints 0 failed | Unmet | - |
| AC-003 | REQ-003 | Given a grant issued, replaced and revoked, When the history is read, Then it holds three lines in order | `npx vitest run --no-coverage tests/state-root.vitest.ts -t 'history'` prints 0 failed | Unmet | - |
| AC-004 | REQ-004 | Given a stored value, When the output holds its base64, hex or URL-encoded form, Then the matcher catches it | `npx vitest run --no-coverage tests/secret-matcher.vitest.ts -t 'encoded'` prints 0 failed | Unmet | - |
| AC-005 | REQ-005 | Given the secrets page, When read, Then it states the same-user boundary and the UNKNOWN sandbox defaults | `rg -n 'same OS user' $K/skilled-bot-execution/references` prints a line | Unmet | - |
| AC-006 | REQ-006 | Given a stranger sending 10 messages in one cooldown, When the channel refuses them, Then one reply goes out and the count is 10 | `npx vitest run --no-coverage tests/channel-approval.vitest.ts -t 'cooldown'` prints 0 failed | Unmet | - |
| AC-007 | REQ-007 | Given `VITEST` set and no scratch keychain, When a secret is set with the default store on a host with a keychain program, Then it lands in the file store and no keychain program runs | `npx vitest run --no-coverage tests/secrets.vitest.ts -t 'test marker'` prints 0 failed | Unmet | - |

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

Nothing is built yet, so every criterion is unmet until the phase lands and its checks run.
<!-- /ANCHOR:closure -->
