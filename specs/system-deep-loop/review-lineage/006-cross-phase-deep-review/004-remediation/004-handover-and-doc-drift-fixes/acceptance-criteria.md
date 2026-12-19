---
title: "Acceptance Criteria: Phase 4: handover-and-doc-drift-fixes"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "handover and doc drift fixes acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-deep-loop/review-lineage/006-cross-phase-deep-review/004-remediation/004-handover-and-doc-drift-fixes"
    last_updated_at: "2026-12-19T04:29:20Z"
    last_updated_by: "scaffold"
    recent_action: "Authored the acceptance criteria for this packet"
    next_safe_action: "Meet, waive or supersede the open criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-004-handover-and-doc-drift-fixes"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 4: handover-and-doc-drift-fixes

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** `004-handover-and-doc-drift-fixes`
**Level:** 2
**Status:** Complete
**Date:** 2026-12-19
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver | Verified-At |
|-------|-----|---------------------|--------------|--------|--------|-------------|
| AC-001 | REQ-001 | Given `hops: 0`, a claimed note carrying an instruction and a first turn that starts with a nudge form, When `resolveOperatorInstruction` runs, Then it returns the note's instruction, and the case fails with the check reverted to `CLAIM_SEED_PREFIX` | the new case in `.skilled/hooks/session-handover/tests/relaunch-core.test.cjs` and its revert run. Observed 2026-12-19: `tests 191`, `pass 191`, and `pass 189`, `fail 2` with the check reverted, the cases at `.skilled/hooks/session-handover/tests/relaunch-core.test.cjs:3682` against the check at `.skilled/hooks/session-handover/lib/relaunch-core.cjs:1710` | Met | - | f27cd83bf06:7e690fddb013 |
| AC-002 | REQ-002 | Given the playbook folder, When the stale tab-name inventory that `spec.md` REQ-002 quotes runs from the playbook folder, Then it prints nothing, and `validate_document.py` exits 0 on every edited file | the inventory run and one `validate_document.py` run per edited file. Observed 2026-12-19: the inventory printed nothing (`rg` exit 1) and all 20 files exited 0, among them `.skilled/skills/system-skilled-bots/manual-testing-playbook/manual-testing-playbook.md:1` | Met | - | f27cd83bf06:ee973c51e134 |
| AC-003 | REQ-003 | Given the 019/008 review, When its fix-pass and NOT DONE sections are read, Then neither says F-09 is open while its F-09 block says fixed | `rg -n "F-09" <review>`. Observed 2026-12-19: lines 280 and 292 say F-09 is fixed, matching its `fixed` line (`specs/system-skilled-bots/005-bots-refinement-research/019-one-screen-redesign/008-docs-and-pictures/review/review.md:161`) | Met | - | f27cd83bf06:f721fa01e97e |
| AC-004 | REQ-004 | Given the five other docs, When each corrected claim is compared with `grep -n` or a read of the code it cites, Then every row count, line number, reason, model name, test name and channel list matches | one `grep -n` per corrected claim. Observed 2026-12-19: each claim reread against its code, and the five packets printed `RESULT: PASSED`, among them the GPT-6 list at `.skilled/skills/system-cli-orchestration/cli-pi/references/cli-reference.md:243` | Met | - | f27cd83bf06:98d2a36ff0bb |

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

All four criteria are Met with observed evidence.
<!-- /ANCHOR:closure -->
