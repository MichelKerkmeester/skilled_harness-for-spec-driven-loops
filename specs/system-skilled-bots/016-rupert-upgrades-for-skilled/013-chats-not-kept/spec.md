---
title: "Feature Specification: Phase 13: chats-not-kept"
description: "Adds a feature flag in the repository settings and a per-chat switch that keeps no chat text on this host, while a record without text stays."
trigger_phrases:
  - "chats not kept"
  - "phase 13 chats not kept"
  - "not kept chat"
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
| **Handoff Criteria** | The five spec documents pass validation and the operator has reviewed the open questions |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 13** of the A switch per chat that keeps no record of it, behind a feature flag specification.

**Scope Boundary**: One feature flag in the repository settings and one switch per chat conversation. The switch stops chat text from being kept on this host and removes what this host already kept for that chat.

**Dependencies**:
- The conversation store and the remove and clear functions in `backend/lib/conversation.ts`, which this phase reuses.
- The needs-you approval records, which stay as the approval record.

**Deliverables**:
- The `chats.notKept` feature flag in `bots/config.json`, off by default.
- One switch file per conversation id under the state root, so each thread is its own chat.
- The switch set from the command line, the terminal app and a chat channel.
- The state always visible in the app and on the command line. In a messenger the line comes once when the switch is set and again as the answer to a bare `/not-kept`, not on every message.
- Removal of the chat text this host keeps, with a text-free record kept and a prompt copy cleared when its approval question closes.
- Updated user guide, feature catalog, manual testing playbook and the changelog file of the next version in `changelog/`.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
Every chat with a bot is kept in full on this host. The transcript, the queued request, the step file, the run evidence, the send queue and the memory path all hold what a person typed and what the bot answered. For client data or private material the operator has no way to talk to a bot without that text staying on disk. As built here, the bot does not see earlier messages of a not kept chat. Each message stands alone.

### Purpose
Let the operator turn on a per-chat switch that keeps no chat text on this host for that one chat, while a record without text still shows that the run happened, when, its cost and each approval. As built here, each message of a not kept chat stands alone and the bot does not see earlier messages.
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
| 1 | Transcript | `backend/lib/conversation.ts:107-110` and `340-370`, writer calls in `.skilled/bin/bots.cjs:2458`, `.skilled/bin/bots.cjs:5477`, `backend/lib/channel-terminal.ts:415`, `backend/lib/conversation.ts:903` and `backend/lib/request-drain.ts:398` | Every human message and bot reply, one JSON line each | Not written while on. Existing file removed on switch on by the existing `removeConversation` (`conversation.ts:1016`). |
| 2 | Title file | `backend/lib/conversation.ts:1259-1263` and `1294-1315`, derived from the first human message | Operator rename or the first human message, up to 60 characters | Not written. Removed on switch on inside `removeConversation`. `--list` shows a not kept chat by id with no title. |
| 3 | Queued request | `backend/lib/request-record.ts:63` and `272` hold `prompt`, built from the chat block in `conversation.ts:756-806`. A finished or quarantined request keeps it until `clearKeptBlocks` rewrites it (`conversation.ts:981-1000`) | The chat message text plus up to 40 earlier lines in the sent-time block | For a not kept chat the block holds only the current message, so the bot sees no earlier message and each message stands alone. Prompt rewritten to the existing `CLEARED_REQUEST_PROMPT` (`conversation.ts:970`) after the reply. The rest of the request record stays. |
| 4 | Run record | `backend/lib/run-record.ts:487-530`, fields `identity`, `dispatch`, `budget`, `exit`, `delivery`, `harnessSession` | No prompt and no answer text today. Identity, times, cost, exit, approval ids and harness session id | Kept. This is the record without text. |
| 5 | Step file | `backend/lib/run-steps-recorder.ts:34` writes `events.jsonl` in the run folder. Task and answer text reach it through `runner.ts:3182-3192` | Thinking, tool calls, tool output and the final answer | Removed after the reply, together with `final-answer.txt` (`backend/lib/run-steps.ts:768`, `runner.ts:3174`). |
| 6 | Run stdout and observability | `backend/lib/runner.ts:3173` (`stdout.log`) and `runner.ts:659` (`observability.jsonl`) | Raw child output with prompt and answer text, and event metadata | Removed after the reply. |
| 7 | Dispatch receipt | `backend/lib/state-root.ts:9-12` states the receipt records the command line and the prompt on argv. `runner.ts:3148` and `3461`, folder from `state-root.ts:554-558` | Command line, prompt on argv | Removed after the reply. |
| 8 | Tool session files | Pi session file found by `backend/lib/run-steps-recorder.ts:106-122` under `~/.pi/agent/sessions/`. The runtime knows the exact session name for Pi and Claude Code at `backend/lib/dispatch.ts:373-374`. Run record names `harnessSession` (`run-record.ts:486-491`). The other three kinds: path UNKNOWN in this code | The AI command line tool's own session, with prompt and answer | Not removed as built here. The tool owns the file outside the state root. Open question 2 asks whether to delete the exact file of Pi and Claude Code. The screen says that the other three keep theirs. |
| 9 | Delivery queue | `backend/lib/channel-queue.ts:129-184` (`QueueEntry.text` and `parts`), `1798` retention 14 days (`1765`). `channel-queue.ts:1638-1660` sent records hold no text | Outbound reply and question text before send and for 14 days after | The send still queues. A delivered or failed entry is removed at once after the send. A queued, sending, unknown or dead letter entry keeps its text until it settles or the operator dismisses it. |
| 10 | Memory | `backend/lib/memory.ts:76` path, `335-350` append. A run proposes from its answer at `backend/lib/runner.ts:3943-4018` | Operator-confirmed facts. A proposal can quote chat text | A proposal from a not kept chat is refused and recorded as a post-run cause. Existing memory bytes are not touched because memory is shared across chats. |
| 11 | Logs | Job logs at `backend/lib/state-root.ts:1747-1760`. Timeline reads the transcript at `backend/lib/timeline.ts:269` and `300`. Status index holds no text at `backend/lib/status-index.ts:78` | Listener and job logs. Timeline rows built from the transcript | No transcript means no timeline text. Job logs carry start and stop lines only (read). Run text logs are row 6. |
| 12 | Backup | `backend/lib/host-backup.ts:469` packs the state root. Exclusions at `backend/lib/state-root.ts:392-417` | Every state file packed, including transcripts and run folders | Future backups hold none of the removed files. Older encrypted backups cannot be changed. |
| 13 | Last chat | `backend/lib/conversation.ts:481-495` (`last-chat.json`) holds `botId` and `at` only | The bot id and time | Kept. It holds no chat text. |
| 14 | Approval item | `backend/lib/needs-you.ts:196` (`question`), `204` (`prompt`), `207` and `92` (`answer.text`), `241` (`basePrompt`), `243` (`earlier`) | The parked question, the options, the typed answer, the approved action and the full dispatched chat prompt | The approval record keeps the question, the options, the answer and the approved action. The copies of the prompt go when the question closes. An open question keeps them until then and the screen says so. |
| 15 | Messenger and provider | Telegram, Slack, Signal, WhatsApp, Discord, Teams and Matrix servers. The AI provider. Seen records at `backend/lib/channel.ts:1016-1020` hold hashed ids only | The chat history in the messenger and the prompt copy at the provider | Cannot be removed. Stated once on switch on. |
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Add a feature flag `chats.notKept` in `bots/config.json`, off by default, that makes the per-chat choice available. Turning the flag on asks for a new approval of the bots of that repository, because the approval covers `bots/config.json` (`backend/lib/approval.ts:49` and `137`).
- Add one switch file per conversation id under the state root. Each thread is its own chat. The file holds the conversation id, the time and the operator. It holds no chat text.
- Set and report the switch from the command line, the terminal app and a chat channel.
- Keep no transcript, title, step file, run text log, receipt or queue text for a switched-on chat, with the four removal moments named above.
- Keep the record without text and the approval record. Clear the prompt copies of an approval item when its question closes.
- State plainly that as built here the bot does not see earlier messages of a not kept chat. Each message stands alone.
- Show the state always on the command line and in the app. In a messenger the line comes once when the switch is set and again as the answer to a bare `/not-kept`, not on every message. Say once that the provider and the messenger keep their own copies.
- Turning the flag off never begins to store a chat that is switched to not kept. It only hides the choice for other chats. A not kept chat stays so until a person switches it back.
- Update the user guide, the feature catalog, the manual testing playbook and the changelog file of the next version in `changelog/`.

### Out of Scope
- Deleting copies held by the AI provider and the messenger. The tool cannot reach them and says so once.
- Deleting the AI tool session files as built here. Open question 2 asks whether to delete the exact file of Pi and Claude Code and to say that the other three keep theirs.
- Chat memory across messages of a not kept chat as built here. Each message stands alone. Open question 1 asks whether to remember the lines while the chat is open.
- Changing approvals, sandboxes, secret checks or the bots' own definition files. The rules of the skill stay as they are. Turning the flag on in `bots/config.json` asks for a new approval of the bots of that repository because the approval covers that file.
- Changing what kept chats store. A kept chat behaves as it does today.
- New network ports or a database service. State stays in files under the state root.
- Adding a model or a provider to any shared document.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/skills/system-skilled-bots/backend/lib/repo-config.ts` | Modify | Add the `chats.notKept` flag, default false, and refuse unknown keys in the `chats` block. Turning the flag on asks for a new approval of the bots of that repository because the approval covers `bots/config.json` (`backend/lib/approval.ts:49` and `137`) |
| `.skilled/skills/system-skilled-bots/backend/lib/state-root.ts` | Modify | Add the `chatNotKept` folder to the identity state paths |
| `.skilled/skills/system-skilled-bots/backend/lib/conversation.ts` | Modify | Read and write one switch file per conversation id, add the `/not-kept` parser beside `resetCommand`, return `notKept` and `notKeptAvailable` on the transcript and list payloads, skip append and title for a not kept chat, keep a not kept chat not kept when the flag is off |
| `.skilled/skills/system-skilled-bots/backend/lib/request-drain.ts` | Modify | Dispatch a not kept chat from its stored single-message block, skip reply append, clear the request prompt after the reply |
| `.skilled/skills/system-skilled-bots/backend/lib/runner.ts` | Modify | Remove the run text evidence after the reply and refuse a memory proposal |
| `.skilled/skills/system-skilled-bots/backend/lib/channel-queue.ts` | Modify | Remove a terminal queue entry of a not kept chat, post the not kept line once when the switch is set and as the answer to a bare `/not-kept`, post the one-time provider and messenger sentence on switch on |
| `.skilled/skills/system-skilled-bots/backend/lib/channel-terminal.ts` | Modify | Skip the append and build a single-message block for a not kept chat |
| `.skilled/skills/system-skilled-bots/backend/lib/channel-telegram.ts` | Modify | Handle the `/not-kept on` and `/not-kept off` command like `/reset` |
| `.skilled/skills/system-skilled-bots/backend/lib/channel-slack.ts` | Modify | Handle the `/not-kept on` and `/not-kept off` command like `/reset` |
| `.skilled/skills/system-skilled-bots/backend/lib/channel-signal.ts` | Modify | Handle the `/not-kept on` and `/not-kept off` command like `/reset` |
| `.skilled/skills/system-skilled-bots/backend/lib/channel-whatsapp.ts` | Modify | Handle the `/not-kept on` and `/not-kept off` command like `/reset` |
| `.skilled/skills/system-skilled-bots/backend/lib/channel-discord.ts` | Modify | Handle the `/not-kept on` and `/not-kept off` command like `/reset` |
| `.skilled/skills/system-skilled-bots/backend/lib/channel-teams.ts` | Modify | Handle the `/not-kept on` and `/not-kept off` command like `/reset` |
| `.skilled/skills/system-skilled-bots/backend/lib/channel-matrix.ts` | Modify | Handle the `/not-kept on` and `/not-kept off` command like `/reset` |
| `.skilled/skills/system-skilled-bots/backend/lib/needs-you.ts` | Modify | Clear the `prompt`, `basePrompt` and `earlier` copies of a closed approval item of a not kept chat, keep the question, the options, the answer and the approved action, and say on screen that an open question keeps the copies until it closes |
| `.skilled/skills/system-skilled-bots/backend/tests/chat-not-kept.vitest.ts` | Create | One suite for the flag, the switch, the gate, the cleanup grep, the queue, memory and the approval clearing |
| `.skilled/bin/bots.cjs` | Modify | Add `--not-kept on`, `off` and the bare report form, the refusal when the flag is off, the child-run refusal and the visible CLI line |
| `.skilled/skills/system-skilled-bots/app/src/model.rs` | Modify | Read `notKept` and `notKeptAvailable` on the transcript payload and `notKept` on a list row |
| `.skilled/skills/system-skilled-bots/app/src/cli/argv.rs` | Modify | Build the argv of `chat --not-kept on` and `off` |
| `.skilled/skills/system-skilled-bots/app/src/cli/write.rs` | Modify | Run the `chat --not-kept` verb like `chat --rename` |
| `.skilled/skills/system-skilled-bots/app/src/state/chat.rs` | Modify | Keep the not kept state of the shown conversation |
| `.skilled/skills/system-skilled-bots/app/src/layout/chat.rs` | Modify | Reserve one fixed footer row for the not kept marker |
| `.skilled/skills/system-skilled-bots/app/src/screens/bot_page.rs` | Modify | Draw the not kept marker on every page of that chat |
| `.skilled/skills/system-skilled-bots/app/src/state/palette.rs` | Modify | Add the command menu entry that sets and clears the switch. Hide the choice for other chats when the flag is off |
| `.skilled/skills/system-skilled-bots/USER-GUIDE.md` | Modify | Document the flag and that turning it on asks for a new approval of the bots, the three ways to set the switch, the visible state in the app and on the command line, the messenger line once on switch set and on bare `/not-kept`, the standalone message behavior, what cannot be removed and the flag-off behavior |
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
| REQ-004 | While a chat is switched on, no human message, bot reply or title is written for that conversation. As built here the bot sees only the current message of a not kept chat and no earlier message, so each message stands alone. `bots chat <id> --transcript` for that chat prints no stored message and `--list --json` shows the conversation with `notKept: true` and no title. |
| REQ-005 | Switching a chat on removes its kept text at once: the conversation file and title file go and every finished or quarantined request of that conversation gets the prompt `(cleared with its conversation)`. A run working at that moment is not stopped. Its reply is sent and its text is removed when it ends. Switching off applies from the next message and restores nothing. |
| REQ-006 | The record without text stays for a not kept chat: the run record with the bot, the run time, the cost and the delivery entries. An approval item stays with the question, the options, the answer, the approved action and the scope. The copies of the prompt go when the question closes. An open question keeps them until then and the screen says so. `last-chat.json` stays. A run record of a not kept chat passes `validateRunRecord` and holds no chat text. |
| REQ-007 | After the reply of a not kept chat, no file under the state root and the run root holds the chat message text. The run folder's `events.jsonl`, `final-answer.txt`, `stdout.log` and `observability.jsonl`, the dispatch receipt folder and the ledger text are removed. A grep for a unique phrase of the message and of the reply finds nothing. The exceptions are an approval item that quotes the text, which REQ-006 keeps, and a queue entry that has not settled, as REQ-009 says. |
| REQ-008 | A run of a not kept chat writes no memory proposal. Its run record carries a `postRunCauses` entry with cause `memory-proposal-not-kept` when the bot asked to remember. Existing memory file bytes are the same before and after the switch. |
| REQ-009 | A channel send queue entry of a not kept chat is removed as soon as its state is `delivered` or `failed`. A `queued`, `sending`, `unknown` or dead letter entry keeps its text until it settles or the operator dismisses it. |
| REQ-010 | A chat channel handles `/not-kept on`, `/not-kept off` and a bare `/not-kept` from an approver like `/reset`. The chat hears the confirmation, or the not kept state line for the bare form. No run starts. Nothing is stored. A request from a non-approver is refused with the existing not-approver reply. A named `/not-kept@<bot>` applies only when the name is this host's bot. With the flag off, `/not-kept on` for a kept chat is refused and `/not-kept off` switches a not kept chat back. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-011 | The state is always visible in the app and on the command line. The CLI prints `not kept on this host` when it opens that chat and reports `not kept` or `kept` on bare `--not-kept`. The app draws a fixed `not kept` marker on every page of that chat. In a messenger the fixed `not kept on this host` line comes once when the switch is set and again as the answer to a bare `/not-kept`. It does not appear on every message or on every question notice. The one-time sentence about the provider and the messenger copies is posted once when the chat is switched on. |
| REQ-012 | The app command menu offers the switch only when the flag is on or the shown chat is already switched on, so a not kept chat can be switched back with the flag off. Its entry runs `bots chat <id> --not-kept on` or `off` and its refusal shows on the notice row. The transcript JSON carries `notKept` and `notKeptAvailable` and the list JSON carries `notKept` on each conversation. |
| REQ-013 | Turning the flag off must never begin to store a chat that is switched to not kept. It only hides the choice for other chats. A chat that is not kept stays not kept, with the marker shown, until a person switches it back. Switching it back works with the flag off and the chat keeps its text on the kept path from the next message. Switch files stay in place. Turning the flag on again makes the choice available for other chats. |
| REQ-014 | The user guide, the feature catalog, the manual testing playbook and the changelog file of the next version describe the flag and the new approval it asks for, the three ways to set the switch, the visible state, the standalone message behavior, the removed places, the places that cannot be removed and the flag-off behavior. |
| REQ-015 | The new tests run and pass on macOS and on Linux. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: With `chats.notKept` absent, `bots chat <id> --not-kept on` exits 4 and `bots chat <id> --message hi` still appends one line to the conversation file. Turning the flag on asks for a new approval of the bots of that repository.
- **SC-002**: With the flag on and `--conversation alpha` switched on, a grep for a unique message phrase under the state root and the run root prints no file after the reply, and `--conversation beta` still stores its message. The bot sees only the current message of alpha and no earlier message.
- **SC-003**: The run record of that reply still exists and names the bot, the start and end time and the cost, and an approval item it parked still holds the question, the answer and the approved action, with its prompt copies gone when the question closes.
- **SC-004**: `bots chat <id> --transcript --json` and `--list --json` carry the new fields. The CLI and the app always show the not kept state. A messenger shows the line once when the switch is set and on a bare `/not-kept`, not on every message.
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
| Risk | The AI provider, the messenger and the AI tool session store keep their own copies | The operator may read the feature as a full erase | Print one fixed sentence on switch on and repeat it in the user guide. Open question 2 covers the exact Pi and Claude Code session file and says the other three keep theirs |
| Risk | Turning the flag off is read as an erase switch | A not kept chat could begin to store text | Keep the switch active and hide the choice only for other chats. One test turns the flag off and greps |
| Risk | A race between switch on and a working run leaves text behind | A leak of the exact text the feature protects | Append and cleanup check the switch file at write time. One test switches mid run and greps |
| Risk | Older encrypted backups keep the removed files | The text survives in a backup | Document that older backups are unchanged and future backups hold none of the removed files |
| Risk | A memory proposal from the chat quotes its text | Chat text would reach the memory file | Refuse the proposal and record the cause in the run record |
| Risk | A dead letter or unknown send keeps the reply in the queue | Text stays until the operator acts | State the limit in the guide and remove the entry on dismiss |
| Risk | The exact tool session name is known for Pi and Claude Code (`backend/lib/dispatch.ts:373-374`) and the other three paths are UNKNOWN | Removal is incomplete | Say so once and record the harness session id in the run record. Open question 2 asks whether to delete the two known files |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS

### Performance
- **NFR-P01**: The switch lookup adds one small file read per chat message and stays under 5 ms on the test host.
- **NFR-P02**: The cleanup of a reply removes its listed files in one pass after the run record is written.

### Security
- **NFR-S01**: The switch file is owner-only with mode 0600 and holds no chat text.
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
- Maximum input: a state root with 200 switch files reads one file per lookup and removes only the named conversation's text.
- Failure path: `--not-kept maybe` exits 2 with usage. A switch write fault exits 4 with `state-write-failed`.
- Race: switching on while a run works lets the run finish and removes its text when it ends. A switch on after the message but before the reply still keeps that reply out of the conversation file.
- Corrupt switch file: reads as not kept with the flag on or off and is named on stderr.
- Steer: `bots steer` into a not kept chat is refused and stores no steer line.
- Feature flag off: a chat without a switch stays kept, the choice is hidden for other chats and `--not-kept on` for a kept chat is refused. A chat that is already switched to not kept stays not kept with its marker shown and stores no text. `--not-kept off` still switches it back, and from the next message it stores text on the kept path. Switch files stay in place.
- Standalone message: a not kept chat sends only the current message to the bot. Earlier lines of that chat are not sent and the bot does not see them.
- Messenger line: a bare `/not-kept` in a messenger answers with the state line and starts no run. Other messages and question notices do not carry the line.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 14/25 | About 30 files across config, conversation store, runner, seven channel transports, the CLI and the Rust app |
| Risk | 15/25 | A missed write path leaks chat text. A race can leave text. Deletion cannot reach the provider or the messenger |
| Research | 8/20 | The kept places are read and listed. The tool session store of kinds other than Pi is UNKNOWN |
| **Total** | **37/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

1. Should a not kept chat remember its lines while it is open and lose them after one quiet hour or on closing, or should each message stand alone? Recommendation: remember while the chat is open, because a chat without memory is hard to use.
2. Should the session file of the AI tool be deleted after the reply where the runtime knows its exact name for Pi and Claude Code (`backend/lib/dispatch.ts:373-374`)? Recommendation: yes for these two, and the screen says that the other three keep theirs.

Settled by the lead on 2026-12-30:
- The approval record keeps the question, the options, the answer and the approved action. The copies of the prompt go when the question closes. An open question keeps them until then and the screen says so.
- The flag stands in `bots/config.json`. Turning it on asks for a new approval of the bots of that repository, because the approval covers that file (`backend/lib/approval.ts:49` and `137`).
- One switch exists for each conversation id, so each thread is its own chat.
- In the app and on the command line the state always shows. In a messenger the line comes once when the switch is set and again as the answer to a bare `/not-kept`. It is not on every message.
- Turning the flag off must never begin to store a chat that is switched to not kept. It only hides the choice for other chats. A chat that is not kept stays so until a person switches it back.
- As built here the bot does not see earlier messages of a not kept chat. Each message stands alone.
<!-- /ANCHOR:questions -->

---
