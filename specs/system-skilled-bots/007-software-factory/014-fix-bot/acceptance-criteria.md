---
title: "Acceptance Criteria: Phase 14: fix-bot"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "fix bot criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/007-software-factory/014-fix-bot"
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
# Acceptance Criteria: Phase 14: fix-bot

<!-- SPECKIT_LEVEL: 3 -->

<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** system-skilled-bots/007-software-factory/014-fix-bot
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
| AC-001 | REQ-001 | Given the text of `factory-fix` after phase 010 and `fix/factory.txt`, When the two are compared, Then only the name and the origin line differ | `tests/factory-recipes.vitest.ts` | Unmet | - | - |
| AC-002 | REQ-002 | Given a smoke run that finds a problem, When the run ends, Then one question waits and its work folder is unchanged | `tests/recipe-smoke.vitest.ts` | Unmet | - | - |
| AC-003 | REQ-003 | Given an approved repair that leaves a conflict marker in a file, When the postcheck runs, Then the run ends as `postcheck-failed` | `tests/recipe-smoke.vitest.ts` | Unmet | - | - |
| AC-004 | REQ-004 | Given a repair that adds a command of its own to the quality config, When the postcheck runs, Then that command is not started, and a change under `.skilled/skills/sk-code` ends as `postcheck-failed` | `tests/recipe-smoke.vitest.ts` | Unmet | - | - |
| AC-005 | REQ-005 | Given gate exits 2 and 4, When the postcheck runs, Then the run ends as done and its log holds the text of the gate | `tests/recipe-smoke.vitest.ts` | Unmet | - | - |
| AC-006 | REQ-006 | Given the two texts, When the recipe test reads them, Then all four are found in both | `tests/recipe-gate.vitest.ts` | Unmet | - | - |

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
