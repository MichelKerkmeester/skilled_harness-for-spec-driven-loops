---
title: "Acceptance Criteria: Read a Claude session whose tool results arrive in the middle of a message, and mark a call that has no result"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "split message and missing results acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "hooks-plugins-extensions/session-handover/001-history-lookup-handover-integration/013-split-message-and-missing-results"
    last_updated_at: "2026-12-23T10:04:17Z"
    last_updated_by: "claude"
    recent_action: "Joined split Claude messages and kept calls without a result"
    next_safe_action: "Merge worktree 810 to main after the operator approves it"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-013-split-message-and-missing-results"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Read a Claude session whose tool results arrive in the middle of a message, and mark a call that has no result

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** `013-split-message-and-missing-results`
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
| AC-001 | REQ-001 | Given all stored Claude sessions, When the survey reads them, Then none is refused for a missing result | Survey: 824 readable before, 889 after, of 892. `.skilled/hooks/shared/tests/session-readers/claude.test.mjs:167` | Met | - | a065bd3b33a |
| AC-002 | REQ-002 | Given a repeated, orphan or mismatched result, When the session is read, Then the whole read is refused | `project.test.mjs`, and three stored sessions stay refused. `.skilled/hooks/shared/tests/session-readers/project.test.mjs:75` | Met | - | a065bd3b33a |
| AC-003 | REQ-003 | Given a call without a result in the middle of a session, When it is projected, Then the turn is kept and `callsWithoutResult` names the call | `history-projection.vitest.ts`, suite 141 of 141. `.skilled/hooks/session-handover/history/tests/history-projection.vitest.ts:102` | Met | - | a065bd3b33a |
| AC-004 | REQ-004 | Given both READMEs, When the old code name is searched, Then no hit is left | `git grep INCOMPLETE_TOOL_RESULTS -- .skilled` prints nothing. `.skilled/hooks/session-handover/history/README.md:69` | Met | - | a065bd3b33a |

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

Every criterion is met. Merging to main waits for the operator.
<!-- /ANCHOR:closure -->
