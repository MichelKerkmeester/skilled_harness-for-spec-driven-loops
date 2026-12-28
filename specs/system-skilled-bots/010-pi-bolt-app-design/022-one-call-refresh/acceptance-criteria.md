---
title: "Acceptance Criteria: Phase 22: one-call-refresh"
description: "The criteria that decide whether phase 22 may close."
trigger_phrases:
  - "one call refresh acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/010-pi-bolt-app-design/022-one-call-refresh"
    last_updated_at: "2026-12-28T06:20:00Z"
    last_updated_by: "claude-code"
    recent_action: "Landed the phase on origin/main"
    next_safe_action: "Review the P2 of a run that ends while a poll is out"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "e7761023-7844-476c-bb65-7a3c7ea2dbe6"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 22: one-call-refresh

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 022-one-call-refresh
**Level:** 2
**Status:** Complete
**Date:** 2026-12-28
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver | Verified-At |
|---|---|---|---|---|---|---|
| AC-001 | REQ-001 | Given an open screen with a bot, When it refreshes, Then one `bots` process answers it | The pty cases in `render_keys.rs` and `pty_smoke.rs` pass on both systems | Met | - | 203c8dd8a78 |
| AC-002 | REQ-002 | Given a failed part or a changed page, When the answer lands, Then only its own read changes | The merge cases pass, and the second review passed after its one P1 was repaired | Met | - | 203c8dd8a78 |
| AC-003 | REQ-003 | Given a command that refuses the call with exit 2, When the screen refreshes, Then every read still lands | The case on the scenario `refresh-old` passes on both systems | Met | - | 203c8dd8a78 |
| AC-004 | REQ-004 | Given five minutes without a touch, When nothing changes, Then the next poll waits 30 seconds and a key reads at once | The poll cases pass on both systems | Met | - | 203c8dd8a78 |
| AC-005 | REQ-005 | Given two waiting questions and a long setting, When they are drawn, Then the words and the indent are right | The `gallery` and `golden` tests pass on both systems | Met | - | 203c8dd8a78 |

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

All five criteria are met.
<!-- /ANCHOR:closure -->
