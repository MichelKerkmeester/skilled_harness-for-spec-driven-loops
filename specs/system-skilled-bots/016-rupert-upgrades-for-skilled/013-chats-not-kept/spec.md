---
title: "Feature Specification: Phase 13: chats-not-kept"
description: "Adds a feature flag in the repository settings and a per-chat switch that keeps chat text only while the chat is open, while a record without text stays."
trigger_phrases:
  - "chats not kept"
  - "phase 13 chats not kept"
  - "not kept chat"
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
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 13: chats-not-kept

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Draft |
| **Created** | 2026-12-30 |
| **Branch** | `main` |
| **Parent Spec** | ../spec.md |
| **Phase** | 13 of 13 |
| **Predecessor** | 012-bots-ask-each-other |
| **Successor** | None |
| **Handoff Criteria** | The five spec documents pass validation and the operator has said yes to the build |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 13** of the A switch per chat that keeps no record of it, behind a feature flag specification.

**Scope Boundary**: One feature flag in the repository settings and one switch per chat conversation. The switch removes what this host already kept for that chat and holds new lines only while the chat is open.

**Dependencies**:
- The conversation store and the remove and clear functions in `backend/lib/conversation.ts`, which this phase reuses.
- The needs-you approval records, which stay as the approval record.

**Deliverables**:
- The `chats.notKept` feature flag in `bots/config.json`, off by default.
- One switch file per conversation id under the state root, so each thread is its own chat.
- One open file per switched-on conversation that holds its lines until one quiet hour has passed or the chat is closed.
- Deletion of the Pi and Claude Code session of each run of a not kept chat.
- The switch set from the command line, the terminal app and a chat channel.
- The state always visible in the app and on the command line. In a messenger the line comes once when the switch is set and again as the answer to a bare `/not-kept`, not on every message.
- Removal of the chat text this host kept, with a text-free record kept and a prompt copy cleared when its approval question closes.
- Updated user guide, feature catalog, manual testing playbook and the changelog file of the next version in `changelog/`.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
Every chat with a bot is kept in full on this host. The transcript, the queued request, the step file, the run evidence, the send queue, the AI tool session and the memory path all hold what a person typed and what the bot answered. For client data or private material the operator has no way to talk to a bot without that text staying on disk.

### Purpose
Let the operator turn on a per-chat switch under which the bot remembers the lines of that chat while it is open. The lines are gone after one quiet hour or on closing. A record without text still shows that the run happened, when, its cost and each approval.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior

Commands run in the repository root on 2026-12-30. The `rg` for `notKept` in `backend/lib` printed nothing and exited 1. `bots/config.json` has no `chats` key and its parser refuses unknown top-level keys at `backend/lib/repo-config.ts:400`.

```text
$ rg -n "conversationDays|chats" .skilled/skills/system-skilled-bots/backend/lib/repo-config.ts | head -5
59:  conversationDays: number;
192:export const DEFAULT_CHANNELS: Readonly<ChannelsConfig> = Object.freeze({ conversationDays: 30 });
455:      if (key !== 'conversationDays') return { ok: false, reason: 'unknown-key', detail: `channels.${key}` };
457:      if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0) return invalid('channels.conversationDays', 'expected a whole number of days, 0 to keep all');
458:      config.channels.conversationDays = value;
$ rg -n "export function conversationFile|export function appendMessage|export function removeConversation|function clearKeptBlocks|last-chat.json" .skilled/skills/system-skilled-bots/backend/lib/conversation.ts
107:export function conversationFile(stateRoot: string, identity: string, conversationId: string): Result<string> {
340:export function appendMessage(path: string, message: ConversationMessage, options: { create?: boolean } = {}): Result<ConversationMessage> {
482:  return join(identityStatePaths(stateRoot, identity).base, 'last-chat.json');
981:function clearKeptBlocks(stateRoot: string, identity: string, conversationId: string): number {
1016:export function removeConversation(stateRoot: string, identity: string, conversationId: string): Result<boolean> {
$ rg -n "appendMessage\(" .skilled/bin/bots.cjs .skilled/skills/system-skilled-bots/backend/lib/channel-terminal.ts .skilled/skills/system-skilled-bots/backend/lib/request-drain.ts .skilled/skills/system-skilled-bots/backend/lib/conversation.ts
.skilled/skills/system-skilled-bots/backend/lib/conversation.ts:340:export function appendMessage(path: string, message: ConversationMessage, options: { create?: boolean } = {}): Result<ConversationMessage> {
.skilled/skills/system-skilled-bots/backend/lib/conversation.ts:903:    const appended = appendMessage(path, message);
.skilled/skills/system-skilled-bots/backend/lib/request-drain.ts:398:  const appended = appendMessage(path.value, botMessage({ conversationId, botId: request.workflowId, runId: outcome?.runId ?? null, requestId: request.id, text }), { create: dispatch.messageId === null });
.skilled/skills/system-skilled-bots/backend/lib/channel-terminal.ts:415:    const appended = appendMessage(prepared.value.path, prepared.value.message);
.skilled/bin/bots.cjs:2458:  const appended = chat.rt.conversation.appendMessage(conversationPath, message);
.skilled/bin/bots.cjs:5477:  const appended = rt.conversation.appendMessage(conversationPath, message);
$ rg -n "STEPS_FILE|FINAL_ANSWER_FILE|const stdoutLog|observabilityStream:|receiptDir" .skilled/skills/system-skilled-bots/backend/lib/run-steps-recorder.ts .skilled/skills/system-skilled-bots/backend/lib/run-steps.ts .skilled/skills/system-skilled-bots/backend/lib/runner.ts | head -10
.skilled/skills/system-skilled-bots/backend/lib/runner.ts:73:  FINAL_ANSWER_FILE,
.skilled/skills/system-skilled-bots/backend/lib/runner.ts:652:function evidenceFor(runFolder: string, receiptDir: string): EvidenceLocations {
.skilled/skills/system-skilled-bots/backend/lib/runner.ts:658:    receiptDir,
.skilled/skills/system-skilled-bots/backend/lib/runner.ts:659:    observabilityStream: join(runFolder, 'observability.jsonl'),
.skilled/skills/system-skilled-bots/backend/lib/runner.ts:1640:    decoded = runAnswerText(kind, record.outputFormat, output, join(record.evidence.runFolder, FINAL_ANSWER_FILE));
.skilled/skills/system-skilled-bots/backend/lib/runner.ts:3148:  mkdirSync(evidence.receiptDir as string, { recursive: true, mode: STATE_DIR_MODE });
.skilled/skills/system-skilled-bots/backend/lib/runner.ts:3173:    const stdoutLog = join(runFolderPath, 'stdout.log');
.skilled/skills/system-skilled-bots/backend/lib/runner.ts:3174:  const finalAnswerPath = join(runFolderPath, FINAL_ANSWER_FILE);
.skilled/skills/system-skilled-bots/backend/lib/runner.ts:3461:        receiptDir: evidence.receiptDir as string,
.skilled/skills/system-skilled-bots/backend/lib/runner.ts:3626:    const scanned = scanRunOutput(known, outcome, [runFolderPath, evidence.receiptDir as string], runFolderPath);
```

### Where chat text is kept today

Read from the code. Path and line are given for each place.

| # | Place | Path and line | What it holds | For a not kept chat |
|---|-------|---------------|---------------|---------------------|
| 1 | Transcript | `backend/lib/conversation.ts:107-110` and `340-370`, writer calls in `.skilled/bin/bots.cjs:2458`, `.skilled/bin/bots.cjs:5477`, `backend/lib/channel-terminal.ts:415`, `backend/lib/conversation.ts:903` and `backend/lib/request-drain.ts:398` | Every human message and bot reply, one JSON line each | Not written while on. Existing file removed on switch on by the existing `removeConversation` (`conversation.ts:1016`). The lines go to the open file of REQ-016. |
| 2 | Title file | `backend/lib/conversation.ts:1259-1263` and `1294-1315`, derived from the first human message | Operator rename or the first human message, up to 60 characters | Not written. Removed on switch on inside `removeConversation`. `--list` shows a not kept chat by id with no title. |
| 3 | Queued request | `backend/lib/request-record.ts:63` and `272` hold `prompt`, built from the chat block in `conversation.ts:756-806`. A finished or quarantined request keeps it until `clearKeptBlocks` rewrites it (`conversation.ts:981-1000`) | The chat message text plus up to 40 earlier lines in the sent-time block | The stored prompt holds the message of that request and never the open lines. The prompt with the lines is built at dispatch and handed to the run (`request-drain.ts:447-465` and `899-911`). The stored prompt is rewritten to the existing `CLEARED_REQUEST_PROMPT` (`conversation.ts:970`) after the reply. The rest of the request record stays. |
| 4 | Run record | `backend/lib/run-record.ts:487-530`, fields `identity`, `dispatch`, `budget`, `exit`, `delivery`, `harnessSession` | No prompt and no answer text today. Identity, times, cost, exit, approval ids and harness session id | Kept. This is the record without text. |
| 5 | Step file | `backend/lib/run-steps-recorder.ts:34` writes `events.jsonl` in the run folder. Task and answer text reach it through `runner.ts:3182-3192` | Thinking, tool calls, tool output and the final answer | Removed after the reply, together with `final-answer.txt` (`backend/lib/run-steps.ts:768`, `runner.ts:3174`). |
| 6 | Run stdout and observability | `backend/lib/runner.ts:3173` (`stdout.log`) and `runner.ts:659` (`observability.jsonl`) | Raw child output with prompt and answer text, and event metadata | Removed after the reply. |
| 7 | Dispatch receipt | `backend/lib/state-root.ts:9-12` states the receipt records the command line and the prompt on argv. `runner.ts:3148` and `3461`, folder from `state-root.ts:554-558` | Command line, prompt on argv | Removed after the reply. |
| 8 | Tool session files | Pi session file found by `backend/lib/run-steps-recorder.ts:114-123` under `~/.pi/agent/sessions/`. The runtime names the session of Pi and Claude Code at `backend/lib/dispatch.ts:372-375`. Claude Code keeps `<id>.jsonl` under a projects folder (`dispatch.ts:397-410`). The run record names `harnessSession` (`runner.ts:3141`). The other three tools: path UNKNOWN in this code | The AI command line tool's own session, with prompt and answer | Deleted after the run for Pi and Claude Code (REQ-021). A run that parked a question keeps its session until its job has ended. Codex, OpenCode and Mistral Vibe keep theirs and the screen says so. |
| 9 | Delivery queue | `backend/lib/channel-queue.ts:129-184` (`QueueEntry.text` and `parts`), `1798` retention 14 days (`1765`). `channel-queue.ts:1638-1660` sent records hold no text | Outbound reply and question text before send and for 14 days after | The send still queues. A delivered or failed entry is removed at once after the send. A queued, sending, unknown or dead letter entry keeps its text until it settles or the operator dismisses it. |
| 10 | Memory | `backend/lib/memory.ts:76` path, `335-350` append. A run proposes from its answer at `backend/lib/runner.ts:3943-4018` | Operator-confirmed facts. A proposal can quote chat text | A proposal from a not kept chat is refused and recorded as a post-run cause. Existing memory bytes are not touched because memory is shared across chats. |
| 11 | Logs | Job logs at `backend/lib/state-root.ts:1747-1760`. Timeline reads the transcript at `backend/lib/timeline.ts:269` and `300`. Status index holds no text at `backend/lib/status-index.ts:78` | Listener and job logs. Timeline rows built from the transcript | No transcript means no timeline text. Job logs carry start and stop lines only (read). Run text logs are row 6. |
| 12 | Backup | `backend/lib/host-backup.ts:469` packs the state root. Exclusions at `backend/lib/state-root.ts:392-417` | Every state file packed, including transcripts and run folders | Future backups hold none of the removed files. Older encrypted backups cannot be changed. |
| 13 | Last chat | `backend/lib/conversation.ts:481-495` (`last-chat.json`) holds `botId` and `at` only | The bot id and time | Kept. It holds no chat text. |
| 14 | Approval item | `backend/lib/needs-you.ts:196` (`question`), `204` (`prompt`), `207` and `92` (`answer.text`), `241` (`basePrompt`), `243` (`earlier`), written at `backend/lib/runner.ts:3717-3742` | The parked question, the options, the typed answer, the approved action and the full dispatched chat prompt | The approval record keeps the question, the options, the answer and the approved action. The copies of the prompt, open lines among them, go when the question closes. An open question keeps them until then and the screen says so. |
| 15 | Messenger and provider | Telegram, Slack, Signal, WhatsApp, Discord, Teams and Matrix servers. The AI provider. Seen records at `backend/lib/channel.ts:1016-1020` hold hashed ids only | The chat history in the messenger and the prompt copy at the provider | Cannot be removed. Stated once on switch on. |
| 16 | Open file | New, `<stateRoot>/<identity>/chat-open/<conversationId>.json` | The lines of an open not kept chat | The one place that holds the lines between messages. Owner-only. Removed after one quiet hour or on closing. Left out of backups. |
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add a feature flag `chats.notKept` in `bots/config.json`, off by default, that makes the per-chat choice available. Turning the flag on asks for a new approval of the bots of that repository, because the approval covers `bots/config.json` (`backend/lib/approval.ts:49` and `137`).
- Add one switch file per conversation id under the state root. Each thread is its own chat. The file holds the conversation id, the time, the operator and the ids of the bots of that chat. It holds no chat text.
- Set and report the switch from the command line, the terminal app and a chat channel.
- Keep no transcript and no title for a switched-on chat. Hold its lines in one open file that builds the prompt of the next message.
- Remove the open lines after one quiet hour or on closing, with the check at read and the sweep.
- Delete the Pi and Claude Code session of each run of a not kept chat.
- Remove the step file, run text logs, receipt and queue text of each run of a not kept chat.
- Keep the record without text and the approval record. Clear the prompt copies of an approval item when its question closes.
- Leave the open folder out of every backup.
- Show the state always on the command line and in the app. In a messenger the line comes once when the switch is set and again as the answer to a bare `/not-kept`, not on every message. Say on the screen what is remembered, what is deleted and who else keeps a copy.
- Turning the flag off never begins to store a chat that is switched to not kept. It only hides the choice for other chats. A not kept chat stays so until a person switches it back.
- Update the user guide, the feature catalog, the manual testing playbook and the changelog file of the next version in `changelog/`.

### Out of Scope
- Deleting copies held by the AI provider and the messenger. The tool cannot reach them and says so.
- Deleting the session files of Codex, OpenCode and Mistral Vibe. The screen says that they keep theirs.
- Deleting the sessions that earlier kept runs of a chat left behind.
- A new periodic job for the quiet hour.
- A setting for the length of the quiet hour. It is a constant of 60 minutes in this phase.
- Changing approvals, sandboxes, secret checks or the bots' own definition files. The rules of the skill stay as they are.
- Changing what kept chats store. A kept chat behaves as it does today.
- New network ports or a database service. State stays in files under the state root.
- Adding a model or a provider to any shared document.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/system-skilled-bots/backend/lib/repo-config.ts` | Modify | Add the `chats.notKept` flag, default false, and refuse unknown keys in the `chats` block. Turning the flag on asks for a new approval of the bots of that repository because the approval covers `bots/config.json` (`backend/lib/approval.ts:49` and `137`) |
| `.skilled/skills/system-skilled-bots/backend/lib/state-root.ts` | Modify | Add the `chatNotKept` and `chatOpen` folders to the identity state paths and leave `chat-open` out of backups in `backupExcludedRelativePath` |
| `.skilled/skills/system-skilled-bots/backend/lib/conversation.ts` | Modify | Read and write one switch file per conversation id and the open file with its bounds, secret check and quiet hour. Add the `/not-kept` parser beside `resetCommand`, return `notKept` and `notKeptAvailable` on the transcript and list payloads, skip append and title for a not kept chat, remove the open file on reset and delete |
| `.skilled/skills/system-skilled-bots/backend/lib/request-drain.ts` | Modify | Build the prompt of a not kept message from the open file at dispatch, write the reply to the open file only while the file still holds its message, hand the reply back to the caller in every case, clear the request prompt after the reply |
| `.skilled/skills/system-skilled-bots/backend/lib/runner.ts` | Modify | Remove the run text evidence after the reply, refuse a memory proposal, write the pending session mark before dispatch and delete the session after the run |
| `.skilled/skills/system-skilled-bots/backend/lib/dispatch.ts` | Modify | Delete the session of one exact id for Pi and Claude Code beside `harnessSessionHeld` |
| `.skilled/skills/system-skilled-bots/backend/lib/chat-sweep.ts` | Create | Remove open files past their hour and try the pending session deletions again |
| `.skilled/skills/system-skilled-bots/backend/lib/request-record.ts` | Modify | Add the `notKept` mark to the request keys, which refuse an unknown key today (`request-record.ts:135`) |
| `.skilled/skills/system-skilled-bots/backend/lib/channel-queue.ts` | Modify | Remove a terminal queue entry of a not kept chat, post the not kept line once when the switch is set and as the answer to a bare `/not-kept`, post the one-time provider and messenger sentence on switch on |
| `.skilled/skills/system-skilled-bots/backend/lib/channel-terminal.ts` | Modify | Write the line of a not kept chat to the open file and not to the conversation |
| `.skilled/skills/system-skilled-bots/backend/lib/channel-telegram.ts` | Modify | Handle the `/not-kept on` and `/not-kept off` command like `/reset` |
| `.skilled/skills/system-skilled-bots/backend/lib/channel-slack.ts` | Modify | Handle the `/not-kept on` and `/not-kept off` command like `/reset` |
| `.skilled/skills/system-skilled-bots/backend/lib/channel-signal.ts` | Modify | Handle the `/not-kept on` and `/not-kept off` command like `/reset` |
| `.skilled/skills/system-skilled-bots/backend/lib/channel-whatsapp.ts` | Modify | Handle the `/not-kept on` and `/not-kept off` command like `/reset` |
| `.skilled/skills/system-skilled-bots/backend/lib/channel-discord.ts` | Modify | Handle the `/not-kept on` and `/not-kept off` command like `/reset` |
| `.skilled/skills/system-skilled-bots/backend/lib/channel-teams.ts` | Modify | Handle the `/not-kept on` and `/not-kept off` command like `/reset` |
| `.skilled/skills/system-skilled-bots/backend/lib/channel-matrix.ts` | Modify | Handle the `/not-kept on` and `/not-kept off` command like `/reset` |
| `.skilled/skills/system-skilled-bots/backend/lib/needs-you.ts` | Modify | Clear the `prompt`, `basePrompt` and `earlier` copies of a closed approval item of a not kept chat, keep the question, the options, the answer and the approved action, and say on screen that an open question keeps the copies until it closes |
| `.skilled/skills/system-skilled-bots/backend/tests/chat-not-kept.vitest.ts` | Create | One suite for the flag, the switch, the gate, the cleanup grep, the queue, memory and the approval clearing |
| `.skilled/skills/system-skilled-bots/backend/tests/chat-open.vitest.ts` | Create | The open file, its bounds, the quiet hour, the sweep and each form of closing |
| `.skilled/skills/system-skilled-bots/backend/tests/chat-session-delete.vitest.ts` | Create | Session deletion, the parked question case, the retry and the foreign session |
| `.skilled/skills/system-skilled-bots/backend/tests/host-backup.vitest.ts` | Modify | A backup holds no open file |
| `.skilled/bin/bots.cjs` | Modify | Add `--not-kept on`, `off` and the bare report form, `chat --close`, the refusal when the flag is off, the child-run refusal, the visible CLI line and the sweep at the start of the commands that drain, deliver, list or chat |
| `.skilled/skills/system-skilled-bots/app/src/model.rs` | Modify | Read `notKept` and `notKeptAvailable` on the transcript payload and `notKept` on a list row |
| `.skilled/skills/system-skilled-bots/app/src/cli/argv.rs` | Modify | Build the argv of `chat --not-kept on` and `off` and of `chat --close` |
| `.skilled/skills/system-skilled-bots/app/src/cli/write.rs` | Modify | Run the `chat --not-kept` and `chat --close` verbs like `chat --rename` |
| `.skilled/skills/system-skilled-bots/app/src/app.rs` | Modify | On a clean quit, close each not kept chat the app showed |
| `.skilled/skills/system-skilled-bots/app/src/state/chat.rs` | Modify | Keep the not kept state of the shown conversation |
| `.skilled/skills/system-skilled-bots/app/src/layout/chat.rs` | Modify | Reserve one fixed footer row for the not kept marker |
| `.skilled/skills/system-skilled-bots/app/src/screens/bot_page.rs` | Modify | Draw the not kept marker on every page of that chat |
| `.skilled/skills/system-skilled-bots/app/src/state/palette.rs` | Modify | Add the command menu entry that sets and clears the switch. Hide the choice for other chats when the flag is off |
| `.skilled/skills/system-skilled-bots/USER-GUIDE.md` | Modify | Document the flag and that turning it on asks for a new approval of the bots, the three ways to set the switch, the visible state, the quiet hour and closing, the limit of the sweep, the deleted and kept tool sessions, what cannot be removed and the flag-off behavior |
| `.skilled/skills/system-skilled-bots/feature-catalog/conversations/bot-conversations.md` | Modify | Replace the reset-only rule with the not kept switch and the removed places |
| `.skilled/skills/system-skilled-bots/feature-catalog/feature-catalog.md` | Modify | Update the Bot conversations summary rows |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/conversations/chat-not-kept.md` | Create | One manual scenario under the next free BOT number that switches a chat on and proves no text is left |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/manual-testing-playbook.md` | Modify | Add the scenario row and the feature file link |
| `.skilled/skills/system-skilled-bots/changelog/` | Create | The changelog file of the next version for the flag and the per-chat switch |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | `bots/config.json` accepts `chats.notKept`, a boolean that defaults to false when the block or key is absent. When the flag is off and a chat is not switched on, `bots chat <id> --not-kept on` exits 4 and prints `bots: not-kept-disabled: set chats.notKept true in bots/config.json`. Turning the flag on asks for a new approval of the bots of that repository, because the approval covers `bots/config.json` (`backend/lib/approval.ts:49` and `137`). |
| REQ-002 | With the flag on, `bots chat <id> --not-kept on` and `off` write or remove `<stateRoot>/<identity>/chat-not-kept/<conversationId>.json` and exit 0. One switch exists for each conversation id. The bare `--not-kept` prints `not kept` or `kept`. `--not-kept off` still removes a switch when the flag is off so a person can switch a chat back. Inside a bot run the write exits 2 with `bots: child-write-refused: chat runs no write inside a bot run`. A bad value exits 2. The file holds the conversation id, the time and the operator and no chat text. |
| REQ-003 | The switch applies to one conversation id only. Each thread is its own conversation id, so each thread is its own chat. After `--not-kept on` for `--conversation alpha`, a message to `--conversation beta` of the same bot still appends to beta's conversation file and alpha's does not exist. |
| REQ-004 | While a chat is switched on, no human message, bot reply or title is written to the conversation file or the title file. Its lines stand in the open file of REQ-016 and the bot sees them on the next message. `bots chat <id> --transcript` prints the lines of the open file and nothing after the hour or closing. `--list --json` shows the conversation with `notKept: true` and no title. |
| REQ-005 | Switching a chat on removes its kept text at once: the conversation file and title file go and every finished or quarantined request of that conversation gets the prompt `(cleared with its conversation)`. The open file begins with no lines. A run that works or a message that waits at that moment is finished, its reply is sent and its text is removed when it ends. Switching off removes the open lines, copies none into the kept conversation and applies from the next message. It restores nothing. |
| REQ-006 | The record without text stays for a not kept chat: the run record with the bot, the run time, the cost and the delivery entries. An approval item stays with the question, the options, the answer, the approved action and the scope. The copies of the prompt go when the question closes, and the sweep clears them for a question that expired. An open question keeps them until then and the screen says so. `last-chat.json` stays. A run record of a not kept chat passes `validateRunRecord` and holds no chat text. |
| REQ-007 | While a chat is open and no run of it works, its lines are in its open file and in no other file under the state root and the run root. While a run works, its queued request, run folder, receipt and ledger hold that run's text. After the reply the run folder's `events.jsonl`, `final-answer.txt`, `stdout.log` and `observability.jsonl`, the dispatch receipt folder, the ledger text and the stored request prompt are removed. After the quiet hour or closing, and the sweep or read that follows, a grep for a unique phrase of the message and of the reply finds nothing. The exceptions are an approval item that quotes the text (REQ-006), a queue entry that has not settled (REQ-009) and a message that still waits or runs. |
| REQ-008 | A run of a not kept chat writes no memory proposal. Its run record carries a `postRunCauses` entry with cause `memory-proposal-not-kept` when the bot asked to remember. Existing memory file bytes are the same before and after the switch. |
| REQ-009 | A channel send queue entry of a not kept chat is removed as soon as its state is `delivered` or `failed`. A `queued`, `sending`, `unknown` or dead letter entry keeps its text until it settles or the operator dismisses it. |
| REQ-010 | A chat channel handles `/not-kept on`, `/not-kept off` and a bare `/not-kept` from an approver like `/reset`. The chat hears the confirmation, or the not kept state line for the bare form. No run starts and no line is stored. A request from a non-approver is refused with the existing not-approver reply. A named `/not-kept@<bot>` applies only when the name is this host's bot. With the flag off, `/not-kept on` for a kept chat is refused and `/not-kept off` switches a not kept chat back. |
| REQ-016 | The lines of an open not kept chat stand in one owner-only file (0600) for each conversation id, `<stateRoot>/<identity>/chat-open/<conversationId>.json`. The prompt of the next message is built from it with the bounds of a kept chat, `TRANSCRIPT_MAX_MESSAGES` and `TRANSCRIPT_MAX_CHARS` (`conversation.ts:41` and `44`). Every line passes the same secret check as a kept line before it is written. The lines are never written to the conversation file, the title file, the run folder as a file of their own or the stored request. The bot's memory across messages comes from this file only and never from a resumed tool session. Two writers cannot lose a line of each other. |
| REQ-017 | The quiet hour is 60 minutes after the last line, human or bot, and is a constant in this phase. A run of that chat that works or a parked question of that chat holds the hour until its reply landed. A file past its hour is never read into a prompt, a transcript or a list, whatever else happened, and is removed at that read. A file that cannot be read counts as empty, is removed and is named on stderr. |
| REQ-018 | Every start of a bots command that drains, delivers, lists or chats, and every start and refresh of the app, removes the open files past their hour in every identity folder of the state root. No new periodic job exists. When nothing of Skilled runs on the host, an expired file stays on the disk until the next bots command or app start and is not used. |
| REQ-019 | Closing removes the open file at once. Closing is `/reset` in a messenger, `bots chat <id> --reset` or `--delete`, `bots chat <id> --close`, switching the chat back to kept and a clean quit of the app for each not kept chat it showed. Going to another page or bot in the app is not closing. A message that waits or runs when the chat is closed is finished, its reply is sent and no line of it is written to a new open file. An app that is killed or loses its terminal leaves the file to the hour. The switch itself stays on except when the chat is switched back. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-011 | The state is always visible in the app and on the command line. The CLI prints `not kept on this host` when it opens that chat and reports `not kept` or `kept` on bare `--not-kept`. The app draws a fixed `not kept` marker on every page of that chat. In a messenger the fixed `not kept on this host` line comes once when the switch is set and again as the answer to a bare `/not-kept`. It does not appear on every message or on every question notice. When the switch is set, the command line, the app and the messenger each say once: `Not kept on this host. The bot remembers these lines until one quiet hour passes or you close the chat. The tool sessions of Pi and Claude Code are deleted. Codex, OpenCode and Mistral Vibe keep theirs. The AI provider and the messenger keep their own copies.` |
| REQ-012 | The app command menu offers the switch only when the flag is on or the shown chat is already switched on, so a not kept chat can be switched back with the flag off. Its entry runs `bots chat <id> --not-kept on` or `off` and its refusal shows on the notice row. The transcript JSON carries `notKept` and `notKeptAvailable` and the list JSON carries `notKept` on each conversation. |
| REQ-013 | Turning the flag off must never begin to store a chat that is switched to not kept. It only hides the choice for other chats. A chat that is not kept stays not kept, with the marker shown, until a person switches it back. Switching it back works with the flag off and the chat keeps its text on the kept path from the next message. Switch files stay in place. Turning the flag on again makes the choice available for other chats. |
| REQ-014 | The user guide, the feature catalog, the manual testing playbook and the changelog file of the next version describe the flag and the new approval it asks for, the three ways to set the switch, the visible state, the memory while open, the quiet hour and closing, the limit of the sweep, the tool sessions that are deleted and kept, the removed places, the places that cannot be removed and the flag-off behavior. |
| REQ-015 | The new tests run and pass on macOS and on Linux. |
| REQ-020 | A backup holds no open file. `backupExcludedRelativePath` (`backend/lib/state-root.ts:392-412`) leaves out the `chat-open` folder of every identity, so the pack and the restore both drop it. |
| REQ-021 | After each run of a not kept chat ends, the session of that run is deleted for `cli-pi` and `cli-claude-code`, found by the exact id of `sessionIdFor` or the recorded harness session and never by a pattern or by age. A run that parked a question keeps its session until its job has ended: answered and finished, expired, cancelled or failed. For Claude Code that is `<id>.jsonl` in a folder under the `projects` folder of the config folder the run used (`~/.claude` unless `CLAUDE_CONFIG_DIR` named another) and the folder with that exact id beside it, if there is one. A failed deletion never fails the run: it is recorded as the cause `session-delete-failed` on the run record and tried again by the sweep. A run that ends without a record is found by its pending session mark. |
| REQ-022 | No other session is ever touched. A session with another id, a file that only resembles the id and the target of a symbolic link stay as they were. Symbolic links are not followed. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: With `chats.notKept` absent, `bots chat <id> --not-kept on` exits 4 and `bots chat <id> --message hi` still appends one line to the conversation file. Turning the flag on asks for a new approval of the bots of that repository.
- **SC-002**: With the flag on and `--conversation alpha` switched on, the second message of alpha reaches the bot with the first line and its reply. While alpha is open a grep for a unique phrase finds only its open file. After the hour or closing it finds nothing, and `--conversation beta` still stores its message.
- **SC-003**: The run record of that reply still exists and names the bot, the start and end time and the cost, and an approval item it parked still holds the question, the answer and the approved action, with its prompt copies gone when the question closes.
- **SC-004**: `bots chat <id> --transcript --json` and `--list --json` carry the new fields. The CLI and the app always show the not kept state. A messenger shows the line once when the switch is set and on a bare `/not-kept`, not on every message.
- **SC-007**: After the reply of a Pi or Claude Code run of a not kept chat its session is gone and every other session file is unchanged.
- **SC-008**: A backup made while a not kept chat is open holds no open file.
- **SC-005**: The backend suite and the app tests pass on macOS and Linux.
- **SC-006**: With a chat switched to not kept, turning the flag off leaves the chat not kept with no text stored. The choice is hidden for other chats until a person switches the not kept chat back.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | The existing `removeConversation` and `clearKeptBlocks` in `backend/lib/conversation.ts` | If their contract changes the cleanup breaks | Reuse them and keep a test that pins the conversation file, the title file and the request prompt after a switch on |
| Dependency | The needs-you approval item | An open parked question keeps its prompt copies until it closes | Clear `prompt`, `basePrompt` and `earlier` at close and state on screen that an open question keeps them until then |
| Dependency | The bot approval pins `bots/config.json` through `configDigest` (`backend/lib/approval.ts:49` and `137`) | Turning the flag on changes the file and asks for a new approval of the bots of that repository | State the new approval in the guide and the flag message |
| Risk | The AI provider, the messenger and the session stores of Codex, OpenCode and Mistral Vibe keep their own copies | The operator may read the feature as a full erase | Say it on the screen when the switch is set and repeat it in the user guide |
| Risk | Turning the flag off is read as an erase switch | A not kept chat could begin to store text | Keep the switch active and hide the choice only for other chats. One test turns the flag off and greps |
| Risk | A race between switch on and a working run leaves text behind | A leak of the exact text the feature protects | Append and cleanup check the switch file at write time and a reply enters the open file only while its message is in it. One test switches mid run and greps |
| Risk | Older encrypted backups keep the removed files, and a disk copy made by other means can hold an open file | The text survives in a copy | Leave `chat-open` out of the bots backup and state that older backups, disk snapshots and other copy tools are outside its reach |
| Risk | A memory proposal from the chat quotes its text | Chat text would reach the memory file | Refuse the proposal and record the cause in the run record |
| Risk | A dead letter or unknown send keeps the reply in the queue | Text stays until the operator acts | State the limit in the guide and remove the entry on dismiss |
| Risk | A wrong session is deleted | Loss of the operator's own work in Pi or Claude Code | Match the exact id only, never follow a link and prove with a test that a foreign session stays |
| Risk | Nothing of Skilled runs after the hour | An expired file stays on the disk | It is never read into a prompt. The guide states the limit |
| Risk | The worktree of a run is gone before its Pi session is deleted | The Pi finder resolves the working folder and fails for a removed one (`run-steps-recorder.ts:114-123`) | Record the resolved session folder in the pending session mark before dispatch |
| Risk | A parked question stays open for days | The open lines and the tool session live as long as the question | The screen says an open question keeps its copies. Expiry ends the hold |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS

### Performance
- **NFR-P01**: The switch lookup adds one small file read per chat message and stays under 5 ms on the test host.
- **NFR-P03**: The sweep reads only the open files and the pending session marks and stays under 100 ms for 200 of each on the test host.
- **NFR-P02**: The cleanup of a reply removes its listed files in one pass after the run record is written.

### Security
- **NFR-S01**: The switch file, the open file and the pending session mark are owner-only with mode 0600. The switch file and the mark hold no chat text.
- **NFR-S02**: The secret check runs before the switch check and a message holding a stored secret is still refused and stored nowhere.

### Reliability
- **NFR-R01**: An unreadable switch file reads as not kept with the flag on or off and is named on stderr, so the fail is toward keeping nothing.
- **NFR-R02**: A missing switch file reads as kept and the CLI reports `kept`.
<!-- /ANCHOR:nfr -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: `bots chat <id> --not-kept` with no value reports the state and changes nothing, exit 0.
- Empty chat: switching on for a conversation with no file writes the switch file and removes nothing.
- Maximum input: a state root with 200 switch files reads one file per lookup and removes only the named conversation's text. An open file holds no more lines than a kept prompt can use.
- Unreadable open file: it counts as empty, is removed and is named on stderr.
- Failure path: `--not-kept maybe` exits 2 with usage. A switch write fault exits 4 with `state-write-failed`.
- Race: switching on while a run works lets the run finish, sends its reply and removes its text when it ends. The reply enters neither the conversation file nor a new open file.
- Closed while waiting: the stored request holds its own message, so it runs, its reply is sent and nothing is written to an open file.
- Waiting past the hour: a message that waited more than 60 minutes without a working run or a parked question runs with its own text, its reply is sent and nothing is written to an open file.
- Dead run: a claimed request whose drain is gone holds no hour.
- Parked question: the hour is held until the reply of the resumed run landed, or until the question expired, was cancelled or its run failed.
- Terminal chat loop: leaving `bots chat <id>` on the command line is not a closing, so the hour ends it.
- Sandbox run: its session lives in the sandbox and not on this host, so nothing is deleted here.
- Corrupt switch file: reads as not kept with the flag on or off and is named on stderr.
- Steer: `bots steer` into a not kept chat is refused and stores no steer line.
- Feature flag off: a chat without a switch stays kept, the choice is hidden for other chats and `--not-kept on` for a kept chat is refused. A chat that is already switched to not kept stays not kept with its marker shown and stores no text. `--not-kept off` still switches it back, and from the next message it stores text on the kept path. Switch files stay in place.
- Memory while open: the second message of a not kept chat reaches the bot with the lines of the open file, within the bounds of a kept chat.
- Messenger line: a bare `/not-kept` in a messenger answers with the state line and starts no run. Other messages and question notices do not carry the line.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 17/25 | About 35 files across config, conversation store, runner, seven channel transports, backup, the CLI and the Rust app |
| Risk | 18/25 | A missed write path leaks chat text. A race can leave text. A wrong session deletion destroys work |
| Research | 8/20 | The kept places are read and listed. The session stores of the other three tools are UNKNOWN |
| **Total** | **43/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

None for the operator.

Answered by the operator on 2026-12-30:
1. A chat that is not kept remembers its lines while it is open. They are gone after one quiet hour or on closing.
2. The session file of the AI tool is deleted for Pi and Claude Code. The other three tools keep theirs and the screen says so.

The operator has not said yes to the build. The status stays Draft.

Settled by the lead on 2026-12-30:
- The lines stand in one owner-only file for each conversation id under `chat-open/` in the identity state folder and nowhere else between messages.
- The quiet hour is 60 minutes after the last line. A working run or a parked question holds it until its reply landed.
- The hour is enforced at every read and by a sweep at the start of the bots commands and of the app. No periodic job exists.
- Closing is `/reset`, `--reset`, `--delete`, `--close`, switching back to kept and quitting the app. Changing page or bot is not closing.
- Switching back to kept removes the open lines and copies none. Switching on begins with no lines.
- A backup leaves out the open folder.
- A Pi or Claude Code session is deleted by its exact id after the run, or after the job of a parked question has ended.
- The bot's memory across messages comes from the open file only.
- The approval record keeps the question, the options, the answer and the approved action. The copies of the prompt go when the question closes. An open question keeps them until then and the screen says so.
- The flag stands in `bots/config.json`. Turning it on asks for a new approval of the bots of that repository, because the approval covers that file (`backend/lib/approval.ts:49` and `137`).
- One switch exists for each conversation id, so each thread is its own chat.
- In the app and on the command line the state always shows. In a messenger the line comes once when the switch is set and again as the answer to a bare `/not-kept`.
- Turning the flag off must never begin to store a chat that is switched to not kept. It only hides the choice for other chats.
<!-- /ANCHOR:questions -->

---
