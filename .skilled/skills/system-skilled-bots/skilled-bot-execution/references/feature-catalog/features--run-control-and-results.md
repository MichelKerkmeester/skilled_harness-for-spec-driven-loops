---
title: "skilled-bot-execution: Runs, run control and results"
description: "Feature catalog for the runs category of the skilled-bot-execution skill."
version: 1.0.8.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "run record and result ledger"
  - "bot run record"
  - "awaiting-decision exit"
  - "run result event"
  - "bots stop"
  - "stop a bot run"
  - "provider unavailable"
  - "drain lanes"
  - "stall watchdog"
  - "runs show"
  - "activity explain"
  - "watch check"
  - "bots watch check"
  - "watch rule"
  - "threshold precheck"
  - "Steer a running bot"
  - "bots steer"
  - "message a bot while it runs"
  - "steer a live run"
---

# skilled-bot-execution: Runs, run control and results

[All features](feature-catalog.md) · [Run record and result ledger](#run-record-and-result-ledger) · [Run control and recovery](#run-control-and-recovery) · [Watch check](#watch-check) · [Steer a running bot](#steer-a-running-bot) · [Working place line](#working-place-line)

---

## Run record and result ledger

Look here for what one run leaves behind. Every run writes one record under the user-level state root, and a dispatched run sends one result event through the deep-loop append gateway.

### How it works

#### The record

- The record is the join every later surface reads. The queue links a request to its run through it, delivery appends to it and the status index is built from it.
- It lives outside the run folder, so losing a run folder to a re-pin or a reinstall never loses the record.
- A record carries the bot and repository identity, the request it answers, a dispatch summary, the budget, the honored posture, the exit with its reason and failure class, the evidence locations, any worktree evidence and the delivery entries.
- Its strings reuse the existing stop, failure and delivery vocabularies.
- Failure classes are `author`, `operator`, `environment`, `hub` and `budget`.
- The one value it adds is `awaiting-decision`, a terminal exit for a run that parked a question.
- Every record write advances the identity's generation stamp.

#### The result event

- A run that dispatched ends on exactly one result event of type `skilled-bots.run.result-recorded`, written through the deep-loop mode append gateway rather than appended by hand.
- The gateway validates the event, authorizes it under the bots policy, admits it by an authority record under the user-level state root and stores it under an idempotency key derived from the run id.
- A failed write is retried by re-sending the same event, so a re-sent event is stored once and the run is never dispatched a second time.

### Limits

- A run refused before dispatch ends with one record and no result event. The same holds for a run closed on a fenced, reclaimed or signalled lease or by a throw. Each of those records leaves `resultEventId` null.
- A run whose result event cannot be recorded fails with one record and no lease left behind.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/lib/run-record.ts` | Code | Record shape, vocabularies, validation and write |
| `.skilled/skills/system-skilled-bots/backend/lib/result-ledger.ts` | Code | The bots registration with the append gateway and the bounded re-send |
| `.skilled/skills/system-skilled-bots/backend/tests/run-record.vitest.ts` | Test | Record shape, the awaiting-decision exit and worktree evidence |
| `.skilled/skills/system-skilled-bots/backend/tests/result-ledger.vitest.ts` | Test | Event registration, idempotent storage and re-send |
| `.skilled/skills/system-skilled-bots/backend/tests/runner.vitest.ts` | Test | A re-sent result event is stored once with no second dispatch |

### Related

- [Bot runner](features--running-a-bot.md#bot-runner) - the runner that writes the record and the event
- [Status index](../../../skilled-bot-status/references/feature-catalog/features.md#status-index) - the index built from these records

---

## Run control and recovery

A run that went wrong used to be found by its process id and ended by hand, a provider outage counted as a crash, and a row said "failed" without saying why. These pieces let an operator end a run with one command, let the queue wait out a provider that is down, and put the reason on every row.

### How it works

#### Provider outage waits

- A run whose executor printed a usage-limit, rate-limit or outage marker on a failed exit is recorded with exit `provider-unavailable`, class `environment` and the marker as `exit.detail`.
- The drain puts its request back with `"waitCause": "provider-unavailable"`, no attempt counted and a not-before time at least ten minutes on.
- When the provider's output states a reset time later than that ten-minute floor and at most seven days ahead, the drain waits until the stated reset time instead.
- A missing, past, unparseable or further reset keeps the ten-minute floor.
- Such a queued run counts toward no failure streak, raises no failure notice and sends nothing to the bot's targets, because the queue runs it again.
- A scheduled or manual run has no retry, so its provider refusal counts and tells the failure targets.
- A chat sender is told the message waits until the provider is back.

#### Postcheck

- A bot may declare `postcheck: <command>`.
- After a clean run the runner runs it in the run's working folder with the precheck's rules.
- A non-zero exit records the run as failed with reason `postcheck-failed`, class `author` and the check's output as detail, and the drain does not retry it.

#### No-update answers

- An answer with a line starting `[NO-UPDATE]` completes the run and sets `"noUpdate": true` on its record.
- Delivery skips the bot's declared targets, and a chat that asked still gets its reply.

#### Orphan triage

- A claim whose drain died is judged by dispatch evidence: a lease side file naming the request, or a record of the request from a run that started after the claim.
- With no evidence, the request goes back to the inbox with one attempt counted, while attempts remain.
- With evidence it is quarantined as `claim-orphaned` with the evidence in its detail, because running it again could repeat work that already happened.

#### Opt-in recovery

- A bot whose `BOT.md` says `recovery: true` gets an orphan with evidence run again instead, at most twice per request in 24 hours, counted apart from its attempts.
- The request goes back with `recovery: {runId, at}` and the drain prints `<request id> retry`. `claim-recovered` is the reason the drain result carries and is not printed.
- The recovery run's prompt names the interrupted run and tells it to check what already happened before it acts, and its record keeps `request.recoveryOf`.
- A `cli-pi` or `cli-claude-code` run reopens the interrupted run's session when the harness holds it.
- A third orphan in the window is quarantined with `recovered twice in the last day`.
- When the evidence names no run, the prompt says the run id is unknown, `recoveryOf` is null and no session is reopened.

#### A dead run's live child

- A run writes its executor child's pid, process group and deadline into its lease side file once the child spawns, then adds the child's start token, so a run that dies while `ps` reads the token has still named its child.
- While a dead run's child group still works, the drain leaves its request claimed (`claim-child-running`) and a new run of the bot is refused `lease-held`.
- Past the deadline the group is ended the way a timeout ends it, and the request is judged as any orphan.
- A group that outlives SIGKILL stays `working` and keeps holding the claim and the bot.
- `bots activity` lists such a leftover child in the Working group with reason `leftover-child` and a detail naming its pid, its deadline and `bots stop <bot>`.
- `bots stop <bot>` ends its group at once, printing `bots: <bot> leftover child pid <pid> of run <run id> ended`, or `did not end` with exit 1 for a group that took no signal.

#### Harness session resume

- A `cli-pi` or `cli-claude-code` run starts its harness with a session id derived from its run id and records `harnessSession: {kind, id, resumed}`.
- The resume of an answered run reopens that session, `--session-id <id>` for pi and `--resume <id>` for Claude Code, when the parked run's kind and folder match and the harness still holds the session.
- Otherwise the resume starts a fresh session.

#### Stop, stall and progress

- `bots stop <bot>` writes `<lease>.stop.json` naming each live run.
- The run's control timer reads it once a second and aborts the dispatch, which ends the child's process group, SIGTERM then SIGKILL after the grace.
- The run records `stopped-by-operator`, class `operator`, with `by <name>` as detail.
- A bot may declare `stall_minutes: <n>`. A run whose child has written nothing to stdout or stderr for that long is ended the same way and recorded as `stalled`, class `environment`.
- A `cli-pi` run prints its steps while it works. With `live_steps: false` the growth of its session file counts as output instead, from the moment the run's own entries stand there.
- A `cli-mistral-vibe` run is judged only while it records its steps.
- `bots stop` prints `stopped` only for a run its stop ended, and `ended <reason> before the stop` otherwise.
- A stop with no run in flight prints `bots: no-live-run: <bot> has no run in flight` and exits 4. `/bots:run stop <bot>` treats that case as success, ends with `STATUS=OK` and quotes the same line.
- Neither result counts toward a failure streak, and a stopped request is not retried.
- A live run's activity row carries `progress`: `outputBytes`, `lastOutputAt` and `lastEvent`, the type word of the last JSON event, never the output text.

#### Drain lanes

- `"drainLanes": <1..8>` in `bots/config.json` lets one drain pass run that many bots side by side.
- A bot in its own worktree or under a read-only sandbox gets a lane of its own. Every bot that writes the shared checkout shares one serial lane.
- A bot worktree still links the shared paths such as `node_modules` and `dist`, so two worktree lanes can write those at once.
- One bot's requests always run one at a time. Without the key a pass stays serial.

#### Until continuation

- A routine block may carry `continue: <1..10>`, which needs an `until_check`.
- After a completed run whose check is not met, the runner queues one continuation with source `continue` and key `continue:<first run>:<count>:<previous run>`, and the series stops at the count or when the check passes.
- A continuation that finds a newer run of its bot than the one it continues is refused as `continuation-superseded`. An older last run, which the run that queued it has not yet replaced, does not refuse it.
- A resume of a parked continuation keeps its series and count.

#### Reads

- Every activity row carries `reason` and `detail`, and `bots activity --explain <bot>` prints one line per row of that bot.
- `bots runs show <run-id> [--json]` prints one run's exit, delivery, kept worktree with its diff stat and the answer, read back from the redacted log and checked again for stored secrets.
- `bots status --json` carries `checkout.waitingElsewhere`, one count per other identity with open items, with no text of theirs.
- `bots ui --bell-failed` passes the switch to the screen.

### Limits

- A run handed off to a vendor cloud skips the postcheck, because its work is not in the checkout yet. It runs no until check and queues no continuation either, so one start opens one vendor session.
- A Pi or Vibe run in a sandbox is not judged for stall.
- `stall_minutes: <n>` is refused for `native`, which writes nothing until it ends. `native` is the default kind, so a bot with no `runtime` block is refused too.
- `max_output_mib` is refused for `native` and `cli-pi`, and `stuck_repeats` for `native`, `cli-pi` and `cli-mistral-vibe`.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/lib/run-control.ts` | Code | Stop requests, live run files, run progress, `settleRunChild` and the leftover child readers |
| `.skilled/skills/system-skilled-bots/backend/lib/runner.ts` | Code | Postcheck, no-update, session choice, the control timer, continuation and `readRunAnswer` |
| `.skilled/skills/system-skilled-bots/backend/lib/dispatch.ts` | Code | Provider classification, the no-update marker and session flags |
| `.skilled/skills/system-skilled-bots/backend/lib/request-drain.ts` | Code | Provider defer, orphan triage and drain lanes |
| `.skilled/skills/system-skilled-bots/backend/lib/request-queue.ts` | Code | `deferRequest` with a wait cause and `claimOwnerTime` |
| `.skilled/skills/system-skilled-bots/backend/lib/activity.ts` | Code | Row reasons, progress and the explain lines |
| `.skilled/skills/system-skilled-bots/backend/lib/run-history.ts` | Code | The one-run detail |
| `.skilled/skills/system-skilled-bots/backend/lib/status.ts` | Code | `waitingElsewhere` and live progress |
| `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts` | Code | `abortSignal` and the guarded `onSpawn` on the asynchronous audited runner |
| `.skilled/bin/bots.cjs` | Code | `stop`, `activity --explain`, `runs show`, `ui --bell-failed` and the chat notice |
| `.skilled/skills/system-skilled-bots/backend/tests/provider-wait.vitest.ts` | Test | Provider outage classification and wait |
| `.skilled/skills/system-skilled-bots/backend/tests/provider-reset-delay.vitest.ts` | Test | A provider-stated reset time carried through dispatch and the runner, the seven-day cap, fallback to the ten-minute floor and persisted wait across a restart |
| `.skilled/skills/system-skilled-bots/backend/tests/postcheck.vitest.ts` | Test | Postcheck pass and fail |
| `.skilled/skills/system-skilled-bots/backend/tests/no-update.vitest.ts` | Test | The no-update marker and delivery |
| `.skilled/skills/system-skilled-bots/backend/tests/orphan-triage.vitest.ts` | Test | Orphans with and without dispatch evidence |
| `.skilled/skills/system-skilled-bots/backend/tests/session-resume.vitest.ts` | Test | Session flags and their reuse on resume |
| `.skilled/skills/system-skilled-bots/backend/tests/run-control.vitest.ts` | Test | Stop, stall and progress |
| `.skilled/skills/system-skilled-bots/backend/tests/drain-lanes.vitest.ts` | Test | Lanes, the cap and the serial default |
| `.skilled/skills/system-skilled-bots/backend/tests/until-continue.vitest.ts` | Test | Continuations to the count and the superseded refusal |
| `.skilled/skills/system-skilled-bots/backend/tests/cli-logic.vitest.ts` | Test | The CLI verbs and the chat notice |
| `.skilled/skills/system-skilled-bots/backend/tests/leftover-child.vitest.ts` | Test | A leftover child in the activity read, ended by `bots stop`, never reported ended while it survives |
| `.skilled/skills/system-skilled-bots/backend/tests/side-file-before-token.vitest.ts` | Test | The child is named before its start token is read |
| `.skilled/skills/system-deep-loop/runtime/tests/unit/executor-audit-abort.vitest.ts` | Test | An aborted dispatch ends its process group. A throwing spawn callback leaves the run waiting for its child |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/run-control/stop-ends-a-live-run.md` | Playbook | BOT-145, one of the run control scenarios BOT-140 to BOT-153 |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/run-control/leftover-child-shown-and-stopped.md` | Playbook | BOT-155, a dead run's child shown in `bots activity` and ended by `bots stop` |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/run-control/until-continues-to-its-count.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/run-control/stall-watchdog-and-progress.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/run-control/provider-outage-waits.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/run-control/postcheck-decides-the-run.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/run-control/orphaned-claim-triage.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/run-control/opt-in-orphan-recovery.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/run-control/no-update-run-sends-nothing.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/run-control/drain-lanes-run-bots-side-by-side.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/run-control/chat-to-busy-bot-waits.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/run-control/answered-run-reopens-its-session.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/skilled-bot-status/manual-testing-playbook/status-and-inbox/status-counts-items-elsewhere.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/skilled-bot-status/manual-testing-playbook/status-and-inbox/runs-show-one-run.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/skilled-bot-status/manual-testing-playbook/status-and-inbox/activity-explains-each-row.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/system-skilled-bots/manual-testing-playbook/terminal-screen/ui-bell-failed-passthrough.md` | Playbook | Scenario that names this feature |

### Related

- [Stop ends a live run](../../manual-testing-playbook/run-control/stop-ends-a-live-run.md) - the run control scenario
- [A dead run's child shown and stopped](../../manual-testing-playbook/run-control/leftover-child-shown-and-stopped.md) - a dead run child shown in activity and ended by stop

---

## Watch check

Use this to start a bot run only when a reading crosses a threshold for long enough. The verb is a precheck. A bot declares `bots watch check <rule file>` as its `precheck`, and the runner starts it like any other precheck.

### How it works

- A firing check prints one line and the run dispatches.

#### Rule file

- The rule file is one JSON object with the keys `id`, `command`, `direction`, `fire_at`, `clear_at`, `lasting_seconds`, `cooling_seconds` and an optional `record`.
- Both durations are whole seconds from 1 to 2592000.
- `above` needs `clear_at` below `fire_at`, and `below` needs `clear_at` above `fire_at`.
- Both thresholds are inclusive.

#### States and transitions

- One rule keeps one state file at `<state root>/<identity>/watches/<rule id>.json`, mode 0600, written whole through the shared atomic writer.
- The states are `armed`, `lasting`, `fired` and `cooling`.
- A firing reading moves `armed` to `lasting`.
- A firing reading that has lasted `lasting_seconds` moves `lasting` to `fired` and prints `watch <id> fired: <reading>`.
- The next good check moves `fired` to `cooling` for `cooling_seconds`.
- After cooling a firing reading starts a new `lasting` period and a clearing reading returns to `armed`.
- A missing or damaged state file reads as `armed` and is rewritten on the next good check.
- A changed rule goes on from its stored state. Removing the state file starts the rule over.
- The transition is one pure function of rule, state, reading and instant.
- With `"record": true` a check always stays silent and `armed`, and it stores the newest reading and its observation time.
- The recipe starts in this mode so an operator can watch real values before any run depends on them.
- A rule that leaves record mode needs its whole lasting time before it can fire.

#### Reading command

- The reading command runs through the same process-group bound the runner gives a precheck, with a 30 second limit.
- A timeout ends the process group of the command. A command that starts a session of its own is outside that group.
- A nonzero exit, a timeout, empty output and anything but one finite JSON number are a missing reading.
- A missing reading leaves the state file bytes and its mtime unchanged.
- The command may print a secret, so its stderr and error text are discarded.
- Only the rule id, the state and the parsed number reach a screen, a record or a file.

#### Runner wiring

- The main precheck receives exactly two more environment names, `SKILLED_BOTS_STATE_ROOT` and `SKILLED_BOTS_IDENTITY`, with the values the run resolved.
- A normal run carries no bot child marker, because `bots run` is refused inside a bot child, so the runner's own `bots watch check` is not refused as a child write.
- A bot without a precheck pays nothing.
- No lock guards the state file, because the runner holds one bot's lease across its precheck.
- Two bots can name one rule file, so each bot needs a rule id of its own.
- A hand-run check beside a scheduled fire can at worst delay or repeat a fire.

### Limits

- A missing rule file exits 4 with `bots: watch-rule-missing`. An invalid one exits 4 with `bots: watch-rule-invalid` and a reason. No state is written on either refusal.
- A quiet check prints `[SILENT]` and the run is refused as `precheck-silent`.
- A direct call from a bot child carries the markers and is refused with `bots: child-write-refused` and exit 2.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/lib/watch.ts` | Code | Rule validation, the pure transition, the state read and the one check |
| `.skilled/skills/system-skilled-bots/backend/lib/runner.ts` | Code | `runPrecheck`, the process-group bound and the two state pins on the main precheck |
| `.skilled/skills/system-skilled-bots/backend/lib/state-root.ts` | Code | The `watches` folder and the atomic owner-only state writer |
| `.skilled/bin/bots.cjs` | Code | The `watch check` verb, its output lines and the child refusal |
| `.skilled/skills/system-skilled-bots/assets/recipes/watch-check/` | Code | The record-only starter rule and its bot |
| `.skilled/skills/system-skilled-bots/backend/tests/watch.vitest.ts` | Test | Rule validation, the transition table, record mode, missing readings that hold a secret, the injected timeout with a grandchild, damaged state and concurrent whole-file writes |
| `.skilled/skills/system-skilled-bots/backend/tests/cli-watch.vitest.ts` | Test | The exit codes 0, 2 and 4 proved in own processes. The runner precheck with exactly the two pins, a quiet refusal and a firing dispatch |
| `.skilled/skills/system-skilled-bots/backend/tests/state-root.vitest.ts` | Test | The `watches` folder in the identity layout |
| `.skilled/skills/system-skilled-bots/backend/tests/recipe-smoke.vitest.ts` | Test | The record-only recipe refuses its run as `precheck-silent` |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/manual-run/watch-check-gates-a-run.md` | Playbook | Scenario that names this feature |

### Related

- [Bot runner](features--running-a-bot.md#bot-runner) - the precheck order this verb plugs into
- [State layout](../../../references/feature-catalog/features--foundations.md#state-layout) - the state root and the `watches` folder

---

## Steer a running bot

Send one operator message to a bot run in flight with `bots steer`. The message lands in a named conversation first, and a steer line beside the lease of the picked run carries the text to the runner. A run that cannot take it live queues it as a chat request for its next run.

### How it works

#### The message and the run it picks

- `bots steer <bot> --message <text>` takes `--run-id <id>`, `--follow-up`, `--conversation <name>` and `--json`. The text `-` reads from stdin.
- The run is picked first from the live leases of the bot in this checkout. With no run id named exactly one live run may match.
- The message is then prepared as a human message.
- A text that addresses another bot by `@<bot>` is refused with `steer-address-mismatch` and names the bot to steer instead.
- An accepted message appends one human line to the conversation file. The conversation id defaults to the bot id.
- The printed line is `bots: <bot> run <run id> steered: <message id>`.
- With `--json` it prints one document with `version` and `ok` and `botId` and `runId` and `messageId` and `mode` and `conversationId` and `queuedForNextRun`.
- The mode is `steer` by default and `followUp` with `--follow-up`.

#### Live delivery

- Only a `cli-pi` run that shows its steps can take a steer live. The run must also use a read-only sandbox and run on the host path with no sandbox wrapper.
- The dispatch then rewrites the print command to the Pi RPC form and holds stdin open.
- A forwarded line goes to the child as one RPC command whose id is the message id.
- The text `steer` lands before the next model call and the text `followUp` goes as the Pi `follow_up` command.
- A text that starts with `/` is never forwarded live because Pi would read it as a command.
- A delivery is credited only when the response to that command id has no refusal and a user start with the same text follows the opening prompt start.
- The settled line closes stdin. One last poll at that line can still forward a late line. It counts only when its user start was seen before the settled line.

#### What the run records

- One JSON line per steer sits beside the lease in a file named from the lease path with `.steer.jsonl`. It holds `runId` and `messageId` and `mode` and `text` and `conversationId` and `at`.
- Acknowledgments sit beside it in the matching `.steer-ack.jsonl` file.
- A delivered steer gets an ack with state `delivered`. A refused steer gets an ack with state `refused` and a reason such as `body-secret` or `steer-fallback-failed`. The ack never holds the message text.
- A run with no steer channel open reads its steer lines on every control tick and forwards none of them. The lines stay unacknowledged.
- When the run ends the runner sweeps them from the start of the steer file and queues one chat request per message.
- The request carries the message id as its event id and the key `chat:<message id>` so a repeat sweep queues nothing new.
- The run writes one observability event named `steer-fallback` with status `queued` and the request id or with status `refused` and the words `Send the message again with bots chat`.
- A run that ends between the pick and the steer line gets the same queued fallback from the verb itself and prints `ended before the steer landed` with exit 0.

### Limits

- A steer with no live run exits 4 with `bots: no-live-run: <bot> has no run in flight; use bots chat <bot> --message <text> instead`.
- Several live runs with no run id exit 4 with `bots: <bot> has several runs in flight (<run ids>); name one with --run-id`.
- 20 unacknowledged steer lines for one run fill the pending cap. The next steer exits 4 with `steer-queue-full` and sends the operator to a chat send instead.
- A text that holds a stored secret value is refused `body-secret` and writes nothing. A secret store that cannot be read refuses the steer the same way.
- An empty text is a usage exit 2 with `steer needs a message`.
- A steer inside a bot run exits 2 with `bots: child-write-refused`.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/bin/bots.cjs` | Code | Parses the steer flags and runs `steerVerb` and its refusals |
| `.skilled/skills/system-skilled-bots/backend/lib/run-control.ts` | Code | `selectSteerRun` picks one live run and `appendSteerRequest` writes one line beside its lease |
| `.skilled/skills/system-skilled-bots/backend/lib/runner.ts` | Code | Polls steer lines on each control tick and sweeps undelivered lines into queued chat requests |
| `.skilled/skills/system-skilled-bots/backend/lib/dispatch.ts` | Code | Forwards a steer line to a Pi run over RPC stdin and credits a delivery after its user start |
| `.skilled/skills/system-skilled-bots/backend/tests/cli-steer.vitest.ts` | Test | The CLI cases for an accepted steer and the refusals that write nothing |
| `.skilled/skills/system-skilled-bots/backend/tests/steer.vitest.ts` | Test | Pi stand-in delivery and the fallback queue for a steer no run took in |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/run-control/steer-a-running-bot.md` | Playbook | BOT-218 a steer lands beside a live stub run and both texts queue for the next run |

### Related

- [Run control and recovery](#run-control-and-recovery) - the stop verb and the other reads that explain a run
- [Bot runner](features--running-a-bot.md#bot-runner) - the run path that reads steer lines on its control timer

---

## Working place line

An operator reading a run's prompt sees one line naming the directory the child starts in, so a report about work that landed somewhere else is caught at the source. The same two values reach the run record and the status row, so the prompt, the record and `bots status` cannot tell three different stories.

**Example:** `git rev-parse --abbrev-ref HEAD`

### How it works

#### The line in the prompt

- `workingPlaceLine` builds one line from three values: the directory the child starts in, the branch that directory is on and the run folder.
- A directory on a branch reads `Your working place is <path> on branch <branch>. This run's folder is <folder>.`
- A directory with no branch drops the clause and reads `Your working place is <path>. This run's folder is <folder>.`
- The line is one block of the prompt, after the spec-folder line and before the checkout line.
- The runner resolves the directory and the branch once, then hands the same pair to the record and to the prompt.
- A shared run works in the checkout and reads its branch with `git rev-parse --abbrev-ref HEAD`.
- A worktree run works in the tree it made and takes the branch the tree was created on.
- A resumed run never rebuilds its prompt, so the runner places the current line into the parked one.
- A parked prompt with no line gains one after its spec-folder line.
- A parked line naming the same directory is replaced because a resume always has a new run folder.
- A parked line naming another directory is refused as `resume-item-invalid`.

#### The record and the status row

- The record carries `evidence.branch` and `evidence.worktreePath`. A shared run records the checkout's branch and a null tree, and a worktree run records the tree and its branch.
- `bots status` appends `branch <name>` and `worktree <path>` to a row whose last run recorded them.
- `bots status --json` carries `lastRun.branch` and `lastRun.worktreePath` on every row as a string or null.

### Limits

- A caller that passes no working place gets no line at all.
- A detached HEAD, an empty answer and a git that cannot answer all read as no branch, so the line drops the clause rather than naming the literal `HEAD`. A git that cannot answer never refuses the run.
- A run refused before dispatch records neither `evidence.branch` nor `evidence.worktreePath`.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/lib/dispatch.ts` | Code | Builds the line from its prefix, branch clause and folder marker, and places it in the prompt |
| `.skilled/skills/system-skilled-bots/backend/lib/runner.ts` | Code | Resolves the directory and the branch once, places the line in a parked prompt and records both |
| `.skilled/skills/system-skilled-bots/backend/lib/isolation.ts` | Code | Reads the checkout's branch and maps a detached HEAD to no branch |
| `.skilled/skills/system-skilled-bots/backend/lib/run-record.ts` | Code | Carries `evidence.branch` and `evidence.worktreePath` and validates them |
| `.skilled/skills/system-skilled-bots/backend/lib/status.ts` | Code | Appends the `branch` and `worktree` parts to a status row |
| `.skilled/skills/system-skilled-bots/backend/lib/status-index.ts` | Code | Stores both fields in the run summary and reads an absent key as null |
| `.skilled/bin/bots.cjs` | Code | The `status` verb and its `--json` flag, which print the two fields |
| `.skilled/skills/system-skilled-bots/backend/tests/dispatch.vitest.ts` | Test | Both line shapes, the absent case and the line's position in the prompt |
| `.skilled/skills/system-skilled-bots/backend/tests/runner.vitest.ts` | Test | The shared branch, a detached HEAD, an unreadable branch, a refusal and the three resume cases |
| `.skilled/skills/system-skilled-bots/backend/tests/isolation.vitest.ts` | Test | A worktree run's line and the tree a refusal keeps |
| `.skilled/skills/system-skilled-bots/backend/tests/run-record.vitest.ts` | Test | A record carrying both fields round-trips |
| `.skilled/skills/system-skilled-bots/backend/tests/status.vitest.ts` | Test | The two row parts, the two JSON keys and an index built before the fields |
| `.skilled/skills/system-skilled-bots/backend/tests/status-index.vitest.ts` | Test | Both fields in the stored run summary |
| `.skilled/skills/system-skilled-bots/backend/tests/fixtures/stub-executor/` | Fixture | Writes the prompt it received to a receipt, so the line is read without a model |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/working-place/working-place-line.md` | Playbook | The line for a shared run, a worktree run and a detached checkout, plus its agreement with the record |
| `.skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook/working-place/status-branch-and-worktree.md` | Playbook | The two status parts, the two JSON keys and the row that records neither |

### Related

- [Worktree isolation](features--running-a-bot.md#worktree-isolation) - the tree a worktree run works in and the branch it is made on
- [Run record and result ledger](#run-record-and-result-ledger) - the record that carries the branch and the tree
- [Status and inbox report](../../../skilled-bot-status/references/feature-catalog/features.md#status-and-inbox-report) - the status row that prints both
