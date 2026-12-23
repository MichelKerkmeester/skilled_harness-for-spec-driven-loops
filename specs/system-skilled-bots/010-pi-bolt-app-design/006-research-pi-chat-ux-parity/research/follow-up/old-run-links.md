# Old run links: the fields that tie a chat message, its run and its steps

## 1. The answer in three sentences

The chain is stored in three places today: a bot reply message carries `runId` and its id is `msg-<runId>`, the run record carries `evidence.runFolder`, and the steps file `events.jsonl` in that folder opens with a `run` record that carries the same `runId`. The chain is complete only for runs from 2026-12-23 on, because the steps recorder was added that day, and it breaks for any run whose folder retention pruned or a re-pin removed, while runs before 2026-11-23 may have no record at all. The smallest change is on the read side and not the storage side: one CLI read that returns a finished run's `events.jsonl` records as JSON, and a TUI change that attaches them under the message whose `run_id` matches instead of dropping the run row it drops today.

## 2. Evidence

Paths are relative to `.skilled/skills/system-skilled-bots/runtime/` unless they start with `.skilled/`.

### Message to run

- [CONFIRMED] `ConversationMessage.runId: string | null` at `lib/conversation.ts:63-71`. The nine stored keys at `lib/conversation.ts:91`. A line whose `runId` is missing or not a string is refused at `lib/conversation.ts:262-264`, so every readable stored message carries the key.
- [CONFIRMED] Human messages are written with `runId: null` at `lib/conversation.ts:205`. Bot messages get id `msg-<runId ?? requestId>` at `lib/conversation.ts:225` and `runId: input.runId` at `lib/conversation.ts:231`.
- [CONFIRMED] The drain writes the reply at `lib/request-drain.ts:384` inside `appendReply` (`lib/request-drain.ts:363`) with `runId: outcome?.runId ?? null`, so a bot message can carry `runId` null today (quarantine or runner-threw, `lib/request-drain.ts:367-368`).
- [CONFIRMED] A chat reply exists only for a chat request with `replyAllowed`: `appendReply` returns null when `conversationId` is null or `replyAllowed` is false (`lib/request-drain.ts:365`). Scheduled runs write no terminal chat message.
- [CONFIRMED] The reverse link, run to human message: a chat request's idempotency key is `chat:<messageId>` (`lib/request-drain.ts:389` and the comment at `lib/request-drain.ts:425`), stored on the run record as `request.eventKey` (`lib/run-record.ts:185`, written at `lib/runner.ts:1963`, read back at `lib/runner.ts:3244`). The field is absent on records written before it existed (`lib/run-record.ts:184-185`).
- [CONFIRMED] The TUI reads messages through `bots chat --transcript --json` (`bots-tui/src/cli/read.rs:295`), which prints the stored messages verbatim including `runId` (`.skilled/bin/bots.cjs:1908-1918`), parsed into `Message.run_id` (`bots-tui/src/model.rs:608-609`).

### Run to steps

- [CONFIRMED] `evidence.runFolder` at `lib/run-record.ts:285-287`. The record is written by `writeRunRecord` (`lib/run-record.ts:864`) and found by id through `findRunRecord` (`lib/run-history.ts:167`).
- [CONFIRMED] Run folders live in the Skilled tree at `join(runRoot(skilledTree), identityKey(identity), 'runs', runId)` (`lib/state-root.ts:2008`), never under the state root, so a lost folder never loses the record (`lib/run-record.ts:7-10`).
- [CONFIRMED] The steps file is `events.jsonl` (`lib/run-steps-recorder.ts:34`), created with its first two records by `createStepsFile` (`lib/run-steps-recorder.ts:200`) when `startStepRecorder` runs (`lib/run-steps-recorder.ts:230`). A kind with no reader gets no file (`lib/run-steps-recorder.ts:231`).
- [CONFIRMED] The file's first record is `type: 'run'` carrying `runId` (`lib/run-steps.ts:1201`), then a `task` record (`lib/run-steps.ts:1202`). Every record carries `v`, `seq`, `at`, `type` (`lib/run-steps.ts:40`). Steps pair by `id` and the file closes with `end` records from `closingRecords` (`lib/run-steps.ts:1243`).
- [CONFIRMED] The only reader of a finished run's steps today is follow: `bots show --follow` finds the record by runId and takes `record.evidence.runFolder` (`.skilled/bin/bots.cjs:4686-4688`), then `followRun` reads `join(runFolder, 'events.jsonl')` (`lib/run-follow.ts:42` and `lib/run-follow.ts:253`). `runs show --json` returns `RunDetail` (`bots-tui/src/model.rs:850`), which has no steps field.
- [CONFIRMED] Live progress reads the steps tail through `readRunStep` (`lib/run-control.ts:220`, tail at `lib/run-control.ts:187`), used for the activity payload at `.skilled/bin/bots.cjs:2208`.
- [CONFIRMED] The TUI follows one run at a time (`bots-tui/src/cli/argv.rs:165`) and keeps one steps state keyed by `run_id` (`bots-tui/src/state/live.rs:40`, `:46`, `:50`).

### How the TUI joins message and run, and what it drops

- [CONFIRMED] The timeline merges messages and runs as separate entries sorted by `at` (`lib/timeline.ts:235`), and `MessageEntry` carries `runId` (`lib/timeline.ts:44-51`).
- [CONFIRMED] The TUI matches a message to its run by `run_id` (`bots-tui/src/state/timeline.rs:351-352`) and then drops one of the two: a run row is skipped when a reply message exists for its run id, unless it is the newest run (`bots-tui/src/state/timeline.rs:246-248`), and a `failed:` message is skipped when the run row tells the same (`bots-tui/src/state/timeline.rs:330-334`). This is the renderer line research.md section 11 names as dropping finished work.
- [INFERRED] Because steps are held only for the followed run and the run row is dropped once the reply lands, no finished run's steps are drawn in the chat today.

### Which stored runs the links are missing for

- [CONFIRMED] Steps files exist only for runs from 2026-12-23: `lib/run-steps-recorder.ts` was added in commit `94f092d35b5` (2026-12-23) and `lib/runner.ts` began calling `startStepRecorder` in the same commit (git log `--diff-filter=A` and `-S`).
- [CONFIRMED] Run records are written from 2026-11-23: `lib/runner.ts` began calling `writeRunRecord` in commit `555101d8c23` (2026-11-23); the contract file itself dates from 2026-11-22 (`6c3db542afa`).
- [CONFIRMED] Conversations exist from 2026-11-28 (`dd8652c2637` added `lib/conversation.ts`) and `runId` was in the file from its first commit (git log `-S runId` shows only that commit), so no stored message predates the `runId` key.
- [CONFIRMED] Retention deletes run folders past a per-bot bound: `planRetention` pushes folders beyond `retention.runFoldersPerBot` (`lib/status-index.ts:711-712`) and `executeRetention` deletes them through `pruneRunFolder` (`lib/status-index.ts:603`, called at `:747`). The default bound is 200 folders per bot (`lib/repo-config.ts:172-178`). The record stays and `readRunRecord` reports the folder present or not (`lib/run-record.ts:909`).
- [CONFIRMED] A re-pin or reinstall of the Skilled tree loses run folders while records survive (`lib/run-record.ts:7-10`, folder path at `lib/state-root.ts:2008`).
- [CONFIRMED] Conversation files are deleted whole by age through `pruneConversationsReport` and `pruneConversations` (`lib/conversation.ts:1120` and `:1146`), driven by `channels.conversationDays` (`lib/repo-config.ts:56-59`).
- [CONFIRMED] The timeline leaves out older runs past 200 (`lib/timeline.ts:151` and `:206`).
- [INFERRED] Runs before 2026-11-23 have no record and no steps file, so nothing stored links them to a message.

### When stored steps are deleted or shortened

- [CONFIRMED] Shortened at write time by `STEP_CAPS` (`lib/run-steps.ts:53-66`): title 200, text and output 16384, patch 32768 characters, one raw line 1048576. Bodies are cut to 500 characters once the file reaches 4194304 bytes (`smallBody`/`smallFrom` at `lib/run-steps.ts:60-61`, applied at `:1019`). The file stops growing at 8388608 bytes and a `file-full` gap record is written (`lib/run-steps.ts:1070-1071`). Growing text is no longer written past 2097152 bytes (`liveUntil` at `lib/run-steps.ts:64`, applied at `:1140` and `:1149`). `cutBody` keeps head and tail and records what was cut (`lib/run-steps.ts:207`).
- [CONFIRMED] Rewritten at end of run: `scanRunOutput` (`lib/runner.ts:1243`, called at `:3157`) walks the run folder and redacts every file in place through `redactFile` (`lib/runner.ts:1211`, a temp file renamed over the original), `events.jsonl` included. Matched secret stretches are replaced by markers; no record is removed. `removeLiveLines` (`lib/live-lines.ts:143`, called at `lib/runner.ts:3149`) rewrites `stdout.log` without the live piece lines.
- [CONFIRMED] Deleted with the run folder by retention (`lib/status-index.ts:603`, `:711-712`, `:747`) or lost to a re-pin (`lib/run-record.ts:8-10`).
- [CONFIRMED] A run with steps switched off or a kind with no reader keeps no file (`lib/run-steps-recorder.ts:231` and the comment at `:313`).

## 3. What follows for the build phases in section 10

- Phase 2 (One transcript) needs no new stored fields for runs from 2026-12-23 on. `message.runId`, `record.evidence.runFolder` and the `runId` inside `events.jsonl` already form the chain. The work is a read path plus a renderer change, which lowers the phase's risk from what research.md section 10 assumes.
- The smallest read addition: one CLI verb, or an extension of `runs show --json`, that returns a finished run's `events.jsonl` records as JSON. It reuses `findRunRecord` (`lib/run-history.ts:167`) and the reading half of `followRun` (`lib/run-follow.ts:253`). The TUI then attaches those records under the message whose `run_id` matches and stops dropping the run row (`bots-tui/src/state/timeline.rs:246-248`).
- Old runs cannot be shown in place from storage. Runs before 2026-12-23 have no steps file, runs with pruned folders have none either, and runs before 2026-11-23 may have no record. For those the app can show only what survives: the reply message text and the record's answer (`lib/run-history.ts:215`). Mark the work unavailable rather than inventing an order.
- Two bounds limit how far back "in place" reaches even after the read path exists: the 200-run timeline cap (`lib/timeline.ts:151`) and the 200-folder retention bound (`lib/repo-config.ts:174`). Both are configuration, not schema.
- Phase 1 (Full-page chat) is unaffected. It needs no runtime fields, as research.md section 10 already states.

## 4. What I could not find out (UNKNOWN)

1. **What runs before 2026-11-23 left on disk in real installations.** The git history sets the boundaries of the code, not of any operator's state root. What would settle it: listing a real state root's records folder and runs folder by date.
2. **Whether an existing installation holds runs whose record exists but whose `eventKey` is absent.** The field is optional on old records (`lib/run-record.ts:184-185`). What would settle it: scanning real record files for the key.
3. **Whether the TUI may read `events.jsonl` directly instead of through the CLI.** The TUI today reads only through `bots` child processes (`bots-tui/src/cli/read.rs`). What would settle it: a design decision recorded in the phase 2 plan.
