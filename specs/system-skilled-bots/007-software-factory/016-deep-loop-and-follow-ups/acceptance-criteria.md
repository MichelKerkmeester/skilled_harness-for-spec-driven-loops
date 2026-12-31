---
title: "Acceptance Criteria: Phase 16: deep-loop-and-follow-ups"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "deep loop and follow ups criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/007-software-factory/016-deep-loop-and-follow-ups"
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
# Acceptance Criteria: Phase 16: deep-loop-and-follow-ups

<!-- SPECKIT_LEVEL: 3 -->

<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** system-skilled-bots/007-software-factory/016-deep-loop-and-follow-ups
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
| AC-001 | REQ-001 | Given samples with the mode `review` and the mode `research`, When the gallery gate fills them, Then both pass, and a text with another executor is refused as `executor-runtime-mismatch` | `tests/recipe-gate.vitest.ts` | Unmet | - | - |
| AC-002 | REQ-002 | Given the fixtures of both old recipes in one folder, When a stub run ends, Then the report has the old rows and the proposals are the old ones | `tests/recipe-smoke.vitest.ts` | Unmet | - | - |
| AC-003 | REQ-003 | Given a proposal nobody has answered, When the next runs end, Then no call to ClickUp was made | `tests/ticket-proposals.vitest.ts` | Unmet | - | - |
| AC-004 | REQ-004 | Given a subfolder that is a link to a place outside, When the folder is scanned, Then no file from there is read | `tests/ticket-proposals.vitest.ts` | Unmet | - | - |
| AC-005 | REQ-005 | Given the file `mail/anna.txt`, When it is checked, read and collected, Then the proposal names `mail/anna.txt` as its source | `tests/ticket-proposals.vitest.ts` | Unmet | - | - |
| AC-006 | REQ-006 | Given a bot without a list, When a stub run ends, Then the report exists, the proposals stand in the list of `bots tickets` and no question is raised | `tests/recipe-smoke.vitest.ts` | Unmet | - | - |
| AC-007 | REQ-007 | Given a second run with one new file, then a third with none, When both end, Then the second keeps the old rows and adds new ones, and the third ends as silent | `tests/recipe-smoke.vitest.ts` | Unmet | - | - |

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
