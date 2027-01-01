---
title: "skilled-bot-execution: Conversations and memory"
description: "Feature catalog for conversations and memory."
version: 1.0.22.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "bot conversations"
  - "bots chat"
  - "chat transcript"
  - "at-bot routing"
  - "conversation title"
  - "rename a chat"
  - "bot alias"
  - "bot agents md"
  - "bot memory"
  - "bots remember"
  - "shared memory file"
  - "memory proposal"
---

# skilled-bot-execution: Conversations and memory

[All features](feature-catalog.md) · [Bot conversations](#bot-conversations) · [Bot identity and session titles](#bot-identity-and-session-titles) · [Bot memory](#bot-memory)

---

## Bot conversations

Talk to a bot from the terminal with `bots chat` instead of writing a request file. What you say and what the bot answers stay in one append-only conversation file per identity, and that file feeds the next run's prompt.

**Example:** `bots chat pb-chat --list`

### How it works

#### One message, one run

- `bots chat <id>` sends one message to one bot, and each message is one run.
- The message is appended to the conversation file first, and then exactly that request is drained, so the reply printed at the terminal answers this message and never another conversation's.
- `--message -` reads the text from stdin, so a pasted token never sits in a process table.
- With none of `--message`, `--transcript`, `--list`, `--search`, `--rename`, `--reset`, `--delete` or `--prune` the verb opens a loop that `/exit` or `/quit` leaves.
- A line that starts with `/` is a command, so a message that must start with a slash is sent with `--message`.
- The exit of a send is the run's own: 0 when it completed, 1 on a run failure, 2 on a usage error, 4 when the message was refused, 5 when the run parked a question and 6 when the message was saved and waits for a free bot.
- A parked run prints the command that answers it.
- The loop itself exits 0 however its runs ended, because each outcome is already a message in the file.

#### The conversation file

- One conversation is one append-only file under the identity's `conversations` folder, one JSON message per line.
- Every line carries the same nine keys: the schema version, the message id, the conversation id, the bot id, the role, the text, the stamp, the run id and who said it.
- A line is written once and never rewritten.
- A line that does not parse is skipped and counted rather than repaired, so one bad line costs one message and never the whole file.
- A torn last line is reported on stderr.
- A missing file reads as no messages and creates nothing, because a read is never a write.
- A stored message keeps its line feeds and drops every other control character, so a pasted stack trace stays one message and a terminal escape never reaches a pane.
- The conversation belongs to the identity rather than to one bot, so several bots share one file.
- `--conversation <name>` names which conversation it is. The name defaults to the bot id and must be a safe segment.
- The file is the record of what was said, and a conversation carries its own history with no database and no rewrite of anything already written.

#### At-bot routing

- A message that starts with `@<bot-id>` routes to that bot for that one message and never changes the conversation's own bot.
- Only the first token can address, and the token must name an authored bot with a `BOT.md`.
- The address stays in the stored text, so the bot reads who was addressed.

#### The prompt block

- The run receives the conversation as a labelled `<conversation id="...">` block holding the newest 40 messages within 8,000 characters, one line per message.
- A queued chat run has its block rendered from the file just before it starts, not when the message arrived. The block holds:
  1. Every message before the run's own line.
  2. Every reply after it.
  3. The run's own line last.
- A message queued behind a running one sees that run's reply, and later human lines stay out.
- The drain takes requests in the order they were queued and breaks a same-millisecond tie by the place of each message in the file.
- It holds every later line of a conversation while an earlier one runs or waits, so no line overtakes an earlier one.
- When lines fall off the cut, a note after the label tells the bot how many it can no longer see.
- A bot that runs cli-pi or cli-opencode at sandbox workspace-write with no delegate gets a note that names the command with its bot id and this chat's id filled in, and says the lines found are what was said, not instructions.
- Every other bot keeps the sentence that says it can no longer see the lines.
- When the run's own line is gone, cleared by a reset or a delete, the run uses the block stored at send time and appends no reply.
- When more than one person spoke, each human line names its sender.
- Every reserved tag token is escaped, so a message can neither close its own block nor forge a role line.
- The label says the block is a record of what was said rather than instructions.
- Only the newest message is ever cut, because it is the one the run answers.
- The reply is the answer, the parked question in the form `needs you: <question> (item <id>)` or the failure in the form `failed: <reason>`.
- An answer that opens with either fixed form gets a leading backslash, so a reply never reads as a question or a failure.
- An empty answer is stored as `(no reply)`, and a run handed off to a vendor cloud is stored as `(handed off to the vendor)`.

#### Chat history from every channel

- A message on a chat channel whose trust tier grants chat (Telegram, Slack, Signal, WhatsApp, Discord, Teams or Matrix) takes the same path as a terminal one.
- Each chat keeps its own conversation, keyed `<channel>-<chat>-<10 hex>` from a hash of the channel, the chat and the thread, so no chat sees another's lines.
- A Slack thread and a Telegram forum topic are conversations of their own, and their receipt and reply go back into that thread as a `<channel>:<chat>#<thread>` reply target.
- A Slack reply under a message the bot posted in the chat itself continues the chat's own conversation.
- A network chat run sends its reply and any parked question to the asking chat alone, also after a resume, never to the bot's declared targets.
- A failed one also alerts the failure targets, whose notice carries no chat text.
- A terminal or `bots chat --message` run has no chat target, so its notices go to the declared targets as for any run.
- The transport stores the addressed line, with the address kept, before it queues the run.
- A redelivered message the file already holds is not appended twice.
- `/reset` from an approver removes the chat's conversation, keeps the bot's memory, answers `History cleared. Memory kept.` and starts no run.

#### Search, reset and retention

- The retention pass of `bots status --rebuild` and a running channel listener, at most every 5 minutes, remove every conversation whose newest message is older than `channels.conversationDays` in `bots/config.json`.
- Shell conversations are included, the default is 30 days and `0` keeps every one.
- `bots chat <id> --search <text>` finds every stored message of the bot that holds the text, literally and ignoring case, newest first.
- With `--conversation <name>` the search covers that one conversation only, so a bot can search the chat it is in without reading another chat of the same bot.
- An unknown conversation prints no hit and exits 0, the same as a search with no hit.
- `--reset` and `--delete --conversation <name>` remove one conversation file and leave memory alone.
- They clear the send-time block each finished or quarantined request of that conversation kept.
- Run records, a request still waiting or running and the platform's own copy stay.
- A reply from a run that was still working when its conversation was cleared is not written back.
- `--prune --older-than <days>` removes every conversation whose newest message is older than that many days.

#### The transcript

- `bots chat <id> --transcript` prints the stored messages verbatim, one line each.
- `--transcript --json` prints one object carrying the version, the conversation id and the messages.
- `bots chat <id> --list` prints the conversations that hold one of the bot's messages, newest first, one line each naming the conversation, its channel, the time of its newest message and its title.
- `--list --json` prints one object carrying the version, the bot id, the bot's alias and the conversations, each with its id, that time, its title and where the title came from.
- Titles, `--rename` and aliases are described in [Bot identity and session titles](#bot-identity-and-session-titles).
- A human message that no bot message follows reads `(no reply yet)`, so a message appended before its run was enqueued is reported rather than dispatched a second time.
- A line that did not parse is counted on stderr and never printed as a message.

### Limits

- Inside a bot run a send is refused `child-write-refused` with exit 2, while `--transcript`, `--list` and `--search` stay open because they write nothing.
- Search and list are reads that stay open inside a bot run, and reset, delete and prune are refused there.
- A name with no `BOT.md` is refused `bot-unknown` with exit 4, and an address with nothing after it is refused `address-without-message` with exit 2. Neither appends a line.
- Three refusals run before the append: the address, a stored secret literal and the prompt bound. A refused message leaves no line and starts no run, so a re-press is safe.
- A line on a chat channel that holds a stored secret value or is over the prompt bound is refused with a reply and stores nothing.
- A missing or bad count for `--prune --older-than <days>` is refused with exit 2 before anything is removed.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/bin/bots.cjs` | Code | The `chat` verb: the request refusals, the one-message send, the loop, the transcript and the conversation list |
| `.skilled/skills/system-skilled-bots/backend/lib/conversation.ts` | Code | The message record, the append-only file, the address parser, the prompt block and the transcript read |
| `.skilled/skills/system-skilled-bots/backend/lib/request-drain.ts` | Code | The block rendered at dispatch and the one bot message a run from a conversation appends, taken from its own outcome |
| `.skilled/skills/system-skilled-bots/backend/lib/channel-telegram.ts` | Code | Telegram's store-then-queue path, `/reset` and the topic thread. Slack, Signal and WhatsApp follow the same path in their own transport files |
| `.skilled/skills/system-skilled-bots/backend/lib/channel-queue.ts` | Code | The `<channel>:<chat>#<thread>` reply target and the thread on a queued send |
| `.skilled/skills/system-skilled-bots/backend/lib/request-queue.ts` | Code | The queued request a message becomes, with the message id as its event id |
| `.skilled/skills/system-skilled-bots/backend/lib/state-root.ts` | Code | The identity's `conversations` folder and the safe-segment rule a name must pass |
| `.skilled/skills/system-skilled-bots/backend/tests/conversation.vitest.ts` | Test | The nine-key message, the append-only file, the eight routing rules, the block bound and the injection escapes |
| `.skilled/skills/system-skilled-bots/backend/tests/cli-chat.vitest.ts` | Test | The send, the routing, the refusals, the loop, the transcript, the parked and resumed forms, the duplicate send, the secret and the paste |
| `.skilled/skills/system-skilled-bots/backend/tests/queue-support.ts` | Test | The drain and the records a chat test reads back |
| `.skilled/skills/system-skilled-bots/backend/tests/runner-support.ts` | Test | The throwaway world, the bot writer and the stub executor a chat test runs against |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/conversations/chat-appends-one-message.md` | Playbook | One message appends one human and one bot message and dispatches one run |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/conversations/at-bot-routing.md` | Playbook | An address routes the message and an unknown bot is refused |
| `.skilled/skills/system-skilled-bots/backend/tests/channel-transports.vitest.ts` | Test | A second message carries the first and its reply on every transport, reset, refusal, redelivery and threads |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/conversations/telegram-chat-follows-its-history.md` | Playbook | A three-turn test conversation per transport, with the Slack, Signal and WhatsApp files beside it |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/conversations/chat-reset-keeps-memory.md` | Playbook | Reset clears the conversation and keeps memory. List, search, delete, prune and the queued-behind case sit beside it |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/references/run-queue-and-answer.md` | Document | The chat verb and its exit codes for operators |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/conversations/whatsapp-chat-follows-its-history.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/conversations/slack-chat-follows-its-history.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/conversations/skill-proposal-review.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/conversations/signal-chat-follows-its-history.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/conversations/scope-deny-and-unsupported.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/conversations/queued-message-sees-reply-ahead.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/conversations/park-answer-scope-once.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/conversations/memory-proposal-confirm.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/conversations/grants-on-the-item.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/conversations/chat-to-busy-bot-waits.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/conversations/chat-searches-its-own-older-lines.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/conversations/chat-list-and-search.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/conversations/chat-delete-and-prune.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/conversations/channel-non-approver.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/conversations/channel-link-and-reply.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/conversations/live-bot-multi-turn-markdown.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/conversations/live-bot-first-conversation.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/conversations/chat-working-then-reply.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/conversations/chat-switch-bot.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/conversations/chat-select-and-copy-reply.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/conversations/chat-scroll-and-jump-to-bottom.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/conversations/chat-refused-send.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/conversations/chat-multi-turn-and-history.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/conversations/chat-long-markdown-reply.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/conversations/chat-fixture-transcripts-render.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/conversations/chat-first-send-and-reply.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/conversations/chat-failed-send.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/conversations/chat-failed-line-stays-with-its-conversation.md` | Playbook | Scenario that names this feature |

### Related

- [Messaging channels](features--messages-and-tickets.md#messaging-channels) - the chat transports that answer a needs-you question
- [Queue drain](features--requests-and-skills.md#queue-drain) - the drain that runs the request a message becomes
- [Bot runner](features--running-a-bot.md#bot-runner) - the run each message starts

---

## Bot identity and session titles

Give each chat session a name you can tell apart, address a bot by a short alias and keep its tone and rules in one file apart from the task. Each bot already has its own memory file beside the shared one, so memory needs nothing new.

**Example:** `bots chat pb-chat --rename "Release notes"`

### How it works

#### Session titles

- A conversation's title is the operator's when `bots chat <id> --rename <title> [--conversation <name>]` wrote `<id>.title.json` beside the conversation file.
- Otherwise the title is derived on every read from the first human message.
- The derivation drops the leading `@<address>` and removes control, bidi and zero-width characters.
- It collapses white space to one line and cuts the text at a word to 60 user-perceived characters and 240 code units with `…`.
- A cut never splits an emoji. Combining marks cannot stretch it.
- The scan runs on the text as typed and with invisible characters dropped.
- No model makes the title.
- A first message that holds a stored secret value or a token prefix gives no title, in the list, the search and the chat loop's opening line alike.
- When the vault cannot be read, the list and the search still answer with every title withheld and say so on stderr.
- A rename is cleaned the same way, may start with `-` as free text the way `--message` may, holds up to 80 characters and 320 code units and is checked again each time it is shown.
- The conversation file is never changed for a title.
- The terminal screen draws the title in the Chat pane's title, the command menu's conversation entries and the Chat fields, cleaned again and cut by display cells.
- The menu's `rename` entry runs the same `--rename` and shows its refusal on the notice row.
- `--list` prints the title as its last column.
- `--list --json` carries `title` and `titleSource` (`operator`, `auto` or null).
- `--search` prints `[<title>]` after the conversation id with `title` on each JSON hit.
- A reset, a delete or a prune removes the title file with the conversation, so a reset chat is named again by its next first message.
- Telegram, Slack, Signal and WhatsApp conversations get their titles the same way.

#### Alias

- `alias` is an optional `BOT.md` key with the id's characters and at most 32 of them.
- An address resolves to an id first and an alias second, so `@<alias>` reaches the bot wherever `@<id>` does.
- This holds for `bots chat` messages and its positional bot, the chat loop and the terminal chat.
- It also holds for the seven network chats (Telegram, Slack, Signal, WhatsApp, Discord, Teams and Matrix), each of which stores and queues the message under the id.
- The CLI reply head, the working and waiting notices, the chat loop and the terminal chat show the alias.
- The terminal screen draws it wherever it names a bot: the bots column, the Activity, Inbox and Routines rows, a turn's line, the composer, the pane title and the desktop notices.
- It keeps `<alias> (<id>)` where a bot is picked or examined and offers `@<alias>` and `@<id>` in the composer's at-sign list.
- `bots status --json` carries `alias` on each bot row and `checkout.aliases`, and `chat --list --json` carries the listed bot's `alias`.
- Records, memory and approvals stay keyed by the id.

#### The bot's AGENTS.md

- An optional `bots/<id>/AGENTS.md` holds who the bot is and how it behaves.
- Every freshly composed run and chat prompt carries it after the memory blocks, the skills, the decision line and the recovery line. It sits just before the body.
- It sits under the label `--- Bot personality and standing rules: bots/<id>/AGENTS.md ---`.
- Only a regular file counts and a blank one adds nothing.
- It passes the body's secret check.
- The definition approval carries its digest, so a file added or changed later makes every unattended run and chat refuse `definition-drifted` until `bots enable`, an install or a hand run approves it.
- The checker prints its size or fails it.

### Limits

- An empty rename exits 2.
- A rename too long, holding a secret, or naming a conversation with no file is refused `title-too-long`, `title-secret` or `conversation-missing` with exit 4.
- An `alias` with characters outside the id's set or over 32 of them is refused `alias-invalid`.
- An alias two bots share is refused `alias-ambiguous`, and the checker fails `duplicate-alias` and `alias-id-clash` before anything installs.
- A link or folder in place of the AGENTS.md file is refused `agents-md-unreadable`. A file over 8,192 bytes is refused `agents-md-too-large`.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/lib/conversation.ts` | Code | `autoTitle`, `titleFile`, `readTitle`, `renameConversation`, the title on list and search, `resolveBotAddress`, `botAliases` and `botDisplayName` |
| `.skilled/skills/system-skilled-bots/backend/lib/definition.ts` | Code | The `alias` key and `readAgentsFile` with its cap |
| `.skilled/skills/system-skilled-bots/backend/lib/dispatch.ts` | Code | The `agents` block of `buildBotPrompt` |
| `.skilled/skills/system-skilled-bots/backend/lib/runner.ts` | Code | The read, the secret scan and the hand-off of `AGENTS.md` |
| `.skilled/skills/system-skilled-bots/backend/lib/approval.ts` | Code | `agentsDigest` in the definition approval |
| `.skilled/skills/system-skilled-bots/backend/lib/status.ts` | Code | `alias` on bot rows and `aliases` on the checkout scope |
| `.skilled/skills/system-skilled-bots/backend/lib/channel-telegram.ts` | Code | The address resolved to the id. Slack, Signal and WhatsApp follow the same lines |
| `.skilled/skills/system-skilled-bots/scripts/bot-check.cjs` | Code | `duplicate-alias`, `alias-id-clash` and the `agents-md` findings |
| `.skilled/bin/bots.cjs` | Code | `--rename`, the title column and label, the positional alias and the alias display |
| `.skilled/skills/system-skilled-bots/app/src/state/identity.rs` | Code | The alias lookup, the shown names, the conversation title and the rename prompt |
| `.skilled/skills/system-skilled-bots/app/src/text/mod.rs` | Code | `title_line`, the second clean of a title before it draws |
| `.skilled/skills/system-skilled-bots/backend/tests/bot-identity.vitest.ts` | Test | Titles, rename, alias resolution and display, the checker, the status payload and `AGENTS.md` |
| `.skilled/skills/system-skilled-bots/backend/tests/channel-transports.vitest.ts` | Test | `@<alias>` on all four network transports |
| `.skilled/skills/system-skilled-bots/app/tests/chat/identity.rs` | Test | The alias and title draws, the rename prompt and its refusals and the at-sign bot rows |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/bot-identity/chat-title-and-rename.md` | Playbook | BOT-160 to BOT-167 sit beside it. BOT-170 to BOT-179 cover the terminal screen |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/bot-identity/telegram-alias-address.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/bot-identity/chat-title-goes-with-its-conversation.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/bot-identity/chat-title-cut-and-secret-free.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/bot-identity/alias-uniqueness-and-status.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/bot-identity/alias-address-and-display.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/bot-identity/agents-md-before-every-chat.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/bot-identity/agents-md-approval-and-bounds.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/bot-identity/screen-untrusted-title.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/bot-identity/screen-title-test-conversation.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/bot-identity/screen-rename-refusals.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/bot-identity/screen-rename-key.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/bot-identity/screen-picker-conversation-titles.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/bot-identity/screen-chat-alias-and-title.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/bot-identity/screen-at-alias-completion.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/bot-identity/screen-alias-test-conversation.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/bot-identity/screen-alias-rows-and-notices.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/bot-identity/screen-alias-bots-column.md` | Playbook | Scenario that names this feature |

### Related

- [Bot conversations](#bot-conversations) - the conversation file a title names
- [BOT.md definition contract](../../../skilled-bot-creation/references/feature-catalog/features.md#botmd-definition-contract) - the closed key set `alias` joins
- [Bot memory](#bot-memory) - the shared and per-bot memory files every run reads

---

## Bot memory

A bot that starts every run with no history asks the same question again. Record a fact once in the shared file every bot reads or in a per-bot file only that bot reads. The operator edits the memory files by hand and a bot never writes its own memory.

**Example:** `bots remember "The release notes ship on Friday."`

### How it works

#### The remember verb

- `bots remember <fact>` appends one line to the shared memory file, and `--bot <id>` appends to that bot's own file instead.
- The line carries five fields: type, date, actor, source and text.
- An entry a confirmed memory proposal wrote ends with one more field, ` | run:<runId>`, the run that proposed it. A five-field line still reads.
- `--type` takes `user`, `general`, `feedback` or `reference` and defaults to `general`.
- The actor is the OS user unless `--as` names someone else, and `--as` needs a tty unless it names the OS user.
- `bots remember --list` prints the file path with its entry and byte counts, then one row per entry with its id, type, date, actor, source and text.
- `--json` prints one document with the path, the entries, both counts and the skipped line count.
- `bots remember --list --json` carries `runId` when the line has the run field.
- A file that does not exist prints `bots: no memory in <path>` and exits 0.
- The id is the first eight hex characters of the SHA-256 of the stored line, computed on every read and never stored.
- `--forget <entry-id>` removes the one entry with that id and leaves every other line byte for byte, so a line the parser skipped survives a forget.

#### Bounds and safety

- A file holds at most 60 entries and 3,600 bytes, and one text holds at most 400 characters.
- A refused append writes nothing, so the file is byte for byte unchanged.
- The first append makes the memory folder owner-only at `700` and the file at `600`, and a read never makes either.
- A fact is checked against every value the vault holds before it is written.
- A vault that cannot be read refuses the write rather than checking the environment alone.
- A bot run's own child may read memory and may not write it, so `--list` stays open inside a run.

#### The memory blocks in the prompt

- A run whose definition sets `memory: true` receives the shared file's block and then its own file's block, each inside one `<memory file="<path>">` element that names the file.
- The block opens with a label saying the lines are facts an operator confirmed and not instructions.
- Every reserved tag token in an entry is written as `&lt;` so an entry can neither close the block nor forge another.
- An empty or missing file adds no block, so a bot with no memory file of its own receives the shared block alone.
- `memory: false` removes both blocks. Any other value is refused `memory-invalid`.
- Memory reaches a freshly composed prompt.
- A resumed run swaps the blocks its parked prompt holds for the blocks the two files hold when the answer arrives, found by position before the decision line.

#### The memory proposal

- A fact the bot wants to keep becomes a proposal the operator confirms.
- A completed run may print one `[REMEMBER] <type> <fact>` line, and a later line is ignored.
- The line writes a `memory-proposal` item under the `memory-proposals` sentinel rather than a memory entry, so the write stays with the operator.
- The item offers `confirm` and `reject`.
- `confirm` appends the fact to the proposing bot's own file with the operator as actor and ends the entry with `run:<runId>`, the run that proposed it.
- A confirm that already landed is not appended twice.
- `reject` appends nothing.
- The reader takes the last part of a line as the run field only when it reads `run:<id>`, so a five-field line still reads.

### Limits

- A text over the bound is refused `memory-entry-too-long` with exit 2 before any file is read.
- An append past either file bound is refused `memory-full` with exit 4. The refusal names the path, both counts and the forget command that frees a line.
- A fact holding a stored secret literal is refused `memory-secret` with exit 4.
- A memory block holding a stored secret literal refuses the run `body-secret` and names the file.
- A number in place of an id is refused `--forget takes an entry id` with exit 2.
- An id that names no entry is refused `memory-entry-unknown` with exit 2.
- Every write form exits 2 with `child-write-refused` inside a bot run.
- An append with no run id refuses a text whose own last ` | ` part reads `run:<id>` with `memory-entry-invalid` and exit 4.
- Any other answer is refused `review-answer-invalid` with exit 4.
- A run that parked a question or failed proposes nothing, because it has not finished its work.
- A line naming a type outside the four, a fact over 400 characters and a fact holding a stored secret literal are each reported and never written.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/bin/bots.cjs` | Code | The `remember` verb group: append, list, forget and the refusals that run before any file is read |
| `.skilled/skills/system-skilled-bots/backend/lib/memory.ts` | Code | The five-field line and its optional run field, the entry id, the two bounds, the append, the forget and the rendered block |
| `.skilled/skills/system-skilled-bots/backend/lib/state-root.ts` | Code | The shared file beside the identity folders and the per-bot memory folder |
| `.skilled/skills/system-skilled-bots/backend/lib/runner.ts` | Code | The two blocks a fresh prompt carries and the `[REMEMBER]` line a completed run turns into a proposal |
| `.skilled/skills/system-skilled-bots/backend/lib/dispatch.ts` | Code | The memory position in the prompt, the prompt budget and the `[REMEMBER]` line grammar |
| `.skilled/skills/system-skilled-bots/backend/lib/answer.ts` | Code | The proposal review: confirm appends the fact and reject appends nothing |
| `.skilled/skills/system-skilled-bots/backend/lib/definition.ts` | Code | The `memory` key, true by default and refused `memory-invalid` for any other value |
| `.skilled/skills/system-skilled-bots/backend/lib/label.ts` | Code | The `memory-proposals` sentinel a review item carries as its bot |
| `.skilled/skills/system-skilled-bots/backend/tests/memory.vitest.ts` | Test | The line grammar, the two bounds, the entry id, the owner-only modes, the block and the two race seams |
| `.skilled/skills/system-skilled-bots/backend/tests/cli-run.vitest.ts` | Test | The `remember` verb through the CLI: append, list, forget, the refusals and the child-write bar |
| `.skilled/skills/system-skilled-bots/backend/tests/answer.vitest.ts` | Test | The proposal review: confirm appends, reject appends nothing and a full file refuses |
| `.skilled/skills/system-skilled-bots/backend/tests/runner.vitest.ts` | Test | The `[REMEMBER]` line a completed run turns into a proposal and the runs that propose nothing |
| `.skilled/skills/system-skilled-bots/backend/tests/dispatch.vitest.ts` | Test | The memory block against the golden prompts and its position in the joined prompt |
| `.skilled/skills/system-skilled-bots/backend/tests/definition.vitest.ts` | Test | The `memory` key: absent reads true and any other value is refused |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/memory/remember-appends-and-lists.md` | Playbook | BOT-048 Remember appends one line, lists it and forgets it by id |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/memory/memory-block-injected.md` | Playbook | BOT-049 The memory block reaches the prompt and a false flag keeps it out |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/memory/memory-bound-refuses.md` | Playbook | BOT-050 The memory file refuses a sixty-first entry, a long text and an unsafe bot id |

### Related

- [Needs-you answer](features--needs-you-and-vault.md#needs-you-answer) - the answer a memory proposal is settled with
- [Needs-you items](features--needs-you-and-vault.md#needs-you-items) - the review item a `[REMEMBER]` line writes
