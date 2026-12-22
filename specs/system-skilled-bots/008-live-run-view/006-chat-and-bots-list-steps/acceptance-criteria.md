---
title: "Acceptance Criteria: Phase 6: chat-and-bots-list-steps"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "chat and bots list steps acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/008-live-run-view/006-chat-and-bots-list-steps"
    last_updated_at: "2026-12-22T14:06:36Z"
    last_updated_by: "scaffold"
    recent_action: "Authored the acceptance criteria for this packet"
    next_safe_action: "Meet, waive or supersede the open criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-006-chat-and-bots-list-steps"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 6: chat-and-bots-list-steps

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** `system-skilled-bots/008-live-run-view/006-chat-and-bots-list-steps`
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
| AC-001 | REQ-001 | Given a working run whose steps file holds a running tool and whose `stdout.log` is empty, When the activity read runs, Then the row has `progress.step` with that tool, and a broken file gives no `step` | `tests/run-control.vitest.ts` step cases | Unmet | - | - |
| AC-002 | REQ-002 | Given the same run and `SKILLED_BOT_RUN_ID` or `AI_SESSION_CHILD=1`, When the activity read runs, Then the row has no `step` | `tests/run-control.vitest.ts` bot-run case | Unmet | - | - |
| AC-003 | REQ-003 | Given a row with a step, When the text forms and the timeline text are built, Then no line holds the step title | `tests/activity.vitest.ts` and `tests/timeline.vitest.ts` | Unmet | - | - |
| AC-004 | REQ-004 | Given a working bot with a step, one with none and one quiet for more than 5 minutes, When the list is drawn, Then each line opens with the age, followed by the verb and title, by nothing and by `No new step for <span>` | `cargo test --lib sidebar` | Unmet | - | - |
| AC-005 | REQ-005 | Given a held run at 80 and at 59 columns and a run with no steps, When the chat is drawn, Then it shows head plus 4 steps, head plus 3 steps and today's rows | `cargo test --test panes timeline` and `budget` | Unmet | - | - |
| AC-006 | REQ-006 | Given a chat send in flight, When steps arrive, Then the working line with `Esc to stop` stays and the step rows stand under it | `cargo test --test panes timeline` | Unmet | - | - |
| AC-007 | REQ-007 | Given a shown working bot with the view closed, When the app polls, Then one follow read runs, and an exit 2 leaves today's rows. When the view closes on a bot that does not work, the read ends | `cargo test --test panes timeline` and `--test live child` | Unmet | - | - |
| AC-008 | REQ-008 | Given the live view open on one bot, When Alt+J then Alt+K is pressed, Then the next then the previous bot shows in the open view and the follow moves with it | `cargo test --lib keys` | Unmet | - | - |
| AC-009 | REQ-009 | Given a held run that ended with a reply, When the chat is drawn, Then one line with step count and run length stands above the reply | `cargo test --test panes timeline` | Unmet | - | - |
| AC-010 | REQ-010 | Given a chat scrolled up, When a step arrives, Then the same lines stay in the window | `cargo test --test panes timeline` | Unmet | - | - |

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

Nothing is built yet, so every row is Unmet.
<!-- /ANCHOR:closure -->
