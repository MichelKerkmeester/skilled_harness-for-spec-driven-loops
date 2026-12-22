---
title: "Shared contract: live run view"
description: "The shapes and rules more than one phase of the live run view uses: the steps file, the follow command, the screen places and the safety rules."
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
| `thinking` | `id`, `form`: `text`, `summary` or `withheld`, `text?`, `parent?` | `withheld` never carries text |
| `say` | `id`, `text`, `final?`, `parent?` | the bot's own words |
| `tool` | `id`, `kind`: `command`, `read`, `edit`, `search`, `web`, `mcp`, `agent` or `other`, `name`, `title`, `state`: `running`, `ok`, `failed`, `denied` or `ended`, `why?`, `exit?`, `ms?`, `output?`, `files?` [{`path`, `change`, `patch?`, `cut?`}], `parent?` | `title` is one line: the command, path or query. `ended` means finished with a result we cannot show, `why` says why. `change` is `add`, `update` or `delete` |
| `plan` | `id`, `items` [{`text`, `state`: `open`, `now` or `done`}] | replaces the whole list |
| `usage` | `id`, `in?`, `out?`, `thinkingTokens?`, `costUsd?`, `scope`: `step` or `run` | sums only over `step` records with different ids. Claude gives a `run` record at the end only |
| `note` | `level`: `info`, `warn` or `error`, `text` | retries, refusals, provider errors |
| `gap` | `why`: `line-too-long`, `file-full`, `recorder-behind`, `recorder-stopped` or `unread`, `count?` | says what is missing |
| `end` | `outcome`: `completed`, `awaiting-decision`, `refused` or `failed`, `reason?` | always last when the runner lived. `reason` stands with `refused` and `failed` only. A run the operator stopped is `failed` with the reason `stopped-by-operator` |

- Cutting: title 200 characters, thinking and speech 16 KB, output 16 KB, patch 32 KB. The start and the end stay, `cut` {`at`, `lines`, `chars`, `byCli?`} says what went. `byCli` marks output the CLI had already cut, where no count is shown. Images become "(image, not shown)".
- A Codex run with its own worktree also carries `patch` on edit files. It starts with `# all changes so far`.
- File size: from 4 MB bodies are cut to 500 characters, at 8 MB one `gap`, then only small closing records for open steps and `end`.
- No step stays `running` for ever: an oversized result closes its step as `ended`, and the runner closes every open step before `end`.
- Order is order of arrival. Parallel calls pair by `id`.
- Whole steps only, no word-by-word text: a secret split over two pieces would slip through.
- Readers ignore unknown fields and types. A removed or renamed field raises `v`, and a reader that meets a higher `v` says so.
- Old app: ignores the file and the new `progress.step`. Old run: "No steps were kept for this run." Old CLI with a new app: the verb exits 2, the app says "This bots runtime has no live view yet" and keeps today's row. The screen contract number stays 2, since a bump forces a rebuild (CLI:5204-5211).

## 2. Reading it live
`bots show <bot> --follow [--run <run-id>] [--after <seq>] [--jsonl]`. Without `--jsonl` it prints readable text. It is one node process that stays open, looks at the file size every 250 ms, prints whole new lines and stops at `end` or when the runner is gone. It loads no secret store, since the file is already clean. Without `--run` it takes the run in flight, else the newest one. It opens the file again when the file behind the name changes. After `end` it exits, and the app starts a new read when the poll shows a new run. The app holds at most one, for the shown bot, on its own thread (precedent: APP/src/cli/write.rs:441-593). Other bots get `progress.step` {`kind`, `title`, `since`} in the normal poll. No new process per refresh.

`progress.step` is the newest running tool. If none runs, it is the newest `tool`, `thinking` or `say` record. `kind` is the tool's kind, `thinking` or `say`. `title` is the tool's title, the word `Thinking` or the first line of the say text cut to 200 characters. `since` is the `at` of the first record with that id. After `end` there is no step.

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

1. Nothing raw is ever shown. The recorder removes known secrets, then escape codes and invisible characters, then secrets again, then cuts. It does this on every string of every record, ids, names and paths included. When it fails it writes a `gap`, never the raw text.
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
