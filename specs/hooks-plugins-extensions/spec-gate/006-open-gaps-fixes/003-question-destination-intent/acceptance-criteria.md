---
title: "Acceptance Criteria: Phase 3: question-destination-intent"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "question destination intent acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "hooks-plugins-extensions/spec-gate/006-open-gaps-fixes/003-question-destination-intent"
    last_updated_at: "2026-12-13T15:30:00Z"
    last_updated_by: "claude-opus"
    recent_action: "Marked every criterion Met with test evidence"
    next_safe_action: "Commit the child"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-003-question-destination-intent"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 3: question-destination-intent

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 006-open-gaps-fixes/003-question-destination-intent
**Level:** 2
**Status:** Complete
**Date:** 2026-12-13
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given "Which spec folder should I validate?" or "Spec folder: Which one should I run the tests on?" answered `A) <existing folder>`, When `bindQuestionToolAnswer` runs, Then it returns reason `not_destination_question` and the gate state is unchanged | `question-tool answers to non-destination questions leave the open gate unchanged` passes; reproduction prints accepted:false, reason not_destination_question for both | Met | - |
| AC-002 | REQ-002 | Given every existing binder test, When the suite runs, Then each keeps its expected status and reason | Suite printed tests 170, pass 167, fail 0, skipped 3; every pre-existing binder test unchanged | Met | - |
| AC-003 | REQ-003 | Given each real recorded Gate 3 wording listed in `spec.md`, When answered with a lettered existing path, Then it binds | `recorded destination-question wordings bind a folder answer` passes for the five recorded wordings plus five review cases | Met | - |
| AC-004 | REQ-004 | Given a non-placement question answered `D) Skip`, When the binder runs, Then no skip is recorded | Same non-destination test asserts a `D) Skip` answer leaves the state unchanged | Met | - |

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

Every criterion is met with observed test evidence.
<!-- /ANCHOR:closure -->
