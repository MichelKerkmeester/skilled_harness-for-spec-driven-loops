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
    last_updated_at: "2026-12-23T22:21:00Z"
    last_updated_by: "claude-opus"
    recent_action: "Built and verified the phase"
    next_safe_action: "Run the comparison of phase 003"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-002-agents-md-rewrite"
      parent_session_id: null
    completion_pct: 100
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
**Status:** Complete
**Date:** 2026-12-23
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver | Verified-At |
|-------|-----|---------------------|--------------|--------|--------|-------------|
| AC-001 | REQ-001 | Given the reviewed draft, When it is put in place, Then the two files are equal and at most 22,000 bytes | `cmp` exits 0 and `wc -c` prints 20641 | Met | - | 0974c485142 |
| AC-002 | REQ-002 | Given the old file, When a reader takes any of its rules, Then the ledger names its new place or the reason it is gone | A reader that did not write the text (`mistral-5-flash`) compared the ledger with both texts: 96 of 97 rows held, one row and two missing rows are repaired, and the one contradiction it found in Gate 3 is repaired in the text | Met | - | 0974c485142 |
| AC-003 | REQ-003 | Given the new text, When the manifest check and the source check run, Then both exit 0 | `agents-md-manifest.cjs --check` prints `PASS: 38 sections, 7 pins` and exits 0. `agents-md-check.cjs --source` prints `STATUS=OK rows=12 findings=0` and exits 0 | Met | - | 0974c485142 |
| AC-004 | REQ-004 | Given the new text, When the canary runs, Then it exits 0 and names 18 required clauses | `check-rule-copies.js` exits 0 and prints `18 required clause(s)`. Its suite prints `All rule-canary test cases passed` | Met | - | 0974c485142 |
| AC-005 | REQ-005 | Given the whole tree, When it is searched for section 10 and the retired headings, Then only history is found | Both T008 searches exit 1. The T016 search prints only `body` lines of the manifest history | Met | - | 0974c485142 |
| AC-006 | REQ-006 | Given a small edit with a quiet hook, When an agent follows the new Gate 3, Then it writes without a question | Read against `evaluateMutation` in `spec-gate-core.mjs`: every quiet path returns `allow` without a text, and a question or a denial always carries the `SPEC FOLDER QUESTION` text. The behavior of agents is measured in phase 003 | Met | - | 0974c485142 |
| AC-007 | REQ-007 | Given the changed rule file, When the card check runs, Then it exits 0 | `build-rule-cards.cjs --check` exits 0 | Met | - | 0974c485142 |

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
