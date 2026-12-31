---
title: "skilled-bot-execution: Feature Catalog"
description: "Current-state inventory of the skilled-bot-execution mode: running a bot: the runner, the request queue, questions and answers, chat and channels, memory, skills, apps and the vault."
trigger_phrases:
  - "skilled-bot-execution feature catalog"
  - "bot execution features"
  - "bot execution inventory"
version: 1.0.4.0
---

# skilled-bot-execution: Feature Catalog

This document is the current feature inventory for running a bot: the runner, the request queue, questions and answers, chat and channels, memory, skills, apps and the vault. Each entry summarizes one shipped capability and links to a per-feature reference that carries its source files and tests. The shared foundations, the hub routing, the terminal screen and the software factory stand in the [hub catalog](../../feature-catalog/feature-catalog.md).

---

## 1. OVERVIEW

A bot runs headless through a deep-loop executor by hand, on a schedule or from a queued request. The runtime under `backend/lib/` holds every rule and the `bots` CLI at `.skilled/bin/bots.cjs` is its front door. The sections below go from the runner and the queue to the operator loop, then to what a bot can use while it works.

---

## 2. RUNS

### Bot runner

#### Description

Runs one bot once in a fixed order of checks, with distinct exit codes for a completed, failed, refused, recursion-guarded or parked run.

#### Current Reality

The runner checks approval, disable, the completed switch, the needs-you hold, the lease, pause, precheck, posture, secrets and skills before dispatch. `bots run` exits 0 completed, 1 failed, 2 usage, 3 recursion guard, 4 refused and 5 awaiting decision. The run is bounded by its budget and timeout. A killed run's lease is reclaimed and its record closed as unknown, so every run ends in exactly one record.

#### Source Files

See [`runs/bot-runner.md`](runs/bot-runner.md) for the check order, exit codes, lease and guards, with full implementation and test file listings.

---

### Definition approval

#### Description

Lets an unattended run use only the BOT.md and bots/config.json an operator approved, and refuses one whose files are unapproved or changed since.

#### Current Reality

Installing a schedule, enabling a bot and every hand-typed `bots run` record the hashes of the bot's `BOT.md` and the checkout's `bots/config.json` under the user-level state root. A scheduled, queued or resumed run with no approval is refused as `definition-unapproved`, and one whose files changed since is refused as `definition-drifted`. A manual run is never refused for drift.

#### Source Files

See [`runs/definition-approval.md`](runs/definition-approval.md) for what is hashed, who approves and the two refusals, with full implementation and test file listings.

---

### Executor posture and secret guard

#### Description

Refuses before dispatch any isolation or sandbox posture the chosen executor kind cannot honor, and any prompt that carries a known secret literal.

#### Current Reality

The `native` executor kind is never admitted. Approval-gated kinds may run read-only only. On macOS a `seatbelt: required` setting admits a `workspace-write` posture for `cli-claude-code`, `cli-opencode` and `cli-pi` under `sandbox-exec`. Otherwise only a kind with an OS-level sandbox may write. A kind whose output cannot carry the decision marker never dispatches. A prompt or answer holding a known secret value is refused, naming the key and never the value.

#### Source Files

See [`runs/executor-posture-and-secret-guard.md`](runs/executor-posture-and-secret-guard.md) for the posture matrix and the secret check, with full implementation and test file listings.

---

### Worktree isolation

#### Description

Gives a bot that declares worktree isolation its own numbered worktree, and removes it only when clean.

#### Current Reality

A `worktree` bot gets a tree numbered by sk-git's script under the configured worktree base, with shared paths linked instead of installed. The tree is removed only when clean, gitignored files included, at its base commit and without a stash, after every recorded link is unlinked. Anything else is kept and named in the record and the notice. A queued request may name a `workCommit`, and the tree is then made at that commit after its checks, never at HEAD instead. `releaseBotWorktree` removes a tree whose work is published or given up.

#### Source Files

See [`runs/worktree-isolation.md`](runs/worktree-isolation.md) for creation, the removal rule and resume, with full implementation and test file listings.

---

### Run record and result ledger

#### Description

Writes one run record per run under the user-level state root and one idempotent result event through the deep-loop append gateway.

#### Current Reality

One record per run under the user-level state root joins the request, the dispatch, the exit, the evidence and the delivery entries, and it adds the `awaiting-decision` exit. One result event per run goes through the deep-loop append gateway under the run id, so a retried write is a replay and never a second dispatch.

#### Source Files

See [`runs/run-record-and-result-ledger.md`](runs/run-record-and-result-ledger.md) for the record shape and the ledger, with full implementation and test file listings.

---

### Run control and recovery

#### Description

Ends, explains, continues and recovers runs: provider waits, postchecks, no-update answers, orphan triage, harness session resume, `bots stop`, drain lanes, the stall watchdog, until continuations and the reads that show why.

#### Current Reality

A provider outage is recorded as `provider-unavailable` and its request waits at least ten minutes with no attempt counted. `postcheck` fails a clean run whose check fails, and a `[NO-UPDATE]` answer completes without delivery. An orphaned claim is retried only when nothing shows it dispatched. Pi and Claude Code resumes reopen their session. `bots stop` and `stall_minutes` end a run's process group and record why, and live rows show progress. `drainLanes` runs bots that cannot collide side by side, and `continue` in a routine runs to its count. Activity rows carry `reason` and `detail`, `bots runs show` prints one run, and `bots status --json` counts items waiting in other repositories.

#### Source Files

See [`runs/run-control-and-recovery.md`](runs/run-control-and-recovery.md) for each piece, with full implementation and test file listings.

---

### Run guards

#### Description

Keeps a run inside its bounds: the child bar that refuses a write from inside a bot run, the stuck judge that ends a run looping on one error, the output cap, the retry timeout and the cursor handoff.

#### Current Reality

Every verb whose every form writes is refused inside a bot run with `bots: child-write-refused` and exit 2, while the reads stay open. A bot that declares `stuck_repeats` has its child's output judged line by line, and the same error as many times in a row as the key allows ends the run as `stuck-repeating-error` with class `author` and a detail that names the count only. A bot that declares `max_output_mib` gets a byte ceiling, and a log past it ends the run as `output-capped` with class `budget` and a detail that names the bytes and the ceiling. A request whose run timed out is quarantined unless the bot declares `retry_timeout: true`, which puts it back in the inbox with a raised attempt count and a not-before time one retry delay out. A bot that declares `cursor: true` on a cron trigger is handed `SKILLED_BOT_CURSOR` from its cursor file, only a completed run moves that cursor, and an unreadable file refuses the run before dispatch as `cursor-unreadable`.

#### Source Files

See [`runs/run-guards.md`](runs/run-guards.md) for each guard, with full implementation and test file listings.

---

### Watch check

#### Description

Runs one reading command against one rule file and starts a bot run only when the reading crosses a threshold for long enough.

#### Current Reality

A rule file names one reading command, a direction, a fire and a clear threshold, how long the reading must last and how long the rule cools afterwards. A quiet check prints `[SILENT]` and the run is refused as `precheck-silent`. With `"record": true` the check only stores the newest reading. A failed reading changes nothing, and no output of the command reaches a screen or a file except the number. The verb is refused inside a bot run.

#### Source Files

See [`runs/watch-check.md`](runs/watch-check.md) for the rule file, the states and the runner wiring, with full implementation and test file listings.

---

### Steer a running bot

#### Description

Sends one operator message to a bot run in flight with bots steer and queues it for the next run when the tool takes no live message.

#### Current Reality

`bots steer <bot> --message <text>` appends the message to a conversation and writes one steer line beside the lease of the one live run it picks. It refuses before any write when no run is live and when several runs are live with no `--run-id` and when the pending cap of 20 lines is full. Only a Pi run that shows its steps with a read-only sandbox on the host takes the message live over RPC stdin. Every other run queues the text once for its next run when it ends. A delivered line gets a `delivered` ack beside the lease and an undelivered line gets a queued chat request with the key `chat:<message id>`.

#### Source Files

See [`runs/steer-a-running-bot.md`](runs/steer-a-running-bot.md) for the run pick and the refusals and live delivery and the acks, with implementation and test file listings.

---

## 3. REQUESTS

### Request queue

#### Description

Queues run requests as files under the user-level state root, where each state change is one rename and a re-sent event is stored once.

#### Current Reality

`bots enqueue` writes a `run` or `resume` request keyed by its source and event id or a caller key, never a body hash. The queue moves a request between sibling folders by rename, so only one consumer can claim it. A seen-key marker makes a re-sent event a duplicate.

#### Source Files

See [`requests/request-queue.md`](requests/request-queue.md) for the record, folders and dedupe, with full implementation and test file listings.

---

### Queue drain

#### Description

Claims every queued request once, runs it and routes the outcome to done, retry or quarantine.

#### Current Reality

`bots drain` and the installed drain job claim each request once and run it. A completed or parked run is done. A refusal or hold is quarantined with its reason, while a failure, a held lease or a wait for an answered item's resume retries until the bound. A run that already ran or an empty decision marker is quarantined at once. A setup failure that would hit every request, a missing executor included, stops the pass and puts the request back. After a completed run the drain also queues the next steps of an approved workflow, at most 8 per chain run and each once, and stops when the workflow file changed since approval.

#### Source Files

See [`requests/queue-drain.md`](requests/queue-drain.md) for routing, the retry bound and setup failures, with full implementation and test file listings.

---

### Commit-triggered requests

#### Description

Queues one run request per commit for each git-hook bot in a repository that opts in, without ever running a bot from the hook.

#### Current Reality

The post-commit hook's bots leg runs only when `bots/config.json` sets `gitHookTrigger`, outside a bot run and through the trusted source root. It enqueues one request per git-hook bot keyed by the commit sha, swallows every failure and never blocks the commit.

#### Source Files

See [`requests/commit-triggered-requests.md`](requests/commit-triggered-requests.md) for the opt-in, the skips and the enqueue, with full implementation and test file listings.

---

## 4. OPERATOR LOOP

### Needs-you items

#### Description

Parks a run that needs a human decision as an item under the user-level state root, and holds the bot's later runs until it is answered or expires.

#### Current Reality

A child that prints `[NEEDS-DECISION] ` parks: the runner writes one item with the question and options and ends the run at exit 5. Up to eight blocks park as one batch item and a batch that holds an approval block or a fixed factory question parks nothing. Item state is derived on read, and items expire after seven days by default. An open decision item, a damaged item that may be the bot's or an unlistable folder holds the bot's later runs, while a review item and a failure notice hold no bot. The kinds are `decision`, `memory-proposal`, `skill-proposal`, `ticket-proposal`, `failure-notice` and `fixture-candidate`.

#### Source Files

See [`operator-loop/needs-you-items.md`](operator-loop/needs-you-items.md) for parking, expiry and the hold, with full implementation and test file listings.

---

### Needs-you answer

#### Description

Records the operator's answer on a needs-you item and queues one resume request so the parked run continues.

#### Current Reality

`bots answer` checks the answer for secrets, records it on the item, then enqueues one `resume` request keyed by the item id. A batch item takes the `--answers` list form instead and one send stores the whole set with that one request. A repeated answer stores one request. A `failure-notice` takes only `dismiss`, which closes it and queues no run. The resumed run's prompt carries the parked prompt with the memory facts of the answer moment, the question and the answer, with the same spec folder and any kept worktree.

#### Source Files

See [`operator-loop/needs-you-answer.md`](operator-loop/needs-you-answer.md) for the write order and the resumed run, with full implementation and test file listings.

---

### Ticket proposals

#### Description

Turns the plain text meeting notes of one folder into proposed ClickUp tickets that the operator confirms one by one.

#### Current Reality

The `meeting-tickets` recipe builds the bot and `bots tickets` holds its six subverbs. The check starts a run only while a note waits, the bot reads the notes as untrusted data and the collect refuses a proposal whose sentence does not stand word for word in its note. Each new proposal waits as a `ticket-proposal` item when the list id and the `clickup-api` secret exist, and otherwise `bots tickets list` prints it. Only the operator's confirm posts the task, from the operator's own process, and an uncertain post is never sent twice.

#### Source Files

See [`operator-loop/ticket-proposals.md`](operator-loop/ticket-proposals.md) for the scan, the judgment and the post, with full implementation and test file listings.

---

### Run delivery

#### Description

Announces each run's outcome to its declared targets at most once, after the terminal record is written.

#### Current Reality

Delivery runs after the terminal record and sends to the bot's targets, or its failure targets on a failed run. A failed run tells its declared targets only on the first failure in a row, and later failures declare nothing, so a run with no asking chat records the no-send entry with the evidence `failure-streak`. A local-only bot's first failure lands in the inbox as a `failure-notice` item. The shipped channels are `desktop` plus every network channel in `CHANNEL_NAMES` (every entry except `terminal`; [messaging channels](../references/messaging-channels.md) names them all). `local-only` is a delivery mode that sends nothing to a channel. A desktop notice is recorded `attempted` and never `delivered`, and a chat channel queues its notice. A desktop send is claimed before it is made, a chat notice is keyed by its run and channel, and an uncertain result is `unknown` and never retried. No notice carries a command line or an environment value, and a body holding a known secret literal is withheld rather than sent.

#### Source Files

See [`operator-loop/run-delivery.md`](operator-loop/run-delivery.md) for targets, channels and the at-most-once claim, with full implementation and test file listings.

---

### Messaging channels

#### Description

Lets a roster member answer a bot's needs-you question from any configured network channel or the terminal, with every prompt indexed, every send queued before it goes out and each channel's listener kept alive and shown as up or down.

#### Current Reality

`bots channel link` pairs a chat to an actor by a one-time code and `bots channel roster` names who may answer. `bots setup channel <channel>` takes a channel from nothing to a linked chat in one command, installs and enables its jobs and asks for one typed yes before any install, and a rerun re-checks every step from the top and resumes at the first that is not done. Every prompt has an approval index entry before it is sent and every outbound message is a queue file before it is sent. An uncertain send is `unknown` and never retried, and an operation a transport does not declare reaches no provider. `bots schedule install listen:<channel>` keeps each channel's listener alive, and `bots channel list` and `bots status` say whether it is up, both reading that state from the channel's listen lease. `bots channel list` also prints one `held <channel> <conversation> <count>` line per chat holding a prompt and one `notApprover <actor> <count>` line per actor a chat refused, and `--json` carries `held`, `listener`, `listenerSince` and a top-level `notApprover` list. It also prints one `window whatsapp <chatId> ...` line per linked WhatsApp chat, and `--json` carries a top-level `windows` list. Every channel whose `CAPABILITY_MATRIX` row declares edit (Telegram, Slack, Discord, Teams and Matrix) rewrites an answered prompt in place, a Slack run's later messages post in its thread, and a WhatsApp send to a chat silent for 24 hours ends `failed` with `whatsapp-window-closed` before any call. A message that starts a run gets one `Received, run started.` line before the run's reply, with a typing action on Telegram and a typing notice on Signal. A link made from a group can carry one warning line, a path each chat transport is wired for and no reply carries today because a group message is dropped before pairing.

#### Source Files

See [`operator-loop/messaging-channels.md`](operator-loop/messaging-channels.md) for the link, the roster, the index, the queue and every transport, with full implementation and test file listings.

---

## 5. CONVERSATIONS

These drive `bots chat` in the CLI: one message and its transcript, the at-bot address, the parked answer and its scope, the grants on the item, the two proposals, the two channel paths, a fixture conversation sent to a busy bot, a three-turn fixture conversation on each of Telegram, Slack, Signal and WhatsApp through the transport's local stand-in, the reset that keeps memory, the list and search, the delete and prune, and a message queued behind a running one. The conversations held in the terminal screen stand at the hub root.

### Bot conversations

#### Description

Sends each chat message to one bot as one run, keeps the exchange in one append-only conversation file per identity and prints the stored transcript back.

#### Current Reality

`bots chat <id>` sends one message to one bot and each message is one run. The message is appended to the conversation file first and then exactly that request is drained, so the reply printed at the terminal answers this message. `--message -` reads the text from stdin, and with none of `--message`, `--transcript`, `--list`, `--search`, `--rename`, `--reset`, `--delete` or `--prune` the verb opens a loop that `/exit` or `/quit` leaves. The exit is the run's own, 0 completed, 1 failed, 2 usage, 4 refused, 5 parked and 6 waiting for a free bot, and a send inside a bot run is refused `child-write-refused`. One conversation is one append-only file under the identity's `conversations` folder, one JSON message per line with nine keys, and a line that does not parse is skipped and counted rather than repaired. A message that starts with `@<bot-id>` routes to that bot for that one message, and a name with no `BOT.md` is refused `bot-unknown`. The run receives the newest 40 messages within 8,000 characters inside one labelled block, and `--transcript` prints the stored messages back.

#### Source Files

See [`conversations/bot-conversations.md`](conversations/bot-conversations.md) for the message record, the at-bot address, the prompt block and the transcript, with full implementation and test file listings.

---

### Bot identity and session titles

#### Description

Names each chat conversation by its first message with an operator rename, gives a bot an optional unique alias it is shown and addressed by, and reads an optional per-bot `AGENTS.md` before the body of every run and chat.

#### Current Reality

A conversation's title is the operator's from `bots chat <id> --rename <title>`, kept in `<id>.title.json` beside the conversation file, or else its first human message, address dropped and cut at a word to 60 characters, never one that holds a secret. `--list`, `--list --json` and `--search` show it, and a reset, a delete or a prune drops it. `alias` is an optional `BOT.md` key, unique in the checkout and equal to no id, that `@<alias>` addresses in the CLI and every chat and that replies, notices and the status payload show. An optional `bots/<id>/AGENTS.md`, at most 8,192 bytes and covered by the definition approval, comes after the memory and before the body in every run and chat. Each bot already has its own memory file beside the shared one.

#### Source Files

See [`conversations/bot-identity-and-titles.md`](conversations/bot-identity-and-titles.md) for titles, aliases and the per-bot `AGENTS.md`, with full implementation and test file listings.

---

## 6. WORKING PLACE

### Working place line

#### Description

Tells every run which checkout or worktree it works in, which branch that directory is on and where its run folder is, and records the branch and the tree on the run record.

#### Current Reality

`workingPlaceLine` builds one line from the directory the child starts in, the branch that directory is on and the run folder. A directory on a branch reads `Your working place is <path> on branch <branch>. This run's folder is <folder>.`, and a directory with no branch drops the clause. The line is one block of the prompt, after the spec-folder line and before the checkout line. The runner resolves the directory and the branch once and hands the same pair to the record and to the prompt, so a detached HEAD, an empty answer and a git that cannot answer all read as no branch. The record carries `evidence.branch` and `evidence.worktreePath`, and `bots status` appends `branch <name>` and `worktree <path>` to a row whose last run recorded them.

#### Source Files

See [`working-place/working-place-line.md`](working-place/working-place-line.md) for the line, the branch resolution and the record fields, with full implementation and test file listings.

---

## 7. MEMORY

### Bot memory

#### Description

Lets an operator record a fact once and have every bot read it, from a shared file and a per-bot file, with a bounded entry line and a proposal review that keeps the write with the operator.

#### Current Reality

`bots remember <fact>` appends one line to the shared memory file, and `--bot <id>` appends to that bot's own file instead. The line carries five fields: type, date, actor, source and text. A file holds at most 60 entries and 3,600 bytes, and one text holds at most 400 characters, and an append past either bound is refused `memory-full`. A fact holding a stored secret literal is refused `memory-secret`, and a bot run's own child may read memory and may not write it. A run whose definition sets `memory: true` receives the shared block and then its own file's block, each inside one labelled element. A completed run may print one `[REMEMBER] <type> <fact>` line, which writes a `memory-proposal` item rather than an entry, so the write stays with the operator. An entry written from a confirmed memory proposal ends with a sixth field ` | run:<runId>`, the run that proposed it, while `bots remember` writes five fields, a five-field line still reads and `bots remember --list --json` carries `runId` when the line has the field.

#### Source Files

See [`memory/bot-memory.md`](memory/bot-memory.md) for the entry line, the two bounds, the prompt block and the proposal review, with full implementation and test file listings.

---

## 8. APPS

### Per-bot apps

#### Description

Lets a bot name the connector servers it may reach, hands each run a filtered UTCP config holding only those and refuses a name the repository config does not hold.

#### Current Reality

`apps` is a frontmatter key holding a list of server names, and a value that is not a list of non-empty strings is refused `apps-invalid`. Every run resolves the declared names against the checkout's `.utcp_config.json`, and a name the config does not hold is refused `apps-unknown-server`. Every run writes `<runFolder>/utcp.json` before any tree exists, keeping every top-level key of the source and filtering one list, and the child receives `UTCP_CONFIG_FILE` naming that file. A declaration on any isolation but a worktree is refused `apps-unenforceable`, because a filtered config narrows only a child that starts in its own tree. The run record carries the honored names in `posture.apps`, and the definition checker runs the same resolver.

#### Source Files

See [`apps/per-bot-apps.md`](apps/per-bot-apps.md) for the declaration, the filtered config and the two refusals, with full implementation and test file listings.

---

## 9. VAULT

### Secret vault

#### Description

Stores a named secret in the OS keychain or a 0600 file, hands it to one bot as an environment key and redacts it from everything a run prints.

#### Current Reality

`bots secret set <name>` reads the value from a prompt with echo off or from one piped line and never from an argument, and `--store` picks the keychain or a 0600 file. `bots secret list` prints each name with its store and its two timestamps and never a value, and `bots secret forget <name>` drops the name from the index and then from both stores. `secrets` in a `BOT.md` names one entry, which the runner resolves after the precheck and passes to the child as `SKILLED_BOT_SECRET_<NAME>`. After the run every stored value is searched for in the child's two streams, in every file of the run and receipt folders and in the decoded answer, and each stretch becomes `[redacted: <name>]`. A run that matched records `secret-in-output` and its delivery is withheld.

#### Source Files

See [`vault/secret-vault.md`](vault/secret-vault.md) for the two stores, the environment key and the post-run redaction, with full implementation and test file listings.

---

## 10. SKILLS

### Bot skills

#### Description

Lets a bot carry named skill bodies into its prompt whole, inside one labelled block each, with two byte caps that refuse by name and a digest pin that refuses a body that changed.

#### Current Reality

`skills` is a frontmatter key holding a list of skill names, and an absent key reads as an empty list. Each named body is read from `.skilled/skills/<name>/SKILL.md`, or from the bots-owned `bot-skills` folder of the Skilled tree when no Skilled skill holds the name, and reaches the prompt whole inside one `<skill_content name="<name>">` block, in the order the definition lists the names. One body is capped at 16,384 bytes and one list at 20,480 bytes, and neither cap truncates. A body's digest is the lower-case SHA-256 hex of its bytes, and a body that differs from its pin refuses `skill-changed`. `bots skill propose <run-id>` turns one finished run into a draft `SKILL.md` and raises one needs-you item to answer with confirm or reject, and a confirm installs the reviewed draft in that `bot-skills` folder, which appears on the first confirm, once its placeholder description is rewritten.

#### Source Files

See [`skills/bot-skills.md`](skills/bot-skills.md) for the name grammar, the two byte caps, the digest pin and the draft proposal, with full implementation and test file listings.

