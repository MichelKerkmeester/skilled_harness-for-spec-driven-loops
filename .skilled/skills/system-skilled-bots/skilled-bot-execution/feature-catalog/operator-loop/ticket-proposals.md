---
title: "Ticket proposals"
description: "Turns the plain text meeting notes of one folder into proposed ClickUp tickets that the operator confirms one by one."
trigger_phrases:
  - "ticket proposals"
  - "bots tickets"
  - "meeting notes to ClickUp"
version: 1.0.19.0
---

# Ticket proposals (bots tickets)

## 1. OVERVIEW

Turns the meeting notes of one folder into proposed ClickUp tickets that the operator confirms one by one.

The `meeting-tickets` recipe builds a bot that reads plain text notes and proposes one ticket per action they assign. The bot never calls ClickUp. Each proposal waits as a `ticket-proposal` review item, and only the operator's confirm posts the task, from the operator's own process.

---

## 2. HOW IT WORKS

The verb has six subverbs. `bots tickets folder <bot> <folder> [--list <list-id>]` saves the notes folder and the ClickUp list id in the bot's state file. `bots tickets check <bot>` marks the new or changed notes pending. While a note waits it prints the pending line, so the precheck starts a run. It prints `[SILENT]` only when no note waits, so the precheck starts no run then. `bots tickets read <bot>` prints the pending notes. `bots tickets collect <bot> <file>` judges a proposal list against the pending notes. `bots tickets list <bot>` prints every proposal as a Markdown list. `bots tickets resolve <bot> <proposal-id> --created <task-id>` or `--not-created` settles one uncertain post by hand. `--not-created` also takes a pending proposal whose review item already holds an answer, and it pends the source note again, so the next run starts and raises a fresh item with an id of its own.

The scan reads only the `.md`, `.txt`, `.vtt` and `.srt` files directly in the folder. Hidden files, subfolders and a link that leads out of the folder are not followed. Only plain files and links to plain files are read, so a pipe cannot hang the scan. A note name that holds a quote, a bracket, a newline or a hidden character refuses the scan by name, because such a name could leave the untrusted block or forge a runner marker. A file whose content digest changed counts as new. At most 20 files and 200 KiB wait as pending, and the extra files wait for a later run. A note too large ever to fit refuses the check by name, so it never hides forever.

The read wraps every pending note in one fixed label that names the file and says the notes are untrusted data written by people outside the run. A note cannot close its block or forge another, because its own tag tokens are escaped. Known secret values are redacted out of the text.

The collect checks every proposal word for word against its source file. A proposal carries only the keys `title`, `sentence` and `source`. The source must be one of the pending notes and the sentence must occur verbatim in it. Unknown keys, an owner or a date, a hidden character and a stored secret value each refuse the whole list, and nothing is written on a refusal. A title whose normal form already exists, proposed or refused, is dropped silently. On success the proposals join the state, every pending note moves to seen with its check-time digest and the proposal file is removed. A damaged state file is refused and never overwritten.

After a completed run, each new proposal raises one `ticket-proposal` review item with an id of its own, through the same write path a memory proposal uses, and only when the list id and the `clickup-api` secret both exist. The question names the title, the sentence, the source file and the list. Without either, no item appears and the Markdown list carries the proposals. The item answers through `bots answer <item-id> confirm` or `reject`, the same path every review item uses. A confirm from a chat is refused `approval-not-shown`, because a chat cannot show the whole item, so only the refusal is offered there.

The confirm runs in the operator process alone, after the yes, and never inside a bot run. It reads the open tasks of the stored list first, and a normal title that already matches one becomes a duplicate with no create call. The state writes `sending` before the one create call, under the lock file beside the state file, so two confirms at once make one post and never overwrite each other. A crash or an uncertain answer leaves the proposal `unconfirmed` and every later confirm refused until `bots tickets resolve` runs. The token travels only in the Authorization header and never reaches an error line, the state or a log.

The write subverbs are refused inside a bot run with `bots: child-write-refused` and exit 2. The precheck and the postcheck of a run start `check` and `collect` in a child that carries no run marker, while the model child carries it. The precheck also removes a proposal file an earlier run left behind, so a collect never takes a stale list. The collect judges proposals and marks the pending files of its own bot only.

One state file holds one bot, at `<identity>/tickets/<bot id>.json`, written whole. The confirm reads it fresh under the lock for each write. A bot without the tickets commands gets no file, no read and no extra process.

---

## 3. SOURCE FILES

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/lib/ticket-proposals.ts` | Shared | The state file, the scan, the read, the collect judgment, the Markdown list and the ClickUp confirm |
| `.skilled/skills/system-skilled-bots/backend/lib/runner.ts` | Shared | Raises one review item per new proposal after a completed run, through the memory proposal write path |
| `.skilled/skills/system-skilled-bots/backend/lib/answer.ts` | Shared | Settles a `ticket-proposal` item and carries the confirm to the operator process |
| `.skilled/skills/system-skilled-bots/backend/lib/needs-you.ts` | Shared | The `ticket-proposal` item kind and its `ticketProposalId` field |
| `.skilled/skills/system-skilled-bots/backend/lib/state-root.ts` | Shared | Names the `tickets/` folder of each identity |
| `.skilled/bin/bots.cjs` | Handler | The `tickets` verb and the confirm after a `bots answer` |
| `.skilled/skills/system-skilled-bots/assets/recipes/meeting-tickets/` | Recipe | The bot definition and its parameters |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/tests/ticket-proposals.vitest.ts` | Vitest | The scan rules, the collect refusals, the untrusted read, the ClickUp states through a fake fetch and the way back after a failed confirm |
| `.skilled/skills/system-skilled-bots/backend/tests/cli-tickets.vitest.ts` | Vitest | The child write refusal as its own process and one whole run from the precheck to the raised items |
| `.skilled/skills/system-skilled-bots/backend/tests/recipe-smoke.vitest.ts` | Vitest | One whole run of the recipe through the stub executor |

---

## 4. SOURCE METADATA

- Group: Operator loop
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `operator-loop/ticket-proposals.md`

Related references:
- [needs-you-answer.md](needs-you-answer.md) - the answer path a ticket-proposal item settles through
- [needs-you-items.md](needs-you-items.md) - the item a proposal raises
