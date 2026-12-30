---
title: "Acceptance Criteria: Phase 1: homes-and-rules"
description: "Every feature page and test scenario of the bots skill stands in the mode it belongs to, and every reader of a moved page follows."
trigger_phrases:
  - "homes and rules acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/018-mode-catalogs-and-playbooks/001-homes-and-rules"
    last_updated_at: "2026-12-30T19:27:21Z"
    last_updated_by: "scaffold"
    recent_action: "Authored the acceptance criteria for this packet"
    next_safe_action: "Meet, waive or supersede the open criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-001-homes-and-rules"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 1: homes-and-rules

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 018-mode-catalogs-and-playbooks/001-homes-and-rules
**Level:** 2
**Status:** Complete
**Date:** 2026-12-30
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver | Verified-At |
|-------|-----|---------------------|--------------|--------|--------|-------------|
| AC-001 | REQ-001 | Given the last commit of this phase, When the check of REQ-001 runs, Then this holds: `python3 specs/system-skilled-bots/018-mode-catalogs-and-playbooks/001-homes-and-rules/scratch/count.py` prints 0 lost and 0 double | Seen on 2026-12-30 at the move commit | Met | - | 7f4160f510b |
| AC-002 | REQ-002 | Given the last commit of this phase, When the check of REQ-002 runs, Then this holds: The capability report reads the hub catalog and the five mode catalogs | Seen on 2026-12-30 at the move commit | Met | - | 7f4160f510b |
| AC-003 | REQ-003 | Given the last commit of this phase, When the check of REQ-003 runs, Then this holds: The GitHub run of the bots suites on the move commit is green | GitHub run 52827290395 ended with success | Met | - | 7f4160f510b |
| AC-004 | REQ-004 | Given the last commit of this phase, When the check of REQ-004 runs, Then this holds: `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/validate-playbook-package.cjs --strict`, `python3 .skilled/skills/sk-doc/sk-create-feature-catalog/scripts/validate_catalog_package.py` and `node .skilled/skills/system-spec-kit/runtime/cli/check-markdown-links.cjs` exit 0 | Seen on 2026-12-30 at the move commit | Met | - | 7f4160f510b |
| AC-005 | REQ-005 | Given the last commit of this phase, When the check of REQ-005 runs, Then this holds: Each mode has its own block of new ids, written in the parent `goal.md` | Seen on 2026-12-30 at the move commit | Met | - | 7f4160f510b |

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

Every row is met, and the whole suite is green on the move commit.
<!-- /ANCHOR:closure -->
