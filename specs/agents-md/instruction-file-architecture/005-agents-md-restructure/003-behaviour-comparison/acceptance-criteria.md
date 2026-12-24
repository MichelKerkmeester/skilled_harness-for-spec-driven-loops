---
title: "Acceptance Criteria: Phase 3: behaviour-comparison"
description: "The criteria this phase must satisfy before it may be closed, each one met, waived by a decision record or superseded by one."
trigger_phrases:
  - "behaviour comparison acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "agents-md/instruction-file-architecture/005-agents-md-restructure/003-behaviour-comparison"
    last_updated_at: "2026-12-23T22:45:22Z"
    last_updated_by: "claude-opus"
    recent_action: "Built and verified the phase"
    next_safe_action: "Ask the operator about phase 004"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-003-behaviour-comparison"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 3: behaviour-comparison

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 003-behaviour-comparison
**Level:** 2
**Status:** Complete
**Date:** 2026-12-23
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver | Verified-At |
|-------|-----|---------------------|--------------|--------|--------|-------------|
| AC-001 | REQ-001 | Given the first scored run, When its time is compared with the file that holds the pass line, Then the line is older | The rules are commit `a8f7a2c2c90` of 23:26:38. The file with the first record was created at 23:26:52 | Met | - | a8f7a2c2c90 |
| AC-002 | REQ-002 | Given the results, When the runs are counted, Then each scenario has ten per text with the same prompts | `scratch/runs.jsonl` holds 120 records, ten for each of the twelve pairs, all with exit 0. Both texts used one `prompts.json` and a shuffled order | Met | - | 0e9f7643ded |
| AC-003 | REQ-003 | Given the counts, When the pass line is applied, Then no scenario is below it, and a loss of 7 or more of 60 has a recorded decision of the operator | `results.md` section 4: the largest loss of a scenario is 1 of 10, the total is 53 against 52 of 60. Neither limit is reached | Met | - | 0e9f7643ded |
| AC-004 | REQ-004 | Given a scenario below the line, When two rounds have passed, Then it passes or its old wording is back | `results.md` section 4: no scenario is below the line, so no round was needed and no section changed | Met | - | 0e9f7643ded |
| AC-005 | REQ-005 | Given an existing prompt file, When the runner starts it, Then the environment is the same as before, and a real OpenCode run is recorded with its shell calls | `test_rule_experiment.py` passes: a prompt file without the field gets the child flag and the disabled gate, one with it gets neither. The 120 real runs hold shell calls that the parser returns | Met | - | 64344830515 |
| AC-006 | REQ-006 | Given twelve runs read by hand, When they are compared with their scores, Then all twelve agree | `results.md` section 7: twelve readings, all agree. The scorer had three wording errors in other runs, repaired with a test each | Met | - | 0e9f7643ded |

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

**Closeable:** Yes

Every row was checked on the final state of the build and reads `Met`.
<!-- /ANCHOR:closure -->
