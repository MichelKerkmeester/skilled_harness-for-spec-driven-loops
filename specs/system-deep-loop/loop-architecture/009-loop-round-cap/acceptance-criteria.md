---
title: "Acceptance Criteria: Enforce the Loop row round cap for list and graph loops in the deep-loop runner"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "loop round cap acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-deep-loop/loop-architecture/009-loop-round-cap"
    last_updated_at: "2026-12-19T08:24:18Z"
    last_updated_by: "scaffold"
    recent_action: "Authored the acceptance criteria for this packet"
    next_safe_action: "Meet, waive or supersede the open criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-009-loop-round-cap"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Enforce the Loop row round cap for list and graph loops in the deep-loop runner

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA
<!-- FILL: Fill the packet id, the level, the status and the date. GOOD: `004-rotate-logs-keep`. Level 1. Draft. 2026-10-24. WEAK: Packet TBD. -->

**Packet:** `009-loop-round-cap`
**Level:** 2
**Status:** Complete
**Date:** 2026-12-19
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA
<!-- FILL: Write one row per requirement. The Then clause names a command. GOOD: AC-001: When `--keep 3` runs, Then `ls logs/archive | wc -l` prints 3. WEAK: The feature works. When a row repeats a review until no P0 or P1 is left, name a round cap and the exit for a round that makes no progress in the same row. GOOD: review again after each fix, at most 3 rounds, and a round whose P1 count does not fall stops with its findings kept as follow-ups. WEAK: review again until a round reports 0 active P1. -->

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver | Verified-At |
|-------|-----|---------------------|--------------|--------|--------|-------------|
| AC-001 | REQ-001 | Given a list loop with round cap 1 and an item whose verify fails, When one `record --run` lands, Then `status` prints stop `capped` with the reason `fix used 1 attempts without verifying, reaching the round cap of 1` and the next `record` exits 1 with the state log unchanged | `loop.test.cjs` list and graph round cap cases pass, and the Measured Behavior rerun printed `capped` with the second record exit 1 | Met | - | 843c879aeea:43455a9606dc |
| AC-002 | REQ-002 | Given round cap 3, When an item verifies on its second attempt, Then `status` prints `done`. Given failure cap 2 and round cap 2, When two failed rows land, Then `status` prints `no_progress`. Given round cap 0, When no row exists, Then `status` prints `capped` and `next` offers no item | `loop.test.cjs` cases for the last allowed attempt, the failure cap precedence and cap zero pass | Met | - | 843c879aeea:6d03e5b7af77 |
| AC-003 | REQ-003 | Given a list loop, When no row exists, Then `status` and `next` print round 1. When one item has two work rows and another has one, Then both print round 2 | `loop.test.cjs` round reporting case passes: 1 before any row, 2 after two rows for one item | Met | - | 843c879aeea:fa5e99c99592 |
| AC-004 | REQ-004 | Given the three docs, When `rg -n 'attempts without verifying'` runs over them, Then each of `loop-contract.md`, `stop-values.md` and `loop-shapes.md` prints a line | `rg -n` printed two lines in `loop-contract.md` and one each in `stop-values.md` and `loop-shapes.md` | Met | - | 843c879aeea:58d3ccf81e2c |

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
<!-- FILL: Write Yes or No and one sentence. Name a criterion by its id only when it blocks closure. Never write a count of criteria or an id range, because every added row makes it wrong. GOOD: No. AC-002 is unmet. WEAK: All eight criteria AC-001 to AC-008 are met. -->

**Closeable:** Yes

Every criterion is Met with evidence observed after the fix commit.
<!-- /ANCHOR:closure -->
