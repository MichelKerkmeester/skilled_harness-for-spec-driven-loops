---
title: "Acceptance Criteria: Phase 6: prompt-escalation"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "prompt escalation acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/005-bots-refinement-research/021-messaging-channels-build/006-prompt-escalation"
    last_updated_at: "2026-12-13T02:45:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Marked every criterion Met with its observed evidence"
    next_safe_action: "Review, then merge into the integration branch"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "plan-021-006"
      parent_session_id: null
    completion_pct: 95
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 6: prompt-escalation

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 006-prompt-escalation
**Level:** 2
**Status:** Complete
**Date:** 2026-12-12
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
| --- | --- | --- | --- | --- | --- |
| AC-001 | REQ-001 | Given a two-target bot with `escalateAfter` 10 minutes, When 9 minutes pass with no answer, Then only chat 1 holds it; When 11 minutes pass, Then chat 2 holds it too | `npx vitest run --no-coverage tests/channel-approval.vitest.ts -t escalation` exits 0. Observed: 6 passed, exit 0; at 9 minutes the index holds telegram alone and signal was sent nothing, at 11 minutes signal was sent the prompt and holds it | Met | - |
| AC-002 | REQ-002 | Given two holders, When chat 2 answers, Then the item resolves once and chat 1 gets "answered via <channel>" | `npx vitest run --no-coverage tests/channel-approval.vitest.ts -t "answered via"` exits 0. Observed: 3 passed, exit 0; chat 1 (signal) is queued `Prompt <item> was answered via telegram: Answered open a PR by ada.` and the item keeps the one answer after chat 1 answers too | Met | - |
| AC-003 | REQ-003 | Given no `escalateAfter`, When a prompt is sent to a two-target bot, Then the old single-holder cases pass unchanged | `npx vitest run --no-coverage tests/channel-approval.vitest.ts` exits 0 with the baseline cases unchanged. Observed: 34 passed, exit 0, every case from the base unedited; a new case shows a second target's send never joins the holders without the opt-in, and a delivery case shows every chat target still queued at once | Met | - |
| AC-004 | REQ-004 | Given two holders, When the send to chat 2 fails, Then chat 1 still holds the prompt | `npx vitest run --no-coverage tests/cli-channel.vitest.ts -t holder` exits 0. Observed: 3 passed, exit 0; after `bots channel drain` fails the signal send, the index holds telegram alone | Met | - |
| AC-005 | REQ-005 | Given the single-holder fixture, When the index is read, Then it shows one holder and the file is unchanged | `npx vitest run --no-coverage tests/channel-approval.vitest.ts -t migration` exits 0. Observed: 1 passed, exit 0; the fixture reads as one holder and its bytes are unchanged until a write | Met | - |
| AC-006 | REQ-006 | Given a target on a channel without `answer`, When escalation runs, Then that target is skipped | `npx vitest run --no-coverage tests/channel-approval.vitest.ts -t "no answer verb"` exits 0. Observed: 1 passed, exit 0; the ntfy target is queued nothing and the slack target after it is reached in the same step | Met | - |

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

Every criterion is Met with the command it names run from the final state on 2026-12-13. The whole runtime suite is the coordinator's merge gate, not this worktree's.
<!-- /ANCHOR:closure -->
