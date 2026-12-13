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
    last_updated_at: "2026-12-13T12:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Marked every criterion Met with its evidence"
    next_safe_action: "Review and merge the phase"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-020-012"
      parent_session_id: null
    completion_pct: 100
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
**Status:** Complete
**Date:** 2026-12-12
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one. Run each verification from the build worktree root with the variables of `tasks.md` set.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given this phase, When its decision record is read, Then ADR-001 to ADR-003 exist | `rg -c '^### ADR-00[123]' $P/decision-record.md` prints 3. Observed: prints 3. ADR-001 to ADR-003 are Accepted and were written before the code they govern | Met | - |
| AC-002 | REQ-002 | Given a send grant for channel A, When the bot sends to channel B, Then it asks | `npx vitest run --no-coverage tests/answer.vitest.ts -t 'target'` prints 0 failed. Observed: 15 passed, 63 skipped, 0 failed. A `channel:#ops` grant (given as `channel:#Ops` through `answerItem`, stored `#ops`) answers `Send the weekly notes to #ops?` approve, and a `channel:#ops` grant leaves `Send the weekly notes to #general?` open with `grant-target-not-covered` in the run's observability stream. Ten more rows hold one case each for a place the reader cannot read beside a place it can: a bare host, a phone number, a URL whose parsed host differs, a full-width `#`, a chat platform id, a Cyrillic handle, a full-width `@`, a plain name beside a read handle, a non-ASCII letter glued to a handle and another URL scheme. A question that names no place asks, and a malformed target or one without `--scope always` exits 2 and writes nothing | Met | - |
| AC-003 | REQ-003 | Given a grant issued, replaced and revoked, When the history is read, Then it holds three lines in order | `npx vitest run --no-coverage tests/state-root.vitest.ts -t 'history'` prints 0 failed. Observed: 5 passed, 18 skipped, 0 failed. The history reads `issue`, `replace`, `revoke` in order at the three given instants, the revoke line keeps the target, the live grant is gone and the history file is still there and 0600. A torn last line is ended before the next append, so the next event still reads. A revoke waits for a live lock holder and is refused `grants-busy` past the wait, and a lock its owner left long ago is taken over | Met | - |
| AC-004 | REQ-004 | Given a stored value, When the output holds its base64, hex or URL-encoded form, Then the matcher catches it | `npx vitest run --no-coverage tests/secret-matcher.vitest.ts -t 'encoded'` prints 0 failed. Observed: 11 passed, 3 skipped, 0 failed. Each of lowercase hex, uppercase hex, padded base64, unpadded base64, base64url and percent-encoding of a 25-byte stored value is caught as `vault:demo`; a 10-byte value and an environment value earn no encoded form. Eight more rows catch an 89-byte value in base64 wrapped at 76 and at 64, in `xxd -p` hex wrapped at 60, each with `\n` and with `\r\n`, and in base64 of `user:<value>` and of `KEY=<value>`. The post-run scan redacts the wrapped and Basic forms in a real run's stdout | Met | - |
| AC-005 | REQ-005 | Given the secrets page, When read, Then it states the same-user boundary and the UNKNOWN sandbox defaults | `rg -n 'same OS user' $K/skilled-bot-execution/references` prints a line. Observed: prints `run-queue-and-answer.md:105`. Line 109 of the same section marks the Codex and Cursor sandbox defaults UNKNOWN and names the operator probe | Met | - |
| AC-006 | REQ-006 | Given a stranger sending 10 messages in one cooldown, When the channel refuses them, Then one reply goes out and the count is 10 | `npx vitest run --no-coverage tests/channel-approval.vitest.ts -t 'cooldown'` prints 0 failed. Observed: 3 passed, 47 skipped, 0 failed. Ten messages through `notApproverReply` and ten presses through `answerFromChat` from `mallory` inside one cooldown each give one reply and `failures: 10`; the press after the cooldown replies again with `failures: 11`. In channel-link.vitest a Telegram stranger's two messages give one M24 reply and a count of 2 | Met | - |
| AC-007 | REQ-007 | Given `VITEST` set and no scratch keychain, When a secret is set with the default store on a host with a keychain program, Then it lands in the file store and no keychain program runs | `npx vitest run --no-coverage tests/secrets.vitest.ts -t 'test marker'` prints 0 failed. Observed: 4 passed, 58 skipped, 0 failed. With `VITEST` set and a fake `security` first on PATH, a default set lands in the file store, a forget and a read run no program, `--store keychain` is refused, and `bots secret set demo` through the CLI with `SKILLED_BOTS_TEST=1` prints `(file)` with an empty fake-program log. A forget of a keychain-held name under the marker reports the value as left behind and exits 1 rather than claiming success. The same cases failed on the old `secrets.ts` (3 failed) and the forget case fails on the build commit. Login keychain `skilled-bots` items, counted before and after every test run: 4 and 4 | Met | - |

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

Every criterion is Met with the evidence observed in its row. The whole runtime suite is the coordinator's merge gate and was not run in this worktree.
<!-- /ANCHOR:closure -->
