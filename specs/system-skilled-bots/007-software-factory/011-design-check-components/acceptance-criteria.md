---
title: "Acceptance Criteria: Phase 11: design-check-components"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "design check components acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/007-software-factory/011-design-check-components"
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
# Acceptance Criteria: Phase 11: design-check-components

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** system-skilled-bots/007-software-factory/011-design-check-components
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
| AC-001 | REQ-001 | Given an answer with a fifth word or none, When it is parsed, Then the whole answer ends as `finding-invalid` and no report is made | `tests/factory-components.vitest.ts` | Unmet | - | - |
| AC-002 | REQ-002 | Given an answer that cites a sentence the file does not hold, When it is checked, Then the result becomes `unclear` and names the missing proof | `tests/factory-components.vitest.ts` | Unmet | - | - |
| AC-003 | REQ-003 | Given an override on a page without a map entry, When the bot calls it `justified`, Then the report shows `unclear` | `tests/factory-components.vitest.ts` | Unmet | - | - |
| AC-004 | REQ-004 | Given a run of the kind `components` that changed one file, When its result is read, Then no publish job is written and the item names `report-only-edit` | `tests/factory-components.vitest.ts` | Unmet | - | - |
| AC-005 | REQ-005 | Given one `unclear` override, When the report is built, Then it holds the question and one valid entry with the person and the date left to fill | `tests/factory-components.vitest.ts` | Unmet | - | - |
| AC-006 | REQ-006 | Given a codebase of 100 component files, When three checks have ended, Then all 100 were read once and the report says 100 of 100 | `tests/factory-components.vitest.ts` | Unmet | - | - |
| AC-007 | REQ-007 | Given an answer that names a confirmed fact as the reason for `allowed`, When it is checked, Then the result becomes `unclear`, because only a rule file or the list `overrides` counts | `tests/factory-components.vitest.ts` | Unmet | - | - |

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
