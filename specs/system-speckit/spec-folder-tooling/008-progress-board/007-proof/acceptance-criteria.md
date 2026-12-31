---
title: "Acceptance Criteria: Proof"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "progress board proof acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-speckit/spec-folder-tooling/008-progress-board/007-proof"
    last_updated_at: "2026-12-30T20:20:00Z"
    last_updated_by: "claude-opus-5-6"
    recent_action: "Wrote the acceptance criteria of this phase"
    next_safe_action: "Meet, waive or supersede the open criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "board-ac-007"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Proof

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** system-speckit/spec-folder-tooling/008-progress-board/007-proof
**Level:** 2
**Status:** Draft
**Date:** 2026-12-30
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. The ids are the ones of the whole feature.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver | Verified-At |
|-------|-----|---------------------|--------------|--------|--------|-------------|
| AC-001 | REQ-001 | Given a new loop, a phase parent goal, a spec command on such a parent and a request in normal words, When setup runs, Then the question appears once inside the setup prompt | Conversations `new-loop`, `parent-goal`, `spec-command` and `normal-words`, `evidence/talks.json` | Met | - | 30a62cecdbd |
| AC-002 | REQ-002 | Given `:auto`, When `--board=local` is given, Then nothing is asked, and without the flag only this question is asked | Conversations `auto-with-flag` and `auto-without-flag`, `evidence/talks.json` | Met | - | 30a62cecdbd |
| AC-011 | REQ-011 | Given packets without a board, When the existing suites run, Then their counts equal the baseline | `check.cjs suites`: every earlier case is still there, 2,150 pass | Met | - | 30a62cecdbd |
| AC-014 | REQ-014 | Given a live board, When it is published twice, Then the address stays the same | `check.cjs real-loop`, `evidence/real-loop/` | Met | - | 30a62cecdbd |
| AC-015 | REQ-015 | Given a runtime without an artifact tool and the answer live, When the board builds, Then the reply says in one sentence that local files are used | Conversation `no-artifact-tool`, `evidence/talks.json` | Met | - | 30a62cecdbd |
| AC-016 | REQ-016 | Given 301 items, When the page opens in light, dark and at 390 pixels, Then every control works by keyboard and no text is cut | `check.cjs looks`, `evidence/looks/` | Met | - | 30a62cecdbd |
| AC-018 | REQ-018 | Given a fresh AI session and a packet with a yes, When it makes a board and updates one item, Then its transcript opens no design file and no page part, writes no HTML and each command prints at most three lines | Conversation `small-model`, `evidence/talks.json` | Met | - | 30a62cecdbd |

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

Every row is Met. The evidence stands in the rows and in `implementation-summary.md`.
<!-- /ANCHOR:closure -->

