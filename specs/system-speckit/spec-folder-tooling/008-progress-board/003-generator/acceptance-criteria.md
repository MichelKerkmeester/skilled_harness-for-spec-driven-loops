---
title: "Acceptance Criteria: Generator"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "progress board generator acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-speckit/spec-folder-tooling/008-progress-board/003-generator"
    last_updated_at: "2026-12-30T20:20:00Z"
    last_updated_by: "claude-opus-5-6"
    recent_action: "Wrote the acceptance criteria of this phase"
    next_safe_action: "Meet, waive or supersede the open criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "board-ac-003"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Generator

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** system-speckit/spec-folder-tooling/008-progress-board/003-generator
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
| AC-003 | REQ-003 | Given a stored answer, When `board.cjs ask` runs from a child phase and on a resume, Then it prints `ask: false` | `board.test.cjs` and `check.cjs generator`, 284 passed | Met | - | 30a62cecdbd |
| AC-004 | REQ-004 | Given the answer none or no answer, When a loop runs to its end, Then no board page exists | `board.test.cjs` and `check.cjs generator`, 284 passed | Met | - | 30a62cecdbd |
| AC-005 | REQ-005 | Given a loop, a parent goal with three children and both together, When `build` runs, Then each item stands in the column its record names | `board.test.cjs` and `check.cjs generator`, 284 passed | Met | - | 30a62cecdbd |
| AC-006 | REQ-006 | Given a broken `loop-state.jsonl`, When `build` runs, Then the loop items show as unknown and none as Done | `board.test.cjs` and `check.cjs generator`, 284 passed | Met | - | 30a62cecdbd |
| AC-007 | REQ-007 | Given a running item without a note, When `build` runs, Then it exits 1 and names the item | `board.test.cjs` and `check.cjs generator`, 284 passed | Met | - | 30a62cecdbd |
| AC-009 | REQ-009 | Given a planted home path, mail address, private address and secret, When `build` runs, Then each is refused with its place and the old page is unchanged | `board.test.cjs` and `check.cjs generator`, 284 passed | Met | - | 30a62cecdbd |
| AC-010 | REQ-010 | Given a title with a script tag, When the page opens, Then the tag shows as text and nothing runs | `board.test.cjs` and `check.cjs generator`, 284 passed | Met | - | 30a62cecdbd |
| AC-012 | REQ-012 | Given two packets with the same last name, When both build, Then eight different pages exist | `board.test.cjs` and `check.cjs generator`, 284 passed | Met | - | 30a62cecdbd |
| AC-013 | REQ-013 | Given the answer local, When `git status --porcelain` runs after a build, Then no page and no notes file is listed | `board.test.cjs` and `check.cjs generator`, 284 passed | Met | - | 30a62cecdbd |
| AC-020 | REQ-020 | Given a repository with a pushed branch, one with an unpushed folder and one without a remote, When the board builds, Then the first page links each group and item to its folder, and the other two show the path as text or a relative link and no dead link | `board.test.cjs` and `check.cjs generator`, 284 passed | Met | - | 30a62cecdbd |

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

