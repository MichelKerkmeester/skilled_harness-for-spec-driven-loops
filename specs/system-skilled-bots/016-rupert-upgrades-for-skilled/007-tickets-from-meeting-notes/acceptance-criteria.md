---
title: "Acceptance Criteria: Phase 7: Tickets from Meeting Notes"
description: "The criteria this packet must satisfy before it may be closed, each one tied to a requirement and a proving command."
trigger_phrases:
  - "tickets from meeting notes acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/016-rupert-upgrades-for-skilled/007-tickets-from-meeting-notes"
    last_updated_at: "2026-12-30T08:30:00Z"
    last_updated_by: "spec-author"
    recent_action: "Wrote the spec of this phase"
    next_safe_action: "Review the spec before the build"
    blockers: []
    key_files:
      - "spec.md"
      - "plan.md"
      - "tasks.md"
      - "acceptance-criteria.md"
      - "implementation-summary.md"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "spec-007-tickets"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 7: Tickets from Meeting Notes

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** system-skilled-bots/016-rupert-upgrades-for-skilled/007-tickets-from-meeting-notes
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
| AC-001 | REQ-001 | Given a notes folder with supported and unsupported files, When `bots tickets check` runs, Then only direct `.md`, `.txt`, `.vtt` and `.srt` files become pending and the folder and list id sit in one state file. | `cd .skilled/skills/system-skilled-bots/backend && npm test -- tests/ticket-proposals.vitest.ts -t "scan"`. Passed on macOS and Linux in GitHub run 52928444616 | Met | - | 1bb2c02e9d0 |
| AC-002 | REQ-002 | Given a bot with no folder set, When `bots tickets check` runs, Then it prints the one-line folder instruction and exits non-zero before any model call. | `cd .skilled/skills/system-skilled-bots/backend && npm test -- tests/ticket-proposals.vitest.ts -t "SILENT"`. Passed on macOS and Linux in GitHub run 52928444616 | Met | - | 1bb2c02e9d0 |
| AC-003 | REQ-003 | Given an empty folder or no changed supported file, When the precheck runs, Then it prints exactly `[SILENT]` and exits 0 and the runner records `precheck-silent`. A changed file digest counts as new. | `cd .skilled/skills/system-skilled-bots/backend && npm test -- tests/ticket-proposals.vitest.ts -t "SILENT"`. Passed on macOS and Linux in GitHub run 52928444616 | Met | - | 1bb2c02e9d0 |
| AC-004 | REQ-004 | Given the recipe files, When they are read, Then the recipe names no recording, transcribing or Skilled Transcriber dependency and holds no transcription code. | `rg -n -i "transcri" .skilled/skills/system-skilled-bots/assets/recipes/meeting-tickets` prints nothing. Read again on 2026-12-31 | Met | - | 1bb2c02e9d0 |
| AC-005 | REQ-005 | Given a pending note with an injected instruction, When `bots tickets read` runs, Then the text is wrapped in the fixed untrusted label naming the file and the recipe tells the model it is data. | `cd .skilled/skills/system-skilled-bots/backend && npm test -- tests/ticket-proposals.vitest.ts -t "untrusted label"`. Passed on macOS and Linux in GitHub run 52928444616 | Met | - | 1bb2c02e9d0 |
| AC-006 | REQ-006 | Given a proposal with a sentence not in its source, an owner or date field or an unknown key, When `collect` runs, Then it refuses the proposal while a valid quote succeeds. | `cd .skilled/skills/system-skilled-bots/backend && npm test -- tests/ticket-proposals.vitest.ts -t "refuses every defect"`. Passed on macOS and Linux in GitHub run 52928444616 | Met | - | 1bb2c02e9d0 |
| AC-007 | REQ-007 | Given two titles that differ only in case or punctuation, When `collect` runs, Then one proposal exists. A refused title never returns. A title matching an open ClickUp task posts no create call. | `cd .skilled/skills/system-skilled-bots/backend && npm test -- tests/ticket-proposals.vitest.ts -t "duplicate"`. Passed on macOS and Linux in GitHub run 52928444616 | Met | - | 1bb2c02e9d0 |
| AC-008 | REQ-008 | Given one proposal with a list id and the `clickup-api` secret, When the completed run ends, Then one `ticket-proposal` review item appears through `writeNeedsYouItem` and shows the title, sentence, source file and ClickUp list name or id. | `cd .skilled/skills/system-skilled-bots/backend && npm test -- tests/cli-tickets.vitest.ts -t "one whole run"`. Passed on macOS and Linux in GitHub run 52928444616 | Met | - | 1bb2c02e9d0 |
| AC-009 | REQ-009 | Given a pending `ticket-proposal` item, When the operator answers in the app, in a linked chat or with `bots answer`, Then the item settles through `answerItem` and a chat confirm is refused with `approval-not-shown` so only the refusal is offered. | `cd .skilled/skills/system-skilled-bots/backend && npm test -- tests/cli-tickets.vitest.ts -t "one whole run"`. Passed on macOS and Linux in GitHub run 52928444616 | Met | - | 1bb2c02e9d0 |
| AC-010 | REQ-010 | Given a yes answer with a stored list id and a fake ClickUp list, When the review kind settles, Then the create call runs in the operator process and never in a bot run. A failed POST leaves `unconfirmed` and no second request is sent until `bots tickets resolve` runs. | `cd .skilled/skills/system-skilled-bots/backend && npm test -- tests/ticket-proposals.vitest.ts -t "confirm"`. Passed on macOS and Linux in GitHub run 52928444616 | Met | - | 1bb2c02e9d0 |
| AC-011 | REQ-011 | Given no list id or no ClickUp secret, When a proposal is collected, Then no review item appears and `bots tickets list` prints the Markdown list with no secret value. | `cd .skilled/skills/system-skilled-bots/backend && npm test -- tests/recipe-smoke.vitest.ts -t "meeting-tickets"` proves the missing item, `npm test -- tests/ticket-proposals.vitest.ts -t "unconfirmed"` proves the list. Passed on macOS and Linux in GitHub run 52928444616 | Met | - | 1bb2c02e9d0 |
| AC-012 | REQ-012 | Given a completed run and a failed run, When `collect` succeeds only after the completed run, Then the state file is under `tickets/<bot-id>.json`, holds the folder and list id and pending files move to seen only then. | `cd .skilled/skills/system-skilled-bots/backend && npm test -- tests/cli-tickets.vitest.ts -t "one whole run"`. Passed on macOS and Linux in GitHub run 52928444616 | Met | - | 1bb2c02e9d0 |
| AC-013 | REQ-013 | Given a fake stored secret in a note, When `read`, `collect` and the confirm run, Then no output, state file or error line holds the value and the token is only in the Authorization header. | `cd .skilled/skills/system-skilled-bots/backend && npm test -- tests/ticket-proposals.vitest.ts -t "token only\|redacts"`. Passed on macOS and Linux in GitHub run 52928444616 | Met | - | 1bb2c02e9d0 |
| AC-014 | REQ-014 | Given an old bot with no ticket commands, When it runs, Then its definition keys and prompt are unchanged and no ticket state file appears. | `cd .skilled/skills/system-skilled-bots/backend && npm test -- tests/recipe-gate.vitest.ts`. Passed on macOS and Linux in GitHub run 52928444616 | Met | - | 1bb2c02e9d0 |
| AC-015 | REQ-015 | Given the focused suites, When they run on macOS and Linux, Then all four files pass with exit 0. | `cd .skilled/skills/system-skilled-bots/backend && npm test -- tests/ticket-proposals.vitest.ts tests/cli-tickets.vitest.ts tests/recipe-gate.vitest.ts tests/recipe-smoke.vitest.ts`. Passed on macOS and Linux in GitHub run 52928444616 | Met | - | 1bb2c02e9d0 |
| AC-016 | REQ-016 | Given the docs, When they are searched, Then the guide, recipe gallery, feature catalog, feature page, playbook scenario at the next free BOT number and changelog file of the next version name the recipe and no model or provider. | `rg -l "meeting-tickets" .skilled/skills/system-skilled-bots -g "*.md"` names each of them. Read again on 2026-12-31 | Met | - | 1bb2c02e9d0 |
| AC-017 | REQ-017 | Given 21 supported files and a 300 KiB proposal file, When `check` and `collect` run, Then 20 files become pending, the extra waits, the over-size proposal file is refused and the 501st proposal gets `tickets-state-full`. | `cd .skilled/skills/system-skilled-bots/backend && npm test -- tests/ticket-proposals.vitest.ts -t "bounds\|when full"`. Passed on macOS and Linux in GitHub run 52928444616 | Met | - | 1bb2c02e9d0 |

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
