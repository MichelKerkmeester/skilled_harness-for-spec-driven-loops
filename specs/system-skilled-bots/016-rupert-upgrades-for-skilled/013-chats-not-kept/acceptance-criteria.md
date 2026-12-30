---
title: "Acceptance Criteria: Phase 13: chats-not-kept"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "chats not kept acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-skilled-bots/016-rupert-upgrades-for-skilled/013-chats-not-kept"
    last_updated_at: "2026-12-30T07:02:34Z"
    last_updated_by: "spec-writer"
    recent_action: "Wrote the spec of this phase"
    next_safe_action: "Review the spec before the build"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "013-chats-not-kept"
      parent_session_id: null
    completion_pct: 0
    open_questions:
      - "Should a not kept chat remember its lines while it is open and lose them after one quiet hour or on closing, or should each message stand alone"
      - "Should the session file of the AI tool be deleted after the reply where the runtime knows its exact name for Pi and Claude Code"
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Phase 13: chats-not-kept

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** 013-chats-not-kept
**Level:** 2
**Status:** Draft
**Date:** 2026-12-30
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver | Verified-At |
|-------|-----|---------------------|--------------|--------|--------|-------------|
| AC-001 | REQ-001 | Given a `bots/config.json` with no `chats` key, When `bots chat <id> --not-kept on` runs, Then it exits 4 and prints `bots: not-kept-disabled`, and turning the flag on asks for a new approval of the bots of the repository because the approval covers `bots/config.json` | `cd .skilled/skills/system-skilled-bots/backend && npx vitest run tests/repo-config.vitest.ts tests/cli-chat.vitest.ts` | Unmet | - | - |
| AC-002 | REQ-002 | Given the flag is on, When `bots chat <id> --not-kept on --conversation alpha` runs, Then one switch file for alpha exists with mode 0600 and `--not-kept` prints `not kept`, and inside a bot run the write exits 2 with `child-write-refused` | `npx vitest run tests/chat-not-kept.vitest.ts tests/cli-chat.vitest.ts` | Unmet | - | - |
| AC-003 | REQ-003 | Given alpha is switched on and each thread is its own conversation id, When a message goes to beta of the same bot, Then beta keeps its message line and alpha has no conversation file | `npx vitest run tests/chat-not-kept.vitest.ts` | Unmet | - | - |
| AC-004 | REQ-004 | Given a switched-on chat, When a message is sent and answered, Then no conversation or title file exists, the bot prompt holds only the current message with no earlier message, and `--list --json` shows `notKept: true` with no title | `npx vitest run tests/chat-not-kept.vitest.ts tests/cli-chat.vitest.ts` | Unmet | - | - |
| AC-005 | REQ-005 | Given a chat with stored text and one finished request, When it is switched on, Then the conversation and title are gone and the request prompt is `(cleared with its conversation)`, and a run working at that moment finishes and its text is removed at its end | `npx vitest run tests/chat-not-kept.vitest.ts tests/conversation.vitest.ts` | Unmet | - | - |
| AC-006 | REQ-006 | Given the reply of a not kept chat has landed, When the run record and the approval item are read, Then the record holds the bot, the time and the cost with no chat text, the item holds the question, options, answer, approved action and scope, the prompt copies clear when the question closes, and an open question shows a screen notice that it keeps them until then | `npx vitest run tests/chat-not-kept.vitest.ts tests/run-record.vitest.ts tests/needs-you.vitest.ts` | Unmet | - | - |
| AC-007 | REQ-007 | Given a not kept chat answered a message with a unique phrase, When `rg -n "<unique phrase>" "$STATE_ROOT" .skilled/skills/.state/system-skilled-bots` runs, Then it exits 1 with no output | `manual-testing-playbook/conversations/chat-not-kept.md` and `npx vitest run tests/chat-not-kept.vitest.ts` | Unmet | - | - |
| AC-008 | REQ-008 | Given the bot asks to remember in a not kept chat, When the run ends, Then no memory entry is added, the run record cause is `memory-proposal-not-kept` and the memory file bytes are unchanged | `npx vitest run tests/chat-not-kept.vitest.ts tests/memory.vitest.ts` | Unmet | - | - |
| AC-009 | REQ-009 | Given a not kept chat reply is queued, When its state becomes `delivered` or `failed`, Then the queue entry file is gone, and an `unknown` or dead letter entry stays until it settles or is dismissed | `npx vitest run tests/chat-not-kept.vitest.ts tests/channel-queue.vitest.ts` | Unmet | - | - |
| AC-010 | REQ-010 | Given an approver sends `/not-kept on`, `/not-kept off` or a bare `/not-kept` in a channel chat, When the handler runs, Then the switch is set or reported, the chat hears the confirmation or the state line, nothing is stored and a non-approver is refused, and with the flag off the on command is refused while the off command switches a not kept chat back | `npx vitest run tests/chat-not-kept.vitest.ts tests/channel.vitest.ts` | Unmet | - | - |
| AC-011 | REQ-011 | Given a switched-on chat, When the CLI opens it or the app draws it, Then the fixed marker always shows, and in a messenger the line comes once when the switch is set and again as the answer to a bare `/not-kept` and not on every message, and the provider and messenger sentence appears once on switch on only | `npx vitest run tests/chat-not-kept.vitest.ts tests/cli-chat.vitest.ts` and `cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml --lib` | Unmet | - | - |
| AC-012 | REQ-012 | Given the app reads the transcript JSON with the flag on, When the command menu opens, Then the not kept entry is offered and its argv is `chat --not-kept on` or `off`, and the payload carries `notKept` and `notKeptAvailable`. With the flag off the menu hides the choice for other chats and keeps the off entry for a not kept chat | `cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml --lib` | Unmet | - | - |
| AC-013 | REQ-013 | Given a chat switched to not kept, When `chats.notKept` becomes false, Then the chat stays not kept with its marker shown and stores no text, the choice is hidden for other chats, switch files stay in place, and `--not-kept off` still switches the chat back to the kept path from the next message | `npx vitest run tests/chat-not-kept.vitest.ts tests/repo-config.vitest.ts` | Unmet | - | - |
| AC-014 | REQ-014 | Given the build is done, When the guide, catalog, playbook and changelog folder are searched for `not kept`, Then each names the flag and its new approval, the three setters, the visible state, the standalone message behavior, the flag-off behavior and the places that cannot be removed | `rg -n "not kept" .skilled/skills/system-skilled-bots/USER-GUIDE.md .skilled/skills/system-skilled-bots/feature-catalog/conversations/bot-conversations.md .skilled/skills/system-skilled-bots/manual-testing-playbook/conversations/chat-not-kept.md .skilled/skills/system-skilled-bots/changelog` | Unmet | - | - |
| AC-015 | REQ-015 | Given the build is done, When the backend suite and the app tests run on macOS and on Linux, Then both exit 0 | `cd .skilled/skills/system-skilled-bots/backend && npm test` and `cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml --lib` on both systems | Unmet | - | - |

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

AC-001 blocks closure because nothing is built yet.
<!-- /ANCHOR:closure -->
