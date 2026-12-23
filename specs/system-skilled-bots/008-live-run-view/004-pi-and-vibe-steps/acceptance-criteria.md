---
title: "Acceptance Criteria: Phase 4: pi-and-vibe-steps"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "pi and vibe steps acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/008-live-run-view/004-pi-and-vibe-steps"
    last_updated_at: "2026-12-22T14:06:35Z"
    last_updated_by: "builder"
    recent_action: "Lifted the limits the two paid runs support"
    next_safe_action: "Run the whole gate from the final state"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-004-pi-and-vibe-steps"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 4: pi-and-vibe-steps

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** `004-pi-and-vibe-steps`
**Level:** 2
**Status:** Draft
**Date:** 2026-12-22
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver | Verified-At |
|-------|-----|---------------------|--------------|--------|--------|-------------|
| AC-001 | REQ-001 | Given a Vibe bot run, When its command is built with live steps on and then off, Then only the first holds `--output streaming` and the second equals today | T006 test `vibe arguments`. Observed: the `vibe arguments` test passes | Met | - | 88e52e0408b |
| AC-002 | REQ-002 | Given a streaming Vibe run, When it reads a question, a stream with no answer and an old text log, Then it parks the first, fails the second as `answer-unreadable` and reads the third as today | T007 test `vibe answer`. Observed: the `vibe answer` test passes | Met | - | 88e52e0408b |
| AC-003 | REQ-003 | Given a streaming Vibe run, When its export record has a non-zero `exit_code`, Then the run ends `vibe-run-unfinished` | T008 test `vibe export`. Observed: the `vibe export` test passes | Met | - | 88e52e0408b |
| AC-004 | REQ-004 | Given a Pi run whose session file appears after the start, When it ends, Then `events.jsonl` holds its steps and its answer comes from stdout as today | T012 test `pi session`. Observed: `pi session that appears late` passes. The paid Pi run gave 15 step records and its printed answer | Met | - | 88e52e0408b |
| AC-005 | REQ-005 | Given a reopened Pi session with old entries, When the run records steps, Then no old entry is in `events.jsonl` | T012 test `pi session`. Observed: `pi session that is reopened` passes | Met | - | 88e52e0408b |
| AC-006 | REQ-006 | Given an environment secret that holds a double quote, When a Vibe tool prints it, Then neither `stdout.log` nor `events.jsonl` holds it after the run | T009 test `vibe secret`. Observed: the `vibe secret` test passes | Met | - | 88e52e0408b |
| AC-007 | REQ-007 | Given a Pi run with no session file, When it ends, Then the run is `completed` and the steps file holds `run`, a `gap` of `unread` and `end` | T012 test `pi session`. Observed: `pi session that never appears` passes | Met | - | 88e52e0408b |
| AC-008 | REQ-008 | Given sample entries of Vibe and Pi, When the readers run, Then each record matches the shared contract and each `shares` equals REQ-008 | T004 and T010 tests. Observed: four `vibe reader` and two `pi reader` tests pass | Met | - | 88e52e0408b |
| AC-009 | REQ-009 | Given the two live checks, When the definition is parsed, Then each supported limit is accepted, every other one is refused and `stuck_repeats` is refused for both | T016 test `limits`. Observed: both `limits` tests pass | Met | - | 88e52e0408b |
| AC-010 | REQ-010 | Given a Pi or Vibe bot with a stall bound, When the session file grows or is never seen or the child cannot stream, Then the run is not ended as `stalled` | T017 test `stall`. Observed: the four `stall` tests pass | Met | - | 88e52e0408b |
| AC-011 | REQ-011 | Given one paid run of Pi and one of Vibe, When the lead follows each, Then thinking, final answer and arrival before the end are written down | `implementation-summary.md` after T014 and T015. Observed: the facts stand in `implementation-summary.md`, section Paid Runs | Met | - | 88e52e0408b |
| AC-012 | REQ-012 | Given the changed limits, When the documents are searched, Then no document still says both kinds write nothing until they end | T019 to T025 searches. Observed: the searches of T021 to T024 print nothing and `rg 'write nothing until'` over the `.md` and `.txt` files of the skill prints nothing | Met | - | 88e52e0408b |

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

Every row is Met. The last gate of 2026-12-23, on the tree with main merged in, had the type check at exit 0 and the runtime suite at 6,015 passed, 10 skipped and 0 failed.
<!-- /ANCHOR:closure -->
