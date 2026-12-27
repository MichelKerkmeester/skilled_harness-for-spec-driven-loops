---
title: "Acceptance Criteria: Phase 20: readme-and-commands"
description: "The criteria that decide whether phase 20 may close."
trigger_phrases:
  - "readme and commands acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/010-pi-bolt-app-design/020-readme-and-commands"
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
# Acceptance Criteria: Phase 20: readme-and-commands

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 020-readme-and-commands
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
| AC-001 | REQ-001 | Given a new reader, When the README opens, Then what a bot is, a picture and a first command come before the first long section | The opening has one sentence, a picture of the bots list and `bots setup` before section 1 | Met | - | 2160da8cb65 |
| AC-002 | REQ-002 | Given each claim of the README, When it is compared with the code, Then none is wrong | `scratch/review.md`: each finding about the README is repaired | Met | - | 2160da8cb65 |
| AC-003 | REQ-003 | Given the README, When its paragraphs are counted, Then none has more than three sentences | A count script finds three sentences as the most | Met | - | 2160da8cb65 |
| AC-004 | REQ-004 | Given the four commands, When the checks run, Then each passes and the mirrors are in step | `validate_document.py` exits 0 on the four commands and `command-catalog-mirror-check.cjs` prints `STATUS=OK` | Met | - | 2160da8cb65 |
| AC-005 | REQ-005 | Given the list of facts, When the new README is compared with it, Then each fact has a place | `scratch/readme-facts.md` names a place for each fact | Met | - | 2160da8cb65 |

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
