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
    last_updated_at: "2026-12-30T07:46:26Z"
    last_updated_by: "spec-writer"
    recent_action: "Amended the spec with the two operator answers"
    next_safe_action: "Wait for the operator's yes to build"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "013-chats-not-kept"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions:
      - "Does a not kept chat remember its lines while it is open. Yes, and they are gone after one quiet hour or on closing"
      - "Is the session file of the AI tool deleted. Yes for Pi and Claude Code, the other three tools keep theirs and the screen says so"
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
| AC-004 | REQ-004 | Given a switched-on chat, When two messages are sent and answered, Then no conversation or title file exists, the second bot prompt holds the first line and its reply, `--transcript` prints the lines of the open file and `--list --json` shows `notKept: true` with no title | `npx vitest run tests/chat-not-kept.vitest.ts tests/chat-open.vitest.ts tests/cli-chat.vitest.ts` | Unmet | - | - |
| AC-005 | REQ-005 | Given a chat with stored text and one finished request, When it is switched on, Then the conversation and title are gone, the request prompt is `(cleared with its conversation)`, the open file holds no old line and a run working at that moment finishes, sends its reply and loses its text at its end. When it is switched off, Then the open lines are gone and none is in the conversation | `npx vitest run tests/chat-not-kept.vitest.ts tests/conversation.vitest.ts` | Unmet | - | - |
| AC-006 | REQ-006 | Given the reply of a not kept chat has landed, When the run record and the approval item are read, Then the record holds the bot, the time and the cost with no chat text, the item holds the question, options, answer, approved action and scope, the prompt copies clear when the question closes, and an open question shows a screen notice that it keeps them until then | `npx vitest run tests/chat-not-kept.vitest.ts tests/run-record.vitest.ts tests/needs-you.vitest.ts` | Unmet | - | - |
| AC-007 | REQ-007 | Given a not kept chat answered a message with a unique phrase, When the state root and the run root are searched, Then while the chat is open only its open file holds the phrase, and after closing or the hour `rg -n "<unique phrase>" "$STATE_ROOT" .skilled/skills/.state/system-skilled-bots` exits 1 with no output | `manual-testing-playbook/conversations/chat-not-kept.md` and `npx vitest run tests/chat-not-kept.vitest.ts` | Unmet | - | - |
| AC-008 | REQ-008 | Given the bot asks to remember in a not kept chat, When the run ends, Then no memory entry is added, the run record cause is `memory-proposal-not-kept` and the memory file bytes are unchanged | `npx vitest run tests/chat-not-kept.vitest.ts tests/memory.vitest.ts` | Unmet | - | - |
| AC-009 | REQ-009 | Given a not kept chat reply is queued, When its state becomes `delivered` or `failed`, Then the queue entry file is gone, and an `unknown` or dead letter entry stays until it settles or is dismissed | `npx vitest run tests/chat-not-kept.vitest.ts tests/channel-queue.vitest.ts` | Unmet | - | - |
| AC-010 | REQ-010 | Given an approver sends `/not-kept on`, `/not-kept off` or a bare `/not-kept` in a channel chat, When the handler runs, Then the switch is set or reported, the chat hears the confirmation or the state line, no line is stored and a non-approver is refused, and with the flag off the on command is refused while the off command switches a not kept chat back | `npx vitest run tests/chat-not-kept.vitest.ts tests/channel.vitest.ts` | Unmet | - | - |
| AC-011 | REQ-011 | Given a switched-on chat, When the CLI opens it or the app draws it, Then the fixed marker always shows, in a messenger the line comes once when the switch is set and again on a bare `/not-kept` and not on every message, and the sentence of REQ-011 about memory, tool sessions and other copies appears once when the switch is set | `npx vitest run tests/chat-not-kept.vitest.ts tests/cli-chat.vitest.ts` and `cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml --lib` | Unmet | - | - |
| AC-012 | REQ-012 | Given the app reads the transcript JSON with the flag on, When the command menu opens, Then the not kept entry is offered and its argv is `chat --not-kept on` or `off`, and the payload carries `notKept` and `notKeptAvailable`. With the flag off the menu hides the choice for other chats and keeps the off entry for a not kept chat | `cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml --lib` | Unmet | - | - |
| AC-013 | REQ-013 | Given a chat switched to not kept, When `chats.notKept` becomes false, Then the chat stays not kept with its marker shown and stores no text, the choice is hidden for other chats, switch files stay in place, and `--not-kept off` still switches the chat back to the kept path from the next message | `npx vitest run tests/chat-not-kept.vitest.ts tests/repo-config.vitest.ts` | Unmet | - | - |
| AC-014 | REQ-014 | Given the build is done, When the guide, catalog, playbook and changelog folder are searched for `not kept`, Then each names the flag and its new approval, the three setters, the visible state, the memory while open, the quiet hour and closing, the limit of the sweep, the tool sessions, the flag-off behavior and the places that cannot be removed | `rg -n "not kept" .skilled/skills/system-skilled-bots/USER-GUIDE.md .skilled/skills/system-skilled-bots/feature-catalog/conversations/bot-conversations.md .skilled/skills/system-skilled-bots/manual-testing-playbook/conversations/chat-not-kept.md .skilled/skills/system-skilled-bots/changelog` | Unmet | - | - |
| AC-015 | REQ-015 | Given the build is done, When the backend suite and the app tests run on macOS and on Linux, Then both exit 0 | `cd .skilled/skills/system-skilled-bots/backend && npm test` and `cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml --lib` on both systems | Unmet | - | - |
| AC-016 | REQ-016 | Given a switched-on chat with more lines than a kept prompt can use, When the next prompt is built, Then it follows the bounds of a kept chat, the open file has mode 0600, a line holding a stored secret is refused and written nowhere and no resumed tool session supplies an earlier message's memory | `npx vitest run tests/chat-open.vitest.ts`, test `open file holds the lines within the kept bounds` | Unmet | - | - |
| AC-017 | REQ-017 | Given an open file whose last line is 61 minutes old, When a prompt, transcript or list reads it, Then no line is used and the file is removed. With a working run or a parked question it stays until the reply landed. An unreadable file counts as empty, is removed and is named on stderr | `npx vitest run tests/chat-open.vitest.ts`, test `an expired file is never read and is removed` | Unmet | - | - |
| AC-018 | REQ-018 | Given expired open files in two identity folders, When a command that drains, delivers, lists or chats starts, Then they are removed, and no timer or job is added | `npx vitest run tests/chat-open.vitest.ts`, test `a command start sweeps expired files` | Unmet | - | - |
| AC-019 | REQ-019 | Given an open not kept chat, When `/reset`, `--reset`, `--delete`, `--close`, a switch back or a clean app quit happens, Then the open file is gone, a waiting or running message is answered and the reply is sent with no new open file, and a change of page in the app removes nothing | `npx vitest run tests/chat-open.vitest.ts`, test `each form of closing removes the lines`, and `cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml --lib quit_closes_not_kept_chats` | Unmet | - | - |
| AC-020 | REQ-020 | Given a not kept chat is open, When a backup is made and restored, Then neither holds a file under `chat-open` | `npx vitest run tests/host-backup.vitest.ts`, test `a backup holds no open chat file` | Unmet | - | - |
| AC-021 | REQ-021 | Given a Pi or Claude Code run of a not kept chat, When it ends, Then its session is gone. A parked question keeps it until the job is answered and finished, expired, cancelled or failed. A failed deletion leaves the run result, records `session-delete-failed` and is tried again by the sweep | `npx vitest run tests/chat-session-delete.vitest.ts`, tests `deletes the session of a not kept run`, `a parked question keeps its session until the job ended` and `a failed deletion is recorded and tried again` | Unmet | - | - |
| AC-022 | REQ-022 | Given other sessions, a look-alike file name and a symbolic link beside the session of the run, When the deletion runs, Then each of them and each link target is unchanged | `npx vitest run tests/chat-session-delete.vitest.ts`, test `never touches a foreign session` | Unmet | - | - |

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
