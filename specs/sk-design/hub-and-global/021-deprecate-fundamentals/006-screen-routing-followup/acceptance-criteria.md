---
title: "Acceptance Criteria: Phase 6: screen-routing-followup"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "screen routing followup acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "sk-design/hub-and-global/021-deprecate-fundamentals/006-screen-routing-followup"
    last_updated_at: "2026-12-22T05:52:12Z"
    last_updated_by: "claude"
    recent_action: "Met every criterion with observed command output"
    next_safe_action: "Ask the operator about merge and push"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-006-screen-routing-followup"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 6: screen-routing-followup

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 006-screen-routing-followup
**Level:** 2
**Status:** Complete
**Date:** 2026-12-22
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver | Verified-At |
|-------|-----|---------------------|--------------|--------|--------|-------------|
| AC-001 | REQ-001 | Given the sk-design hub, When its keyword comment is read, Then the bare word `design` is absent and the ALWAYS rules say the comment is scored and `description.json` is not | `.skilled/skills/sk-design/SKILL.md:10` and lines 113 to 116 | Met | - | - |
| AC-002 | REQ-002 | Given the 26-prompt replay, When it runs against the live advisor, Then all 10 sk-design rows and at least 10 of the 12 screen rows are correct, and any non-screen row that reaches sk-design is a recorded limitation | The replay prints 24 / 26: 10 of 10, 11 of 12 and 3 of 4. The fourth non-screen row is Known Limitation 1 | Met | - | - |
| AC-003 | REQ-003 | Given the final tree, When the local checks of `routing-registry-drift.yml` run, Then each exits 0 and `verify-router-sync.cjs` prints 5/5 | The Verification table in `implementation-summary.md` | Met | - | - |
| AC-004 | REQ-004 | Given the `code-frontend-visual` class, When its keywords are listed, Then every added phrase has more than one word | The only entry without a space is `focus-visible`, which predates this phase | Met | - | - |
| AC-005 | REQ-005 | Given the advisor fixtures, When they are read, Then `fresh-skill-07` expects sk-code and four golden rows cover both directions | `rg -c golden-design- gate2-golden-prompts.jsonl` prints 4, two per hub, and the golden suite passes | Met | - | - |
| AC-006 | REQ-006 | Given `web-visual-hierarchy.md`, When its headings are listed, Then H37, H38 and H39 exist and both md-generator notes point to them | `rg -c '^### H3[789]'` prints 3. `register.md` names H38 and `anti-slop-principles.md` names H39 | Met | - | - |
| AC-007 | REQ-007 | Given both hubs and both changed packets, When their versions are read, Then each has a bump and a changelog entry | `sk-design/changelog/v3.0.4.0.md`, `sk-code/changelog/v3.12.14.0.md`, `sk-code-frontend/changelog/v1.3.0.0.md` and `sk-design-md-generator/changelog/v1.2.1.0.md` | Met | - | - |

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

Every criterion is Met with observed output, and the one non-screen prompt that still reaches sk-design is recorded as a known limitation.
<!-- /ANCHOR:closure -->
