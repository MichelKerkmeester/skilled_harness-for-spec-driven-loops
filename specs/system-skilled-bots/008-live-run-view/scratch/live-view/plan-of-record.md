# Live run view: build-ready plan

Status: PROPOSAL, 2026-12-22. Nothing in the repository changed. Read at commit 88e52e0408b.
Paths: B = `.skilled/skills/system-skilled-bots/runtime/lib`, EA = `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts`, FO = `.skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs`, CLI = `.skilled/bin/bots.cjs`, APP = `.skilled/skills/system-skilled-bots/runtime/bots-tui`.
Evidence folders sit beside this file: `h1-runner` … `h6-app`, `proto`, `mockups`.

## 1. Answer
The runner turns each runtime's own output into one short list of steps while the run goes, hides known secrets before anything is written, and saves it as `events.jsonl` in the run folder. A new read, `bots show <bot> --follow`, prints that list live. The app holds one such read for the bot on screen and draws it in three depths: a line in the bots list, a short block in the chat, a full view on `Ctrl+T`.

Not possible, whatever we build: raw thinking from Codex and Claude (the providers do not hand it out, only summaries), live steps from the E2B and Daytona remote sandboxes as our adapters stand (they return all output at the end), steps of delegated cloud runs (they write no log here).

## 2. What each runtime gives
The bot runtimes are the five kinds in `system-deep-loop/runtime/lib/deep-loop/executor-config.ts:11-18`. `native` is refused for bots (B/posture.ts:193-196).

| | Codex 0.177.4 | Claude Code 2.1.355 | OpenCode 2.5.1 | Pi 1.11.0 | Vibe 3.2.4 |
|---|---|---|---|---|---|
| Printed today | final answer only, at the end. CONFIRMED source, FO:4622 | live events. CONFIRMED run against a fake server, FO:4666 | live events. CONFIRMED same way, FO:4898 | final answer only, at the end. CONFIRMED source, FO:5106 | final answer only, at the end. CONFIRMED source, FO:5347 |
| Source to use | `exec --json` | same stream | same stream | session file (documented v3) | `--output streaming` |
| Thinking | summary at most, never raw. Off today: bundled GPT-6 models default to summary `none`, and all 26 reasoning items in the one saved session are empty and encrypted. Text after switching summaries on for `gpt-6-luna`: UNKNOWN, one paid call | summary at most. Today the stream carries empty thinking blocks and short progress notes. With `showThinkingSummaries` on, the request asks for summaries: CONFIRMED against a fake server. Text under the operator's subscription login: UNKNOWN, one paid run | none today, `--thinking` adds it: CONFIRMED. Whether a given provider sends text: UNKNOWN per model | text the provider sends, full or summary by provider: CONFIRMED source | sent as whole blocks: CONFIRMED source. Full or summary: UNKNOWN, one paid run |
| Tool call shown when it starts | yes, CONFIRMED source | yes, CONFIRMED | no, only when it ends, CONFIRMED (a 9 second command stayed silent) | yes, the call is saved before it runs, CONFIRMED source (`agent-session.js:866-873`, `session-manager.js:825-844`) | no, CONFIRMED source |
| Arguments | yes | yes | yes | yes | yes |
| Output while a command runs | no, only at its end, CONFIRMED | no, CONFIRMED | no, CONFIRMED | not in the session file. The event stream has it | no |
| Exit code | yes | only as text in the output, and the CLI itself cuts output at 30,000 characters | yes | failed flag, code in the event stream only | no code, success flag |
| File edits | paths only, CONFIRMED | real diff, CONFIRMED | real diff for edits, not for new files, CONFIRMED | real diff for edits, not for new files | old and new text |
| To-do list | yes | task tools yes, `TodoWrite` is reported disabled | no to-do tool offered in our test run | none built in | UNKNOWN, one run |
| Tokens and cost | tokens at the end of the turn, no price | both at the end. Message counts repeat on each line, so a live sum would be wrong | both per step | both per message | only in the export file at the end |
Evidence: h2-codex/notes.md, h3-claude-opencode/notes.md and fake/, h4-pi-vibe/notes.md. "Fake server" means the installed CLI ran against a scripted local server with invented content and no model.

## 3. What the runner does today
- The child writes `stdout.log` itself (EA:1998-2007). It is live and RAW. Stderr stays in memory until the end (EA:2207-2214). `onStdout` and `onStderr` fire once, at close (EA:2062, 2072).
- Secrets are removed only after the child exits: `scanRunOutput` (B/runner.ts:1210), one call at B/runner.ts:2957. A runner killed mid-run leaves the raw log (1549-1587 and 1727-1743 skip the scan).
- The rule is a literal match of known values, minimum 8 characters, plus encodings for vault values (B/runner.ts:1104-1129). The key shapes at B/dispatch.ts:113-125 are not used on output. Gateway, egress and GitHub run tokens are not in the set.
- An existing bug, separate from this feature: a stored secret of several lines, printed as plain text, is missed by today's end-of-run scan, because `unwrapEncodedRuns` removes the line breaks the stored value still has (B/runner.ts:1142-1144, reproduced with the real matcher in `h7-challenge/multiline.mjs`). It deserves its own fix whether or not this plan is approved.
- `RunProgress` is worked out per read from log size, time and the last event word (B/run-control.ts:172-219). It carries no text by a rule at B/run-control.ts:8-11.
- Run folders: 200 kept per bot, by count (B/repo-config.ts:172).
- The one-second control timer already tails the log for the stuck check (B/runner.ts:2725-2775, B/stuck-judge.ts:187-208). That is the pattern to copy.

### This reverses an earlier rule
"Progress never carries output text" (B/run-control.ts:8-11, `004-continuous-improvement/003-open-items-closeout/005-logic-recommendations/spec.md:194`, `004-continuous-improvement/004-chat-ux-redesign/002-chat-and-font-build/002-stop-and-progress/spec.md:91`) was a deliberate safety choice by the builder, because live text is not yet redacted. No operator decision backs it: question Q188 offered "seconds only" or "a progress feed" and did not mention content. The plan keeps the reason and removes the obstacle: text is redacted before it is written. Tool-call rows were deferred for want of an owner (`016-improvement-research/006-terminal-ux-research`), not refused. "No stream" for chat replies (`010-conversations/goal.md:48`) stays: the steps never enter the conversation file. No statement about thinking was found.

## 4. Source options compared
| | Machine-readable output | The CLI's own session file | A reader that redacts on the fly, no runner change |
|---|---|---|---|
| Live | whole steps as they end, starts too for Codex and Claude | whole records, no start for Codex commands | same as the log |
| CLI updates | documented for Codex, Claude, OpenCode. Codex renamed one field between 0.160 and 0.177 | internal for Codex and Claude, documented for Pi | same as the log |
| Sandboxed and remote | local sandboxes live, remote ones at the end | not reachable from a remote sandbox | same |
| Final answer | changes for Codex and Vibe, so it needs its own path | untouched | untouched |
| Output cap | more bytes count towards `max_output_mib` (B/runner.ts:2741) | untouched | untouched |
| Stall check | better: the log grows per step | unchanged | unchanged |
| Disk | output is kept once more, capped | small copy | none |
| Secrets | known set is in the runner's memory (B/runner.ts:2440-2442) | same | the reader does not know the runner's environment or run tokens. This rules it out |

Recommendation: machine-readable output for Codex, Claude, OpenCode and Vibe, the session file for Pi. Pi's event stream repeats command output every 100 ms, up to 50 KB each time, and its session file is documented, already written today, and leaves the final answer alone.
Codex keeps its final answer safe with `-o <run folder>/final-answer.txt`, which Codex writes itself after a good turn. A bot's question is then read from that file and not from the event format. Without this a changed event format could turn "the bot asked something" into "completed" (B/dispatch.ts:961-978). That is the riskiest change in the plan.

## 5. Contract: `events.jsonl`, version 1
One JSON object per line, appended only, in `<run folder>/events.jsonl`, mode 0600. `v` is 1, `seq` counts from 1 without holes, `at` is the runner's arrival time. Records with the same `type` and `id` update each other: a later one replaces only the fields it carries.

| type | Fields | Notes |
|---|---|---|
| `task` | `text` | what the bot was told for this run, written by the runner, folded. Without it a scheduled run opens with no context |
| `run` | `runId`, `runtime`, `source`, `model?`, `shares` {`thinking`: `text`, `summary`, `none` or `unknown`, `toolStart`: bool, `diff`: `patch`, `text`, `paths` or `none`, `cost`: `step`, `end` or `none`} | always first. Tells the view what this runtime cannot show |
| `thinking` | `id`, `form`: `text`, `summary` or `withheld`, `text?`, `parent?` | `withheld` never carries text |
| `say` | `id`, `text`, `final?`, `parent?` | the bot's own words |
| `tool` | `id`, `kind`: `command`, `read`, `edit`, `search`, `web`, `mcp`, `agent` or `other`, `name`, `title`, `state`: `running`, `ok`, `failed`, `denied` or `ended`, `why?`, `exit?`, `ms?`, `output?`, `files?` [{`path`, `change`, `patch?`, `cut?`}], `parent?` | `title` is one line: the command, path or query. `ended` means finished with a result we cannot show, `why` says why |
| `plan` | `id`, `items` [{`text`, `state`: `open`, `now` or `done`}] | replaces the whole list |
| `usage` | `id`, `in?`, `out?`, `thinkingTokens?`, `costUsd?`, `scope`: `step` or `run` | sums only over `step` records with different ids. Claude gives a `run` record at the end only |
| `note` | `level`: `info`, `warn` or `error`, `text` | retries, refusals, provider errors |
| `gap` | `why`: `line-too-long`, `file-full`, `recorder-behind`, `recorder-stopped` or `unread`, `count?` | says what is missing |
| `end` | `outcome`, `reason?` | always last when the runner lived |

- Cutting: title 200 characters, thinking and speech 16 KB, output 16 KB, patch 32 KB. The start and the end stay, `cut` {`at`, `lines`, `chars`, `byCli?`} says what went. `byCli` marks output the CLI had already cut, where no count is shown. Images become "(image, not shown)".
- File size: from 4 MB bodies are cut to 500 characters, at 8 MB one `gap`, then only small closing records for open steps and `end`.
- No step stays `running` for ever: an oversized result closes its step as `ended`, and the runner closes every open step before `end`.
- Order is order of arrival. Parallel calls pair by `id`.
- Whole steps only, no word-by-word text: a secret split over two pieces would slip through.
- Readers ignore unknown fields and types. A removed or renamed field raises `v`, and a reader that meets a higher `v` says so.
- Old app: ignores the file and the new `progress.step`. Old run: "No steps were kept for this run." Old CLI with a new app: the verb exits 2, the app says "This bots runtime has no live view yet" and keeps today's row. The screen contract number stays 2, since a bump forces a rebuild (CLI:5204-5211).

### Reading it live
`bots show <bot> --follow [--run <run-id>] [--after <seq>] [--jsonl]`. Without `--jsonl` it prints readable text. It is one node process that stays open, looks at the file size every 250 ms, prints whole new lines and stops at `end` or when the runner is gone. It loads no secret store, since the file is already clean. Without `--run` it takes the run in flight, else the newest one. It opens the file again when the file behind the name changes. After `end` it exits, and the app starts a new read when the poll shows a new run. The app holds at most one, for the shown bot, on its own thread (precedent: APP/src/cli/write.rs:441-593). Other bots get `progress.step` {`kind`, `title`, `since`} in the normal poll. No new process per refresh.
A `--json` verb prints one object by contract (contracts/cli-json.md section 1), so the line stream gets its own switch.

## 6. Safety
| Risk | Handling |
|---|---|
| Secrets in live output | On every string of every record, ids, names and paths included: redact, remove escape codes and invisible characters, redact again, then cut. Numbers must be numbers. The repository's matcher runs on the text as it stands and on the joined text. Values of several lines are also matched line by line. Environment values get the same encodings as vault values. Added: key shapes, private key blocks, signed tokens, bearer tokens, passwords inside stored addresses and this run's gateway, egress and GitHub tokens. If the recorder fails, it stops and writes a `gap`. Raw text is never shown instead. The end-of-run scan still walks the file |
| What can still slip through | a secret nobody stored that looks like nothing known, a value shorter than 8 characters, a value a tool prints in pieces over two steps or in an encoding we do not know. The page must say this |
| Escape codes in tool output | the recorder removes them, the app cleans again before drawing. `text::printable` (APP/src/text/mod.rs:31) alone would draw litter |
| Instructions hidden in tool output | shown as plain text, never as markdown, a link or a command. The app runs nothing from it and puts none of it into a prompt, `a` "ask why" included |
| One bot reading another's steps | `--follow` refuses inside a bot run like `runs show` (CLI:5657), and `progress.step` is left out there. This is a marker, not a wall: a bot runs as the same user and can open the file |
| A bot swapping the file | the runner creates it before the child starts with create-new and no-follow and keeps that handle. The reader refuses links and non-files. A bot can still write misleading lines, as it can in its own output |
| Steps leaving the machine | channel messages and notices never carry steps. A test holds that |
| Retention | the file lives and dies with its run folder, 200 per bot. Worst case 1.6 GB per bot, set by the cap |
| The recorder harming a run | reading and cleaning run in a worker thread, so slow text cannot hold up the stop button, the output cap or the lease heartbeat, which share the runner's main loop. 256 KB per tick, 1 MB per line, only expressions whose cost grows in line with the text. A bad event is skipped and counted. Only a write error ends recording. It never touches the child, its pipes or the lease |

## 7. Screen
Mockups: `mockups/frames.txt`, checked by `mockups/mocks.mjs` (each row fits, only the app's glyphs).
- **Full view.** `Ctrl+T` opens and closes, also "Live view" in the command menu. Below 100 columns it takes the whole screen, with a one-line strip of the other bots from 60. From 100 columns the bots list stays on the left. No box, no third column (APP/design/DESIGN.md section 5).
- **Keys inside.** Up and Down pick a step, Enter opens or folds it, PgUp and PgDn scroll, End follows the newest, Ctrl+F then n and N search, Alt+J and Alt+K next and previous bot, Alt+N the open question, i run detail, Esc back. `Ctrl+T` and `i` are new and free in this place. `r` stays refresh (APP/src/keys/shell.rs:93-98). The others exist today with the same meaning. Ctrl+T is free in every context (h6-app/notes.md section 6). Not tried in real terminals.
- **Follow.** The view follows the newest step until the reader moves up. Then it holds still and counts "↓ 14 new steps". This needs its own position by step id, since the current full-screen viewer uses a fixed line number.
- **Folded by default.** Failed steps show their last lines, edits up to four changed lines, everything else one line and a count.
- **Honest gaps.** "This model does not share its thinking." stands once at the top. OpenCode and Vibe show "no step reported for 1m 12s", since we cannot know what runs. Nothing is guessed.
- **Chat.** The static `run working` row (APP/src/components/timeline_event.rs:121) becomes a block: time and step count, then the last steps, three below 60 columns. After the run it is one line above the reply.
- **Bots list.** The empty second line of a working bot (APP/src/components/sidebar.rs `panel_detail`) shows its current step. That is how several bots are watched at once.
- **Colours.** Existing inks only: yellow working, green done, red failed, orange for what waits on the operator, thinking in the dim ink.
- **Speed.** Own bounded store, 2,000 steps, wrapped lines cached per width, redraw at most 10 times a second. The chat's line builder re-wraps everything per frame (APP/src/layout/chat.rs:549) and must not carry the stream.

Dependence on the other lead's proposals (ui-review/layout-notes.md, none approved): the view works with today's layout. If "one thing at a time" below 60 columns is approved, the live view becomes the third such screen. Its proposal 4 wants the same second list line for a bot's last output: the step name should take that place, one or the other.

## 8. Phases
Packet: a new top-level phased packet, `specs/system-skilled-bots/008-live-run-view` (007 exists on a branch). It spans runner, CLI and app, so it does not fit the closed 020 packet. Run `recommend-level.sh` before scaffolding. Contract files first (`003-openbot-parity-build/contracts/README.md:19`).

### Phase 1: record the steps and print them. Codex, Claude Code, OpenCode
Smallest phase that shows real thinking and tool calls.
- New `B/run-steps.ts` (pure: readers, redaction, cleaning, cutting) and `B/run-steps-recorder.ts` (worker thread: tail, clean, write).
- `B/runner.ts`: create the file before dispatch, start the worker beside the control timer (2725), last read after the child closes and before the scan at 2957, wait for it at most 2 seconds. Write `end` just before the final record, because the outcome is only known there: 3508 on the normal path, plus the signal and early-failure paths (1549-1587, 1727-1743). The scan replaces a file by renaming a new one over it (1192-1193), so the runner opens `events.jsonl` again before `end`.
- `B/dispatch.ts`: extra arguments in the bot layer, beside `withSessionArgs` (329, 1351), only when the runner asks. Codex `--json -o <file> -c model_reasoning_summary=auto`, Claude `showThinkingSummaries` merged into the one `--settings` value the budget may already pass, OpenCode `--thinking`. The shared builders and the login probe (1713) stay as they are. Claude's long output is read from `tool_use_result.stdout`, which holds more than the short copy. In remote sandboxes only the lineage folder is mapped (B/sandbox.ts:251-259), so the Codex answer file is written there and copied back, or the last message is used.
- `B/dispatch.ts:937-968`: final answer from `final-answer.txt`, then from the last message event, else the run fails as `answer-unreadable`, never as completed. The record keeps the format it ran with, so `runs show` still reads old logs (B/runner.ts:1294-1330).
- Three side effects of Codex JSON to settle in this phase. Cost becomes a real number (B/run-cost.ts:259, 336), so a metered Codex bot with a spending window can now be paused by it (B/runner.ts:3547): wanted, but say it in the release note. The stuck check would end a run after three equal harmless warnings (shown in `h7-challenge/stuck.mjs`): skip `error` items for Codex. The tool-result scan would still record `no-tool-results-in-stream` (B/tool-result-scan.ts:121): give it a Codex reader or a true reason.
- Switch: `live_steps: false` in the repository config or a BOT.md gives today's command line exactly.
- CLI: `show --follow`, child refusal, help. Contracts: `cli-json.md`, `versioning.md`, `refusals.md`, `records.md`. Amend B/run-control.ts:8-11 and the two spec lines above.
- Tests: recorded samples per runtime, a fixture CLI that writes slowly, split bytes, split secrets, colour codes inside secrets, 40 MB line, oversized image result, full file, secrets of several lines, a value in every field, text built to be slow to clean while a stop request must still land within its normal time, recorder error leaves the run untouched, a Codex question still parks the run, missing and empty answer file, provider outage markers in Codex JSON (EA:1487-1517), `max_output_mib` on Codex, switch off gives identical arguments.
- Live check: one short paid run per runtime, on the operator's yes.
- Risks: Codex final answer and question (above). Codex bots with `max_output_mib` reach the cap sooner. CLI updates change a format: then a `gap` of kind `unread` appears and the run goes on.
- The operator sees: `bots show checkout-builder --follow` in any terminal window prints thinking summaries, tool calls, results and diffs as they happen.

### Phase 2: the live view in the app
- New APP/src/cli/follow.rs, state/live.rs, update/live.rs, keys/live.rs, screens/live_run.rs, components/step_row.rs. Changes in data.rs, app.rs, event.rs, model.rs, layout, the command menu.
- Tests: fixture CLI learns `--follow`, golden frames at 24, 32, 40, 60, 80, 100, 120 and 160 columns, ASCII and mono, hostile text per component, the child ends on switch, quit and run end, follow versus scrolled back. `gallery.rs`, `keys/tests.rs`, `design_md.rs`, `terminal-screen.md` and the mockup copies under `specs/` change with it.
- Risks: speed at high step rates (not measured), Ctrl+T in some terminals.
- The operator sees: Ctrl+T opens the full view of any running or finished run.

### Phase 3: chat block, bots list and switching
- `progress.step` in B/run-control.ts, activity.ts and timeline.ts, sidebar.rs, timeline_event.rs, Alt+J and Alt+K inside the view.
- Tests: row budget (`tests/panes/budget.rs`), no step inside a bot run, no step in channel text.
- The operator sees: every working bot's current step in the list, without opening anything.

### Phase 4: Pi and Vibe
- Pi: always name the session (`--session-id` exists at B/dispatch.ts:288), find the file by that id, tail it. Vibe: `--output streaming` plus a final-answer reader. Its completion check reads the export file and stays (FO `validateVibeCompletion`).
- Lift the stall and output limits for the kinds that now write live (B/definition.ts:233) only after a live check.
- The operator sees: all five runtimes in the same view, with their limits stated.

### Phase 5: search and depth
- Search in the view, copy a step, line-level diffs for Codex from the run's own worktree, per file and labelled "all changes so far".
- The operator sees: find any command, file or error in a long run.

Before phase 1 starts, check which runtimes the operator's bots use. The repository has no `bots/` folder, so this is UNKNOWN here. The one saved session is Codex. If Pi or Vibe bots matter most, phase 4 moves up.

## 9. Decisions for the operator
1. May the app show live agent text, now that secrets are removed first? Recommended: yes. This lifts the earlier builder rule. Text arrives in whole steps, not word by word.
2. Ask the providers for thinking summaries? Recommended: yes. It may use some more tokens, how many is not known. Without it Codex shows no thinking and Claude only short notes.
3. Keep the steps with each run, 200 runs per bot, at most 8 MB each? Recommended: yes. Otherwise a finished run cannot be read back.
4. Three short paid test runs in phase 1, one each for Codex, Claude Code and OpenCode? Recommended: yes. They settle the unknown thinking cells and prove the Codex answer path.
5. Start with phases 1 and 2 together, in a git worktree or on the current branch? Recommended: both phases, in a worktree, so unfinished runner code stays away from running bots.

## 10. Prototype (throwaway, `proto/`)
`node test.mjs`: 25 checks pass, the challenge round's attacks included. They are written in the main thread, the worker is not proven. All five runtimes' sample streams fit the contract. Claude and OpenCode samples come from the real CLIs against the fake server, Codex, Pi and Vibe samples are hand-made from their source. Redaction uses the repository's real matcher. It found one real difference: OpenCode 2.5.1 sends no `callID`, so the step id must fall back to the part id.

## 11. Challenge round
A helper who had not worked on the plan attacked it (`h7-challenge/notes.md`). I confirmed the main findings at source or by running them. Changed because of it: secrets of several lines, every field cleaned, slow expressions replaced and moved to a worker, bad events skipped instead of ending the view, `end` written where the outcome is known, large results close their step, no live token count for Claude, Claude's fuller output, Codex answer file in remote sandboxes, the three side effects of Codex JSON, `i` instead of `r`, the `task` record and the rule for which run is followed.
Attacked and held: session resume arguments, the shared builders, `--settings` (bots pass no budget there, B/dispatch.ts:1062-1070), provider outage detection for Codex events, contract compatibility.
Phase 4 notes from it: a resumed Pi run reuses its session file, so start reading at the size before launch. A Pi bot with `seatbelt: required` may have no session file, since `~/.pi` is outside its writable folders (inference).

## 12. Not tested
No real model was called. Thinking text under real logins, real error shapes of Codex, Pi and Vibe, redraw speed, Ctrl+T in real terminals, node start time on a quiet Mac, remote sandbox streaming.
