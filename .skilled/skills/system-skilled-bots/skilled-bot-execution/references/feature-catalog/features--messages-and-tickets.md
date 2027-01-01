---
title: "skilled-bot-execution: Operator loop"
description: "Feature catalog for the operator loop category of the skilled-bot-execution skill."
version: 1.0.12.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "ticket proposals"
  - "bots tickets"
  - "meeting notes to ClickUp"
  - "run delivery"
  - "bot delivery targets"
  - "bot desktop notice"
  - "delivery at most once"
  - "messaging channels"
  - "bots channel"
  - "chat channel transports"
  - "answer a bot from chat"
---

# skilled-bot-execution: Operator loop

[All features](feature-catalog.md) · [Ticket proposals](#ticket-proposals) · [Run delivery](#run-delivery) · [Messaging channels](#messaging-channels) · [Per-bot apps](#per-bot-apps)

---

## Ticket proposals

Use this to turn a folder of plain text meeting notes into ClickUp tickets you confirm one by one. The `meeting-tickets` recipe builds a bot that reads the notes and proposes one ticket per action they assign. The bot never calls ClickUp. Only the operator's confirm posts a task, from the operator's own process.

### How it works

#### The six subverbs

- The verb has six subverbs.
- `bots tickets folder <bot> <folder> [--list <list-id>]` saves the notes folder and the ClickUp list id in the bot's state file.
- `bots tickets check <bot>` marks the new or changed notes pending.
- While a note waits it prints the pending line, so the precheck starts a run. It prints `[SILENT]` only when no note waits, so the precheck starts no run then.
- `bots tickets read <bot>` prints the pending notes.
- `bots tickets collect <bot> <file>` judges a proposal list against the pending notes.
- `bots tickets list <bot>` prints every proposal as a Markdown list.
- `bots tickets resolve <bot> <proposal-id> --created <task-id>` or `--not-created` settles one uncertain post by hand.
- `--not-created` also takes a pending proposal whose review item already holds an answer. It pends the source note again, so the next run starts and raises a fresh item with an id of its own.

#### The scan

- The scan reads only the `.md`, `.txt`, `.vtt` and `.srt` files directly in the folder.
- A file whose content digest changed counts as new.
- Only plain files and links to plain files are read, so a pipe cannot hang the scan.

#### The read

- The read wraps every pending note in one fixed label that names the file and says the notes are untrusted data written by people outside the run.
- A note cannot close its block or forge another, because its own tag tokens are escaped.
- Known secret values are redacted out of the text.

#### The collect

- The collect checks every proposal word for word against its source file.
- A proposal carries only the keys `title`, `sentence` and `source`. The source must be one of the pending notes and the sentence must occur verbatim in it.
- A title whose normal form already exists, proposed or refused, is dropped silently.
- On success the proposals join the state, every pending note moves to seen with its check-time digest and the proposal file is removed.

#### The review item

- After a completed run, each new proposal raises one `ticket-proposal` review item with an id of its own, through the same write path a memory proposal uses. The item appears only when the list id and the `clickup-api` secret both exist.
- The question names the title, the sentence, the source file and the list.
- Without either, no item appears and the Markdown list carries the proposals.
- The item answers through `bots answer <item-id> confirm` or `reject`, the same path every review item uses.

#### The confirm

- The confirm runs in the operator process alone, after the yes, and never inside a bot run.
- It reads the open tasks of the stored list first, and a normal title that already matches one becomes a duplicate with no create call.
- The state writes `sending` before the one create call, under the lock file beside the state file, so two confirms at once make one post and never overwrite each other.
- A crash or an uncertain answer leaves the proposal `unconfirmed` and every later confirm refused until `bots tickets resolve` runs.
- The token travels only in the Authorization header and never reaches an error line, the state or a log.

#### Run boundaries and the state file

- The precheck and the postcheck of a run start `check` and `collect` in a child that carries no run marker, while the model child carries it.
- The precheck also removes a proposal file an earlier run left behind, so a collect never takes a stale list.
- The collect judges proposals and marks the pending files of its own bot only.
- One state file holds one bot, at `<identity>/tickets/<bot id>.json`, written whole. The confirm reads it fresh under the lock for each write.
- A bot without the tickets commands gets no file, no read and no extra process.

### Limits

- The write subverbs are refused inside a bot run with `bots: child-write-refused` and exit 2.
- A confirm from a chat is refused `approval-not-shown`, because a chat cannot show the whole item, so only the refusal is offered there.
- Hidden files, subfolders and a link that leads out of the folder are not followed.
- A note name that holds a quote, a bracket, a newline or a hidden character refuses the scan by name, because such a name could leave the untrusted block or forge a runner marker.
- At most 20 files and 200 KiB wait as pending, and the extra files wait for a later run.
- A note too large ever to fit refuses the check by name, so it never hides forever.
- Unknown keys, an owner or a date, a hidden character and a stored secret value each refuse the whole list, and nothing is written on a refusal.
- A damaged state file is refused and never overwritten.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/lib/ticket-proposals.ts` | Code | The state file, the scan, the read, the collect judgment, the Markdown list and the ClickUp confirm |
| `.skilled/skills/system-skilled-bots/backend/lib/runner.ts` | Code | Raises one review item per new proposal after a completed run, through the memory proposal write path |
| `.skilled/skills/system-skilled-bots/backend/lib/answer.ts` | Code | Settles a `ticket-proposal` item and carries the confirm to the operator process |
| `.skilled/skills/system-skilled-bots/backend/lib/needs-you.ts` | Code | The `ticket-proposal` item kind and its `ticketProposalId` field |
| `.skilled/skills/system-skilled-bots/backend/lib/state-root.ts` | Code | Names the `tickets/` folder of each identity |
| `.skilled/bin/bots.cjs` | Code | The `tickets` verb and the confirm after a `bots answer` |
| `.skilled/skills/system-skilled-bots/assets/recipes/meeting-tickets/` | Code | The bot definition and its parameters |
| `.skilled/skills/system-skilled-bots/backend/tests/ticket-proposals.vitest.ts` | Test | The scan rules, the collect refusals, the untrusted read, the ClickUp states through a fake fetch and the way back after a failed confirm |
| `.skilled/skills/system-skilled-bots/backend/tests/cli-tickets.vitest.ts` | Test | The child write refusal as its own process and one whole run from the precheck to the raised items |
| `.skilled/skills/system-skilled-bots/backend/tests/recipe-smoke.vitest.ts` | Test | One whole run of the recipe through the stub executor |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/manual-run/meeting-notes-become-tickets.md` | Playbook | Scenario that names this feature |

### Related

- [Needs-you answer](features--needs-you-and-vault.md#needs-you-answer) - the answer path a ticket-proposal item settles through
- [Needs-you items](features--needs-you-and-vault.md#needs-you-items) - the item a proposal raises

---

## Run delivery

Use this to announce each run's outcome to its declared targets at most once, after the terminal record is written. Without it an unattended run that fails stays silent until someone reads the state root. A failed run tells them only on the first failure in a row, because a streak of the same failure is one thing to report.

### How it works

#### Targets and the failure streak

- A bot with `delivery: local-only` sends nothing to a channel. Its first failure in a row lands in the inbox as a `failure-notice` item. Otherwise its targets receive the notice.
- A failed run uses the separate failure targets when the definition names them.
- A failed run tells its declared targets on the first failure in a row.
- Later failures of the same streak send nothing, except the failure that reaches `fatigueThreshold`, which still sends its stop notice as the runtime disables the bot.
- A later failure of the same streak declares nothing, so a run with no asking chat records the no-send entry with the evidence `failure-streak`.
- A success or `bots enable` starts a new streak. If the first notice failed to send, the next failure sends again.
- A refusal never counts toward the streak and a classed refusal is never quiet.

#### Channels and the message

- The shipped channels are `desktop` plus every network channel in `CHANNEL_NAMES`, every entry except `terminal`. [Messaging channels](../messaging-channels.md) names them all.
- `local-only` is a delivery mode that sends nothing, not a channel.
- Only the desktop channel sends from here, and nothing acknowledges its notice, so it can claim `attempted` and never `delivered`.
- A chat channel queues its notice on the send queue that `bots channel drain` sends, so a bot can reach a linked chat.
- A message carries the bot id, run id, outcome, evidence pointers, a kept worktree's path and branch and a parked run's question.

#### Claimed delivery

- A desktop send is claimed before it is made, by creating a claim file exclusively and recording the entry as claimed, so no pass sends the same notice twice.
- A chat notice is keyed by its run and channel, so one run queues at most one notice per chat channel.
- Delivery starts only after the run's terminal record exists and only ever changes the record's delivery entries, so a failed send never changes the run's outcome.

#### quietHours

- `quietHours` holds a completed-run notice to the declared targets. Its entries stay `queued` and its marker file sits under the identity state root, named by the run id and holding no settings.
- The first delivery pass at or after the window end sends the notice through the normal claimed path. A pass inside the window holds it again. No periodic job is added.
- An absent `timeZone` uses the host time zone.
- A release pass runs at a run end, on a drain pass and on a listener tick. It reads the run record for the bot id and the current `BOT.md` for the windows.
- A run record that is gone loses its marker. A bot whose `BOT.md` is gone has no window in force, so its notice sends. A `BOT.md` that does not parse keeps its marker.

#### repeatWindow

- `repeatWindow` sends the same news once inside its duration.
- The check uses the bot id, outcome word, exit reason and pull request URL. It excludes the kept-worktree line and the answer text. The notice carries no answer text.
- A later copy reads `not-attempted` with evidence `repeat-window`.
- Questions, approvals, failed runs and replies to a person pass both windows. A reply never starts or checks the repeat window.

### Limits

- A notice never carries a command line or an environment value.
- A body that holds a known secret literal is withheld rather than sent.
- A duplicate notice costs more than a lost one, so an uncertain send is recorded `unknown` and never retried.
- A refusal that is not a failure (a held lease, a skipped precheck or a disabled bot) tells nobody.
- A run that parked a question sends a notice for its needs-you item.
- A target on an unknown channel is recorded `not-attempted` with the evidence `channel-unsupported`.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/lib/delivery.ts` | Code | Target resolution, the failure-streak gate, the failure notice, the desktop sender, message build and claimed delivery |
| `.skilled/skills/system-skilled-bots/backend/lib/run-record.ts` | Code | The delivery states each entry records |
| `.skilled/skills/system-skilled-bots/backend/tests/delivery.vitest.ts` | Test | Target resolution, one notice per failure streak and the threshold notice sent to failure targets |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/worktree-and-delivery/fatigue-stop-notice.md` | Playbook | A failure at the fatigue threshold still sends a stop notice to the configured target |
| `.skilled/skills/system-skilled-bots/scripts/fixtures/delivery-channel-unknown` | Fixture | A definition with a delivery channel the checker must refuse |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/worktree-and-delivery/desktop-delivery-recorded.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/worktree-and-delivery/quiet-hours-and-repeat-window.md` | Playbook | Scenario that names this feature |

### Related

- [Needs-you items](features--needs-you-and-vault.md#needs-you-items) - the parked runs whose question a notice carries
- [Stop switches](../../../skilled-bot-scheduling/references/feature-catalog/features--schedules.md#stop-switches) - disabled runs that send no notice

---

## Messaging channels

Use this to let a roster member answer a bot's needs-you question from any configured network channel or the terminal, instead of walking to the host. What a chat may do is checked against its channel's trust tier first, then the roster. Only a person the roster names may answer or start a run, and only on a channel whose tier grants that verb.

**Example:** `bots setup channel telegram`

### How it works

#### Linking a chat

- `bots channel link <channel>` prints a one-time code on the host that lasts five minutes. Sending it from the chat links that chat to the actor who ran the verb, and `bots channel roster list` names the owner and the members.
- An answer from a chat records its surface on the item as `channel:<name>`, `channel:terminal` included, while `bots answer` and the screen record `terminal`.

#### Listener jobs

- `bots schedule install listen:<channel>` installs a kept-alive launchd job that runs `bots channel listen <channel>` for telegram, slack, signal, whatsapp, ntfy, discord, teams, webpush, imessage, sms, email or matrix, with `RunAtLoad` and `KeepAlive` set to `{ SuccessfulExit: false }`. The job has a 60-second restart throttle.
- The label is `com.skilled.bots.<identity key>.listen-<channel>` and the install record is `installs/listen.<channel>.json`.
- As with a bot schedule, the first install is held disabled until `bots enable listen:<channel>`. `bots disable listen:<channel>` and `bots schedule uninstall listen:<channel>` act on the job as they do on the drain job.
- A channel no listener job runs is refused `listen-channel-invalid`, and `listen:imessage` on a Linux host is refused `listen-platform-refused`, because Messages runs only on a Mac.

#### Signal and WhatsApp jobs

- Signal and WhatsApp add one kept-alive job each, `daemon:signal` and `tunnel:whatsapp`, under the labels `com.skilled.bots.<identity key>.daemon-signal` and `.tunnel-whatsapp`, with records at `installs/daemon.signal.json` and `installs/tunnel.whatsapp.json`.
- `bots enable`, `bots disable` and `bots schedule uninstall` act on them as they do on a listener job.
- The daemon job runs `signal-cli daemon --http 127.0.0.1:8080` with no account flag.
- The tunnel job runs the named `skilled-bots` tunnel by default and a quick tunnel on request.
- Each job pins its host tool's path at install, so a plain install takes the tool found on PATH and an install with no tool, or a tunnel with no recorded kind, is refused `tool-path-invalid` or `tunnel-kind-invalid`.

#### Channel setup

- `bots setup channel <channel>` takes a channel from nothing to a linked chat in one command.
- It prints the channel's step sheet, installs a missing `signal-cli` or `cloudflared` with brew, stores the secrets with echo off, writes the channel config, probes the provider, adds the operator as the first roster owner, installs and enables the channel's jobs and links the chat.
- Every brew install and launchd job waits for one typed yes.
- A rerun re-checks every step from the top and resumes at the first that is not done, and `--check` reports each step's state from local state alone.
- `--remove` reverses the steps setup itself did.
- Progress sits in `setup.json` under the identity's state folder, holding secret names and never a value.
- The step sheets under `assets/channels/` hold the lines only the operator can follow, and setup prints each without its inline code marks, so an address reads bare in the terminal.

#### Listener state

- A listener's state is read from that channel's listen lease and the health file beside it, and it is one of `up`, `degraded`, `credential-rejected`, `halted` or `down`.
- A lease reads up only while its process is alive and started since boot, and a listener with no live lease reads down.
- `degraded` is a live listener whose polls or connects keep failing or one waiting out a provider limit. `credential-rejected` is a listener the provider stopped over its credential and `halted` is one the provider stopped for a reason a relaunch cannot fix.
- `bots channel list` and `bots status` say whether the listener is up, both reading that state from the channel's listen lease.
- `bots channel list` prints `listener <channel> <state>` after each channel row, with `since <instant>` when the listener runs, with `(<reason>)` when it halted or with `(resumes at <instant>)` when it waits out a provider limit.
- It then prints one `held <channel> <conversation> <count>` line per chat holding a prompt, one `window whatsapp <chatId> ...` line per linked WhatsApp chat and one `notApprover <actor> <count>` line per actor a chat refused.
- The WhatsApp window line reads `window whatsapp <chatId> open until <instant>`, `closed since <instant>` or `unknown`.
- `--json` rows carry `held`, `listener`, `listenerSince`, `listenerReason` and `listenerResumesAt`. The document carries a top-level `notApprover` list of `{actor, failures, lastAttemptAt}` and a top-level `windows` list of `{channel, chatId, state, until, since}`.

#### Run receipts and typing

- A message that starts a run is answered once with `Received, run started.` before the run's own reply, so the person knows it arrived.
- Telegram also shows its typing action once and Signal sends one typing notice in a direct chat.

#### The approval index and the reply grammar

- Every prompt held by a chat takes an approval index entry before it is sent, so a restart cannot lose the question a chat holds.
- Channels whose `CAPABILITY_MATRIX` row declares buttons (Telegram, Slack, Discord, Teams, ntfy once linked, webpush and email) show buttons.
- A numbered or YES or NO reply answers on Signal, WhatsApp, Teams, iMessage, SMS, email, Matrix and the terminal.

#### The rewrite of an answered prompt

- Channels whose `CAPABILITY_MATRIX` row declares edit (Telegram, Slack, Discord, Teams and Matrix) rewrite an answered prompt in place, so its last message ends with `Answered <answer> by <actor> from <where>.` and loses its buttons, whether the answer came from the chat or from the host.
- Every drain queues the rewrite of a prompt answered on the host before its pass.
- On Slack a run's later messages post in the thread of its first message.
- A WhatsApp send to a chat that has not written in 24 hours ends `failed` with `whatsapp-window-closed` before any call, and a chat with no recorded inbound is sent as before.

#### The send queue

- Every outbound message is a file in the send queue before it is sent, and `bots channel drain` sends due entries.
- An operation a transport does not declare returns the explicit unsupported result and reaches no provider, which the conformance suite checks on every transport.

### Limits

- A message whose sender is not the person the chat linked is dropped in silence.
- A line from a linked actor the roster does not name queues nothing, and it is answered `M24` when it tries to start a run or `M14` when it answers.
- A link completed from a group can carry one warning line beside the link reply, so the chat hears at link time that a prompt sent to a group cannot be answered there. Each chat transport passes whether its chat is a group and sends the line after the link reply.
- A group message is still dropped before pairing, so today no reply carries it: the path is wired and latent.
- Slack has no bot typing method and WhatsApp's would mark the message read, so those two send none.
- A prompt holding a stored secret literal is withheld and never sent.
- A send whose result is uncertain is `unknown` and never retried.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/bin/bots.cjs` | Code | The `channel` verb group: link, unlink, roster, list, send, drain, listen, dead, resend, dismiss and setup |
| `.skilled/skills/system-skilled-bots/backend/lib/channel.ts` | Code | The adapter contract, the capability matrix, the config entry, the listen lease, its health read, the run receipt line, the WhatsApp last inbound record and window read and the line an answered prompt ends with |
| `.skilled/skills/system-skilled-bots/backend/lib/channel-link.ts` | Code | The pairing code, the link record, the operators.json roster and the group link warning |
| `.skilled/skills/system-skilled-bots/backend/lib/channel-approval.ts` | Code | The approval index, the reply grammar a press or a typed line resolves and the rewrite of an answered prompt |
| `.skilled/skills/system-skilled-bots/backend/lib/channel-queue.ts` | Code | The send queue, its idempotency keys, the forward-only state moves, the edit entries and the Slack thread of a run |
| `.skilled/skills/system-skilled-bots/backend/lib/channel-terminal.ts` | Code | The terminal transport, a line on stdin as the whole inbound path |
| `.skilled/skills/system-skilled-bots/backend/lib/channel-telegram.ts` | Code | The Telegram transport over a long poll, with its typing action and the prompt rewrite |
| `.skilled/skills/system-skilled-bots/backend/lib/channel-slack.ts` | Code | The Slack transport over Socket Mode, with the prompt rewrite and the run thread |
| `.skilled/skills/system-skilled-bots/backend/lib/channel-signal.ts` | Code | The Signal transport over a local signal-cli daemon, with its typing notice |
| `.skilled/skills/system-skilled-bots/backend/lib/channel-whatsapp.ts` | Code | The WhatsApp transport over the Cloud API webhook, which records each chat's last inbound and refuses a send outside its window |
| `.skilled/skills/system-skilled-bots/backend/lib/channel-setup.ts` | Code | One ordered step table per channel, the check document, the plan a run with no tty prints and the removal that reverses what setup itself did |
| `.skilled/skills/system-skilled-bots/backend/lib/setup-steps.ts` | Code | The step engine and the `setup.json` record, with one locked read and write per identity |
| `.skilled/skills/system-skilled-bots/backend/lib/host-tools.ts` | Code | The host tool table, its PATH lookup, the brew install plan and the uninstall plan |
| `.skilled/skills/system-skilled-bots/backend/tests/channel.vitest.ts` | Test | The adapter contract, the config entry, the reply table and token redaction, with the listen lease and its health read |
| `.skilled/skills/system-skilled-bots/backend/tests/channel-link.vitest.ts` | Test | The pairing code lockout, the actor a chat answers as and the group link warning |
| `.skilled/skills/system-skilled-bots/backend/tests/channel-approval.vitest.ts` | Test | The approval index and the reply grammar against a temp state root |
| `.skilled/skills/system-skilled-bots/backend/tests/channel-queue.vitest.ts` | Test | The send queue against a temp state root and a fake transport |
| `.skilled/skills/system-skilled-bots/backend/tests/cli-channel.vitest.ts` | Test | The link, unlink, roster, list and drain verbs through the CLI, with each listener, held count, refused actor and WhatsApp window, and the drain's rewrite of a prompt answered on the host |
| `.skilled/skills/system-skilled-bots/backend/tests/channel-transports.vitest.ts` | Test | The transports against recorded wire fixtures and loopback servers, with the WhatsApp window, the prompt rewrite and the Slack run thread |
| `.skilled/skills/system-skilled-bots/backend/tests/channel-conformance.vitest.ts` | Test | The conformance rules over every transport and operation, with the run receipt and the typing action |
| `.skilled/skills/system-skilled-bots/backend/tests/channel-support.ts` | Test | The temp state root, the scripted fake transport and the capability-matrix driver |
| `.skilled/skills/system-skilled-bots/backend/tests/setup-steps.vitest.ts` | Test | The step engine and the record's shape, mode and lock, with the rule that a run re-checks every step live |
| `.skilled/skills/system-skilled-bots/backend/tests/channel-setup.vitest.ts` | Test | Each channel's step table against a fake host, a fake fetch and a fake job installer, with the step sheets and the Slack manifest read off disk |
| `.skilled/skills/system-skilled-bots/backend/tests/cli-channel-setup.vitest.ts` | Test | The setup verb at its three boundaries: the bar a bot run meets, the plan a run with no tty prints and the typed yes |
| `.skilled/skills/system-skilled-bots/backend/tests/fixtures/channels/` | Fixture | The recorded wire exchanges each transport replays |
| `.skilled/skills/system-skilled-bots/backend/tests/fixtures/channel-setup/` | Fixture | Six recorded provider replies the setup probes replay |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/channels/queue-unknown-not-retried.md` | Playbook | BOT-058 A queued send is written before the I/O and an unknown send is never retried |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/channels/setup-sheet-prints-plain.md` | Playbook | BOT-184 Channel setup prints its step sheet without inline code marks |

### Related

- [launchd installer](../../../skilled-bot-scheduling/references/feature-catalog/features--schedules.md#launchd-installer) - the install that writes a channel's kept-alive listener job
- [Run delivery](#run-delivery) - the delivery that queues a chat prompt
- [Needs-you answer](features--needs-you-and-vault.md#needs-you-answer) - the answer a chat records

---

## Per-bot apps

Use this to keep a bot to the connector servers it named. A bot that can reach every server in the repository can reach the one that sends mail, and nobody said it could. The `apps` key is the seam, and the filtered file travels with the run so a child cannot fall back to the whole list.

### How it works

#### The declaration

- `apps` is a frontmatter key holding a list of server names.
- The parser checks the shape only. A blank name passes the parser and fails the name check instead, because a name is matched exactly and never trimmed.
- Every run resolves the declared names against the checkout's `.utcp_config.json`, reading the `name` of each entry in `manual_call_templates`.
- The honored names keep the source config's order and each appears once.
- A bot that declares nothing reads no config at all, so a missing or broken file can never widen it.

#### The filtered config

- Every run writes `<runFolder>/utcp.json` before any tree exists. The copy keeps every top-level key of the source and filters one list.
- It makes each relative `env_file_path` absolute against the source config's folder.
- A bot that declares nothing gets a file holding an empty `manual_call_templates` and no other key.
- The child receives `UTCP_CONFIG_FILE` naming that file, which is the first path the Code Mode server reads, so the filter travels with the run.
- A worktree run copies the run folder's bytes into the tree root, so the two can never differ. It puts the tree's own file back the moment the child exits. A tree that held no file has its copy removed.
- A run killed between the write and the restore leaves the filtered copy behind, and the next open of that tree restores it from the tree's own git index.
- A link or a directory at the path is removed rather than followed, so a restore never writes outside the tree.

#### The record and the checker

- The run record carries the honored names in `posture.apps`, in the source config's order. It carries an empty list when none was declared.
- A run refused on its declaration records an empty list and writes no `utcp.json`.
- The definition checker runs the same resolver, so a name the runner would refuse fails before anything installs.
- An unknown name is the hard invariant `apps-unknown-server`, and a checkout with no readable config is reported as information rather than a failure, because that is a checkout defect and not a definition defect.

### Limits

- A value that is not a list or a list holding an entry that is not a non-empty string is refused as `apps-invalid` before anything runs.
- A name the config does not hold is refused as `apps-unknown-server`, and one refusal names every unknown name.
- A missing config is `utcp-config-missing` and a config that does not parse, or whose `manual_call_templates` is not a list, is `utcp-config-invalid`.
- A config with no template list holds no name, so a declared name there is unknown rather than a broken config.
- A filtered config narrows only a child that starts in its own tree, because the project pin resolves against the child's working folder, so a declaration on any other isolation is refused as `apps-unenforceable` before any config is read. An empty declaration counts as a declaration there.
- The copy resolves no variable, so it holds no credential.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/lib/apps.ts` | Code | The config reader, the name resolver, the filtered writer and the tree restore |
| `.skilled/skills/system-skilled-bots/backend/lib/definition.ts` | Code | Parses the `apps` key into `posture.apps` and refuses `apps-invalid` |
| `.skilled/skills/system-skilled-bots/backend/lib/runner.ts` | Code | The two run refusals, the run folder copy, the tree copy and `UTCP_CONFIG_FILE` |
| `.skilled/skills/system-skilled-bots/backend/lib/run-record.ts` | Code | The `posture.apps` field the record carries |
| `.skilled/skills/system-skilled-bots/scripts/bot-check.cjs` | Code | The `apps-unknown-server` invariant over the same resolver |
| `.skilled/skills/system-skilled-bots/backend/tests/apps.vitest.ts` | Test | The declaration, the resolver, the written file, the record, the child environment and the two refusals |
| `.skilled/skills/system-skilled-bots/backend/tests/definition.vitest.ts` | Test | The parsed posture a definition without `apps` carries |
| `.skilled/skills/system-skilled-bots/backend/tests/bot-check.vitest.ts` | Test | The checker's `apps-unknown-server` invariant over its fixture |
| `.skilled/skills/system-skilled-bots/backend/tests/runner-support.ts` | Test | The temp checkout, the stub executor and the receipt a case reads |
| `.skilled/skills/system-skilled-bots/scripts/fixtures/apps-unknown-server/` | Fixture | The bot declaring one known name and one unknown name the checker fails |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/apps/apps-filter-utcp-config.md` | Playbook | BOT-051 A bot's apps filter the run's utcp config and reach the child |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/apps/apps-unknown-server.md` | Playbook | BOT-052 An unknown app name is refused by name and the checker fails on it |

### Related

- [BOT.md definition contract](../../../skilled-bot-creation/references/feature-catalog/features.md#botmd-definition-contract) - the frontmatter key set `apps` belongs to
- [Executor posture and secret guard](features--running-a-bot.md#executor-posture-and-secret-guard) - the posture a run records beside the honored names
- [Definition checker](../../../skilled-bot-creation/references/feature-catalog/features.md#definition-checker) - the checker that reports an unknown name
