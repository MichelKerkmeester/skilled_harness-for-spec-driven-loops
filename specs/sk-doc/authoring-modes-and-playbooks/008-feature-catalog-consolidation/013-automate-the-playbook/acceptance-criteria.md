---
title: "Acceptance Criteria: Phase 13: automate-the-playbook"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "automate the playbook acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/013-automate-the-playbook"
    last_updated_at: "2027-01-01T14:25:55Z"
    last_updated_by: "scaffold"
    recent_action: "Authored the acceptance criteria for this packet"
    next_safe_action: "Meet, waive or supersede the open criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-013-automate-the-playbook"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 13: automate-the-playbook

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 013-automate-the-playbook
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
| AC-001 | REQ-001 | Given the entry point exists, When `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/playbook.cjs --help` runs, Then it lists check, sync, add, drift, run, record, benchmark and facts | the command prints the eight commands and exits 0 | Met | - | 2027-01-01 |
| AC-002 | REQ-002 | Given a package with a planted fault, When `playbook.cjs check <skill>` runs, Then it exits 1 with one line per fault that names file, line and the repair command. On a clean package it prints at most one line and exits 0 | the command output on both packages | Met | - | 2027-01-01 |
| AC-003 | REQ-003 | Given a root playbook, When `playbook.cjs sync <skill> --write` runs, Then the root holds the generated index block between the two markers with current counts, the next free ID, matching prompt copies and the links both ways. The catalog side changed only through `catalog.py` | `playbook.cjs check <skill>` exits 0 after the sync and the block sits between the two markers | Met | - | 2027-01-01 |
| AC-004 | REQ-004 | Given a root playbook whose prose moves, When `playbook.cjs facts <skill> --against <rev>` runs, Then it exits 1 until each loss is listed with a reason in the file given by `--accepted` | the command exits 1 before the file lists the losses and exits 0 after | Met | - | 2027-01-01 |
| AC-005 | REQ-005 | Given the pilot root playbook, When the rollout would start, Then `approval.md` in the phase folder already quotes an answer of Michel with a date | `cat specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/013-automate-the-playbook/approval.md` prints the quote, before any task that touches the other root playbooks starts | Met | - | 2027-01-01 |
| AC-006 | REQ-006 | Given a skill, When `playbook.cjs add <skill> --category <name> --name <name>` runs, Then a skeleton appears with the next free ID | the new file carries the next free ID and `playbook.cjs check <skill>` exits 0 | Met | - | 2027-01-01 |
| AC-007 | REQ-007 | Given packages with drift, When `playbook.cjs drift --all` runs, Then it lists features without a scenario, scenarios whose feature is gone, scenarios whose sources changed after their last recorded run and expired benchmark reports | the command output names each of the four findings | Met | - | 2027-01-01 |
| AC-008 | REQ-008 | Given a staged playbook file, When a commit runs, Then the gate refuses a planted fault with a repair line and a bypass line in under 5 seconds, a clean commit passes and the CI runs the same command | the commit drill and the workflow run | Met | - | 2027-01-01 |
| AC-009 | REQ-009 | Given the command assets, When the token budget test runs, Then it prints the loaded size for one scenario below 60 KB and exits 0. It exits 1 above 60 KB | the test output and its exit status | Met | - | 2027-01-01 |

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

Every criterion is met. The entry point runs its eight commands. A planted fault is caught and a clean package passes. The pilot root carries the generated index and the operator approved the rollout. The gate and the CI call the same command. The token budget test passes below 60 KB. The loop record in `../015-loop-automate-catalog-and-playbook/loop-state.jsonl` holds each step verified with exit 0. The phase landed on main as a30e34c0901 with CI green.
<!-- /ANCHOR:closure -->

---
