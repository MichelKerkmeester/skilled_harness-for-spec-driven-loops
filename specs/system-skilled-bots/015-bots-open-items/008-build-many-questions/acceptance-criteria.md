---
title: "Acceptance Criteria: Build several questions in one bot run"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record or superseded by one."
trigger_phrases:
  - "build many questions acceptance criteria"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/015-bots-open-items/008-build-many-questions"
    last_updated_at: "2026-12-26T09:00:00Z"
    last_updated_by: "claude-opus-5-6"
    recent_action: "Planned the acceptance criteria"
    next_safe_action: "Build the packages in copies on the frozen shape"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-008-build-many-questions-ac"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Build several questions in one bot run

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 008-build-many-questions
**Level:** 2
**Status:** In Progress
**Date:** 2026-12-26
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver | Verified-At |
|-------|-----|---------------------|--------------|--------|--------|-------------|
| AC-001 | REQ-001 | Given a stub child, When it prints two decision blocks, Then one item file holds questions `q1` and `q2` | `tests/runner.vitest.ts` park case in the batch run | Unmet | - | - |
| AC-002 | REQ-002 | Given a malformed second block, When the child ends, Then the run fails with no item file and no hold | `tests/dispatch.vitest.ts` and `tests/runner.vitest.ts` in the batch run | Unmet | - | - |
| AC-003 | REQ-003 | Given a block with an approval verdict, When a batch holds it, Then stage one refuses the batch with nothing parked | The no args action named case in `tests/runner.vitest.ts` | Unmet | - | - |
| AC-004 | REQ-004 | Given an answered batch, When the operator submits once, Then one write stores the set and one resume request stands in the queue | `tests/answer.vitest.ts` batch cases in the batch run | Unmet | - | - |
| AC-005 | REQ-005 | Given a secret in a later question or split over two parts, When any of the five places checks, Then it refuses with no value named | The secret cases in `tests/dispatch.vitest.ts` and `tests/answer.vitest.ts` and `tests/delivery.vitest.ts` | Unmet | - | - |
| AC-006 | REQ-006 | Given a legacy item on disk, When code reads it, Then the derived views answer with no file rewrite | `tests/needs-you.vitest.ts` derivation cases | Unmet | - | - |
| AC-007 | REQ-007 | Given a two question inbox item, When the card opens, Then tabs and a review and a footer show with clickable tabs and clickable answers | `tests/card_frames.rs` and `tests/question_screen_frames.rs` in the batch run | Unmet | - | - |
| AC-008 | REQ-008 | Given a batch item, When chat or terminal or factory shows it, Then every question stands there | `tests/delivery.vitest.ts` and factory feeder cases | Unmet | - | - |
| AC-009 | REQ-009 | Given a single question item, When the card opens, Then the screen and send path stay as today | The single card cases in the batch run | Unmet | - | - |
| AC-010 | REQ-010 | Given the finished build, When a reader opens the guides, Then the marker blocks and review submit and channel limits stand as built | `rg -n 'NEEDS-DECISION' runtime/lib/README.md` | Unmet | - | - |

### Status values

| Value | Meaning |
|-------|---------|
| `Met` | Verified. The Verification cell names evidence that was actually observed. |
| `Unmet` | Not yet satisfied. Blocks closure. |
| `Waived` | Deliberately not pursued. Requires an ADR in the Waiver cell. |
| `Superseded` | Replaced by a different criterion or decision. Requires an ADR in the Waiver cell. |

### Waiver cell

Write `-` when the row is `Met` or `Unmet`. Write `ADR-NNN` when the row is `Waived` or `Superseded`, naming a decision record that exists in `decision-record.md`.
<!-- /ANCHOR:criteria -->

---

<!-- ANCHOR:closure -->
## 3. CLOSURE STATEMENT

**Closeable:** No

The code is built and merged in a copy, not tested and not landed. Tests run once at the end on the merged tree.
<!-- /ANCHOR:closure -->
