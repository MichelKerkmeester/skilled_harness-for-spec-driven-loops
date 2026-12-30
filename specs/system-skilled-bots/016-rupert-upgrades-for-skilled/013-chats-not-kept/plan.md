---
title: "Implementation Plan: Phase 13: chats-not-kept"
description: "Adds the chats.notKept feature flag and one switch file per conversation, skips every chat text write for a switched-on chat and removes the text this host already kept."
trigger_phrases:
  - "chats not kept plan"
  - "phase 13 chats not kept plan"
importance_tier: "normal"
contextType: "general"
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
Add one boolean flag `chats.notKept` to the repository config reader and one switch file per conversation id under the identity state folder, so each thread is its own chat. Turning the flag on changes `bots/config.json`, which the bot approval pins through `configDigest` (`backend/lib/approval.ts:49` and `137`), so it asks for a new approval of the bots of that repository. A small set of helpers in `conversation.ts` reads the switch and every writer of chat text asks them first. As built here each message of a not kept chat stands alone and the bot sees no earlier message. The existing `removeConversation` and `clearKeptBlocks` do the immediate cleanup. After the reply the runner removes the run folder text and clears the request prompt. An approval item keeps its question, options, answer and approved action, and its prompt copies are cleared when the question closes. The CLI, the app command menu and a `/not-kept` chat command set the switch. Turning the flag off never begins to store a not kept chat and only hides the choice for other chats. Tests grep the state root for a unique phrase after a reply.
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
- **Write gates**: the five places that call `appendMessage`, the title writer and the not-kept chat prompt builder ask the switch store first. A not kept chat builds its prompt from the current message only, so each message stands alone and the bot sees no earlier message. Without the gate the transcript and title come back.
- **Cleanup**: the existing `removeConversation` and `clearKeptBlocks` run on switch on. The runner removes the run text evidence after the run record is written. `channel-queue.ts` removes a terminal queue entry. An approval item keeps the question, the options, the answer and the approved action, and its prompt copies clear when the question closes. While the question is open the screen says that the copies stay until it closes. Without cleanup old text stays on disk.
- **Visible state**: the CLI prints the line and reports on bare `--not-kept`, and the app draws the marker in `layout/chat.rs` on every page. In a messenger the line comes once when the switch is set and again as the answer to a bare `/not-kept`, not on every message. Without it the person cannot see the state of the chat.

### Data Flow
A message arrives from the CLI, the terminal transport or a channel handler. It calls the switch store with its conversation id. When the chat is not kept the message is not appended, the prompt is built from that one message with no earlier lines and the request is queued as today. The drain runs, the reply is sent, the run record is written, the request prompt is rewritten to `(cleared with its conversation)` and the run text evidence is removed. The product name `not-kept` never adds a new port or a new process. An approval item keeps its question, options, answer and approved action. Its prompt copies stay while the question is open, with a screen notice, and clear when the item closes. With the flag off a not kept chat stays not kept until a person switches it back.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

Use this section when `research_intent=fix_bug`, when planning from a deep-review FAIL/CONDITIONAL verdict, or when any finding touches security, path handling, env precedence, schema boundaries, persistence, public responses, or shared policy.

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `backend/lib/conversation.ts` | Owns the conversation file, append, remove and clear of finished request blocks | Update. Add the per-conversation switch helpers, the `/not-kept` parser and the payload fields. Keep a not kept chat not kept when the flag is off | `npx vitest run tests/conversation.vitest.ts` |
| `backend/lib/request-drain.ts:398` | Appends the one bot reply | Update. Skip append for a not kept chat, use the single-message block and clear the prompt after the reply | `npx vitest run tests/chat-not-kept.vitest.ts` |
| `backend/lib/runner.ts` | Writes run records and run folder evidence | Update. Remove run text evidence after the record and refuse the memory proposal | `npx vitest run tests/runner.vitest.ts` |
| `backend/lib/channel-queue.ts` | Owns the outbound send queue with text in `QueueEntry.text` and `parts` | Update. Remove terminal entries of a not kept chat, post the line once when the switch is set and answer a bare `/not-kept` | `npx vitest run tests/channel-queue.vitest.ts` |
| `backend/lib/channel-terminal.ts:415` | Appends a terminal transport message | Update. Skip the append for a not kept chat and build the single-message block | `npx vitest run tests/cli-chat.vitest.ts` |
| `backend/lib/needs-you.ts` | Keeps the question, options, answer, approved action, prompt and basePrompt of an approval item | Update. Clear prompt, basePrompt and earlier at close, keep the approval fields, and say on screen that an open question keeps the copies until it closes | `npx vitest run tests/needs-you.vitest.ts` |
| `backend/lib/memory.ts` | Appends operator-confirmed facts | Unchanged. The runner refuses the proposal before this module | `rg -n "memory-proposal-not-kept" backend/lib` |
| `backend/lib/host-backup.ts` and `backend/lib/state-root.ts:392` | Pack the state root | Unchanged. Future backups hold no removed file | `rg -n "backupExcludedRelativePath" backend/lib/state-root.ts` |
| `backend/lib/repo-config.ts:399-401` | Refuses unknown top-level keys | Update. Add the `chats` block with `notKept`. Note the new approval the flag asks for through `configDigest` | `npx vitest run tests/repo-config.vitest.ts` |
| `app/src` chat screen and command menu | Reads the transcript and list JSON, draws the chat | Update. Read the new fields, draw the marker on every page, add the menu entry and hide the choice for other chats when the flag is off | `cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml --lib` |
| `.skilled/bin/bots.cjs` chat verb | Parses `--message`, `--transcript`, `--list`, `--reset` | Update. Add `--not-kept` with the on, off and bare report forms, the flag-off refusal for kept chats, the CLI visible line and the single-message prompt | `npx vitest run tests/cli-chat.vitest.ts` |

Required inventories:
- Same-class writers of chat text: `rg -n "appendMessage\(" .skilled/bin/bots.cjs .skilled/skills/system-skilled-bots/backend/lib`.
- Consumers of the transcript and list payloads: `rg -n "notKept|conversationId" .skilled/skills/system-skilled-bots/app/src`.
- Matrix axes: chat source (CLI, terminal transport, seven channel transports), switch state (kept, not kept, flag off with a not kept chat), moment (before message, during run, after reply, back to kept) and retention place (transcript, request, run evidence, queue, memory, approval).
- Algorithm invariant: for a not kept chat no new file under the state root and the run root holds the message or reply text, a removed file is never recreated by a late reply, and turning the flag off never begins to store a not kept chat. Each message of a not kept chat stands alone.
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
| Unit | Config flag and its new approval, per-conversation switch store, `/not-kept` parser, payload fields, approval prompt clearing at close and the open-question screen notice | `npx vitest run tests/repo-config.vitest.ts tests/conversation.vitest.ts tests/needs-you.vitest.ts` |
| Integration | CLI switch, switch during a run, switch back, flag off with a not kept chat, single-message standalone prompt, bare `/not-kept` answer, channel command, queue removal, memory refusal and grep for the unique phrase | `npx vitest run tests/cli-chat.vitest.ts tests/chat-not-kept.vitest.ts tests/runner.vitest.ts tests/channel-queue.vitest.ts tests/channel.vitest.ts` |
| App | Transcript fields, marker draw, command menu and argv | `cargo test --locked --manifest-path .skilled/skills/system-skilled-bots/app/Cargo.toml --lib` |
| Manual | One scenario from the playbook on macOS and on Linux | `manual-testing-playbook/conversations/chat-not-kept.md` |

The one proof is a unique phrase sent and answered in a not kept chat. After the reply `rg -n "<phrase>" <stateRoot> <runRoot>` exits 1 with no output, while the run record still exists.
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

- **Trigger**: A kept chat loses text, a not kept chat keeps text after the reply, turning the flag off begins to store a not kept chat, or the flag changes behavior of bots of today.
- **Procedure**: Revert the change commit. Setting `chats.notKept` to false or removing the key hides the choice for other chats. It does not turn a not kept chat back into a kept chat. Switch each not kept chat back with `--not-kept off` to put it on the kept path. Removed text cannot be restored from the host. The older backup is the only copy.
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
