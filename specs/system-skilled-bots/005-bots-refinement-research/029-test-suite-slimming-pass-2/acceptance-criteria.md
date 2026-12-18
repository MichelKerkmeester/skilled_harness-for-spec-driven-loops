---
title: "Acceptance Criteria: Phase 29: test-suite-slimming-pass-2"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "test suite slimming pass 2 acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/029-test-suite-slimming-pass-2"
    last_updated_at: "2026-12-18T15:23:28Z"
    last_updated_by: "scaffold"
    recent_action: "Authored the acceptance criteria for this packet"
    next_safe_action: "Meet, waive or supersede the open criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-029-test-suite-slimming-pass-2"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 29: test-suite-slimming-pass-2

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA
<!-- FILL: Fill the packet id, the level, the status and the date. GOOD: `004-rotate-logs-keep`. Level 1. Draft. 2026-10-24. WEAK: Packet TBD. -->

**Packet:** 029-test-suite-slimming-pass-2
**Level:** 2
**Status:** Draft
**Date:** 2026-12-18
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA
<!-- FILL: Write one row per requirement. The Then clause names a command. GOOD: AC-001: When `--keep 3` runs, Then `ls logs/archive | wc -l` prints 3. WEAK: The feature works. When a row repeats a review until no P0 or P1 is left, name a round cap and the exit for a round that makes no progress in the same row. GOOD: review again after each fix, at most 3 rounds, and a round whose P1 count does not fall stops with its findings kept as follow-ups. WEAK: review again until a round reports 0 active P1. -->

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver | Verified-At |
|-------|-----|---------------------|--------------|--------|--------|-------------|
| AC-001 | REQ-001 | Given the final tree, When `npm test` runs in `runtime/`, Then it prints 0 failed | `npm test` output and exit status | Unmet | - | - |
| AC-002 | REQ-002 | Given the final tree, When `npm test` runs, Then the test titles of the ten review KEEP areas appear as passed in its output | `npm test` output searched for each KEEP area's test titles | Unmet | - | - |
| AC-003 | REQ-003 | Given findings 12, 13 and 18 landed, When their files run, Then every protected target, all 65 channel and operation pairs and every CLI verb still appear as passed cases | `npx vitest run --no-coverage` output for seatbelt, channel-conformance and cli-json-error | Unmet | - | - |
| AC-004 | REQ-004 | Given a speed finding landed, When its files run after the change, Then their summed test time is below the T001 baseline, or the commit is reverted | Before and after table in `implementation-summary.md` | Unmet | - | - |
| AC-005 | REQ-005 | Given findings 8, 11, 14 and 22 landed, When the guarded fault is introduced once, Then the changed test fails, and it passes again after the revert with `runtime/lib/` clean | Mutation results in `implementation-summary.md` and `git status` on `runtime/lib/` | Unmet | - | - |
| AC-006 | REQ-006 | Given the timing sites moved, When `SKILLED_BOTS_STRESS=1 npx vitest run` runs over their files, Then it exits 0, and the default run still executes the scan tests' large-input cases | Stress run output and default run output | Unmet | - | - |
| AC-007 | REQ-007 | Given T002 recorded project durations, When finding 15 is decided, Then a classification change lands only with a lower project Duration, or the summary records why nothing changed | `scratch/baseline-projects.log` and `implementation-summary.md` | Unmet | - | - |
| AC-008 | REQ-001 | Given the final tree, When `npm test` runs on the baseline machine, Then its Duration is below 413.24 s | `npm test` Duration line | Unmet | - | - |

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

**Closeable:** No

No. Implementation has not started, so every criterion is still unmet.
<!-- /ANCHOR:closure -->
