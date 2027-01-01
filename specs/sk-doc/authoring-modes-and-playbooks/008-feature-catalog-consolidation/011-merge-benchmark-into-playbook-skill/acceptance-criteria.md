---
title: "Acceptance Criteria: Phase 11: merge-benchmark-into-playbook-skill"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "merge benchmark into playbook skill acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/011-merge-benchmark-into-playbook-skill"
    last_updated_at: "2027-01-01T14:25:54Z"
    last_updated_by: "scaffold"
    recent_action: "Authored the spec, plan, tasks and acceptance criteria for this packet"
    next_safe_action: "Run the merge tasks and record their evidence"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-011-merge-benchmark-into-playbook-skill"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 11: merge-benchmark-into-playbook-skill

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 011-merge-benchmark-into-playbook-skill
**Level:** 2
**Status:** In Progress
**Date:** 2027-01-01
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver | Verified-At |
|-------|-----|---------------------|--------------|--------|--------|-------------|
| AC-001 | REQ-001 | Given the mode row is moved, When the advisor probe runs, Then every old alias and intent keyword reaches `sk-create-manual-testing-playbook` | `node .skilled/skills/sk-doc/sk-create-skill/scripts/ci-router-vocabulary-reach.cjs --hub sk-doc` prints no phrase that fails to reach the hub declaring it | Unmet | - | - |
| AC-002 | REQ-002 | Given the command is repointed, When the command files are compared with HEAD, Then `/create:benchmark` keeps every option it had | `git diff HEAD -- .skilled/commands/create/benchmark.md .skilled/commands/create/assets/create-benchmark.yaml` prints no removed option or argument line | Unmet | - | - |
| AC-003 | REQ-003 | Given the folder is merged, When the file comparison runs, Then every rule, table and template of the old skill has a counterpart in the owner | the comparison in `../scratch/` prints 0 files lost | Unmet | - | - |
| AC-004 | REQ-004 | Given the merge is landed, When the name search runs, Then no current file outside changelogs, specs, dated reports and fixtures names the old skill | `rg -l 'sk-create-benchmark' .skilled/` prints only changelog, dated report and fixture paths | Unmet | - | - |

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

The criteria are open.
<!-- /ANCHOR:closure -->
