---
title: "Acceptance Criteria: Phase 2: agents-md-rewrite"
description: "The criteria this phase must satisfy before it may be closed, each one met, waived by a decision record or superseded by one."
trigger_phrases:
  - "agents md rewrite acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "agents-md/instruction-file-architecture/005-agents-md-restructure/002-agents-md-rewrite"
    last_updated_at: "2026-12-23T21:51:58Z"
    last_updated_by: "claude-opus"
    recent_action: "Planned the phase"
    next_safe_action: "Wait for phase 001, then start Setup in tasks.md"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-002-agents-md-rewrite"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 2: agents-md-rewrite

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 002-agents-md-rewrite
**Level:** 2
**Status:** Draft
**Date:** 2026-12-23
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver | Verified-At |
|-------|-----|---------------------|--------------|--------|--------|-------------|
| AC-001 | REQ-001 | Given the reviewed draft, When it is put in place, Then the two files are equal and at most 22,000 bytes | `cmp` and `wc -c` | Unmet | - | - |
| AC-002 | REQ-002 | Given the old file, When a reader takes any of its rules, Then the ledger names its new place or the reason it is gone | A reading of `design/rule-ledger.md` against both texts | Unmet | - | - |
| AC-003 | REQ-003 | Given the new text, When the manifest check and the source check run, Then both exit 0 | `agents-md-manifest.cjs --check`, `agents-md-check.cjs --source` | Unmet | - | - |
| AC-004 | REQ-004 | Given the new text, When the canary runs, Then it exits 0 and names 18 required clauses | `check-rule-copies.js` | Unmet | - | - |
| AC-005 | REQ-005 | Given the whole tree, When it is searched for section 10 and the retired headings, Then only history is found | The searches in T008 and T016 | Unmet | - | - |
| AC-006 | REQ-006 | Given a small edit with a quiet hook, When an agent follows the new Gate 3, Then it writes without a question | A reading of the Gate 3 text against `spec-gate-core.mjs`. Phase 003 measures it with agents | Unmet | - | - |
| AC-007 | REQ-007 | Given the changed rule file, When the card check runs, Then it exits 0 | `build-rule-cards.cjs --check` | Unmet | - | - |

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

The phase is planned and no criterion has been checked yet.
<!-- /ANCHOR:closure -->
