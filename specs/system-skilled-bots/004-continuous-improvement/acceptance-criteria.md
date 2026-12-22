---
title: "Acceptance Criteria: Continuous improvement loop for system-skilled-bots"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "continuous improvement acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/004-continuous-improvement"
    last_updated_at: "2026-12-22T00:00:00Z"
    last_updated_by: "open-ends-closeout"
    recent_action: "Closed the loop at cycle 06 on the operator answer"
    next_safe_action: "None. A later loop gets its own packet"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "ci-loop-cycle-01"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Continuous improvement loop for system-skilled-bots

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** system-skilled-bots/004-continuous-improvement
**Level:** 2
**Status:** Complete
**Date:** 2026-12-04
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given a cycle's head, When `suite-lock.sh <runtime> npm test` and `npm run typecheck` run, Then both exit 0 | The Gates cells of `cycles.md` rows 01 to 06: 1628, 1628, 1628, 1637, 1647 and 1651 tests passed against a baseline of 1614, and typecheck exit 0 on each head. Each head is named there by commit | Met | - |
| AC-002 | REQ-002 | Given the branch at 07:00, When `git diff --name-only 587f2cb0707..HEAD` runs, Then no path under `.skilled/crates/`, `specs/system-skilled-bots/003-openbot-parity-build/`, `THIRD_PARTY_NOTICES.md`, `terminal-screen.md` or `assets/screenshots/` is listed | False as written: `git diff --name-only 587f2cb0707..1f081212a4b` lists 109 barred paths, all brought in by merges of units that built there. AC-007 replaces it | Superseded | ADR-009 |
| AC-003 | REQ-003 | Given a behavior fix commit, When its new test runs against the parent commit's code, Then it fails, and on the fix it passes | Each fix commit of cycles 01, 04, 05 and 06 has its before and after recorded in `implementation-summary.md`, Verification: new tests fail on the parent code and pass on the fix, and the cycle 05 gaps were shown by mutation. Cycles 02 and 03 changed docs only | Met | - |
| AC-004 | REQ-004 | Given a finished cycle, When `cycles.md` is read, Then it holds one row for that cycle with area, executors, findings, fixed, held, commits and gates | `cycles.md` section 1 holds one row for each of cycles 01 to 06 with every column filled | Met | - |
| AC-005 | REQ-005 | Given a cycle's head, When the playbook validator runs on the bots playbook, Then it prints `violations=0` | The Gates cells of rows 01 to 06 read `scenarios=58 violations=0`. Rerun 2026-12-22 on the current tree: `scenarios=176 violations=0`, exit 0 | Met | - |
| AC-006 | REQ-006 | Given a cycle's end, When `validate.sh <packet> --strict --quiet` runs, Then it prints `RESULT: PASSED` | The Gates cells of rows 01 to 06 read strict `RESULT: PASSED`. The run after this closure prints it too | Met | - |
| AC-007 | REQ-002 | Given the loop's own commits, When `git log --first-parent --no-merges --name-only 587f2cb0707..1f081212a4b` is read, Then no path the scope bars is listed | 21 commits, 0 barred paths, rerun 2026-12-22 | Met | - |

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

The loop stopped after cycle 06 on 2026-12-04. The operator answered "Close it (Recommended)" on 2026-12-21, so the six finished cycles are the result. AC-002 is superseded by AC-007 under ADR-009. What the loop found and did not fix is listed in `implementation-summary.md`, Known Limitations, and needs a packet of its own.
<!-- /ANCHOR:closure -->
