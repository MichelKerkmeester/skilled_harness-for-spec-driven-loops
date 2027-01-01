---
title: "skilled-bot-execution: CONVERSATIONS AND MEMORY"
description: "Feature catalog for CONVERSATIONS and MEMORY."
version: 1.0.19.0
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

# skilled-bot-execution: CONVERSATIONS AND MEMORY

**CONVERSATIONS**

These drive `bots chat` in the CLI: one message and its transcript, the at-bot address, the parked answer and its scope, the grants on the item, the two proposals, the two channel paths, a fixture conversation sent to a busy bot, a three-turn fixture conversation on each of Telegram, Slack, Signal and WhatsApp through the transport's local stand-in, the reset that keeps memory, the list and search, the delete and prune, and a message queued behind a running one. The conversations held in the terminal screen stand at the hub root.

## Bot conversations

**Bot conversations (bots chat)**

Sends each chat message to one bot as one run, keeps the exchange in one append-only conversation file per identity and prints the stored transcript back.

A person talks to a bot from a terminal instead of writing a request file, and the file that results is the record of what was said. The same file feeds the next run's prompt, so a conversation carries its own history with no database and with no rewrite of anything already written.

### How It Works

#### One Message, One Run

`bots chat <id>` sends one message to one bot, and each message is one run. The message is appended to the conversation file first and then exactly that request is drained, so the reply printed at the terminal answers this message and never another conversation's. `--message -` reads the text from stdin, so a pasted token never sits in a process table. With none of `--message`, `--transcript`, `--list`, `--search`, `--rename`, `--reset`, `--delete` or `--prune` the verb opens a loop that `/exit` or `/quit` leaves, and a line that starts with `/` is a command, so a message that must start with a slash is sent with `--message`.

The exit of a send is the run's own: 0 when it completed, 1 on a run failure, 2 on a usage error, 4 when the message was refused, 5 when the run parked a question and 6 when the message was saved and waits for a free bot. A parked run prints the command that answers it, and the loop itself exits 0 however its runs ended, because each outcome is already a message in the file. Inside a bot run a send is refused `child-write-refused` with exit 2, while `--transcript`, `--list` and `--search` stay open because they write nothing.

#### The Conversation File

One conversation is one append-only file under the identity's `conversations` folder, one JSON message per line. Every line carries the same nine keys: the schema version, the message id, the conversation id, the bot id, the role, the text, the stamp, the run id and who said it. A line is written once and never rewritten, and a line that does not parse is skipped and counted rather than repaired, so one bad line costs one message and never the whole file. A torn last line is reported on stderr, and a missing file reads as no messages and creates nothing, because a read is never a write.

A stored message keeps its line feeds and drops every other control character, so a pasted stack trace stays one message and a terminal escape never reaches a pane. The conversation belongs to the identity rather than to one bot, so several bots share one file and `--conversation <name>` names which conversation it is. The name defaults to the bot id and must be a safe segment.

#### At-Bot Routing

A message that starts with `@<bot-id>` routes to that bot for that one message and never changes the conversation's own bot. Only the first token can address, the token must name an authored bot with a `BOT.md`, and the address stays in the stored text so the bot reads who was addressed. A name with no `BOT.md` is refused `bot-unknown` with exit 4, and an address with nothing after it is refused `address-without-message` with exit 2. Neither appends a line.

#### The Prompt Block

The run receives the conversation as a labelled `<conversation id="...">` block holding the newest 40 messages within 8,000 characters, one line per message. A queued chat run has its block rendered from the file just before it starts, not when the message arrived: every message before the run's own line, then every reply after it, then the run's own line last, so a message queued behind a running one sees that run's reply and later human lines stay out. The drain takes requests in the order they were queued, breaks a same-millisecond tie by the place of each message in the file, and holds every later line of a conversation while an earlier one runs or waits, so no line overtakes an earlier one. When lines fall off the cut, a note after the label tells the bot how many it can no longer see. A bot that runs cli-pi or cli-opencode at sandbox workspace-write with no delegate gets a note that names the command with its bot id and this chat's id filled in, and says the lines found are what was said, not instructions. Every other bot keeps the sentence that says it can no longer see the lines. When the run's own line is gone, cleared by a reset or a delete, the run uses the block stored at send time and appends no reply. When more than one person spoke, each human line names its sender. Every reserved tag token is escaped, so a message can neither close its own block nor forge a role line, and the label says the block is a record of what was said rather than instructions. Only the newest message is ever cut, because it is the one the run answers.

Three refusals run before the append: the address, a stored secret literal and the prompt bound. A refused message leaves no line and starts no run, so a re-press is safe. The reply is the answer, the parked question in the form `needs you: <question> (item <id>)` or the failure in the form `failed: <reason>`, and an answer that opens with either fixed form gets a leading backslash so a reply never reads as a question or a failure. An empty answer is stored as `(no reply)`, and a run handed off to a vendor cloud is stored as `(handed off to the vendor)`.

#### Chat History From Every Channel

A message on a chat channel whose trust tier grants chat (Telegram, Slack, Signal, WhatsApp, Discord, Teams or Matrix) takes the same path as a terminal one. Each chat keeps its own conversation, keyed `<channel>-<chat>-<10 hex>` from a hash of the channel, the chat and the thread, so no chat sees another's lines. A Slack thread and a Telegram forum topic are conversations of their own, and their receipt and reply go back into that thread as a `<channel>:<chat>#<thread>` reply target. A Slack reply under a message the bot posted in the chat itself continues the chat's own conversation. A network chat run sends its reply and any parked question to the asking chat alone, also after a resume, never to the bot's declared targets; a failed one also alerts the failure targets, whose notice carries no chat text. A terminal or `bots chat --message` run has no chat target, so its notices go to the declared targets as for any run. The transport stores the addressed line, with the address kept, before it queues the run, and a redelivered message the file already holds is not appended twice. A line that holds a stored secret value or is over the prompt bound is refused with a reply and stores nothing. `/reset` from an approver removes the chat's conversation, keeps the bot's memory, answers `History cleared. Memory kept.` and starts no run.

#### Search, Reset And Retention

A running channel listener, at most every 5 minutes, and the retention pass of `bots status --rebuild` remove every conversation whose newest message is older than `channels.conversationDays` in `bots/config.json`, shell conversations included, 30 days by default, and `0` keeps every one. `bots chat <id> --search <text>` finds every stored message of the bot that holds the text, literally and ignoring case, newest first. With `--conversation <name>` the search covers that one conversation only, so a bot can search the chat it is in without reading another chat of the same bot. An unknown conversation prints no hit and exits 0, the same as a search with no hit. `--reset` and `--delete --conversation <name>` remove one conversation file and leave memory alone, and they clear the send-time block each finished or quarantined request of that conversation kept. Run records, a request still waiting or running, and the platform's own copy stay. A reply from a run that was still working when its conversation was cleared is not written back. `--prune --older-than <days>` removes every conversation whose newest message is older than that many days, and a missing or bad count is refused with exit 2 before anything is removed. Search and list are reads that stay open inside a bot run, and reset, delete and prune are refused there.

#### The Transcript

`bots chat <id> --transcript` prints the stored messages verbatim, one line each, and `--transcript --json` prints one object carrying the version, the conversation id and the messages. `bots chat <id> --list` prints the conversations that hold one of the bot's messages, newest first, one line each naming the conversation, its channel, the time of its newest message and its title, and `--list --json` prints one object carrying the version, the bot id, the bot's alias and the conversations, each with its id, that time, its title and where the title came from. Titles, `--rename` and aliases are described in [Bot identity and session titles](#bot-identity-and-session-titles). A human message that no bot message follows reads `(no reply yet)`, so a message appended before its run was enqueued is reported rather than dispatched a second time. A line that did not parse is counted on stderr and never printed as a message.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/bin/bots.cjs` | Handler | The `chat` verb: the request refusals, the one-message send, the loop, the transcript and the conversation list |
| `.skilled/skills/system-skilled-bots/backend/lib/conversation.ts` | Shared | The message record, the append-only file, the address parser, the prompt block and the transcript read |
| `.skilled/skills/system-skilled-bots/backend/lib/request-drain.ts` | Shared | The block rendered at dispatch and the one bot message a run from a conversation appends, taken from its own outcome |
| `.skilled/skills/system-skilled-bots/backend/lib/channel-telegram.ts` | Transport | Telegram's store-then-queue path, `/reset` and the topic thread; Slack, Signal and WhatsApp follow the same path in their own transport files |
| `.skilled/skills/system-skilled-bots/backend/lib/channel-queue.ts` | Shared | The `<channel>:<chat>#<thread>` reply target and the thread on a queued send |
| `.skilled/skills/system-skilled-bots/backend/lib/request-queue.ts` | Shared | The queued request a message becomes, with the message id as its event id |
| `.skilled/skills/system-skilled-bots/backend/lib/state-root.ts` | Shared | The identity's `conversations` folder and the safe-segment rule a name must pass |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/tests/conversation.vitest.ts` | Vitest | The nine-key message, the append-only file, the eight routing rules, the block bound and the injection escapes |
| `.skilled/skills/system-skilled-bots/backend/tests/cli-chat.vitest.ts` | Vitest | The send, the routing, the refusals, the loop, the transcript, the parked and resumed forms, the duplicate send, the secret and the paste |
| `.skilled/skills/system-skilled-bots/backend/tests/queue-support.ts` | Test harness | The drain and the records a chat test reads back |
| `.skilled/skills/system-skilled-bots/backend/tests/runner-support.ts` | Test harness | The throwaway world, the bot writer and the stub executor a chat test runs against |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/conversations/chat-appends-one-message.md` | Manual playbook | One message appends one human and one bot message and dispatches one run |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/conversations/at-bot-routing.md` | Manual playbook | An address routes the message and an unknown bot is refused |
| `.skilled/skills/system-skilled-bots/backend/tests/channel-transports.vitest.ts` | Vitest | A second message carries the first and its reply on every transport, reset, refusal, redelivery and threads |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/conversations/telegram-chat-follows-its-history.md` | Manual playbook | A three-turn test conversation per transport, with the Slack, Signal and WhatsApp files beside it |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/conversations/chat-reset-keeps-memory.md` | Manual playbook | Reset clears the conversation and keeps memory; list, search, delete, prune and the queued-behind case sit beside it |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/references/run-queue-and-answer.md` | Reference | The chat verb and its exit codes for operators |

### Related

- [Messaging channels](features--messages-and-tickets.md#messaging-channels) - the chat transports that answer a needs-you question
- [Queue drain](features--requests-and-skills.md#queue-drain) - the drain that runs the request a message becomes
- [Bot runner](features--running-a-bot.md#bot-runner) - the run each message starts

## Bot identity and session titles

Names each chat conversation by its first message with an operator rename, gives a bot an optional unique alias it is shown and addressed by, and reads an optional per-bot AGENTS.md before the body of every run and chat.

Names each chat conversation by its first message with an operator rename, gives a bot an optional unique alias it is shown and addressed by, and reads an optional per-bot `AGENTS.md` before the body of every run and chat.

An operator with several sessions needs to tell them apart, a bot needs a name people use, and its tone and rules belong in one file apart from the task. Each bot already has its own memory file beside the shared one, so memory needs nothing new.

### How It Works

#### Session Titles

A conversation's title is the operator's when `bots chat <id> --rename <title> [--conversation <name>]` wrote `<id>.title.json` beside the conversation file, and otherwise it is derived on every read from the first human message: the leading `@<address>` dropped, control, bidi and zero-width characters removed, white space collapsed to one line and the text cut at a word to 60 user-perceived characters and 240 code units with `…`, so a cut never splits an emoji and combining marks cannot stretch it. The scan runs on the text as typed and with invisible characters dropped. No model makes it, and a first message that holds a stored secret value or a token prefix gives no title, in the list, the search and the chat loop's opening line alike. When the vault cannot be read, the list and the search still answer with every title withheld and say so on stderr. A rename is cleaned the same way, may start with `-` as free text the way `--message` may, and holds up to 80 characters and 320 code units, and is checked again each time it is shown; an empty one exits 2, and one too long, holding a secret, or naming a conversation with no file is refused `title-too-long`, `title-secret` or `conversation-missing` with exit 4. The conversation file is never changed for a title. The terminal screen draws the title in the Chat pane's title, the command menu's conversation entries and the Chat fields, cleaned again and cut by display cells, and the menu's `rename` entry runs the same `--rename`, showing its refusal on the notice row. `--list` prints the title as its last column, `--list --json` carries `title` and `titleSource` (`operator`, `auto` or null), and `--search` prints `[<title>]` after the conversation id with `title` on each JSON hit. A reset, a delete or a prune removes the title file with the conversation, so a reset chat is named again by its next first message. Telegram, Slack, Signal and WhatsApp conversations get their titles the same way.

#### Alias

`alias` is an optional `BOT.md` key with the id's characters and at most 32 of them, refused `alias-invalid` otherwise. An address resolves to an id first and an alias second, so `@<alias>` reaches the bot wherever `@<id>` does: `bots chat` messages and its positional bot, the chat loop, the terminal chat and the seven network chats (Telegram, Slack, Signal, WhatsApp, Discord, Teams and Matrix), each of which stores and queues the message under the id. An alias two bots share is refused `alias-ambiguous`, and the checker fails `duplicate-alias` and `alias-id-clash` before anything installs. The CLI reply head, the working and waiting notices, the chat loop and the terminal chat show the alias. The terminal screen draws it wherever it names a bot, the bots column, the Activity, Inbox and Routines rows, a turn's line, the composer, the pane title and the desktop notices, keeps `<alias> (<id>)` where a bot is picked or examined, and offers `@<alias>` and `@<id>` in the composer's at-sign list. `bots status --json` carries `alias` on each bot row and `checkout.aliases`, and `chat --list --json` carries the listed bot's `alias`. Records, memory and approvals stay keyed by the id.

#### The Bot's AGENTS.md

An optional `bots/<id>/AGENTS.md` holds who the bot is and how it behaves. Every freshly composed run and chat prompt carries it after the memory blocks, the skills, the decision line and the recovery line, and just before the body, under `--- Bot personality and standing rules: bots/<id>/AGENTS.md ---`. Only a regular file counts, a blank one adds nothing, a link or folder is refused `agents-md-unreadable` and a file over 8,192 bytes `agents-md-too-large`. It passes the body's secret check. The definition approval carries its digest, so a file added or changed later makes every unattended run and chat refuse `definition-drifted` until `bots enable`, an install or a hand run approves it. The checker prints its size or fails it.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/lib/conversation.ts` | Shared | `autoTitle`, `titleFile`, `readTitle`, `renameConversation`, the title on list and search, `resolveBotAddress`, `botAliases` and `botDisplayName` |
| `.skilled/skills/system-skilled-bots/backend/lib/definition.ts` | Shared | The `alias` key and `readAgentsFile` with its cap |
| `.skilled/skills/system-skilled-bots/backend/lib/dispatch.ts` | Shared | The `agents` block of `buildBotPrompt` |
| `.skilled/skills/system-skilled-bots/backend/lib/runner.ts` | Shared | The read, the secret scan and the hand-off of `AGENTS.md` |
| `.skilled/skills/system-skilled-bots/backend/lib/approval.ts` | Shared | `agentsDigest` in the definition approval |
| `.skilled/skills/system-skilled-bots/backend/lib/status.ts` | Shared | `alias` on bot rows and `aliases` on the checkout scope |
| `.skilled/skills/system-skilled-bots/backend/lib/channel-telegram.ts` | Transport | The address resolved to the id; Slack, Signal and WhatsApp follow the same lines |
| `.skilled/skills/system-skilled-bots/scripts/bot-check.cjs` | Checker | `duplicate-alias`, `alias-id-clash` and the `agents-md` findings |
| `.skilled/bin/bots.cjs` | Handler | `--rename`, the title column and label, the positional alias and the alias display |
| `.skilled/skills/system-skilled-bots/app/src/state/identity.rs` | Terminal screen | The alias lookup, the shown names, the conversation title and the rename prompt |
| `.skilled/skills/system-skilled-bots/app/src/text/mod.rs` | Terminal screen | `title_line`, the second clean of a title before it draws |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/tests/bot-identity.vitest.ts` | Vitest | Titles, rename, alias resolution and display, the checker, the status payload and `AGENTS.md` |
| `.skilled/skills/system-skilled-bots/backend/tests/channel-transports.vitest.ts` | Vitest | `@<alias>` on all four network transports |
| `.skilled/skills/system-skilled-bots/app/tests/chat/identity.rs` | Integration | The alias and title draws, the rename prompt and its refusals, and the at-sign bot rows |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/bot-identity/chat-title-and-rename.md` | Manual playbook | BOT-160 to BOT-167 sit beside it, and BOT-170 to BOT-179 cover the terminal screen |

### Related

- [Bot conversations](#bot-conversations) - the conversation file a title names
- [BOT.md definition contract](../../../skilled-bot-creation/references/feature-catalog/features.md#botmd-definition-contract) - the closed key set `alias` joins
- [Bot memory](#bot-memory) - the shared and per-bot memory files every run reads

## Bot memory

Lets an operator record a fact once and have every bot read it, from a shared file and a per-bot file, with a bounded entry line and a proposal review that keeps the write with the operator.

A bot that starts every run with no history asks the same question again. The memory files give it the facts an operator confirmed, one line each, so the operator can read and edit the file by hand. A fact the bot wants to keep becomes a proposal the operator confirms, so a bot never writes its own memory.

### How It Works

`bots remember <fact>` appends one line to the shared memory file, and `--bot <id>` appends to that bot's own file instead. The line carries five fields: type, date, actor, source and text. An entry a confirmed memory proposal wrote ends with one more field, ` | run:<runId>`, the run that proposed it, and a five-field line still reads. `--type` takes `user`, `general`, `feedback` or `reference` and defaults to `general`. The actor is the OS user unless `--as` names someone else, and `--as` needs a tty unless it names the OS user. `bots remember --list` prints the file path with its entry and byte counts, then one row per entry with its id, type, date, actor, source and text, and `--json` prints one document with the path, the entries, both counts and the skipped line count. A file that does not exist prints `bots: no memory in <path>` and exits 0. The id is the first eight hex characters of the SHA-256 of the stored line, computed on every read and never stored. `--forget <entry-id>` removes the one entry with that id and leaves every other line byte for byte, so a line the parser skipped survives a forget. A number in place of an id is refused `--forget takes an entry id` with exit 2, and an id that names no entry is refused `memory-entry-unknown` with exit 2.

A file holds at most 60 entries and 3,600 bytes, and one text holds at most 400 characters. A text over the bound is refused `memory-entry-too-long` with exit 2 before any file is read. An append past either file bound is refused `memory-full` with exit 4, names the path and both counts, and names the forget command that frees a line. A refused append writes nothing, so the file is byte for byte unchanged. The first append makes the memory folder owner-only at `700` and the file at `600`, and a read never makes either. A fact is checked against every value the vault holds before it is written, and a fact holding a stored secret literal is refused `memory-secret` with exit 4. A vault that cannot be read refuses the write rather than checking the environment alone. A bot run's own child may read memory and may not write it, so `--list` stays open inside a run and every write form exits 2 with `child-write-refused`.

A run whose definition sets `memory: true` receives the shared file's block and then its own file's block, each inside one `<memory file="<path>">` element that names the file. The block opens with a label saying the lines are facts an operator confirmed and not instructions, and every reserved tag token in an entry is written as `&lt;` so an entry can neither close the block nor forge another. An empty or missing file adds no block, so a bot with no memory file of its own receives the shared block alone. `memory: false` removes both blocks and any other value is refused `memory-invalid`. Memory reaches a freshly composed prompt, and a resumed run swaps the blocks its parked prompt holds for the blocks the two files hold when the answer arrives, found by position before the decision line, and a memory block holding a stored secret literal refuses the run `body-secret` and names the file. A completed run may print one `[REMEMBER] <type> <fact>` line, and a later line is ignored. The line writes a `memory-proposal` item under the `memory-proposals` sentinel rather than a memory entry, so the write stays with the operator. The item offers `confirm` and `reject`. `confirm` appends the fact to the proposing bot's own file with the operator as actor and ends the entry with `run:<runId>`, the run that proposed it, and a confirm that already landed is not appended twice. `reject` appends nothing. The reader takes the last part of a line as the run field only when it reads `run:<id>`, so a five-field line still reads, and an append with no run id refuses a text whose own last ` | ` part reads `run:<id>` with `memory-entry-invalid` and exit 4. Any other answer is refused `review-answer-invalid` with exit 4. A run that parked a question or failed proposes nothing, because it has not finished its work, and a line naming a type outside the four, a fact over 400 characters and a fact holding a stored secret literal are each reported and never written.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/bin/bots.cjs` | Script | The `remember` verb group: append, list, forget and the refusals that run before any file is read |
| `.skilled/skills/system-skilled-bots/backend/lib/memory.ts` | Shared | The five-field line and its optional run field, the entry id, the two bounds, the append, the forget and the rendered block |
| `.skilled/skills/system-skilled-bots/backend/lib/state-root.ts` | Shared | The shared file beside the identity folders and the per-bot memory folder |
| `.skilled/skills/system-skilled-bots/backend/lib/runner.ts` | Shared | The two blocks a fresh prompt carries and the `[REMEMBER]` line a completed run turns into a proposal |
| `.skilled/skills/system-skilled-bots/backend/lib/dispatch.ts` | Shared | The memory position in the prompt, the prompt budget and the `[REMEMBER]` line grammar |
| `.skilled/skills/system-skilled-bots/backend/lib/answer.ts` | Shared | The proposal review: confirm appends the fact and reject appends nothing |
| `.skilled/skills/system-skilled-bots/backend/lib/definition.ts` | Shared | The `memory` key, true by default and refused `memory-invalid` for any other value |
| `.skilled/skills/system-skilled-bots/backend/lib/label.ts` | Shared | The `memory-proposals` sentinel a review item carries as its bot |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/tests/memory.vitest.ts` | Vitest | The line grammar, the two bounds, the entry id, the owner-only modes, the block and the two race seams |
| `.skilled/skills/system-skilled-bots/backend/tests/cli-run.vitest.ts` | Vitest | The `remember` verb through the CLI: append, list, forget, the refusals and the child-write bar |
| `.skilled/skills/system-skilled-bots/backend/tests/answer.vitest.ts` | Vitest | The proposal review: confirm appends, reject appends nothing and a full file refuses |
| `.skilled/skills/system-skilled-bots/backend/tests/runner.vitest.ts` | Vitest | The `[REMEMBER]` line a completed run turns into a proposal and the runs that propose nothing |
| `.skilled/skills/system-skilled-bots/backend/tests/dispatch.vitest.ts` | Vitest | The memory block against the golden prompts and its position in the joined prompt |
| `.skilled/skills/system-skilled-bots/backend/tests/definition.vitest.ts` | Vitest | The `memory` key: absent reads true and any other value is refused |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/memory/remember-appends-and-lists.md` | Manual playbook | BOT-048 Remember appends one line, lists it and forgets it by id |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/memory/memory-block-injected.md` | Manual playbook | BOT-049 The memory block reaches the prompt and a false flag keeps it out |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/memory/memory-bound-refuses.md` | Manual playbook | BOT-050 The memory file refuses a sixty-first entry, a long text and an unsafe bot id |

### Related

- [Needs-you answer](features--needs-you-and-vault.md#needs-you-answer) - the answer a memory proposal is settled with
- [Needs-you items](features--needs-you-and-vault.md#needs-you-items) - the review item a `[REMEMBER]` line writes
