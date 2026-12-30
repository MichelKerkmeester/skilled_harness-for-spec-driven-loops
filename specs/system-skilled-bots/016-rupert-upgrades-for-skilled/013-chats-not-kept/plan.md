---
title: "Implementation Plan: Phase 13: chats-not-kept"
description: "Adds the chats.notKept feature flag and one switch file per conversation, holds the lines of a switched-on chat only while it is open and removes the text this host already kept."
trigger_phrases:
  - "chats not kept plan"
  - "phase 13 chats not kept plan"
importance_tier: "normal"
contextType: "general"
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
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 13: chats-not-kept

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript on Node 22 in `backend/lib`, Rust in `app/src`, CommonJS in `.skilled/bin/bots.cjs` |
| **Framework** | None. `vitest` for backend tests and `cargo test` for the app |
| **Storage** | JSON and JSONL files under the state root. No database service |
| **Testing** | `vitest` in `.skilled/skills/system-skilled-bots/backend` and `cargo test` in `.skilled/skills/system-skilled-bots/app` |

### Overview
Add one boolean flag `chats.notKept` to the repository config reader and one switch file per conversation id under the identity state folder, so each thread is its own chat. Turning the flag on changes `bots/config.json`, which the bot approval pins through `configDigest` (`backend/lib/approval.ts:49` and `137`), so it asks for a new approval of the bots of that repository. A switched-on chat writes no conversation and no title. Its lines go to one open file that builds the next prompt and is gone after one quiet hour or on closing. The check at read and a sweep at the start of the bots commands enforce the hour. The existing `removeConversation` and `clearKeptBlocks` do the immediate cleanup. After the reply the runner removes the run folder text, clears the request prompt and deletes the Pi or Claude Code session of the run. An approval item keeps its question, options, answer and approved action, and its prompt copies are cleared when the question closes. The backup leaves out the open folder. Tests grep the state root for a unique phrase while the chat is open and after it is closed.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] Problem statement clear and scope documented
- [ ] Success criteria measurable
- [ ] Dependencies identified

### Definition of Done
- [ ] All acceptance criteria met
- [ ] `cd .skilled/skills/system-skilled-bots/backend && npm test` exits 0 on macOS and on Linux
- [ ] `cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml --lib` exits 0
- [ ] Docs updated (spec/plan/tasks, user guide, feature catalog, playbook, changelog)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Modular monolith with a file-per-conversation switch.

### Key Components
- **Config flag**: `backend/lib/repo-config.ts` reads `chats.notKept`, default false. Without it there is no place to turn the choice on for a repository. Turning it on asks for a new approval of the bots of that repository because the approval covers `bots/config.json` (`backend/lib/approval.ts:49` and `137`). Turning it off never turns a not kept chat back into a kept chat and only hides the choice for other chats.
- **Switch store**: `backend/lib/conversation.ts` with a new `chatNotKept` folder from `backend/lib/state-root.ts`. It reads and writes `<stateRoot>/<identity>/chat-not-kept/<conversationId>.json`, one switch for each conversation id, and holds no chat text. It is the one owner of the switch state. An existing switch stays active when the flag is off.
- **Write gates**: the five places that call `appendMessage`, the title writer and the prompt builder ask the switch store first. Without the gate the transcript and title come back.
- **Open file**: `backend/lib/conversation.ts` writes `<stateRoot>/<identity>/chat-open/<conversationId>.json` with mode 0600, under a lock for each conversation. It takes every line after the same secret check as a kept line and keeps no more than the bounds of a kept chat can use. It is the bot's only memory of the chat.
- **Prompt at dispatch**: the stored request holds its own message. The drain renders the prompt from the open file with `renderDispatchBlock` and hands it to the run without storing it (`backend/lib/request-drain.ts:447-465` and `899-911`). Today a reply that is not appended is also not handed back (`request-drain.ts:398-399`), so the drain returns the reply of a not kept chat also when no line is written.
- **Quiet hour**: every reader checks the time of the last line. A working run or a parked question of the chat holds the hour. `backend/lib/chat-sweep.ts` removes expired files at the start of the commands that drain, deliver, list or chat. The app's start and refresh run those commands, so no periodic job is added.
- **Closing**: `/reset`, `--reset` and `--delete` go through `removeConversation`, which also removes the open file. `chat --close` removes the open file alone, so the app can call it on quit without risk to a chat that was switched back to kept.
- **Sessions**: before dispatch the runner writes a text-free pending mark with the tool kind, the session id, the run id and the resolved session folder. After the run, `backend/lib/dispatch.ts` deletes the exact Pi file or the Claude Code file and folder and removes the mark. A parked question leaves the mark until the job has ended. A failure records `session-delete-failed` and leaves the mark for the sweep.
- **Cleanup**: the existing `removeConversation` and `clearKeptBlocks` run on switch on. The runner removes the run text evidence after the run record is written. `channel-queue.ts` removes a terminal queue entry. An approval item keeps the question, the options, the answer and the approved action, and its prompt copies clear when the question closes. While the question is open the screen says that the copies stay until it closes. Without cleanup old text stays on disk.
- **Backup**: `backupExcludedRelativePath` in `backend/lib/state-root.ts` leaves out `chat-open`. The pack skips it (`backend/lib/host-backup.ts:270`) and the restore drops it (`host-backup.ts:960-965`).
- **Visible state**: the CLI prints the line and reports on bare `--not-kept`, and the app draws the marker in `layout/chat.rs` on every page. In a messenger the line comes once when the switch is set and again as the answer to a bare `/not-kept`, not on every message. Without it the person cannot see the state of the chat.

### Data Flow
A message arrives from the CLI, the terminal transport or a channel handler. It calls the switch store with its conversation id. When the chat is not kept the line is written to the open file, not to the conversation, and the request is queued with that message and the not kept mark. The drain renders the prompt from the open file, the run works, the reply is written to the open file if it still holds the message and is sent in every case. The run record is written, the request prompt is rewritten to `(cleared with its conversation)`, the run text evidence is removed and the session is deleted. The product name `not-kept` never adds a new port or a new process. With the flag off a not kept chat stays not kept until a person switches it back.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

Use this section when `research_intent=fix_bug`, when planning from a deep-review FAIL/CONDITIONAL verdict, or when any finding touches security, path handling, env precedence, schema boundaries, persistence, public responses, or shared policy.

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `backend/lib/conversation.ts` | Owns the conversation file, append, remove and clear of finished request blocks | Update. Add the switch helpers, the open file, the quiet hour, the `/not-kept` parser and the payload fields. Keep a not kept chat not kept when the flag is off | `npx vitest run tests/conversation.vitest.ts tests/chat-open.vitest.ts` |
| `backend/lib/request-drain.ts:398` | Appends the one bot reply and renders the prompt at dispatch | Update. Render from the open file, write the reply there only while its message stands, always hand the reply back and clear the prompt after it | `npx vitest run tests/chat-not-kept.vitest.ts tests/chat-open.vitest.ts` |
| `backend/lib/runner.ts` | Writes run records, run folder evidence and the parked question | Update. Remove run text evidence after the record, refuse the memory proposal and handle the session mark | `npx vitest run tests/runner.vitest.ts tests/chat-session-delete.vitest.ts` |
| `backend/lib/dispatch.ts:372-410` | Names and finds the tool session | Update. Delete one session by its exact id | `npx vitest run tests/chat-session-delete.vitest.ts tests/dispatch.vitest.ts` |
| `backend/lib/run-steps-recorder.ts:114-123` | Finds the Pi session file from the resolved working folder | Unchanged. The session mark keeps the resolved folder because this finder returns nothing for a removed folder | `npx vitest run tests/chat-session-delete.vitest.ts` |
| `backend/lib/request-record.ts:135` | Refuses an unknown request key | Update. Add `notKept` | `npx vitest run tests/request-record.vitest.ts` |
| `backend/lib/chat-sweep.ts` | New | Create. Expired open files and pending session marks | `npx vitest run tests/chat-open.vitest.ts` |
| `backend/lib/channel-queue.ts` | Owns the outbound send queue with text in `QueueEntry.text` and `parts` | Update. Remove terminal entries of a not kept chat, post the line once when the switch is set and answer a bare `/not-kept` | `npx vitest run tests/channel-queue.vitest.ts` |
| `backend/lib/channel-terminal.ts:415` | Appends a terminal transport message | Update. Write a not kept line to the open file | `npx vitest run tests/cli-chat.vitest.ts` |
| `backend/lib/needs-you.ts` | Keeps the question, options, answer, approved action, prompt and basePrompt of an approval item | Update. Clear prompt, basePrompt and earlier at close, keep the approval fields, and say on screen that an open question keeps the copies until it closes | `npx vitest run tests/needs-you.vitest.ts` |
| `backend/lib/memory.ts` | Appends operator-confirmed facts | Unchanged. The runner refuses the proposal before this module | `rg -n "memory-proposal-not-kept" backend/lib` |
| `backend/lib/host-backup.ts` and `backend/lib/state-root.ts:392` | Pack the state root | Update the exclusion only. `chat-open` is never packed or restored | `npx vitest run tests/host-backup.vitest.ts` |
| `backend/lib/repo-config.ts:399-401` | Refuses unknown top-level keys | Update. Add the `chats` block with `notKept`. Note the new approval the flag asks for through `configDigest` | `npx vitest run tests/repo-config.vitest.ts` |
| `app/src` chat screen, command menu and quit | Reads the transcript and list JSON, draws the chat, ends at `app.rs:371-376` | Update. Read the new fields, draw the marker on every page, add the menu entry, hide the choice for other chats when the flag is off and close its not kept chats on a clean quit | `cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml --lib` |
| `.skilled/bin/bots.cjs` | Parses `chat` and runs the verbs that drain, deliver and list | Update. Add `--not-kept`, `--close`, the flag-off refusal for kept chats, the CLI visible line and the sweep | `npx vitest run tests/cli-chat.vitest.ts tests/chat-open.vitest.ts` |

Required inventories:
- Same-class writers of chat text: `rg -n "appendMessage\(" .skilled/bin/bots.cjs .skilled/skills/system-skilled-bots/backend/lib`.
- Consumers of the transcript and list payloads: `rg -n "notKept|conversationId" .skilled/skills/system-skilled-bots/app/src`.
- Matrix axes: chat source (CLI, terminal transport, seven channel transports), switch state (kept, not kept, flag off with a not kept chat), moment (before message, waiting, during run, parked, after reply, expired, closed, back to kept) and retention place (transcript, open file, request, run evidence, queue, memory, approval, tool session, backup).
- Algorithm invariant: between messages the lines of a not kept chat are in its open file only, an expired or closed file is never read and never recreated by a late reply, only a session with the exact id of a not kept run is deleted and turning the flag off never begins to store a not kept chat.
<!-- /ANCHOR:affected-surfaces -->


---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | Config flag and its new approval, switch store, open file bounds and mode, quiet hour at read, unreadable file, `/not-kept` parser, payload fields, approval prompt clearing and the backup exclusion | `npx vitest run tests/repo-config.vitest.ts tests/conversation.vitest.ts tests/chat-open.vitest.ts tests/needs-you.vitest.ts tests/host-backup.vitest.ts` |
| Integration | CLI switch, second message sees the first, switch during a run, close while waiting, sweep, switch back, flag off with a not kept chat, session deletion, parked question, foreign session, queue removal, memory refusal and grep for the unique phrase | `npx vitest run tests/cli-chat.vitest.ts tests/chat-not-kept.vitest.ts tests/chat-open.vitest.ts tests/chat-session-delete.vitest.ts tests/runner.vitest.ts tests/channel-queue.vitest.ts tests/channel.vitest.ts` |
| App | Transcript fields, marker draw, command menu and argv | `cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml --lib` |
| Manual | One scenario from the playbook on macOS and on Linux | `manual-testing-playbook/conversations/chat-not-kept.md` |

The proof is a unique phrase sent and answered in a not kept chat. While the chat is open `rg -l "<phrase>" <stateRoot> <runRoot>` prints the open file only. After the chat is closed it exits 1 with no output, while the run record still exists. The session tests use a temporary home folder, never the real one.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| Node 22 and the existing `vitest` dev dependency | Internal | Green | No backend test run |
| Rust toolchain for `cargo test` in `app` | Internal | Green | No app test run |
| A Linux host or CI runner for the Linux test pass | External | Yellow | Linux run stays unproven and the task stays open |
| The existing needs-you item and removal functions | Internal | Green | The cleanup and approval parts follow the settled approval rule and the open-question screen notice |
| The bot approval and `configDigest` in `backend/lib/approval.ts` | Internal | Green | A flag turn on asks for a new approval of the bots of the repository |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A kept chat loses text, a not kept chat keeps text after its hour or closing, a foreign session is deleted, turning the flag off begins to store a not kept chat or the flag changes behavior of bots of today.
- **Procedure**: Switch each not kept chat back with `--not-kept off`, which removes its open lines, then revert the change commit. Setting `chats.notKept` to false or removing the key only hides the choice for other chats. A request still queued with the `notKept` mark is refused by the reverted code as an unknown key, so drain the queue first. Removed text and deleted sessions cannot be restored from the host.
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | None | Implementation |
| Implementation | Setup | Verification |
| Verification | Implementation | Close of the packet |
<!-- /ANCHOR:phase-deps -->

---
