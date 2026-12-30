---
title: "Acceptance Criteria: Phase 2: operator-messages"
description: "Carry the messages the operator typed after the first one to every later session."
trigger_phrases:
  - "operator messages acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "hooks-plugins-extensions/session-handover/004-operator-messages-and-lookup-reach/002-operator-messages"
    last_updated_at: "2026-12-30T07:11:40Z"
    last_updated_by: "scaffold"
    recent_action: "Authored the acceptance criteria for this packet"
    next_safe_action: "None, all criteria are met"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-002-operator-messages"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 2: operator-messages

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** hooks-plugins-extensions/session-handover/004-operator-messages-and-lookup-reach/002-operator-messages
**Level:** 2
**Status:** Complete
**Date:** 2026-12-30
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver | Verified-At |
|-------|-----|---------------------|--------------|--------|--------|-------------|
| AC-001 | REQ-001 | Given a limit typed in the second session, When the third session claims, Then the limit is printed with its date | Two-hop test in `session-handover-cli.test.cjs` and `scratch/live-hop.md` | Met | - | a33fcbdb47d |
| AC-002 | REQ-002 | Given a session with hook text, task notices, another session's message and a command wrapper, When `prepare` runs, Then none of them is stored | `relaunch-core.test.cjs` | Met | - | a33fcbdb47d |
| AC-003 | REQ-003 | Given carried messages, When `claim` prints them, Then the fence and the label on limits, tasks and approvals are present | `session-handover-cli.test.cjs` | Met | - | a33fcbdb47d |
| AC-004 | REQ-004 | Given more than 4,000 characters of messages, When `prepare` runs, Then the oldest are dropped and their number is printed at the claim | `relaunch-core.test.cjs` | Met | - | a33fcbdb47d |
| AC-005 | REQ-005 | Given a typed secret, When `prepare` runs, Then the note holds the redacted form, and with no redactor `prepare` exits 0 and stores no later message | `relaunch-core.test.cjs` | Met | - | a33fcbdb47d |
| AC-006 | REQ-006 | Given login codes beside a code word or alone, and a PR number and a port, When `prepare` collects the messages, Then only the codes are replaced | `relaunch-core.test.cjs` | Met | - | 408ddf6ed50 |

`Verified-At` stays last because `check-completion.sh` reads Status and Waiver by position. When a row turns `Met`, write the commit its evidence was observed at, plus `:<digest12>` when the rule hands one out, so EVIDENCE_STATE_FINGERPRINT can warn once a watched path moves past it.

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

All six criteria are met. A live handover on 2026-12-30 printed the messages of the middle session in the third session.
<!-- /ANCHOR:closure -->
