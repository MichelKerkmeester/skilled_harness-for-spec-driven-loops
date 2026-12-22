---
title: "Acceptance Criteria: Close every open end of system-skilled-bots"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "open ends closeout acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/031-open-ends-closeout"
    last_updated_at: "2026-12-21T21:41:51Z"
    last_updated_by: "scaffold"
    recent_action: "Authored the acceptance criteria for this packet"
    next_safe_action: "Meet, waive or supersede the open criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-031-open-ends-closeout"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Close every open end of system-skilled-bots

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 031-open-ends-closeout
**Level:** 2
**Status:** In Progress
**Date:** 2026-12-21
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver | Verified-At |
|-------|-----|---------------------|--------------|--------|--------|-------------|
| AC-001 | REQ-001 | Given the final tree, When each formerly red CI command runs, Then it exits 0 | The menu test, the vocabulary check, the corpus gate, the manifest test and the packaging loop | Unmet | - | - |
| AC-002 | REQ-002 | Given the final tree, When both whole suites run, Then they print 0 failed or only failures the unedited tree also has | Vitest totals from both runs | Unmet | - | - |
| AC-003 | REQ-003 | Given the phases in scope, When their status is read, Then each reads Complete with run evidence or names its blocker | `validate.sh --strict` per phase | Unmet | - | - |
| AC-004 | REQ-004 | Given a parent whose children all read Complete, When its status is read, Then it reads Complete | Status rows of the seven parents | Unmet | - | - |
| AC-005 | REQ-005 | Given `004-continuous-improvement`, When `validate.sh --strict` runs, Then it prints `RESULT: PASSED` with status Complete | `validate.sh --strict` | Unmet | - | - |
| AC-006 | REQ-006 | Given the two live checks, When they have run, Then the packets that asked for them hold the printed output | ADR-001 probe table and the cloud spike record | Unmet | - | - |
| AC-007 | REQ-007 | Given the bots docs, When the old command form is searched, Then it is found only in history, where a line says the old name keeps working and as a search phrase in the channel sheets | `rg` output and the docs guards | Unmet | - | - |
| AC-008 | REQ-008 | Given a run that hit its time limit, When the attention list and the sidebar draw it, Then they print the plain wording | `cargo test --locked` | Unmet | - | - |
| AC-009 | REQ-009 | Given the mockup gaps left alone, When the summary is read, Then each has a reason | `implementation-summary.md` key decisions | Unmet | - | - |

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

The final-state runs decide closure and have not run yet.
<!-- /ANCHOR:closure -->
