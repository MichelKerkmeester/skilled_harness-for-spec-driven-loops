---
title: "Acceptance Criteria: Phase 21: state-pictures"
description: "The criteria that decide whether phase 21 may close."
trigger_phrases:
  - "state pictures acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/010-pi-bolt-app-design/021-state-pictures"
    last_updated_at: "2026-12-27T18:40:00Z"
    last_updated_by: "claude-code"
    recent_action: "Planned the phase"
    next_safe_action: "Start with T001"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "49c669f9-9746-49e6-8bb3-4ed7a704b666"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 21: state-pictures

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 021-state-pictures
**Level:** 2
**Status:** Complete
**Date:** 2026-12-27
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver | Verified-At |
|---|---|---|---|---|---|---|
| AC-001 | REQ-001 | Given the list of states, When frames and pictures are counted, Then each state has both | `scratch/states.md` has 269 rows and none is empty | Met | - | 7c170a97ec8 |
| AC-002 | REQ-002 | Given a missing and an old picture, When the check runs, Then it fails and names the state | Without `running.png` both page checks exit 1 and name the state. With an old picture the gallery test failed and named it | Met | - | 7c170a97ec8 |
| AC-003 | REQ-003 | Given a page of a part, When it is read, Then each state stands there with its name and picture | `check-readme-shape.py` prints `issues 0` | Met | - | 7c170a97ec8 |
| AC-004 | REQ-004 | Given all pictures, When they are looked at, Then each shows the state its name says | `scratch/picture-review.md` has a row for each picture | Met | - | 7c170a97ec8 |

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

All four criteria are met.
<!-- /ANCHOR:closure -->
