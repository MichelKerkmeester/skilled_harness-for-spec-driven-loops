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
    last_updated_at: "2027-01-01T18:27:00Z"
    last_updated_by: "claude-opus-5-6"
    recent_action: "Closed the phase"
    next_safe_action: "None, the phase is closed"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "feature-catalog-close"
      parent_session_id: null
    completion_pct: 100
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
**Status:** Complete
**Date:** 2027-01-01
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver | Verified-At |
|-------|-----|---------------------|--------------|--------|--------|-------------|
| AC-001 | REQ-001 | Given the mode row is moved, When the advisor probe runs, Then every old alias and intent keyword reaches `sk-create-manual-testing-playbook` | `node .skilled/skills/sk-doc/sk-create-skill/scripts/ci-router-vocabulary-reach.cjs --hub sk-doc` prints `RESULT: PASSED`, declared=309 wrong-hub=0 no-reach=0 | Met | - | 371e95000a2 |
| AC-002 | REQ-002 | Given the command is repointed, When the command files are compared with HEAD, Then `/create:benchmark` keeps every option it had | `check.py benchmark-merge` exited 0 at merge time in loop-state.jsonl (17:10:09). All options stood at merge commit 371e95000a2. The option `--benchmark-id` left later on purpose in a30e34c0901, because nothing ever read it (decision-record.md of phase 015, Q005) | Met | - | 371e95000a2 |
| AC-003 | REQ-003 | Given the folder is merged, When the file comparison runs, Then every rule, table and template of the old skill has a counterpart in the owner | `check.py benchmark-merge` exited 0 in loop-state.jsonl (17:10:09). The owner holds references/benchmark/ (6 files), assets/benchmark/ (5 files) and changelog/benchmark/ (15 files) | Met | - | 371e95000a2 |
| AC-004 | REQ-004 | Given the merge is landed, When the name search runs, Then no current file outside changelogs, specs, dated reports and fixtures names the old skill | `rg -l 'sk-create-benchmark' .skilled/` prints only changelog, fixture and trigger-index paths. No current source file names the old skill | Met | - | 371e95000a2 |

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

Every criterion is met.
<!-- /ANCHOR:closure -->
