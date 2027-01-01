---
title: "Acceptance Criteria: Phase 14: commands-readmes-and-copies"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "commands readmes and copies acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/014-commands-readmes-and-copies"
    last_updated_at: "2027-01-01T14:25:56Z"
    last_updated_by: "scaffold"
    recent_action: "Authored the acceptance criteria for this packet"
    next_safe_action: "Meet, waive or supersede the open criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-014-commands-readmes-and-copies"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 14: commands-readmes-and-copies

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 014-commands-readmes-and-copies
**Level:** 2
**Status:** Planned
**Date:** 2027-01-01
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver | Verified-At |
|-------|-----|---------------------|--------------|--------|--------|-------------|
| AC-001 | REQ-001 | Given the entry points exist, When the three commands run, Then /create:feature-catalog calls `catalog.py`, /create:manual-testing-playbook calls `playbook.cjs` and /create:benchmark calls `playbook.cjs benchmark`. No command text carries a rule that a tool checks | the command texts name the entry point they call and the options test finds no rule of their own | Unmet | - | - |
| AC-002 | REQ-002 | Given the three command texts, When the options test runs, Then it exits 0 when the texts name the same options as `--help` and exits 1 naming the command file when an option differs | the test output and its exit status on a matching and on a differing text | Unmet | - | - |
| AC-003 | REQ-003 | Given the old script names, When the sibling repositories run their checks, Then HolyArrs `fork/check-skills.sh`, the Transcriber checks, Moneybird and Proton checks exit 0 | each of those checks and its exit status | Unmet | - | - |
| AC-004 | REQ-004 | Given the READMEs, the skill and agent texts and the sk-doc catalog and playbook, When they are read against the tools, Then each names the entry point its skill owns and no option that `--help` does not name | the same comparison the options test runs over these texts | Unmet | - | - |
| AC-005 | REQ-005 | Given a changed skill, When the phase lands, Then its changelog folder holds one new entry | `python3 .skilled/skills/sk-doc/sk-create-changelog/scripts/check_changelog_shape.py <entry>` exits 0 for each entry | Unmet | - | - |
| AC-006 | REQ-006 | Given the new vendor state, When Product Owner and Document Writer take it, Then their own gates pass | the own gates of both systems and their exit status | Unmet | - | - |
| AC-007 | REQ-007 | Given the Barter copies and the Sync Loop catalog, When they land, Then each copy equals its public repository | a tree comparison of each copy with its public repository | Unmet | - | - |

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

The phase is Planned and no criterion has evidence yet.
<!-- /ANCHOR:closure -->

---
