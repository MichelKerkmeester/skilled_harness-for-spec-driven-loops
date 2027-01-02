---
title: "Acceptance Criteria: Phase 15: loop-automate-catalog-and-playbook"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "loop automate catalog and playbook acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/015-loop-automate-catalog-and-playbook"
    last_updated_at: "2027-01-01T14:25:57Z"
    last_updated_by: "scaffold"
    recent_action: "Authored the acceptance criteria for this packet"
    next_safe_action: "Meet, waive or supersede the open criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-015-loop-automate-catalog-and-playbook"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 15: loop-automate-catalog-and-playbook

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 015-loop-automate-catalog-and-playbook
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
| AC-001 | REQ-001 | Given the plan table of phase 015, When `loop.cjs check` runs on the packet, Then it prints `"ok":true` and lists the 18 ids in the plan's order with the plan's after cells | `node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs check --packet specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/015-loop-automate-catalog-and-playbook` exits 0, prints `"ok":true` and lists the 18 ids with their after cells | Met | - | 2027-01-01 |
| AC-002 | REQ-002 | Given `goal.md` and `loop.md`, When the contract is checked, Then the loop is a graph with a round cap of 20, a no-progress exit and a failure cap of 3 | the check exits 0 and prints `"shape":"graph"` and `"cap":20`, and `grep -n '^failure cap: 3$' specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/015-loop-automate-catalog-and-playbook/loop.md` prints line 34 | Met | - | 2027-01-01 |
| AC-003 | REQ-003 | Given `loop.md`, When each row is read, Then its verify cell runs `check.py` with its own id and the check fails before the work | `grep -c '\| python3 specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/015-loop-automate-catalog-and-playbook/check.py [a-z-]* \|$' specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/015-loop-automate-catalog-and-playbook/loop.md` prints 18, every row id matches its verify cell id, the `loop.md` baseline line records the read-skilled before failure (20 faults on 1e41dbed822), and `check.py read-skilled` exits 0 on the current tree | Met | - | 2027-01-01 |
| AC-004 | REQ-004 | Given the plan, When the graph is read, Then `playbook-rollout` waits for `pilot-approval` and `playbook-gate`, the pilot approval has no baseline, and no row waits for `playbook-rollout` | the check prints `playbook-rollout` with `"after":["pilot-approval","playbook-gate"]`, `grep -n '^baseline: skip pilot-approval because' specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/015-loop-automate-catalog-and-playbook/loop.md` prints line 36, and no after cell of the 18 rows names `playbook-rollout` | Met | - | 2027-01-01 |
| AC-005 | REQ-005 | Given `loop.md`, When the executor cells are read, Then 14 work rows name the Mistral worker, 3 landing rows name the lead and the pilot approval names the lead with Michel's answer | `grep -c 'cli-mistral-vibe mistral-5-flash#high, lead lands' specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/015-loop-automate-catalog-and-playbook/loop.md` prints 14, `grep -c '\| lead \|'` prints 3 and `grep -c 'lead, answer by Michel'` prints 1 | Met | - | 2027-01-01 |
| AC-006 | REQ-006 | Given the loop, When a session handover is considered, Then the contract is already pinned | `grep -c 'rebind' specs/sk-doc/authoring-modes-and-playbooks/008-feature-catalog-consolidation/015-loop-automate-catalog-and-playbook/loop-state.jsonl` prints 5, no handover record exists, and the first rebind at 17:05:56.871 precedes the first work row at 17:06:19 | Met | - | 2027-01-01 |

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

Every criterion is met. Two items outside this table stay open and are named in `tasks.md`: task T006, whose verify is the strict validator that fails on two generated-metadata findings the lead owns, and checklist row CHK-040, which `spec.md` and `goal.md` do not satisfy as written.
<!-- /ANCHOR:closure -->
