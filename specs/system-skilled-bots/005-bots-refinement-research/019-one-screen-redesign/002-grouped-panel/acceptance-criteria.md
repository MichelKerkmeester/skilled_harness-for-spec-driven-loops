---
title: "Acceptance Criteria: Phase 2: grouped-panel"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "grouped panel acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/019-one-screen-redesign/002-grouped-panel"
    last_updated_at: "2026-12-12T18:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Authored the acceptance criteria for this phase"
    next_safe_action: "Build the phase, then mark each row with its evidence"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-019-002"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 2: grouped-panel

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 002-grouped-panel
**Level:** 2
**Status:** Draft
**Date:** 2026-12-12
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given a bot with a failed run and an open question, When the panel draws, Then it appears once, in Needs you | `cargo test --locked --test panes -- panel` prints 0 failed | Unmet | - |
| AC-002 | REQ-002 | Given 2 need you, 1 working and 0 failed, When the header draws, Then it reads `bots  ? 2 need you · ◐ 1 working` and no strip draws | `cargo test --locked --lib header` prints 0 failed | Unmet | - |
| AC-003 | REQ-003 | Given the snapshot from main, When the phase lands, Then `golden_light` passes or each changed light frame is listed with its reason and no ink moved | `cargo test --locked --test golden -- golden_light` | Unmet | - |
| AC-004 | REQ-004 | Given 11 changed frames, When `write-frames.sh` runs without `BOTS_FRAMES_ACCEPT=1`, Then it refuses and names the frames | The script's output and non-zero exit | Unmet | - |
| AC-005 | REQ-005 | Given the 16-colour and mono tiers, When a row is selected, Then its name draws in reverse video and no `❯` draws | `cargo test --locked --test golden -- golden_tiers`; `rg -c '❯' $C/tests/golden/tiers.txt` prints 0 for panel frames | Unmet | - |
| AC-006 | REQ-006 | Given a selected bot whose group changes on refresh, When the panel redraws, Then the selection stays on that bot | `cargo test --locked --lib attention -- follows` | Unmet | - |
| AC-007 | REQ-007 | Given needs-you and failed rows, When drawn at any tier, Then each carries its own glyph and word | `cargo test --locked --test panes -- glyph_and_word` | Unmet | - |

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
