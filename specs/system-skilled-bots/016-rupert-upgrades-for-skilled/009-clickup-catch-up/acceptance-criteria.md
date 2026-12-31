---
title: "Acceptance Criteria: Phase 9: clickup-catch-up"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "clickup catch up acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/016-rupert-upgrades-for-skilled/009-clickup-catch-up"
    last_updated_at: "2026-12-30T08:30:00Z"
    last_updated_by: "spec-author"
    recent_action: "Wrote the spec of this phase"
    next_safe_action: "Review the spec before the build"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "009-clickup-catch-up-spec"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 9: clickup-catch-up

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 009-clickup-catch-up
**Level:** 2
**Status:** Complete
**Date:** 2026-12-30
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver | Verified-At |
|-------|-----|---------------------|--------------|--------|--------|-------------|
| AC-001 | REQ-001 | Given a BOT.md with a ClickUp poll start, When `poll_catch_up` holds whole-number limits in range from 1 to 365 days and 1 to 5000 tasks, Then `parseDefinition` returns ok with those limits and a bot without the key reads catch-up off | `cd .skilled/skills/system-skilled-bots/backend && npx vitest run tests/definition.vitest.ts -t "poll_catch_up"`. Passed on macOS and Linux in GitHub run 52928444616 | Met | - | 1bb2c02e9d0 |
| AC-002 | REQ-002 | Given more than 5,000 changed tasks and one poll bot naming `poll_catch_up`, When two `pollClickUp` passes run, Then the first pass stops at the page cap and returns ok with the cursor at just before the newest change read (that change minus 1 ms), the second pass goes on from there and both passes together read every task once without a duplicate queue. A task that moved in the span of the first pass and was edited in the span of the second is queued once | `cd .skilled/skills/system-skilled-bots/backend && npx vitest run tests/event-poll-clickup.vitest.ts -t "two passes over 5000 tasks"`. Passed on macOS and Linux in GitHub run 52928444616 | Met | - | 1bb2c02e9d0 |
| AC-003 | REQ-003 | Given the same backlog and no poll bot naming `poll_catch_up`, When `pollClickUp` runs, Then it returns `intake-poll-backlog`, the inbox stays empty and the cursor stays unchanged | `cd .skilled/skills/system-skilled-bots/backend && npx vitest run tests/event-poll-clickup.vitest.ts -t "backlog refusal when no poll bot opts in"`. Passed on macOS and Linux in GitHub run 52928444616 | Met | - | 1bb2c02e9d0 |
| AC-004 | REQ-004 | Given matching entries with mixed `enteredAt` values and limits for one pass, When `reconcileStatusEntries` runs, Then the newest entries of that pass are kept first and the rest get `older-than-max-age` or `over-max-tasks`, and a backlog of several passes can queue up to `max_tasks` for each pass | `cd .skilled/skills/system-skilled-bots/backend && npx vitest run tests/event-intake.vitest.ts -t "limits catch-up entries"`. Passed on macOS and Linux in GitHub run 52928444616 | Met | - | 1bb2c02e9d0 |
| AC-005 | REQ-005 | Given a poll pass that reaches the 50 page cap, When the catch-up report is written, Then the report marks `truncated: true` and holds one summary row that says the read stopped at the page cap, up to which date it read and that the next pass goes on from there, with no per-task row for tasks behind the cap in that pass | `cd .skilled/skills/system-skilled-bots/backend && npx vitest run tests/event-poll-clickup.vitest.ts -t "truncated summary row"`. Passed on macOS and Linux in GitHub run 52928444616 | Met | - | 1bb2c02e9d0 |
| AC-006 | REQ-006 | Given a pass with skipped decisions, When it finishes, Then `intake-poll/clickup-<team>-catch-up.json` holds one row per skipped task-bot decision with `taskId`, `enteredAt`, `status`, `botId` and one fixed reason | `cd .skilled/skills/system-skilled-bots/backend && npx vitest run tests/event-poll-clickup.vitest.ts -t "writes one skip reason per task"`. Passed on macOS and Linux in GitHub run 52928444616 | Met | - | 1bb2c02e9d0 |
| AC-007 | REQ-007 | Given a repo with a ClickUp token and fake fetch, When `bots intake preview clickup --team 9001` runs, Then it prints the decisions and summary, exits 0 and writes no inbox request, cursor or catch-up file | `cd .skilled/skills/system-skilled-bots/backend && npx vitest run tests/cli-intake.vitest.ts -t "preview writes nothing"`. Passed on macOS and Linux in GitHub run 52928444616 | Met | - | 1bb2c02e9d0 |
| AC-008 | REQ-008 | Given one entry and two passes or same-time tasks read again after a capped pass, When the later pass runs, Then the inbox request count stays the same and the seen marker is the only dedupe path | `cd .skilled/skills/system-skilled-bots/backend && npx vitest run tests/event-poll-clickup.vitest.ts -t "queues its requests before the cursor"`. Passed on macOS and Linux in GitHub run 52928444616 | Met | - | 1bb2c02e9d0 |
| AC-009 | REQ-009 | Given a `poll_catch_up` block with a missing, out of range or invalid value, an unknown key or a bot without a ClickUp poll start, When `parseDefinition` runs, Then it returns `poll_catch_up-invalid` or `poll_catch_up-needs-poll` | `cd .skilled/skills/system-skilled-bots/backend && npx vitest run tests/definition.vitest.ts -t "refuses a bad poll_catch_up"`. Passed on macOS and Linux in GitHub run 52928444616 | Met | - | 1bb2c02e9d0 |
| AC-010 | REQ-010 | Given an installed `intake:clickup` job and a catch-up report, When `bots status` formats notes, Then it prints one catch-up note with kept and skipped counts. When the report is truncated the note says the read stopped at the page cap, up to which date it read and that the next pass goes on from there. An unreadable report adds no note | `cd .skilled/skills/system-skilled-bots/backend && npx vitest run tests/status.vitest.ts -t "catch-up note"`. Passed on macOS and Linux in GitHub run 52928444616 | Met | - | 1bb2c02e9d0 |
| AC-011 | REQ-011 | Given a planted token in the vault, When the report, preview output and log lines are read, Then none contains the token or a secret value and reasons are fixed words | `cd .skilled/skills/system-skilled-bots/backend && npx vitest run tests/event-poll-clickup.vitest.ts -t "never writes the token"`. Passed on macOS and Linux in GitHub run 52928444616 | Met | - | 1bb2c02e9d0 |
| AC-012 | REQ-012 | Given the built docs, When the guide, feature catalog, playbook and changelog are searched, Then each names `poll_catch_up`, `bots intake preview clickup` and the catch-up list, the guide says a very large backlog takes several passes, the summary row says the read stopped at the page cap, up to which date it read and that the next pass goes on from there and the guide names the same-time refusal and the wrong-order refusal | `rg -l "poll_catch_up\|bots intake preview clickup\|catch-up" .skilled/skills/system-skilled-bots -g "*.md"` names each of them. Read again on 2026-12-31 | Met | - | 1bb2c02e9d0 |
| AC-013 | REQ-013 | Given a capped read where all tasks carry the same change time, When `pollClickUp` runs, Then it refuses `intake-poll-backlog`, queues nothing and moves no cursor | `cd .skilled/skills/system-skilled-bots/backend && npx vitest run tests/event-poll-clickup.vitest.ts -t "same-time capped read"`. Passed on macOS and Linux in GitHub run 52928444616 | Met | - | 1bb2c02e9d0 |
| AC-014 | REQ-014 | Given a capped read whose change times fall from page to page, When `pollClickUp` runs, Then it refuses `intake-poll-backlog` and moves no cursor | `cd .skilled/skills/system-skilled-bots/backend && npx vitest run tests/event-poll-clickup.vitest.ts -t "wrong-order capped read"`. Passed on macOS and Linux in GitHub run 52928444616 | Met | - | 1bb2c02e9d0 |
| AC-015 | REQ-015 | Given a macOS or Linux checkout, When the focused Vitest files run, Then they exit 0 and include two passes over more than 5,000 tasks that read every task once, the same-time case and the wrong-order case | `cd .skilled/skills/system-skilled-bots/backend && npx vitest run tests/definition.vitest.ts tests/event-intake.vitest.ts tests/event-poll-clickup.vitest.ts tests/cli-intake.vitest.ts tests/status.vitest.ts`. Passed on macOS and Linux in GitHub run 52928444616 | Met | - | 1bb2c02e9d0 |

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

Every row is met.
<!-- /ANCHOR:closure -->
