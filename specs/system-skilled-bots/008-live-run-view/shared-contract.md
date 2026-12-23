---
title: "Shared contract: live run view"
description: "The shapes and rules more than one phase of the live run view uses: the steps file, the follow command, the screen places, the questions, answers and permissions, and the safety rules."
trigger_phrases:
  - "live run view contract"
importance_tier: "important"
contextType: "implementation"
---
# Shared contract: live run view

A phase that must change a shape changes this file first, in the same change. Paths: B is `.skilled/skills/system-skilled-bots/runtime/lib`, APP is `.skilled/skills/system-skilled-bots/runtime/bots-tui`, CLI is `.skilled/bin/bots.cjs`. The reasons stand in `scratch/live-view/plan-of-record.md`.

## 1. The steps file: `events.jsonl`, version 1
One JSON object per line, appended only, in `<run folder>/events.jsonl`, mode 0600. `v` is 1, `seq` counts from 1 without holes, `at` is the runner's arrival time as ISO 8601 text in UTC. The first record is `run` and the second is `task`. Records with the same `type` and `id` update each other: a later one replaces only the fields it carries.

| type | Fields | Notes |
|---|---|---|
| `task` | `text` | what the bot was told for this run, written by the runner, folded. Without it a scheduled run opens with no context |
| `run` | `runId`, `runtime`, `source`, `model?`, `shares` {`thinking`: `text`, `summary`, `none` or `unknown`, `toolStart`: bool, `diff`: `patch`, `text`, `paths` or `none`, `cost`: `step`, `end` or `none`} | always first. Tells the view what this runtime cannot show. `source` is a word for people, no reader decides on it |
| `thinking` | `id`, `form`: `text`, `summary` or `withheld`, `text?`, `add?`, `parent?` | `withheld` never carries text |
| `say` | `id`, `text?`, `add?`, `final?`, `parent?` | the bot's own words. A record carries `text` or `add`, never both |
| `tool` | `id`, `kind`: `command`, `read`, `edit`, `search`, `web`, `mcp`, `agent` or `other`, `name`, `title`, `state`: `running`, `ok`, `failed`, `denied` or `ended`, `why?`, `exit?`, `ms?`, `output?`, `add?`, `files?` [{`path`, `change`, `patch?`, `cut?`}], `parent?` | `title` is one line: the command, path or query. `ended` means finished with a result we cannot show, `why` says why. `change` is `add`, `update` or `delete`. A record carries `output` or `add`, never both |
| `plan` | `id`, `items` [{`text`, `state`: `open`, `now` or `done`}] | replaces the whole list |
| `usage` | `id`, `in?`, `out?`, `thinkingTokens?`, `costUsd?`, `scope`: `step` or `run` | sums only over `step` records with different ids. Claude gives a `run` record at the end only |
| `note` | `level`: `info`, `warn` or `error`, `text` | retries, refusals, provider errors |
| `gap` | `why`: `line-too-long`, `file-full`, `recorder-behind`, `recorder-stopped` or `unread`, `count?` | says what is missing |
| `end` | `outcome`: `completed`, `awaiting-decision`, `refused` or `failed`, `reason?` | always last when the runner lived. `reason` stands with `refused` and `failed` only. A run the operator stopped is `failed` with the reason `stopped-by-operator` |

- Cutting: title 200 characters, thinking and speech 16 KB, output 16 KB, patch 32 KB. The start and the end stay, `cut` {`at`, `lines`, `chars`, `byCli?`, `more?`} says what went. `byCli` marks output the CLI had already cut, where no count is shown. `more` marks a command at work that printed more than its live lines show. `at` is then the count of lines shown, and `lines` and `chars` are 0. Images become "(image, not shown)".
- A Codex run with its own worktree also carries `patch` on edit files. It starts with `# all changes so far`.
- File size: from 4 MB bodies are cut to 500 characters, at 8 MB one `gap`, then only small closing records for open steps and `end`.
- No step stays `running` for ever: an oversized result closes its step as `ended`, and the runner closes every open step before `end`.
- Order is order of arrival. Parallel calls pair by `id`.
- Live text: a `thinking` or `say` that still grows comes as records with `add`, the letters to put at its end. The finished record with the same `id` carries the whole `text` and replaces them. A reader that does not know `add` shows the finished step alone.
- Live output: a `tool` of the kind `command` with the state `running` carries `add` too, for its output. Only finished lines come, each in its last state when a carriage return wrote over it. They hold 16 KB at most. After that, or when the runtime sends only the end of a long output, one record with `more` in `cut` comes and no further line. The result carries the whole `output` and replaces the live lines. Only Pi sends output while a command works.
- Every letter in `add` passed the hold-back rule (section 3, rule 1). So a text without blanks shows at its next line break or at its end. There are no live records for a text past 16 KB or once the file has 2 MB, and none for a text that no longer begins with what was shown, such as a line that a carriage return writes over. The finished record still comes.
- Readers ignore unknown fields and types. A removed or renamed field raises `v`, and a reader that meets a higher `v` says so.
- Old app: ignores the file and the new `progress.step`. Old run: "No steps were kept for this run." Old CLI with a new app: the verb exits 2, the app says "This bots runtime has no live view yet" and keeps today's row. The screen contract number stays 2, since a bump forces a rebuild (CLI:5204-5211).

## 2. Reading it live
`bots show <bot> --follow [--run <run-id>] [--after <seq>] [--jsonl]`. Without `--jsonl` it prints readable text. It is one node process that stays open, looks at the file size every 250 ms, prints whole new lines and stops at `end` or when the runner is gone. It loads no secret store, since the file is already clean. Without `--run` it takes the run in flight, else the newest one. It opens the file again when the file behind the name changes. After `end` it exits, and the app starts a new read when the poll shows a new run. The app holds at most one, for the shown bot, on its own thread (precedent: APP/src/cli/write.rs:441-593). Other bots get `progress.step` {`kind`, `title`, `since`} in the normal poll. No new process per refresh.

`progress.step` is the newest running tool. If none runs, it is the newest `tool`, `thinking` or `say` record. `kind` is the tool's kind, `thinking` or `say`. `title` is the tool's title, or the first line of the thought or the say text cut to 200 characters. A thought without text has the word `Thinking`. `since` is the `at` of the first record with that id. After `end` there is no step.

With `--jsonl` stdout holds only the file's own lines. The exit code and the first stderr line tell the reader how it ended. The full table and its words stand in `003-step-recorder-and-follow/plan.md` section 3.

| Exit | First stderr line starts with | Meaning |
|---|---|---|
| 0 | nothing | `end` was read, or the reader was stopped by a signal or a closed pipe |
| 1 | `bots: follow-incomplete` | the runner is gone and there is no `end` |
| 1 | `bots: steps-unreadable` | the file broke while it was read. A new read with `--after` may work |
| 2 | `bots: unknown option: --follow` | an old CLI |
| 2 | `bots: child-read-refused` | inside a bot run |
| 4 | `bots: no-runs` | the bot never ran |
| 4 | `bots: run-unknown` | `--run` names no run of this bot |
| 4 | `bots: steps-not-kept` | an old run, steps switched off or a runtime without steps |
| 4 | `bots: steps-file-refused` | the file is a link or not a regular file |
| 4 | `bots: steps-version-unsupported` | a higher `v` |

A `--json` verb prints one object by contract (contracts/cli-json.md section 1), so the line stream gets its own switch.

## 3. Rules every phase keeps

1. Nothing raw is ever shown. The recorder removes known secrets, then escape codes and invisible characters, then secrets again, then cuts. It does this on every string of every record, ids, names and paths included. When it fails it writes a `gap`, never the raw text. Live text and live output pass the hold-back rule before that: a text is shown only as far as no later letter can turn its end into a secret, so what stands there is a beginning of the finished text. One case differs: a secret of several lines, or one broken up by a letter that draws nothing, comes later in the text. The finished cleaning then also drops the line numbers of its first line, or the accents of the whole text. The live text still shows no more of the secret, it stops growing there and the finished record replaces it. When the rule fails nothing live is written.
2. The recorder never harms a run. It runs in a worker thread, reads at most 256 KB per tick, skips a line over 1 MB and never touches the child, its pipes or the lease.
3. Steps never leave the machine. No channel message, notice or prompt carries them.
4. Inside a bot run, `--follow` is refused and `progress.step` is left out.
5. `live_steps: false` in the repository config or a BOT.md gives the exact command line of today.
6. A run never ends as completed when its final answer could not be read.
7. Text from a tool is drawn as plain text, never as markdown, a link or a command.

## 4. Places on the screen

| Place | Shows | Owner |
|---|---|---|
| Bots list, second line of a WORKING bot | its current step | 006 |
| Bots list, second line of every other bot | what phase 002 puts there | 002 |
| Chat, while a run works | time, step count and the last steps, three below 60 columns | 006 |
| Full view, `Ctrl+T` | every step, folded | 005 |

- An open question always goes before the live view. Below 80 columns the question takes the whole page and the live view keeps a line that says a question waits.
- Below 60 columns the app shows one thing at a time: the list, the page or the live view.
- Until phase 006 is built, the second line of a working bot stays as phase 002 leaves it. Phase 002 does not fill it with the bot's last output, because the current step takes that place.

## 5. Documents two phases change at the same time

The runtime line (001, 003 and 004) and the app line (002 and 005) run beside each other in one worktree. Their code does not overlap. Three documents of the hub do: `USER-GUIDE.md` and `ARCHITECTURE.md` (002, 003 and 004) and `manual-testing-playbook/manual-testing-playbook.md` (002 and 004).

- Only one builder at a time edits such a document. The lead says who.
- Read the file again right before the edit and change only the lines of your own phase. Find a place by its words, since line numbers move.
- A check with `git status` or `git diff` judges the files of its own phase only. Changes of other phases stand in the same worktree.

## 6. Questions, answers and permissions (phase 008)

The shapes as they are built. Code that reads or writes one of them follows this section, and a change of a shape starts here. The drawings with the reasons stand in `008-design-perfection/design/drawings.md`, sections 2.1, 2.5, 2.13 and 3. "New" means that phase 008 added it. `SA` is `B/standing-permission.ts`. A reader ignores fields it does not know, with one exception: `validateNeedsYouItem` in `B/needs-you.ts` refuses a question with a key outside `ITEM_KEYS`. So each new field of 6.1 joins that list and an older runtime cannot read a new question. A missing field means an older runtime and never opens a yes or a permission by itself.

### 6.1 The question on disk: `needs-you/<item id>.json`

| Field | Type | Meaning |
|---|---|---|
| `asks` | `approval` or `answer` | New. Set once, when the bot asks. An `answer` never approves an action |
| `approvedArgs`, `shownArgs` | text or absent | In the tree. The canonical `[ARGS]` text as `scanAnswer` left it. The first for send, merge, deploy and credentials, the second for every other kind. Together they are called the action |
| `actionDigest` | 64 hex characters or absent | New. SHA-256 of the UTF-8 bytes of the action, for every kind. Absent when nothing was shown |
| `masked` | bool | New. The action holds a `[redacted: ...]` stretch. No yes is taken |
| `commandKinds` | list of kinds | New. What the command table of drawing section 2.5 finds in `command`. Empty for a script, absent without a command |
| `basePrompt` | text | New. The prompt of the first run of the chain. Each resume is built from it and never from `prompt` |
| `earlier` | list of {`question`, `answer`} | New. The older questions of the chain, the oldest first. They approve nothing |
| `notice` | `fatigue`, `config-changed`, `spend`, `failure` or absent | New. Which card of drawing section 2.10 it is |
| `changedKeys` | list of {`key`, `before`, `after`} | New, with `notice` `config-changed`. Cleaned of secrets. `before` is null when it is not known |
| `askedAgain` | word or null | In the tree. New words: `expired`, `other-action` |
| `askedAgainAt` | instant or absent | New, with `expired` only |

### 6.2 The question for the app: one row of `bots inbox --json`

The fields of today stay. `question` keeps the text with its `Arguments:` line for older apps.

| Field | Type | Meaning |
|---|---|---|
| `asks` | as on disk | New. For an item without the field the runtime works it out: `approval` with an action, else by the rule of drawing section 2.1 |
| `asked` | text | New. The bare question |
| `args` | JSON or null | In the tree (`itemPermissionFacts`). The parsed action |
| `masked`, `commandKinds`, `notice`, `changedKeys`, `askedAgain`, `askedAgainAt` | as on disk | |
| `kindShown` | kind or null | New. The kind for `hello wants to ...`. Null means `hello asks` |
| `yesNo` | bool | New. An `answer` question that a plain yes or no settles, so its card has the rows `Yes` and `No` |
| `clash` | {`row`: `other`, `also`, `unsaid` or `not-shown`, `command`: kind or null, `question`: kind or null} or null | New. The row under the command. The app has the words, the runtime has the check |
| `where` | {`kind`: `checkout` or `copy`, `path`, `branch`: text or null} or null | New. `path` has `~` for the home folder. Never taken from the bot's words |
| `standing` | see 6.4 | |
| `proposal` | {`bot`, `type`?, `fact`?, `name`?, `path`?, `body`?, `placeholder`?, `draftPath`?, `draftDigest`?} or null | New. For `MEMORY`, `SKILL` and `TEST`. A test also has `expected`, what its answer must hold. `draftDigest` is SHA-256 of the bytes of the draft file and `body` is these bytes as text |

`bots show <bot> --answered --json` gets `args`, `asked` and `surface` on each answered item. `surface` is `terminal` or `channel:<name>`, as the answer stores it today. An answer from the app is `terminal`.

### 6.3 The permission on disk: `grants/<grant id>.json`

One store. The files, the lock and the history stay with `B/state-root.ts`, and SA decides. `schemaVersion` stays 2, since version 2 has not left this branch. A file of version 1 and a file of version 2 without `covers` grant nothing.

| Field | Type | Meaning |
|---|---|---|
| `schemaVersion` | 2 | |
| `grantId` | text | New form: `<bot>.<kind>.<first 12 characters of the digest>`. The digest is `actionDigest` for an action and SHA-256 of `<type>:<value>` for a place. So a second command does not replace the first. The pass keeps its id of today |
| `botId`, `kind`, `grantedBy`, `grantedAt`, `expiresAt` | as in the tree | It ends 1 to 24 whole hours after it was given, the pass after 1 hour |
| `covers` | `action` or `place` | New. Always there, but not on the pass. `kind` is reserved and refused until the operator chooses it |
| `actionDigest` | 64 hex characters | New, with `covers` `action` |
| `action` | text | New, with `covers` `action`. The action, for the page of permissions. It holds no stored secret, because a masked action gets no permission |
| `target` | {`type`: `recipient`, `channel` or `domain`, `value`} | In the tree. With `covers` `place` |
| `approvalKey`, `checkout`, `itemId` | text | In the tree. A changed bot or another checkout ends it |

It answers a later question only when `standingReach` offers one for that question, the kind is the same, and the action digest is equal or the question and its details name exactly that one place. Details name a place only when each field is a known receiver field that holds that place or a known text field (`message`, `messages`, `text`, `body`, `subject`, `content`, `caption`, `title`, `file`, `path`, `document` or `attachment`), and any other field name gives `no-place`. Every grant ends after 20 answers (`GRANT_MAX_USES`), the pass too. The pass answers no masked or cut action, no command that differs from its question and no two actions in one question. The digest is compared by the runtime at the question and again when the new run starts.

A bot can hold several permissions of one kind. So a reader lists the folder and never builds the one file name from bot and kind: the search for one that fits, the list, `recordGrantUse`, the take back and `revokeBotGrants`, which `bots enable` calls. A file counts only when its name equals its `grantId` and the last part of the id fits the full digest or the place inside it.

History lines in `grants-history.jsonl` get `covers`, `actionDigest` and `action` on `issue` and `replace`, so an ended one can still be shown.

### 6.4 What a card may offer: `standing`

| Shape | Fields |
|---|---|
| an offer | `offer` true, `kind`, `covers`, `target` (null with `action`), `maxHours` |
| none | `offer` false, `because` |

`because`, the first that fits in this order: `kind-always-asks`, `has-options`, `command-differs`, `not-shown`, `masked`, `cut`, `two-actions`, `not-listed`, `details-change`, `no-place`, `odd-letters`, `plan`, `kind-unknown`, `full-access`, `unsafe-state-folder`. New in it: `command-differs`, `not-shown`, `masked`, `cut`, `not-listed`, `details-change`, `kind-unknown` and `plan`. `has-arguments` is gone. `standingReach` is the only check. The card, the answer and the runner call it with the question and the action together.

Giving a permission can still be refused after the card. These names come from the same file: `grant-kind-always-asks`, `grant-kind-too-wide`, `grant-target-required`, `grant-target-invalid`, `grant-question-unclear` and `grant-item-unsupported`. The last carries the `because` of above where there is one, else `ungated`, `options`, `answer` or `definition-unapproved`.

### 6.5 The list of permissions: `bots grants list [--all] --json`

Each row of `PermissionRow` gets `covers` and `action` (null with `place` and on the pass). `uses` counts up to `maxUses`, a new number, 20 today. `state`, `endedBecause`, `lastUsedAt` and `lastRunId` stay as they are. `bots grants revoke <id> --json` keeps `grantId` and `reopenedItemId`.

### 6.6 Answering: `bots answer <id> <text>`

| Option | Meaning |
|---|---|
| `--scope once`, `--scope deny`, `--scope always --expires <hours> [--target <type>:<value>]` | In the tree. On `asks` `answer` no scope is needed. A bare `no` is an answer there and no longer refused with `answer-scope-required`. `always` is refused with `grant-item-unsupported` |
| `--hold <seconds>` | New, 0 to 60. Writes `notBefore` on the resume request. The app sends 10 |
| `--take-back` | New, without a text. Takes the answer and a permission given with it back until the new run has started. Prints `{"version":1,"id":"<id>","result":"reopened"}`, or `already-started` or `expired`. From the terminal and the app only, by a person who may answer for this bot. Refused inside a bot run |
| `--shown <digest>` | New, for proposals. Refused when `draftDigest` differs |

| New refusal | When |
|---|---|
| `approval-needs-yes` | `asks` is `approval`, the scope is `once` and the text is not `approve` or `yes` |
| `approval-masked` | a yes on a masked action |
| `approval-not-shown` | a yes from a chat on an action its message did not hold whole. The runtime asks `B/approval-text.ts` again with the limit of that channel and `B/run-changes.ts` for a changed tree. A decision with `asks` missing is refused too, since its message was sent by an older runtime. So is `confirm` on a skill or a test, whose text no chat shows |
| `proposal-changed` | the draft is not the one that was shown |
| `answer-too-long` | more than 2,000 characters |
| `shown-unsupported` | `--shown` on something that is no skill and no test |
| `hold-invalid` | `--hold` is no whole number from 0 to 60 |
| `answer-unwritten` | the answer could not be stored |
| `take-back-terminal-only` | `--take-back` from a chat |
| `take-back-unsupported` | the answer is of a kind that cannot be taken back |

A run that asks with an action whose next prompt would not fit ends as failed with `action-too-long`, and no item is written.

### 6.7 The changed files: `change` in `bots run show --json`

`{state, files, folders, added, removed}` or null when the run kept no copy and may not write.

| Field | Type | Meaning |
|---|---|---|
| `state` | `read`, `too-large`, `failed` or `not-measured` | |
| `files` | list of {`path`, `status`, `linkTo`?, `top`, `added`, `removed`, `patch`?, `cut`?} | `status` is `new`, `changed`, `deleted`, `mode` or `link`. `added` and `removed` are null for a binary or too large file. `top` marks the files that stand on top. Sorted as drawn |
| `folders` | list of {`path`, `new`, `changed`, `deleted`} | only above 200 files. Then `files` holds the top group alone |
| `added`, `removed` | numbers or null | the sum |

Limits: 200 names, 64 KB for one patch, 1 MB for all patches and 30 seconds. Git never runs inside the tree of the bot. Every path and patch is cleaned of stored secrets.

### 6.8 Small fields

| Where | Field | Meaning |
|---|---|---|
| a bot in `bots status --json` | `resumePending`: bool | New. An answer waits for its run, in the inbox or claimed |
| `checkout.waitingElsewhere[]` in `bots status --json` | `checkout`: path or null | New. The folder to open. Absolute |
| `progress.step` (section 2) | `running`: bool | New. False means the step has ended. For a thought `title` is the first line of its text. When the start of a long growing thought is no longer in the part of the file that is read, the title starts in the middle |
| `thinking` in `events.jsonl` (section 1) | `ms`: number or absent | New. How long it took, from Claude Code and OpenCode only |

### 6.9 Rules of phase 008

1. A yes, a permission and the pass are given to what was shown and never to the words around it.
2. The app decides nothing about a question. It draws `asks`, `standing`, `clash` and `where` and never reads a kind, a place or a command out of a text.
3. An older yes approves nothing in a later run of the same chain.
4. No permission is given from a chat, inside a bot run or without a yes on an open question.
5. A no goes back to the bot as its next instruction, for every kind.
6. A chat offers YES and NO for an approval or NO alone, never the bot's replies. For a skill or a test it offers `reject` alone. The prompt it stores holds the same choices, so a typed `yes` or `1` cannot approve where only NO was offered.
