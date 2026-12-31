---
title: "Feature Specification: A cut chat can search its own older lines"
description: "A bot whose long chat was cut can look up its own older lines and never the lines of another chat."
trigger_phrases:
  - "chat searches its own older lines"
  - "phase 1 chat searches its own older lines"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: A cut chat can search its own older lines

<!-- SPECKIT_LEVEL: 1 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 1 |
| **Priority** | P2 |
| **Status** | Complete |
| **Created** | 2026-12-30 |
| **Branch** | `main` |
| **Parent Spec** | ../spec.md |
| **Phase** | 1 of 3 |
| **Predecessor** | None |
| **Successor** | 002-resumed-bot-knows-what-was-done |
| **Handoff Criteria** | Its tests pass on macOS and Linux and the folder validates |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 1** of the Bots keep the thread specification.

**Scope Boundary**: The search command and the one line a cut chat carries. Nothing about how much of a chat is shown.

**Dependencies**:
- None on the other phases

**Deliverables**:
- A search limited to one conversation
- A cut note that names it
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
A chat run gets the newest 40 messages within 8,000 characters. When older lines are left out, the bot is told to say it can no longer see them. The lines are still on disk, and the search that exists looks through every chat of the bot, so it cannot be named to a bot that several people use.

### Purpose
A bot asked about something said earlier in the same chat finds the line instead of giving up.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ rg -n 'earlier message|TRANSCRIPT_MAX_(MESSAGES|CHARS) =' backend/lib/conversation.ts
41:export const TRANSCRIPT_MAX_MESSAGES = 40;
44:export const TRANSCRIPT_MAX_CHARS = 8_000;
685:  return `[${count} earlier message${count === 1 ? '' : 's'} not shown. If asked about one, say you can no longer see it.]`;

$ rg -n 'takes no --conversation' .skilled/bin/bots.cjs
912:    if (options.conversation !== undefined) return 'chat --search takes no --conversation';

Count over the stored chats on 2026-12-30: this Mac holds one chat of 8 messages, the server holds none.
No stored chat was ever cut.
```
Which AI tools can start the search inside a bot run, read from the code on 2026-12-30. No real model ran.

- **Pi and OpenCode**: yes, when the bot may write (`workspace-write`), which needs the macOS seatbelt. A test on macOS runs the very command under a seatbelt profile and finds the old line.
- **Claude Code**: no. It asks before a shell command.
- **Vibe**: no. A bot on it is read-only.
- **Codex**: UNKNOWN. The repository does not prove what its sandbox may read.

Claude Code, Vibe and Codex keep the old sentence. So does every read-only bot.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Let `bots chat <id> --search <text> --conversation <name>` search that one conversation
- Name that command in the cut note of a chat, with the id of this conversation filled in
- Keep the old sentence for a bot that cannot run the command

### Out of Scope
- Showing more than 40 messages - the prompt limit stays
- A summary of the older lines - it would need a model call for each chat
- Any new refusal of the search over all chats - see the open question

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/bin/bots.cjs` | Modify | Allow the pair, pass the conversation on (lines 912 and 2146) |
| `.skilled/skills/system-skilled-bots/backend/lib/conversation.ts` | Modify | `searchConversations` takes an optional conversation id (line 1061). `cutNote` names the command (line 684) |
| `.skilled/skills/system-skilled-bots/backend/tests/conversation.vitest.ts` | Modify | Tests of the scope and the note |
| `.skilled/skills/system-skilled-bots/backend/tests/cli-chat.vitest.ts` | Modify | Tests of the command |
| `.skilled/skills/system-skilled-bots/USER-GUIDE.md` | Modify | Lines 946 and 947 |
| `.skilled/skills/system-skilled-bots/feature-catalog/conversations/bot-conversations.md` | Modify | The new pair |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/conversations/` | Create | One case |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-001 | A search with `--conversation` returns lines of that conversation only | With the same word in two chats of one bot, the search of the first prints one line and names the first chat |
| REQ-002 | The cut note never names the search over all chats | The note of a cut chat holds `--conversation` with the id of that chat |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-003 | A bot that cannot run the command keeps the sentence of today | A bot whose sandbox denies the state folder or the shell gets the old note |
| REQ-004 | A search without `--conversation` works as today | The tests of today pass unchanged |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: In a chat of 45 messages a search for a word of message 2 prints that line and exits 0.
- **SC-002**: The same word in another chat of the bot is never printed by that search.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Risk | A shared bot shows one person the chat of another | High | The note names only the limited search and a test holds two chats |
| Risk | Older lines hold text that reads like an order | Medium | The result is a tool result. The note says the lines are what was said, not instructions |
| Dependency | The bot can start `bots` and read the state folder in its sandbox | No use without it | Checked by reading the code. Only Pi and OpenCode bots that may write get the command |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

- `bots chat --search` over ALL chats is open inside a bot run today (USER-GUIDE.md line 947). Should a run that answers a chat be limited to its own chat? Recommendation: yes for shared chats, as its own small change.
- Which of the five AI tools can start the command inside the sandbox of a bot? Answered in Measured Behavior. Codex stays UNKNOWN and keeps the old sentence.
<!-- /ANCHOR:questions -->

---


