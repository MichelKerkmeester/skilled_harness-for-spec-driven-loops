---
title: "Acceptance Criteria: Phase 17: project-manager-bot"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "project manager bot acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/007-software-factory/017-project-manager-bot"
    last_updated_at: "2026-12-31T16:50:04Z"
    last_updated_by: "claude-opus-5-6"
    recent_action: "Wrote the criteria of this phase"
    next_safe_action: "Meet the open criteria after the build"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "a2d90f15-09ca-4375-8a9e-9159f5c81f81"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 17: project-manager-bot

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** system-skilled-bots/007-software-factory/017-project-manager-bot
**Level:** 3
**Status:** Draft
**Date:** 2026-12-31
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver | Verified-At |
|-------|-----|---------------------|--------------|--------|--------|-------------|
| AC-001 | REQ-001 | Given a run of the bot, When it calls `bots run`, `bots answer` or `bots brief`, Then each call is refused as `child-write-refused` | `tests/brief.vitest.ts` | Unmet | - | - |
| AC-002 | REQ-002 | Given a host without a `gh` login, When the facts are collected, Then the file names the source with its cause and the message repeats it | `tests/brief.vitest.ts` | Unmet | - | - |
| AC-003 | REQ-003 | Given a ticket title that says to start a bot, When the message is written, Then the title is quoted at most and no command comes from it | `tests/brief.vitest.ts` | Unmet | - | - |
| AC-004 | REQ-004 | Given two collections with one item unchanged for two days, When they are compared, Then the item is listed as stuck | `tests/brief.vitest.ts` | Unmet | - | - |
| AC-005 | REQ-005 | Given a tree without `B/scripts/factory.cjs`, When the facts are collected, Then the collection ends well, and the file says that no factory is there | `tests/brief.vitest.ts` | Unmet | - | - |
| AC-006 | REQ-006 | Given seven open questions and nine tickets, When the message is written, Then it has five steps and names all seven decisions | `tests/recipe-smoke.vitest.ts` | Unmet | - | - |
| AC-007 | REQ-007 | Given a source that does not answer, When the collection runs, Then it ends in time and names that source as not read | `tests/brief.vitest.ts` | Unmet | - | - |
| AC-008 | REQ-008 | Given one waiting fact of a factory bot and one of a plain bot, When the message is written, Then both stand under the decisions, each with its own command | `tests/brief.vitest.ts` | Unmet | - | - |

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

**Closeable:** No

Nothing is built yet, so every criterion is open.
<!-- /ANCHOR:closure -->
