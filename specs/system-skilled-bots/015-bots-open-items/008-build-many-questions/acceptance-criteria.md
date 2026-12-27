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
| AC-001 | REQ-001 | Given a stub child, When it prints two decision blocks, Then one item file holds questions `q1` and `q2` | runner.vitest.ts:849 with q1 and q2 asserted at 860 to 871 and the file passed in Bots-runtime-vitest-suites--ubuntu-latest--3-.log:762 | Met | - | 2026-12-27 |
| AC-002 | REQ-002 | Given a malformed second block, When the child ends, Then the run fails with no item file and no hold | runner.vitest.ts:915 with block 2 detail at 920 and an empty needs-you folder at 921 and the file passed in Bots-runtime-vitest-suites--ubuntu-latest--3-.log:762 | Met | - | 2026-12-27 |
| AC-003 | REQ-003 | Given a block with an approval verdict, When a batch holds it, Then stage one refuses the batch with nothing parked | runner.vitest.ts:924 refuses a no args approval block with nothing parked at 933 and runner.ts:1540 refuses by verdict | Met | - | 2026-12-27 |
| AC-004 | REQ-004 | Given an answered batch, When the operator submits once, Then one write stores the set and one resume request stands in the queue | answer.vitest.ts:2023 stores the set at 2034 and queues one entry at 2029 and the file passed in Bots-runtime-vitest-suites--ubuntu-latest--2-.log:743 | Met | - | 2026-12-27 |
| AC-005 | REQ-005 | Given a secret in a later question or split over two parts, When any of the five places checks, Then it refuses with no value named | answer.vitest.ts:2102 and runner.vitest.ts:962 and delivery.vitest.ts:871 and factory-feeder.vitest.ts:1618 and drain-hold.vitest.ts:159 each refuse a batch secret in a file that passed in the shard logs | Met | - | 2026-12-27 |
| AC-006 | REQ-006 | Given a legacy item on disk, When code reads it, Then the derived views answer with no file rewrite | needs-you.vitest.ts:647 and 680 derive legacy views and 695 writes no derived lists and the file passed in Bots-runtime-vitest-suites--ubuntu-latest--3-.log:350 | Met | - | 2026-12-27 |
| AC-007 | REQ-007 | Given a two question inbox item, When the card opens, Then tabs and a review and a footer show with clickable tabs and clickable answers | question_screen_frames.rs:1687 shows tabs and a footer and 1846 clicks tabs and answers and Bots-terminal-screen-crate.log:2472 shows the screen test passed | Met | - | 2026-12-27 |
| AC-008 | REQ-008 | Given a batch item, When chat or terminal or factory shows it, Then every question stands there | delivery.vitest.ts:813 shows chat questions and channel-transports.vitest.ts:1143 shows terminal questions and factory-feeder.vitest.ts:1601 posts factory questions | Met | - | 2026-12-27 |
| AC-009 | REQ-009 | Given a single question item, When the card opens, Then the screen and send path stay as today | needs-you.vitest.ts:779 keeps the single prompt byte-identical and Bots-terminal-screen-crate.log:2499 shows a single screen test passed | Met | - | 2026-12-27 |
| AC-010 | REQ-010 | Given the finished build, When a reader opens the guides, Then the marker blocks and review submit and channel limits stand as built | `rg -n 'NEEDS-DECISION' runtime/lib/README.md` prints line 17. The blocks stand at USER-GUIDE.md:789, the tabs with `Submit` at 1487 and the limit of a typed channel answer at 1919 | Met | - | 2026-12-27 |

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

Every row is Met with proof dated 2026-12-27.
<!-- /ANCHOR:closure -->
