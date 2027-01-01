---
title: "skilled-bot-execution: Manual Testing Playbook"
description: "Operator index for the skilled-bot-execution mode: running, queueing and draining a bot, answering its questions, chatting with it, linking a channel, and what a run can reach."
version: 1.0.13.0
---

# skilled-bot-execution: Manual Testing Playbook

> **EXECUTION POLICY**: Every scenario runs for real. The one stand-in is the model: the shipped test executor, `backend/tests/fixtures/stub-executor`, stands first on PATH, so the real runner, recursion guard, records, queue, worktree and delivery code run end to end and no model is called. The only verdicts are `PASS`, `FAIL` or `SKIP`, and every `SKIP` names its blocker.

<!-- MANUAL_PLAYBOOK_RESULT_PERSISTENCE_CONTRACT -->
> **COMPLETION**: A scenario run is complete only after its `PASS`, `FAIL` or `SKIP` outcome and reason are recorded into `.skilled/skills/system-skilled-bots/manual-testing-playbook/z_benchmark/reports/<dated-run-label>/` by the recorder command in `.skilled/skills/system-skilled-bots/manual-testing-playbook/z_benchmark/README.md` section 4, with `--playbook .skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook`. The command passes `--grader` and `--evidence-class` so the record names who judged it and whether it ran on a stub or on a live model. A run never edits this corpus.

This is the operator index for running, queueing and draining a bot, answering its questions, chatting with it, linking a channel, and what a run can reach. The routing scenarios of this mode and the scenarios of the terminal screen stand in the [hub playbook](../../manual-testing-playbook/manual-testing-playbook.md).

---

## 1. OVERVIEW

Each scenario stands in one file with its prompt, its commands and its expected signals. A scenario id is unique across the hub playbook and all five mode playbooks, so a new scenario takes the next free number of the hub.

### Realistic Test Model

1. An operator phrases a request the way a user would.
2. The operator runs the commands of the scenario and records each command, its output and its exit status.
3. The scenario passes only when every expected signal appears and nothing contradicts it.

---

## 2. GLOBAL PRECONDITIONS

- The working directory is the repository root.
- Runtime scenarios need macOS, node, git and the installed dependencies under `.skilled/skills/system-skilled-bots/backend/node_modules`. BOT-017 also needs a logged-in desktop session. BOT-197 and BOT-200 need `pnpm` but no interactive terminal, and each of their commands sets `SKILLED_BOTS_STATE_ROOT` inside its temporary folder.
- BOT-110 to BOT-117, BOT-180, BOT-184 and every scenario from BOT-140 to BOT-167 that stands here run once with the stub executor and once with `VARIANT=external`. BOT-091 to BOT-093 and BOT-096 run their second pass as a separate live block or section in the same page instead of the `VARIANT` switch. The external run needs the `pi` CLI logged in to opencode-go and network access, and each send costs one short DeepSeek V4.1 Flash call.
- Run the runtime scenarios from a plain terminal, never from inside an AI runtime session. The CLI refuses `run`, `drain` and `answer` from a bot child with `bots: child-write-refused` and exit 2, and the recursion guard refuses a dispatch whose ancestry names an executor. That is a setup `SKIP`, not a product `FAIL`.
- Neither the repository path nor any temp path may contain an executor word: `claude`, `codex`, `opencode` or `vibe`.
- Every scenario with a throwaway world uses the identity `local/bots-playbook`, a `pb-` bot id and a state root inside its own temp folder, so it never touches a real bot's state.

---

## 3. GLOBAL EVIDENCE REQUIREMENTS

- The full terminal transcript of the scenario's command block, with every `exit=` line.
- Whatever the scenario's Evidence section names, such as a `records` line, a folder listing or a status output.

---

## 4. DETERMINISTIC COMMAND NOTATION

- Each scenario gives one bash block, run in order in one shell. A block that builds a throwaway world removes it in its last step.
- `pbots <verb> ...` runs `.skilled/bin/bots.cjs` with HOME inside the world, PATH starting at the stub executor and `--repo` pointing into the world. The block defines it.
- `records` prints one line per run record under the world's state root: run id, bot id, exit reason, exit class, delivery entries, worktree path and worktree evidence, separated by ` | `.
- `echo "exit=$?"` after a command shows its exit status: 0 completed, 1 run failure, 2 usage, 3 recursion guard, 4 refused before dispatch, 5 awaiting decision, 6 a chat message that waits for a busy bot or its provider, 7 host too busy for a backup, 70 internal error.

---

## 5. REVIEW PROTOCOL AND RELEASE READINESS

- A scenario passes only when every expected signal appears, every exit matches and the record, folder or status evidence agrees with the printed lines.
- A `SKIP` names its blocker: the platform, a missing tool, a missing login or an executor word in the environment.
- The mode is ready only when no scenario is `FAIL`.

---

## 6. SUB-AGENT ORCHESTRATION AND WAVE PLANNING

- The stub runs build their own temp world, so they can run side by side, and each one runs its block in a single shell from start to finish.
- BOT-058 needs one free local port for its stand-in daemon. Run it alone so the port is not taken.
- The `VARIANT=external` runs go one at a time, because each calls a real model.
- No wave may run from inside an AI runtime session.

---

## 7. MANUAL RUN (`BOT-012..BOT-015`, `BOT-092`, `BOT-197`, `BOT-359`, `BOT-361`, `BOT-363`, `BOT-365`)

Ten scenarios on `bots run` by hand: a clean completion, a timeout, a timed-out run whose helper processes all end, a run that parks on a question and the answer that resumes it. BOT-197 checks an answer whose resume request was quarantined. BOT-359 follows one conversation in which a person runs a bot, answers its question and sees the end. BOT-361 checks that a resumed run which starts cold reads the last words of the run that asked. BOT-363 checks a watch that lets a run start only when a reading stays past its threshold. BOT-365 checks that meeting notes become proposed tickets and that nothing is posted.

### BOT-012 | A manual run completes and leaves one record

#### Description
Verify one manual run dispatches once, exits 0 and leaves one record and one receipt folder.

#### Scenario Contract
Prompt: `Run my test bot now and show me that it finished and left a record.`

Expected signals: the primary tree run prints `bots: pb-ok run <run id> completed`, `exit=0` and one record with reason `converged`; passing a linked worktree as the Skilled tree prints `bots: run-folder-refused: the Skilled tree is a linked worktree; pass --skilled-tree <primary checkout> or set "skilledTree" in bots/config.json` with `exit=4`.

#### Test Execution
> **Feature File:** [BOT-012](manual-run/manual-run-completes.md)

### BOT-013 | A run past its timeout fails with an environment class

#### Description
Verify the runner stops a child at `timeoutSeconds` and records the stop as a timeout.

#### Scenario Contract
Prompt: `My bot hangs. Show me the runner stops it at the timeout and says so.`

Expected signals: `failed: timeout (class environment)`, `exit=1` and a wall time well under the stub's 30-second sleep.

#### Test Execution
> **Feature File:** [BOT-013](manual-run/manual-run-timeout.md)

### BOT-014 | A run that asks a question parks and holds the next run

#### Description
Verify a decision marker parks the run with exit 5, shows in the inbox and holds every later run of that bot.

#### Scenario Contract
Prompt: `My bot needs me to decide something. Show me the question and make sure it waits.`

Expected signals: exit 5 naming an item, the inbox listing it with both options, then `refused before dispatch (awaiting-decision-hold)` and exit 4.

#### Test Execution
> **Feature File:** [BOT-014](manual-run/needs-you-park-and-hold.md)

### BOT-015 | Answering a needs-you item resumes the parked run

#### Description
Verify one answer queues one resume request, a repeat stays a duplicate and the drain completes the resumed run.

#### Scenario Contract
Prompt: `Answer my bot's question with keep it and let it finish the job.`

Expected signals: the run exits 5. The first answer prints `bots: item <item id> answered; resume request <request id> enqueued`. The second prints `duplicate: already queued` for the same request. The drain prints `<request id> ran` with `exit=0`. The checkout then holds `parked-note.txt.resumed`.

#### Test Execution
> **Feature File:** [BOT-015](manual-run/answer-resumes-parked-run.md)

### BOT-092 | A run past its timeout ends every process its executor started

#### Description
Verify a run past `timeoutSeconds` ends every process its executor started, so no helper survives the run.

#### Scenario Contract
Prompt: `My bot hangs. Show me its timeout also stops whatever the bot started, not only the bot.`

Expected signals: the timeout line with `exit=1` and `grandchild gone`.

#### Test Execution
> **Feature File:** [BOT-092](manual-run/timeout-ends-process-group.md)

### BOT-197 | A quarantined resume can be queued again

#### Description
Verify answering again after a resume was quarantined queues one request with the original id.

#### Scenario Contract
Prompt: `Retry the answer for a parked run when its resume request was quarantined.`

Expected signals: the new inbox request has the same id as the quarantined request, the inbox has one copy, the quarantine folder still has its copy and the focused test exits 0.

#### Test Execution
> **Feature File:** [BOT-197](manual-run/quarantined-resume-requeued.md)

### BOT-359 | A person runs a bot, answers its question and sees the end

#### Description

Verify one conversation carries a person from asking for a run to seeing its end, through the parked question and the answer that resumes it.

#### Scenario Contract
Prompt: `Run my loop bot, answer its question when it asks, and show me the end.`

Expected signals: the run exits 5 naming an item, the inbox lists it open with `Keep the parked edit?`, the answer prints `bots: item <item id> answered; resume request <request id> enqueued` with `exit=0`, the drain prints `<request id> ran` with `exit=0`, the records read `awaiting-decision` then `converged`, `loop-note.txt.resumed` exists, and the last inbox prints `bots: no open or expired needs-you items` with `exit=0`.

#### Test Execution
> **Feature File:** [BOT-359](manual-run/person-runs-bot-answers-sees-end.md)

### BOT-361 | A cold resume carries what the parked run said

#### Description
Verify a resumed run that starts cold gets the last words of the run that asked, before the question.

#### Scenario Contract
Prompt: `Answer my bot and let it continue without redoing what it already did.`

Expected signals: the run exits 5, the drain prints one `ran` line, and the prompt of the resumed run holds `step 1 done` in a block that stands before the question, with `order exit=0`.

#### Test Execution
> **Feature File:** [BOT-361](manual-run/resumed-run-knows-what-was-done.md)

### BOT-363 | A watch check gates a run on a reading

#### Description
Verify a watch check stays silent while it only records, refuses a run while quiet or cooling and lets a firing reading start one.

#### Scenario Contract
Prompt: `Run my bot only when the reading crosses the threshold.`

Expected signals: the record-only check prints `[SILENT]` with exit 0 and an armed state, the quiet run is refused `precheck-silent` with exit 4 and no receipt, the firing run completes with exit 0 and one receipt, the run in cooling is refused with still one receipt, and the last line is `BOT-363 PASS`.

#### Test Execution
> **Feature File:** [BOT-363](manual-run/watch-check-gates-a-run.md)

### BOT-365 | Meeting notes become proposed tickets only after a confirm

#### Description
Verify the notes of one folder become proposed tickets word for word, nothing is posted and the write subverbs refuse inside a bot run.

#### Scenario Contract
Prompt: `Turn the actions in my meeting notes into ClickUp tickets I confirm one by one.`

Expected signals: the empty check prints `[SILENT]`, the check after a new note prints one pending note, the bad collect exits 4 with `tickets-sentence-mismatch` and the note stays pending, the good collect exits 0, the list prints one checkbox line, and the four write subverbs exit 2 inside a bot run while the read exits 0.

#### Test Execution
> **Feature File:** [BOT-365](manual-run/meeting-notes-become-tickets.md)

---

## 8. WORKTREE AND DELIVERY (`BOT-016..BOT-017`, `BOT-200`, `BOT-362`)

Four scenarios on where a run works and how it tells the operator it finished. BOT-200 checks the notice sent when a failure reaches the fatigue threshold. BOT-362 checks a notice held in quiet hours and the same news told once.

### BOT-016 | A worktree bot runs in its own tree and the clean tree is removed

#### Description
Verify a worktree run happens under the worktree base and a clean tree is removed, with the record saying so.

#### Scenario Contract
Prompt: `Run my bot in its own worktree so it cannot touch my checkout, and clean up after.`

Expected signals: `completed`, a recorded worktree path under the base, disposition `removed` and only the checkout in `git worktree list`.

#### Test Execution
> **Feature File:** [BOT-016](worktree-and-delivery/worktree-run-cleans-up.md)

### BOT-017 | A desktop delivery target sends one notice and records it

#### Description
Verify a desktop target sends one notice after a completed run and records it as `attempted`.

#### Scenario Contract
Prompt: `Have my bot pop up a desktop notice when it finishes, and show me it was sent.`

Expected signals: one notification, a delivery entry with `"state":"attempted"` and `delivery desktop:attempted` in status.

#### Test Execution
> **Feature File:** [BOT-017](worktree-and-delivery/desktop-delivery-recorded.md)

### BOT-200 | A fatigue stop still notifies its target

#### Description
Verify the failure reaching the fatigue threshold still sends its notice to the configured target.

#### Scenario Contract
Prompt: `Tell the failure target when the run that disables a bot reaches the fatigue limit.`

Expected signals: two failure notices are recorded, the second reaches `desktop:oncall`, the bot is disabled and one fatigue item is open, with `exit=0`.

#### Test Execution
> **Feature File:** [BOT-200](worktree-and-delivery/fatigue-stop-notice.md)

### BOT-362 | Quiet hours hold a notice and a repeat window tells the same news once

#### Description
Verify a completed notice waits inside its quiet window, goes out with the first pass after it and is not sent again for the same news.

#### Scenario Contract
Prompt: `Hold my completed notice until morning and send the same news only once.`

Expected signals: the first entry stays `queued` beside one marker named by the run id, the drain gives it a queue key and removes the marker, and the second run reads `not-attempted` with evidence `repeat-window`.

#### Test Execution
> **Feature File:** [BOT-362](worktree-and-delivery/quiet-hours-and-repeat-window.md)

---

## 9. REQUEST QUEUE (`BOT-018..BOT-019`, `BOT-024..BOT-025`, `BOT-091`, `BOT-093`, `BOT-180`, `BOT-366`, `BOT-370`)

Nine scenarios on queued runs: a repeated event stays one run, a refused request goes to quarantine instead of looping, a bot whose definition changed after approval is not run, and a commit queues a request without running anything. Two more cover a busy bot's request that waits instead of failing and a reused pid that never keeps a dead claim or lease alive, and BOT-180 a request whose text tries to redirect the bot, which still runs and carries a warning. A queued run uses only an approved definition, so each drain scenario approves its bot with `bots enable` first. BOT-025 queues and never drains, so it needs no approval. BOT-366 checks the limits a bot sets to catch up on a long ClickUp backlog and calls no provider. BOT-370 gives a bot more waiting requests than its spend window can pay for and checks that the important one runs first.

### BOT-018 | An event queued twice runs once when the queue drains

#### Description
Verify a repeated event is one request and the drain runs it once.

#### Scenario Contract
Prompt: `Queue a run for my bot from this event, and make sure a resent event does not run it twice.`

Expected signals: `enqueued` then `duplicate` for one request id, then `<request id> ran` and an empty watched folder.

#### Test Execution
> **Feature File:** [BOT-018](request-queue/enqueue-dedupe-and-drain.md)

### BOT-019 | A request for a paused bot is quarantined, not run

#### Description
Verify a paused bot's request is quarantined with its reason and never dispatched.

#### Scenario Contract
Prompt: `I paused my bot. If an event comes in, make sure it does not run and tell me why.`

Expected signals: `<request id> quarantined: paused`, an empty watched folder and no stub receipt.

#### Test Execution
> **Feature File:** [BOT-019](request-queue/drain-quarantines-paused-bot.md)

### BOT-024 | A request for a bot whose BOT.md changed after approval is quarantined, not run

#### Description
Verify a queued run of a bot whose `BOT.md` changed since approval is quarantined as `definition-drifted` and never dispatched, and that a fresh approval lets the next request run.

#### Scenario Contract
Prompt: `Someone edited my bot's definition. Make sure a queued run does not use the change until I have approved it.`

Expected signals: `<request id> quarantined: definition-drifted` naming the changed `BOT.md` with no stub receipt, then `<request id> ran` after a second `bots enable`.

#### Test Execution
> **Feature File:** [BOT-024](request-queue/drift-refused-before-run.md)

### BOT-025 | A commit in an opted-in repository queues one request and never runs a bot

#### Description
Verify a commit through the real post-commit hook queues one `git-commit` request for a git-hook bot, and that a commit inside a bot run or with the leg switched off queues nothing.

#### Scenario Contract
Prompt: `Queue a review run for my bot every time I commit, but never let a commit wait on the bot.`

Expected signals: every commit prints `exit=0`. After the first commit, the inbox has one request keyed `git-commit:<sha>`. It still has one after the run-marker and off-switch commits, with no run record. The no-identity commit prints one `bots:` refusal line with its non-zero CLI exit and the `SYSTEM_BOTS_ENQUEUE_DISABLED=1` off switch. The commit then prints `exit=0`.

#### Test Execution
> **Feature File:** [BOT-025](request-queue/commit-enqueues-request.md)

### BOT-091 | A request for a busy bot waits for the bot instead of going to quarantine

#### Description
Verify a request for a busy bot is deferred with a not-before time and runs once that time passes, instead of going to quarantine.

#### Scenario Contract
Prompt: `An event came in while my bot was still working. Make sure it runs when the bot is free and is not set aside for being busy.`

Expected signals: `<request id> deferred` with attempts 0 and a not-before time, no line for a drain pass before that time, then `<request id> ran` and an empty quarantine folder.

#### Test Execution
> **Feature File:** [BOT-091](request-queue/busy-bot-request-waits.md)

### BOT-093 | A reused pid leaves an orphaned claim and a stale lease recoverable

#### Description
Verify a reused pid leaves an orphaned claim and a stale lease recoverable.

#### Scenario Contract
Prompt: `My request is stuck in the claimed folder and my bot says its lease is held. Show me a reused pid is recovered.`

Expected signals: the drain prints stderr `bots: <request id>.json was already claimed when this pass began; it is not redispatched` and stdout `<request id> quarantined: claim-orphaned`, with `exit=0`. The forged-token run prints `bots: pb-reuse run <run id> completed` with `exit=0`. The control run prints `bots: pb-reuse refused before dispatch (lease-held): held by pid <pid>` with `exit=4`.

#### Test Execution
> **Feature File:** [BOT-093](request-queue/reused-pid-claim-and-lease.md)

### BOT-180 | A request that tries to redirect the bot runs and carries a warning on the request, the record and runs show

#### Description
Verify the injection scan at enqueue writes `injectionWarnings` on a flagged request, refuses nothing, carries the list into the run record and prints it on the `runs show` warning line, while a clean request carries none.

#### Scenario Contract
Prompt: `Tell me when someone's message tries to hijack my bot, but don't block it yet.`

Expected signals: `inbox: evt-inj-1 warnings=[...override-instructions...prompt-exfiltration...]`, `inbox: evt-clean-1 warnings=none`, two `ran` lines and `warning request text tripped override-instructions (high), prompt-exfiltration (high); nothing was refused`.

#### Test Execution
> **Feature File:** [BOT-180](request-queue/injection-warning-audit-only.md)

### BOT-366 | The catch-up key checks and the status note reads without ClickUp

#### Description
Verify the `poll_catch_up` key is accepted on a poll bot, both of its refusals name their reason, a bad team is refused and the status note reads a catch-up report.

#### Scenario Contract
Prompt: `Check my catch-up bot and show me what the last catch-up pass did.`

Expected signals: the checker exits 0 on the poll bot and 1 on each bad bot with `poll_catch_up-invalid` or `poll_catch_up-needs-poll`, the preview exits 2 on a bad and on a missing team, and `bots status` prints the catch-up note, first plain and then with the page cap row.

#### Test Execution
> **Feature File:** [BOT-366](request-queue/clickup-catch-up.md)

### BOT-370 | A bot with a short spend window runs its high priority requests first

#### Description
Verify a later `high` request runs before an earlier `low` one when the spend window cannot pay for both, and a bot without a window keeps its send order.

#### Scenario Contract
Prompt: `Queue two runs for my capped bot, mark the second one high, and make sure it runs first when the budget is short.`

Expected signals: the three enqueues print `exit=0`, the past run record is listed, the drain prints the `high` request before the `low` one and exits 0.

#### Test Execution
> **Feature File:** [BOT-370](request-queue/priority-with-short-window.md)

---

## 10. CONVERSATIONS (`BOT-026..BOT-034`, `BOT-096`, `BOT-110..BOT-117`, `BOT-360`)

These drive `bots chat` in the CLI: one message and its transcript, the at-bot address, the parked answer and its scope, the grants on the item, the two proposals, the two channel paths, a fixture conversation sent to a busy bot, a three-turn fixture conversation on each of Telegram, Slack, Signal and WhatsApp through the transport's local stand-in, the reset that keeps memory, the list and search, the search of one chat, the delete and prune, and a message queued behind a running one. The conversations held in the terminal screen stand at the hub root.

### BOT-026 | A chat message appends one human and one bot message

#### Description
Verify a chat message appends one human and one bot message.

#### Scenario Contract
Prompt: `Send my bot a message and show me it answered, with the conversation saved.`

Expected signals: `pb-chat › stub done` with `exit=0`, a transcript object carrying `"version":1` and two messages whose `role` values are `human` and `bot`, a line count of `2` and one `pb-chat` record.

#### Test Execution
> **Feature File:** [BOT-026](conversations/chat-appends-one-message.md)

### BOT-027 | An at-bot address routes the message and an unknown bot is refused

#### Description
Verify an at-bot address routes the message and an unknown bot is refused.

#### Scenario Contract
Prompt: `Send this to my other bot, and tell me when I name a bot that does not exist.`

Expected signals: the first send prints `pb-other › stub done` with `exit=0`, the second prints `bots: bot-unknown: pb-missing` with `exit=4`, the transcript holds two messages whose `botId` is `pb-other` and the line count is `2`.

#### Test Execution
> **Feature File:** [BOT-027](conversations/at-bot-routing.md)

### BOT-028 | A parked chat run is answered with scope once and the resume replies

#### Description
Verify a parked chat run is answered with scope once and the resume replies.

#### Scenario Contract
Prompt: `My bot asked me something in chat. Answer it and let it finish, then show me the whole exchange.`

Expected signals: the send exits 5 with `pb-ask › needs you: Keep the parked edit? (item <item id>)` and `bots: answer it with: bots answer <item id> <text>`, the item's `answer.scope` is `once`, the answer prints `resume request <request id> enqueued` with `exit=0`, the drain prints `<request id> ran` and the transcript holds three messages.

#### Test Execution
> **Feature File:** [BOT-028](conversations/park-answer-scope-once.md)

### BOT-029 | A denied scope records a denial and an unsupported scope is refused

#### Description
Verify a denied scope records a denial and an unsupported scope is refused.

#### Scenario Contract
Prompt: `I said no to my bot twice. Show me both refusals were recorded as refusals, and that a scope it does not support is rejected instead of stored.`

Expected signals: the first answer exits 0 and its grant reads `deny`, the `--scope conversation` answer exits 2 with `bots: grant-scope-unsupported` and the item stays open, the bare `no` answer exits 0 and its grant reads `deny`, and both run records carry a `request.grant` object whose scope is `deny`.

#### Test Execution
> **Feature File:** [BOT-029](conversations/scope-deny-and-unsupported.md)

### BOT-030 | The grant rides on the item, on the inbox line and on the resumed run

#### Description
Verify the grant rides on the item, on the inbox line and on the resumed run.

#### Scenario Contract
Prompt: `Before I answer my bot, show me what kind of action it is asking about. Then show me the same thing after I answer.`

Expected signals: the plain inbox line carries the action kind, the rung and `-` for the scope, the JSON row carries a `grants` object with six keys, the copied item lists with `grants` reading `null`, and the resumed run's `request.grant` names the same item id and kind.

#### Test Execution
> **Feature File:** [BOT-030](conversations/grants-on-the-item.md)

### BOT-031 | A remember line becomes a proposal and only confirm appends it

#### Description
Verify a remember line becomes a proposal and only confirm appends it.

#### Scenario Contract
Prompt: `My bot wants to remember something. Show me the proposal, refuse a bad answer, then let me confirm one and reject another.`

Expected signals: the run ends `completed` with exit 0, the inbox lists one `memory-proposal` item under `memory-proposals` with both options, the bad answer exits 4 with `review-answer-invalid`, the confirm appends one entry naming the operator and `bot:pb-ask`, and the reject leaves the entry count unchanged.

#### Test Execution
> **Feature File:** [BOT-031](conversations/memory-proposal-confirm.md)

### BOT-032 | A skill proposal writes a draft and a review item, and a stale target is refused

#### Description
Verify a skill proposal writes a draft and a review item, and a stale target is refused.

#### Scenario Contract
Prompt: `My bot wrote something worth keeping as a skill. Draft it, show me the draft, then refuse it because I changed the file in the meantime.`

Expected signals: the propose exits 0 and prints the proposal folder, `proposal.json` holds six keys with `revisionRead` reading `null`, the inbox lists one `skill-proposal` item under `skill-proposals`, the unknown run id exits 4 with `run-record-missing`, and the answer exits 4 with `proposal-stale` while the item stays open.

#### Test Execution
> **Feature File:** [BOT-032](conversations/skill-proposal-review.md)

### BOT-033 | A link code needs a roster owner, and a terminal chat answers a prompt by number

#### Description
Verify a link code needs a roster owner, and a terminal chat answers a prompt by number.

#### Scenario Contract
Prompt: `Link my terminal chat to my bot, then answer its question with a number and let it finish.`

Expected signals: the send exits 4 with `channel-unlinked`, the first link exits 4 with `channel-roster-missing`, the second link prints six digits, the pending code names the operator as its actor, the prompt prints with numbered choices, the `1` answers the item with the scope `once` and the drain prints one `ran` line.

#### Test Execution
> **Feature File:** [BOT-033](conversations/channel-link-and-reply.md)

### BOT-034 | A chat whose actor left the roster cannot answer an item

#### Description
Verify a chat whose actor left the roster cannot answer an item.

#### Scenario Contract
Prompt: `I removed myself from the channel roster. Show me my chat can no longer answer my bot, and that the bot is still waiting.`

Expected signals: the list prints one owner and one member, the last-owner removal exits 4 with `channel-roster-owner`, the answer prints reply M14 for the operator and exits 0, the item is still open with a null answer and the drain prints no `ran` line.

#### Test Execution
> **Feature File:** [BOT-034](conversations/channel-non-approver.md)

### BOT-096 | A chat message to a busy bot waits and is answered once the bot is free

#### Description
Verify a fixture conversation's first line, sent while its bot is inside another run, waits with no reply and no quarantine and gets one answer after the run, and that its second line is answered at once.

#### Scenario Contract
Prompt: `I wrote to my bot while it was still busy with a job. Make sure my message gets one answer when it is free, and nothing is thrown away.`

Expected signals: the first send prints `· pb-chatwait · working…` and `bots: pb-chatwait is busy with another run; your message waits and runs when it is free`, no `pb-chatwait ›` line and `exit=6`. The watched folder holds one request with `"attempts": 0`, `"deferrals": 1` and a `"notBefore"`. The transcript then holds one message, `human`. The drain after the run prints `<request id> ran` with `exit=0`, and the transcript holds `human,bot`. The second send prints `pb-chatwait › <reply>` and `exit=0`, and the transcript holds `human,bot,human,bot`. The quarantine folder lists nothing.

#### Test Execution
> **Feature File:** [BOT-096](conversations/chat-to-busy-bot-waits.md)

### BOT-110 | A Telegram chat follows its own conversation across three turns

#### Description
Verify a three-line fixture conversation sent through the Telegram transport's local stand-in is stored in one conversation and each later run is handed the earlier lines and their replies.

#### Scenario Contract
Prompt: `I talk to my bot on Telegram. When I ask a follow-up, it should remember what I said a moment ago in the same chat.`

Expected signals: one conversation id per turn, three drains naming `ran`, roles `human,bot,human,bot,human,bot`; stub prompts holding turn 1 in 3 runs and a reply in 2; live replies naming teal and Ada.

#### Test Execution
> **Feature File:** [BOT-110](conversations/telegram-chat-follows-its-history.md)

### BOT-111 | A Slack chat follows its own conversation across three turns

#### Description
Verify the same fixture conversation on Slack, and that a line sent inside a thread is a conversation of its own answered in that thread.

#### Scenario Contract
Prompt: `I talk to my bot on Slack. When I ask a follow-up, it should remember what I said a moment ago in the same chat.`

Expected signals: three answered pairs in the chat, a thread id with `-t`, the thread's delivery `slack:D0STANDIN1#1764104800.000100`, and with the stub a thread prompt holding no chat line.

#### Test Execution
> **Feature File:** [BOT-111](conversations/slack-chat-follows-its-history.md)

### BOT-112 | A Signal chat follows its own conversation across three turns

#### Description
Verify the same fixture conversation on Signal through the transport's local stand-in.

#### Scenario Contract
Prompt: `I talk to my bot on Signal. When I ask a follow-up, it should remember what I said a moment ago in the same chat.`

Expected signals: three answered pairs in one conversation, the stub counts 3 and 2, live replies naming teal and Ada.

#### Test Execution
> **Feature File:** [BOT-112](conversations/signal-chat-follows-its-history.md)

### BOT-113 | A WhatsApp chat follows its own conversation across three turns

#### Description
Verify the same fixture conversation on WhatsApp through the transport's own webhook on a loopback port.

#### Scenario Contract
Prompt: `I talk to my bot on WhatsApp. When I ask a follow-up, it should remember what I said a moment ago in the same chat.`

Expected signals: three answered pairs in one conversation, the stub counts 3 and 2, live replies naming teal and Ada.

#### Test Execution
> **Feature File:** [BOT-113](conversations/whatsapp-chat-follows-its-history.md)

### BOT-114 | A chat reset clears its conversation and keeps the bot's memory

#### Description
Verify `/reset` from a chat and `bots chat --reset` remove only the conversation file, the next message starts fresh, a bot run cannot reset, and the memory file keeps its bytes.

#### Scenario Contract
Prompt: `Clear what I said to my bot in this chat and start over, but keep what it remembers about me.`

Expected signals: `History cleared. Memory kept.`, an empty roles line, `memory unchanged` twice, `child-write-refused` with `exit=2` in a bot run and `removed pb-chat` outside it, and an empty roles line after a reset sent while a run works.

#### Test Execution
> **Feature File:** [BOT-114](conversations/chat-reset-keeps-memory.md)

### BOT-115 | Chat list names each conversation's channel and search finds stored text literally

#### Description
Verify the list prints a channel column and the search is literal, case-insensitive, newest first, under one second and open inside a bot run.

#### Scenario Contract
Prompt: `Which of my bot's chats mentioned the deploy? Show me the lines, from Telegram and from the shell.`

Expected signals: list rows with `cli` and `telegram`, `human hits: 2`, `pattern hits: 0`, `search ms:` under 1000 and the in-run search exiting 0.

#### Test Execution
> **Feature File:** [BOT-115](conversations/chat-list-and-search.md)

### BOT-116 | Chat delete removes one conversation and prune removes only the old ones

#### Description
Verify a prune with a missing or bad day count exits 2 before any remove, a bot run may not prune, the prune removes only old conversations and the delete one named conversation.

#### Scenario Contract
Prompt: `Delete my standup chat with the bot, and clear out any of its conversations older than a month.`

Expected signals: four refusals with `exit=2` and three files left, `removed old-talk`, `removed standup`, and a final list of one row.

#### Test Execution
> **Feature File:** [BOT-116](conversations/chat-delete-and-prune.md)

### BOT-117 | A chat message queued behind a running one sees that run's reply

#### Description
Verify a second line sent while the first line's run works is answered with the first reply in view and its own line last.

#### Scenario Contract
Prompt: `I asked my bot something and sent a follow-up before it answered. The follow-up should be answered knowing the first answer.`

Expected signals: `first run still working`, roles `human,human,bot` then `human,human,bot,bot`, the stub order line `true`, a live second reply naming the first reply's fruit, then two lines sent before any run answered in send order, and a line sent while the bot is busy answered before the later line of its chat.

#### Test Execution
> **Feature File:** [BOT-117](conversations/queued-message-sees-reply-ahead.md)

### BOT-360 | A chat searches its own older lines

#### Description
Verify a search with `--conversation` reads one chat only and a cut chat says how many older lines are left out.

#### Scenario Contract
Prompt: `Search only this chat for the deploy word, and show me the note the bot got when older lines fell off.`

Expected signals: one line and one JSON hit that name `standup`, no hit with `exit=0` for an unknown chat, `exit=2` for a hostile name, and a note in the prompt that counts 6 earlier messages.

#### Test Execution
> **Feature File:** [BOT-360](conversations/chat-searches-its-own-older-lines.md)

---

## 11. WORKING PLACE (`BOT-046..BOT-047`)

Two scenarios on the working-place line the prompt carries and the branch and tree status prints.

### BOT-046 | The prompt names the working place, its branch and the run folder

#### Description
Verify the prompt names the working place, its branch and the run folder.

#### Scenario Contract
Prompt: `Show me what my bot is told about where it works, for a shared run, a worktree run and a detached checkout.`

Expected signals: the shared line names the checkout and its branch, the worktree line names the tree, the detached line carries no branch clause, and each record's `evidence.branch` matches its line.

#### Test Execution
> **Feature File:** [BOT-046](working-place/working-place-line.md)

### BOT-047 | Status prints the branch and the worktree the last run recorded

#### Description
Verify status prints the branch and the worktree the last run recorded.

#### Scenario Contract
Prompt: `Show me which branch and which tree each of my bots last ran on, including the one that never ran.`

Expected signals: the shared row carries `branch <name>`, the worktree row carries `worktree <path>`, every JSON row carries both keys as a string or null, the row whose run was refused carries neither part and the index reports schema version `2`.

#### Test Execution
> **Feature File:** [BOT-047](working-place/status-branch-and-worktree.md)

---

## 12. MEMORY (`BOT-048..BOT-050`, `BOT-368`)

Four scenarios on `remember`, the injected memory block, the file bounds and the facts a resumed run reads.

### BOT-048 | Remember appends one line, lists it and forgets it by id

#### Description
Verify remember appends one line, lists it and forgets it by id.

#### Scenario Contract
Prompt: `Remember two things for me, show me the list, then forget the first one and show me the list again.`

Expected signals: each append prints its 1-based index, the list prints both entries with their 8-hex ids and the file path with counts, the JSON object carries seven keys and an `id` on each entry, the forget by id prints the removed entry's id, the number and the unknown id each exit 2 and the second list holds no entry.

#### Test Execution
> **Feature File:** [BOT-048](memory/remember-appends-and-lists.md)

### BOT-049 | The memory block reaches the prompt and a false flag keeps it out

#### Description
Verify the memory block reaches the prompt and a false flag keeps it out.

#### Scenario Contract
Prompt: `Show me my notes reaching my bot, then show me a bot that is told to ignore them.`

Expected signals: the first prompt carries two `<memory file="...">` blocks with the shared one first, the second carries none, the third exits 4 with `memory-invalid`, and the fourth carries the shared block alone.

#### Test Execution
> **Feature File:** [BOT-049](memory/memory-block-injected.md)

### BOT-050 | The memory file refuses a sixty-first entry, a long text and an unsafe bot id

#### Description
Verify the memory file refuses a sixty-first entry, a long text and an unsafe bot id.

#### Scenario Contract
Prompt: `Fill my notes to the limit, show me the next one is refused, and show me the file is private.`

Expected signals: the append past the bound exits 4 with `memory-full` naming the path and both counts and the forget command that frees a line, the two checksums match, the long text exits 2 with `memory-entry-too-long`, the folder reads `700` and the file `600`, and the unsafe id is refused `bot-id-invalid` with exit 2.

#### Test Execution
> **Feature File:** [BOT-050](memory/memory-bound-refuses.md)

### BOT-368 | A resumed run reads the facts of now

#### Description
Verify a run that goes on after an answer reads the facts the memory files hold at that moment.

#### Scenario Contract
Prompt: `Correct my notes while my bot waits, then let it go on with the corrected notes.`

Expected signals: the run parks with exit 5, the answer enqueues one resume request and the drain runs it, the resumed prompt holds the new fact once, the old fact zero times and the question and answer word for word, and both checks print exit 0.

#### Test Execution
> **Feature File:** [BOT-368](memory/resumed-run-reads-newer-memory.md)

---

## 13. APPS (`BOT-051..BOT-052`)

Two scenarios on the apps filter and an unknown server name.

### BOT-051 | A bot's apps filter the run's utcp config and reach the child

#### Description
Verify a bot's apps filter the run's utcp config and reach the child.

#### Scenario Contract
Prompt: `Show me my bot only gets the two servers it asked for, and show me the file it actually reads.`

Expected signals: the first run's filtered config holds two templates, its record carries the two names and its environment names the filtered path, and the second run's filtered config holds none and its record carries an empty list.

#### Test Execution
> **Feature File:** [BOT-051](apps/apps-filter-utcp-config.md)

### BOT-052 | An unknown app name is refused by name and the checker fails on it

#### Description
Verify an unknown app name is refused by name and the checker fails on it.

#### Scenario Contract
Prompt: `I typed the server names wrong. Show me every name you cannot find, and show me the checker catches it before the bot runs.`

Expected signals: the first run exits 4 with both unknown names in the detail, the checker prints one `FAIL:` line naming `apps-unknown-server` and exits 1, both malformed bots exit 4 with `apps-invalid`, and the shared bot exits 4 with `apps-unenforceable`.

#### Test Execution
> **Feature File:** [BOT-052](apps/apps-unknown-server.md)

---

## 14. VAULT (`BOT-053..BOT-055`, `BOT-364`)

Four scenarios on `secret set`, the secret reaching the child, the redaction of a printed secret and the note on an old one.

### BOT-053 | Secret set reads stdin, list prints no value and forget is idempotent

#### Description
Verify secret set reads stdin, list prints no value and forget is idempotent.

#### Scenario Contract
Prompt: `Store a token for me, show me the list without showing the token, then remove it twice.`

Expected signals: the store exits 0, the list names the entry and prints no value, the argument form exits 2, the empty value exits 2 with `secret-empty`, both forgets exit 0 and the closed stdin exits 2 with `secret-no-input`.

#### Test Execution
> **Feature File:** [BOT-053](vault/secret-set-and-list.md)

### BOT-054 | A named secret reaches the child environment and the record names it

#### Description
Verify a named secret reaches the child environment and the record names it.

#### Scenario Contract
Prompt: `Give my bot its token, show me it arrived, and show me the record names the token without holding it.`

Expected signals: the first run exits 0, the receipt carries `SKILLED_BOT_SECRET_PB_TOKEN` with the value, the record's `posture.secretsUsed` reads `["pb-token"]`, the absent name exits 4 with `secret-unknown` and the malformed name is refused `secret-name-invalid`.

#### Test Execution
> **Feature File:** [BOT-054](vault/secret-reaches-child.md)

### BOT-055 | A secret printed by the child is redacted and the run is not delivered

#### Description
Verify a secret printed by the child is redacted and the run is not delivered.

#### Scenario Contract
Prompt: `My bot printed its token by accident. Show me the log is cleaned, the run is held, and a token in the bot file is refused.`

Expected signals: the log line reads the redaction marker rather than the value, the record carries `secret-in-output`, the delivery is withheld, and the second run exits 4 with `body-secret`.

#### Test Execution
> **Feature File:** [BOT-055](vault/secret-in-output-redacted.md)

### BOT-364 | An old stored secret gets a readiness note and never its value

#### Description
Verify a bot with `secret_max_age` gets one note on an old secret, that its ready answer stays the same and that the value is never printed.

#### Scenario Contract
Prompt: `Tell me in the readiness report when my bot's stored secret is getting old, without showing me the secret.`

Expected signals: no note without the key, one `secret-old` note with it that names `pb-key`, 400 days and the limit of 365 days, the same status line and exit code in both runs, and a value count of 0.

#### Test Execution
> **Feature File:** [BOT-364](vault/old-secret-notice.md)

---

## 15. SKILLS (`BOT-056..BOT-057`)

Two scenarios on the skill block and the two byte caps.

### BOT-056 | A named skill's body reaches the prompt inside its own block

#### Description
Verify a named skill's body reaches the prompt inside its own block.

#### Scenario Contract
Prompt: `Give my bot the notes skill, show me the body arrived in its own block, and show me a missing skill is refused.`

Expected signals: the prompt carries one `<skill_content name="pb-notes">` block holding the body, the block sits after the memory block and before the standing body, the missing name exits 4 with `skill-unknown`, and the checker prints one `FAIL:` line naming it.

#### Test Execution
> **Feature File:** [BOT-056](skills/skills-list-injects-body.md)

### BOT-057 | Both byte caps refuse before the prompt is built

#### Description
Verify both byte caps refuse before the prompt is built.

#### Scenario Contract
Prompt: `Show me the skill size caps refusing, tell me which skill crossed the list cap, and show me a duplicate name refused.`

Expected signals: the body at 16,384 bytes runs, the body at 16,385 bytes exits 4 with `skill-too-large`, the list at 20,481 bytes exits 4 with `skills-over-budget` naming `pb-sum-b`, the duplicate exits 4 with `definition-malformed` and the detail `skills-duplicate`, the bad name exits 4 with `definition-malformed` and the detail `skills-name-invalid`, and the checker prints one `FAIL: skills-too-large` line and one `FAIL: skills-over-budget` line.

#### Test Execution
> **Feature File:** [BOT-057](skills/skills-over-budget.md)

---

## 16. CHANNELS (`BOT-058`, `BOT-184`)

Two scenarios: the durable send queue, the `unknown` state and the channel list, with the listener line the list prints, and the step sheet `bots setup channel` prints without inline code marks.

### BOT-058 | A queued send is written before the I/O and an unknown send is never retried

#### Description
Verify a queued send is written before the I/O and an unknown send is never retried.

#### Scenario Contract
Prompt: `Show me a send that lands in the queue first, show me an uncertain send is never retried, and show me the queue depth in the channel list.`

Expected signals: one file in `queue/`, the entry holding `unknown`, the stand-in's request log holding one line after two drain passes, the `signal` line of `channel list` holding a `1` and a `listener signal down` line under it, no token value anywhere under `queue/` and `DELIVERY_CHANNELS` holding `desktop` plus every network channel in `CHANNEL_NAMES`.

#### Test Execution
> **Feature File:** [BOT-058](channels/queue-unknown-not-retried.md)

### BOT-184 | Channel setup prints its step sheet without inline code marks

#### Description
Verify channel setup prints the sheet's manual steps with the BotFather address bare and no backtick, and writes nothing when the first prompt gets no answer.

#### Scenario Contract
Prompt: `Set up Telegram for my bots and show me the steps I have to do myself.`

Expected signals: the shipped sheet holding the address in backticks, the printed first step reading `1. Open BotFather at https://t.me/BotFather and send /newbot.`, no backtick in the printed output, the token prompt after the four steps and no channel config under the state root.

#### Test Execution
> **Feature File:** [BOT-184](channels/setup-sheet-prints-plain.md)

---

## 17. RUN CONTROL (`BOT-140..BOT-148`, `BOT-153..BOT-155`, `BOT-218`, `BOT-221..BOT-222`, `BOT-350..BOT-358`)

These control and recover runs: a provider outage that waits, a postcheck that decides the run, a no-update answer that sends nothing, an orphaned claim judged by its dispatch evidence, a resumed run that reopens its harness session, `bots stop`, drain lanes, the stall watchdog and live progress, a routine that continues to its count, the notice a chat sender gets when the bot is busy, the opt-in recovery of an interrupted request and a dead run's child that still works. The later ones add steering a run in flight, listing and revoking standing grants and approving a workflow file. BOT-350 to BOT-358 add taking an answer back, holding an answer, the batch answer list, the child bar, the cursor, the stuck judge, the output cap, the retry timeout and the grant kind that always asks. BOT-140 to BOT-155 each run once with the stub executor and once with `VARIANT=external` on pi DeepSeek V4.1 Flash.

### BOT-140 | A run refused by its model provider waits for the provider instead of failing

#### Description
Verify a provider refusal makes the request wait at least ten minutes with no attempt counted, that the record names the cause, and that a chat sender is told the message waits.

#### Scenario Contract
Prompt: `My bot hit its usage limit overnight. Do not throw the work away, wait for the provider and tell me.`

Expected signals: stub: `<request id> deferred`, the request with `"waitCause": "provider-unavailable"`, `"attempts": 0` and a not-before time ten minutes on, a record `provider-unavailable | environment | usage limit`, and the chat notice; external: `<request id> ran` and a `converged` record.

#### Test Execution
> **Feature File:** [BOT-140](run-control/provider-outage-waits.md)

### BOT-141 | A bot's postcheck turns a clean run into a failed one when the check fails

#### Description
Verify a failing postcheck fails a clean run with `postcheck-failed` and class `author`, and a passing one leaves it completed.

#### Scenario Contract
Prompt: `Only call my bot's run done when its check passes.`

Expected signals: `failed: postcheck-failed (class author)` with exit 1 for the first, `completed` with exit 0 for the second, and the records to match.

#### Test Execution
> **Feature File:** [BOT-141](run-control/postcheck-decides-the-run.md)

### BOT-142 | A run that answers with the no-update marker is recorded as no update and delivers nothing

#### Description
Verify a `[NO-UPDATE]` answer completes the run, records `noUpdate` and shows in the run detail and the explain line.

#### Scenario Contract
Prompt: `If my bot has nothing new, it should say nothing.`

Expected signals: `completed` with exit 0, a record with `noUpdate=true`, `runs show` with `no update`, and an explain line ending `no-update`.

#### Test Execution
> **Feature File:** [BOT-142](run-control/no-update-run-sends-nothing.md)

### BOT-143 | A claim whose drain died is retried when it never dispatched and set aside when it may have

#### Description
Verify an orphan with no dispatch evidence is retried and one with a lease side file naming it is quarantined.

#### Scenario Contract
Prompt: `My drain crashed mid-pass. Rerun what never started, and set aside what may already have run.`

Expected signals: `<first id> retry` and `<second id> quarantined: claim-orphaned`, the first back in the inbox with `"attempts": 1`, the second in quarantine with a reason file naming the lease side file.

#### Test Execution
> **Feature File:** [BOT-143](run-control/orphaned-claim-triage.md)

### BOT-144 | An answered run reopens the harness session its question was asked in

#### Description
Verify the resume of an answered run reopens the session its question was asked in.

#### Scenario Contract
Prompt: `When I answer my bot's question it should continue where it stopped, not start over.`

Expected signals: exit 5 and a question, then a resume record with `"resumed":true` and the same session id, and with the stub `--resume <id>` in the second call.

#### Test Execution
> **Feature File:** [BOT-144](run-control/answered-run-reopens-its-session.md)

### BOT-145 | bots stop ends a live run and records it as stopped by the operator

#### Description
Verify `bots stop` ends a live run, the record names the stop, and a stop with nothing running exits 4.

#### Scenario Contract
Prompt: `My bot is stuck on a long run. Stop it now.`

Expected signals: `bots: pb-long run <run id> stopped` with exit 0 and the run line `failed: stopped-by-operator (class operator)`. With no live run, `bots stop pb-long` prints `bots: no-live-run: pb-long has no run in flight` with exit 4; `/bots:run stop pb-long` ends `STATUS=OK` and quotes that CLI line.

#### Test Execution
> **Feature File:** [BOT-145](run-control/stop-ends-a-live-run.md)

### BOT-146 | With drainLanes set, a quick bot runs beside a slow one instead of waiting for it

#### Description
Verify two bots that cannot collide start within seconds of each other with lanes set, and one after the other without.

#### Scenario Contract
Prompt: `My quick bot should not wait for the slow one.`

Expected signals: with lanes, the two dispatch times are under 5 seconds apart; without, the second starts after the first ends.

#### Test Execution
> **Feature File:** [BOT-146](run-control/drain-lanes-run-bots-side-by-side.md)

### BOT-147 | A run that writes nothing for its stall bound is ended as stalled, and a live run shows its progress

#### Description
Verify a silent run is ended as `stalled` after its bound and that a working row shows its progress.

#### Scenario Contract
Prompt: `Tell me when my bot is stuck, and stop it when it has been silent too long.`

Expected signals: stub: a working row with `progress` and `no output yet`, then a run ended as `stalled` about 60 seconds in; external: a `cli-pi` bot refused `max_output_mib-unsupported`.

#### Test Execution
> **Feature File:** [BOT-147](run-control/stall-watchdog-and-progress.md)

### BOT-148 | A routine whose until check is not met continues at once, up to its count

#### Description
Verify an unmet check queues continuations up to the count and then stops.

#### Scenario Contract
Prompt: `Keep going until the notes are tidy, but no more than twice.`

Expected signals: a `continue` request after each of the first two runs and none after the third, the first drain exiting 1 with the next continuation waiting, three `converged` records.

#### Test Execution
> **Feature File:** [BOT-148](run-control/until-continues-to-its-count.md)

### BOT-153 | A chat message to a busy bot says it waits instead of ending with no reply

#### Description
Verify a chat line to a busy bot prints the waiting notice and is answered by a later drain.

#### Scenario Contract
Prompt: `I messaged my bot while it was busy. Tell me it will get to it.`

Expected signals: the busy notice with exit 6, then `ran` from the later drain and the roles `human,bot`.

#### Test Execution
> **Feature File:** [BOT-153](run-control/chat-to-busy-bot-waits.md)

### BOT-154 | A bot that opts in runs an interrupted request again as a recovery that checks what already happened

#### Description
Verify an opted-in orphan with dispatch evidence is re-queued as a recovery and the recovery run is told what it recovers, while a bot without the key still quarantines.

#### Scenario Contract
Prompt: `My report bot was interrupted. Run it again, but have it check what it already sent first.`

Expected signals: `<a> retry` and `<b> quarantined: claim-orphaned`, the request naming `r-interrupted`, then a run whose record names `recoveryOf r-interrupted` and whose prompt carries the recovery line.

#### Test Execution
> **Feature File:** [BOT-154](run-control/opt-in-orphan-recovery.md)

### BOT-155 | A dead run's child that still works shows in bots activity and bots stop ends it

#### Description
Verify a run killed while its executor child works leaves that child visible as a working `leftover-child` row, holding the bot, and that `bots stop` ends its process group and says so.

#### Scenario Contract
Prompt: `My bot's runner crashed but something still holds the bot. Show me what and stop it.`

Expected signals: a `working` row with `reason leftover-child`, a second run refused `lease-held`, `bots: pb-held leftover child pid <pid> of run <run id> ended` with exit 0, and a second stop with exit 4.

#### Test Execution
> **Feature File:** [BOT-155](run-control/leftover-child-shown-and-stopped.md)

### BOT-218 | bots steer sends a message to a run in flight

#### Description

Send one message to a run in flight and refuse a steer when no run is live.

#### Scenario Contract
Prompt summary: `My bot is going the wrong way. Tell it to use the blue folder instead.`

Expected signals: `bots: pb-long run <run id> steered: <message id>` with exit 0 and `no-live-run` with exit 4 for the idle bot and one queued chat request per accepted steer after the run ends.

#### Test Execution
> **Feature File:** [BOT-218](run-control/steer-a-running-bot.md)

### BOT-221 | bots grants list and revoke show and end a standing grant

#### Description

Verify `bots grants list` shows a live standing grant and `bots grants revoke` ends it and reopens a question the grant answered.

#### Scenario Contract
Prompt summary: `Show me the standing grants my bots hold and take the delete grant back.`

Expected signals: `bots: no live grants` before the answer and one grant row after it and an inbox with no open items after a second run and `bots: grant <grant id> revoked; its bot asks again` with `bots: item <second item id> is open again` on revoke and `grant-unknown` with exit 4 on a second revoke.

#### Test Execution
> **Feature File:** [BOT-221](run-control/grants-list-and-revoke.md)

### BOT-222 | bots workflow approve approves one workflow file by its hash

#### Description

Verify `bots workflow approve` stores and prints the sha256 of one workflow file and refuses a missing file and a bot child.

#### Scenario Contract
Prompt summary: `Approve this workflow file so the drain can follow its chain.`

Expected signals: `bots: approved workflow pb-pair sha256:<hex>` with exit 0 and the same digest in the JSON form and in the stored approval file and `workflow.file-invalid` with exit 4 for a missing id.

#### Test Execution
> **Feature File:** [BOT-222](run-control/workflow-approve.md)

### BOT-350 | Taking back an answer reopens the item and drops its resume

#### Description

Verify `--take-back` removes the answer and drops the waiting resume request, and that a take-back after the resumed run started changes nothing.

#### Scenario Contract
Prompt: `I answered my bot too fast. Take the answer back before it runs.`

Expected signals: the take-back prints `{"version":1,"id":"<item id>","result":"reopened"}` with `exit=0`, the item reads open with no answer and no resume request, a second take-back prints `reopened` again, a re-answer reuses the same request id, the drain prints `<request id> ran` with `exit=0`, a take-back after the run prints `already-started` with `exit=0`, and one inside a bot run prints `bots: child-write-refused` with `exit=2`.

#### Test Execution
> **Feature File:** [BOT-350](run-control/answer-take-back.md)

### BOT-351 | Holding an answer delays its resume and an over-long hold is refused

#### Description

Verify `--hold` sets the resume request's not-before time, a drain leaves a held request for the next pass, and a hold over 60 seconds is refused.

#### Scenario Contract
Prompt: `Answer my bot but hold it for a bit so I can change my mind.`

Expected signals: `--hold 61` prints `bots: hold-invalid: --hold takes a whole number of seconds from 0 to 60` with `exit=4` and the item stays open, `--hold 45` enqueues a request with `attempts=0` and a not-before time about 45 seconds out, a drain at once prints `bots: 1 request(s) remain in the watched folder for the next pass` with `exit=1` and leaves the request unchanged, a second bot answered with `--hold 5` runs in the next drain's pass, and `quick-note.txt.resumed` exists while `parked-note.txt.resumed` is missing.

#### Test Execution
> **Feature File:** [BOT-351](run-control/answer-hold-delays-resume.md)

### BOT-352 | Answering several questions with --answers takes one entry per question

#### Description

Verify a batch item takes the `--answers` list form with one entry per question, and that the text form, a short list and the list on a single item are each refused.

#### Scenario Contract
Prompt: `My bot asked me two things at once. Answer both and let it continue.`

Expected signals: the text alone prints `bots: batch-needs-answers: the item asks several questions. Send one answer entry for each question` with `exit=4`, the one-entry list prints `bots: answers-invalid: answers-count. Fix the answers and try again` with `exit=4`, the full list prints `bots: item r-batch0001 answered; resume request <request id> enqueued` with `exit=0`, the repeat stays a duplicate for the same request id, both forms together exit 2, and the list on the single item prints `bots: answers-need-batch: the item asks one question. Send a single text answer instead` with `exit=4`.

#### Test Execution
> **Feature File:** [BOT-352](run-control/answer-several-with-answers-flag.md)

### BOT-353 | A run started inside a bot run is refused and reads stay open

#### Description

Verify every writing verb is refused `bots: child-write-refused` with exit 2 inside a bot run, while the reads stay open and a normal run completes.

#### Scenario Contract
Prompt: `Show me that my bot cannot start another run from inside its own run.`

Expected signals: the run under the run marker, the run under the session flag, the enable, the drain and the answer each print `bots: child-write-refused` with `exit=2`, `pbots list` under the marker prints one `idle` row with `exit=0`, `pbots show` prints `bots: nothing yet for pb-child` with `exit=0`, and the normal run prints `bots: pb-child run <run id> completed` with `exit=0`.

#### Test Execution
> **Feature File:** [BOT-353](run-control/run-inside-bot-run-refused.md)

### BOT-354 | The cursor of a bot moves on only when a completed run prints one

#### Description

Verify a cron bot with `cursor: true` is handed `SKILLED_BOT_CURSOR`, only a completed run moves the cursor file, and an unreadable cursor file refuses the run before dispatch.

#### Scenario Contract
Prompt: `My paging bot should pick up where it stopped, and only when the last run really finished.`

Expected signals: the first run completes and the cursor file holds `page-1` with the first run id, the second run's receipt grep prints `"SKILLED_BOT_CURSOR":"page-1"` with `grep exit=0`, a plain bot's receipt grep prints `0` with `grep exit=1`, a failed run leaves the cursor file unchanged, and a damaged cursor file prints `bots: pb-cursor refused before dispatch (cursor-unreadable): not json` with `exit=4`.

#### Test Execution
> **Feature File:** [BOT-354](run-control/cursor-moves-on-completed-runs.md)

### BOT-355 | The stuck judge ends a run whose tool error repeats

#### Description

Verify `stuck_repeats` ends a run whose child prints the same tool error as many times in a row as the bot allows, recorded as `stuck-repeating-error` with class `author`, while a clean twin run completes.

#### Scenario Contract
Prompt: `My bot keeps hitting the same failing tool. End that run instead of letting it burn the whole budget.`

Expected signals: the clean run prints `bots: pb-ok run <run id> completed` with `exit=0` and its record reads `converged`, the stuck run prints `bots: pb-stuck run <run id> failed: stuck-repeating-error (class author)` with `exit=1`, and its record carries the detail `the same tool error came 3 times in a row`.

#### Test Execution
> **Feature File:** [BOT-355](run-control/stuck-judge-ends-run.md)

### BOT-356 | The output cap cuts a long output

#### Description

Verify `max_output_mib` ends a run whose child writes past the byte ceiling, recorded as `output-capped` with class `budget`, while a clean twin run completes.

#### Scenario Contract
Prompt: `My bot printed endless output and filled the log. Cut that run at the cap I set.`

Expected signals: the clean run prints `bots: pb-fits run <run id> completed` with `exit=0` and its record reads `converged`, the capped run prints `bots: pb-cap run <run id> failed: output-capped (class budget)` with `exit=1`, and its record carries a detail of the form `<n> bytes written of a 1048576 byte ceiling`.

#### Test Execution
> **Feature File:** [BOT-356](run-control/output-cap-cuts-long-output.md)

### BOT-357 | The retry timeout gives a timed-out request another pass

#### Description

Verify a request whose run hit its time budget is quarantined without `retry_timeout` and put back in the inbox with a raised attempt count and a not-before time with it.

#### Scenario Contract
Prompt: `My bot's payload timed out once. Give it another pass, but only for the bot that asks for retries.`

Expected signals: the first drain prints `<request id> quarantined: timeout` for the plain bot and `<request id> retry` for the retrying bot, then `bots: 1 request(s) remain in the watched folder for the next pass` with `exit=1`, both records read `timeout | environment`, the retried request sits in the inbox with `attempts=1` and a not-before time about thirty seconds out, and a second drain at once dispatches nothing.

#### Test Execution
> **Feature File:** [BOT-357](run-control/retry-timeout-opt-in.md)

### BOT-358 | A grant for a kind that always asks is refused

#### Description

Verify an answer that tries to stand a grant for the kind `pay` is refused `grant-kind-always-asks`, no grant is stored, and the same answer with `--scope once` is accepted.

#### Scenario Contract
Prompt: `My bot asked to pay an invoice. I answered yes for always, but it must keep asking me for payments.`

Expected signals: the always answer prints `bots: grant-kind-always-asks: pay` with `exit=4` and the item stays open, `bots grants list` prints `bots: no live grants` with `exit=0`, and the once answer prints `bots: item <item id> answered; resume request <request id> enqueued` with `exit=0`.

#### Test Execution
> **Feature File:** [BOT-358](run-control/grant-kind-always-asks-refused.md)

---

## 18. BOT IDENTITY (`BOT-160..BOT-167`)

These cover who a bot is and what its sessions are called: a conversation named by its first message and renamed by the operator, the title that goes with a reset or a delete, the cut and the secret scan on a title, an alias that addresses a bot and is shown in its replies, the checker's alias uniqueness and the alias in the status payload, an alias addressed from a Telegram chat, the per-bot `AGENTS.md` before the body in every chat, and the approval and size bound that guard it. Each runs once with the stub executor and once with `VARIANT=external` on pi DeepSeek V4.1 Flash. The same names on the terminal screen stand at the hub root.

### BOT-160 | A conversation is named by its first message and renamed by the operator

#### Description
Verify a new conversation lists its first message as its title, that `bots chat <id> --rename <title>` replaces it in the list, its JSON and a search, that a title starting with a dash is taken as the title, and that renaming a conversation that does not exist is refused.

#### Scenario Contract
Prompt: `Name my chat sessions so I can tell them apart, and let me rename one.`

Expected signals: a list line ending `  Plan the release notes for Friday`, `renamed pb-chat: Release notes`, a list line ending `  Release notes`, `json: title=Release notes source=operator`, a search line starting `pb-chat [Release notes]`, `missing: exit=4`, `renamed pb-chat: -draft notes` with `dash: exit=0` and `novalue: exit=2`.

#### Test Execution
> **Feature File:** [BOT-160](bot-identity/chat-title-and-rename.md)

### BOT-161 | A reset or a delete drops the title with its conversation

#### Description
Verify `--reset` and `--delete` remove a renamed conversation's title file with it, and the next first message names a reset conversation again.

#### Scenario Contract
Prompt: `When I clear a chat, drop its old name too.`

Expected signals: `removed pb-chat`, no `pb-chat` file left, a list line ending `  second topic`, `removed standup` and no `standup` file left.

#### Test Execution
> **Feature File:** [BOT-161](bot-identity/chat-title-goes-with-its-conversation.md)

### BOT-162 | A long first message is cut to a short title and a secret never becomes one

#### Description
Verify a long first message lists as a title of at most 60 characters ending in an ellipsis, a first message holding a stored value shows no title in the list or the chat loop's opening line, a rename holding it is refused `title-secret`, and a list with an unreadable vault answers with titles withheld.

#### Scenario Contract
Prompt: `Keep my session names short and never show a secret in one.`

Expected signals: a list line whose title ends with `…` and holds at most 60 characters, a list line for `pb-secret` that ends after its time, `title-secret` with `rename: exit=4` and no copy of the value in the refusal, an opening line naming the long title for `pb-chat` and none for `pb-secret`, and `bots: titles withheld` with `withheld list: exit=0`.

#### Test Execution
> **Feature File:** [BOT-162](bot-identity/chat-title-cut-and-secret-free.md)

### BOT-163 | An alias addresses a bot like its id and is shown in its replies

#### Description
Verify `@<alias>` and `bots chat <alias>` reach the bot that carries the alias, the reply and notice show the alias, the records keep the id, and an unknown alias is refused.

#### Scenario Contract
Prompt: `Let me call my bot by a nickname and address it that way.`

Expected signals: `ada › ` replies with `· ada · working…` notices and exit 0, `bots: bot-unknown: nobody` with exit 4, two records naming `pb-other`, and `list: botId=pb-other alias=ada conversations=pb-other,pb-chat`.

#### Test Execution
> **Feature File:** [BOT-163](bot-identity/alias-address-and-display.md)

### BOT-164 | The checker refuses a shared alias and an alias that is an id, and status carries the alias

#### Description
Verify the checker fails `duplicate-alias` and `alias-id-clash`, passes a unique alias, and that `bots status --json` carries the alias on the bot row and in `checkout.aliases`.

#### Scenario Contract
Prompt: `Stop me from giving two bots the same nickname.`

Expected signals: `FAIL: duplicate-alias` and `FAIL: alias-id-clash` with exit 1, `PASS: alias` with exit 0, and `status: row=ada scope={"pb-two":"ada"}`.

#### Test Execution
> **Feature File:** [BOT-164](bot-identity/alias-uniqueness-and-status.md)

### BOT-165 | A Telegram chat addresses a bot by its alias

#### Description
Verify a Telegram line addressed `@<alias>` through the transport's own inbound path is stored and queued under the bot id and answered by the drain.

#### Scenario Contract
Prompt: `Let me message my bot by its nickname from Telegram.`

Expected signals: `requests=1` on the send, `ran` with exit 0 on the drain, and `stored: human=pb-chat bot=pb-chat count=2`.

#### Test Execution
> **Feature File:** [BOT-165](bot-identity/telegram-alias-address.md)

### BOT-166 | A bot's AGENTS.md comes before its body in every chat

#### Description
Verify `bots/<id>/AGENTS.md` reaches every chat run's prompt ahead of the body, the checker reports it, and a real model follows it in each reply.

#### Scenario Contract
Prompt: `Give my bot a personality file it always follows.`

Expected signals: `PASS: agents-md`, two sends with exit 0, and `prompts with persona before body: 2 of 2` or `replies ending AHOY: 2 of 2`.

#### Test Execution
> **Feature File:** [BOT-166](bot-identity/agents-md-before-every-chat.md)

### BOT-167 | An edited AGENTS.md waits for approval and an oversized one is refused

#### Description
Verify an `AGENTS.md` changed after the enable makes the next chat fail `definition-drifted` until `bots enable`, and a file over 8,192 bytes refuses a run and fails the checker.

#### Scenario Contract
Prompt: `Make sure nothing can change my bot's personality behind my back.`

Expected signals: `pb-chat › failed: definition-drifted` with exit 1, a reply with exit 0 after the enable, `agents-md-too-large` with exit 4 on the run and `check: exit=1`.

#### Test Execution
> **Feature File:** [BOT-167](bot-identity/agents-md-approval-and-bounds.md)

---

## 19. AUTOMATED TEST CROSS-REFERENCE

The runtime's automated suites cover the same behavior with stubbed hosts.

| Test Module | Coverage | Playbook Overlap |
|---|---|---|
| `.skilled/skills/system-skilled-bots/backend/tests/runner.vitest.ts` | Manual runs and records | BOT-012, BOT-013 |
| `.skilled/skills/system-skilled-bots/backend/tests/needs-you.vitest.ts` | Parking and holds | BOT-014 |
| `.skilled/skills/system-skilled-bots/backend/tests/answer.vitest.ts` | Answers and resume requests | BOT-015, BOT-221 |
| `.skilled/skills/system-skilled-bots/backend/tests/resume.vitest.ts` | The last words of the parked run in a cold resume and the memory facts of the answer moment | BOT-361, BOT-368 |
| `.skilled/skills/system-skilled-bots/backend/tests/watch.vitest.ts` | The watch rule, its states and its state file | BOT-363 |
| `.skilled/skills/system-skilled-bots/backend/tests/cli-watch.vitest.ts` | The exit codes of `bots watch check` and its use as a precheck | BOT-363 |
| `.skilled/skills/system-skilled-bots/backend/tests/ticket-proposals.vitest.ts` | The scan, the collect refusals, the read and the ClickUp states of `bots tickets` | BOT-365 |
| `.skilled/skills/system-skilled-bots/backend/tests/cli-tickets.vitest.ts` | The child refusal of `bots tickets` and one whole run | BOT-365 |
| `.skilled/skills/system-skilled-bots/backend/tests/isolation.vitest.ts` | Bot worktrees | BOT-016 |
| `.skilled/skills/system-skilled-bots/backend/tests/delivery.vitest.ts` | Delivery claims and states | BOT-017 |
| `.skilled/skills/system-skilled-bots/backend/tests/dedupe.vitest.ts` | Duplicate events and drains | BOT-018 |
| `.skilled/skills/system-skilled-bots/backend/tests/quarantine.vitest.ts` | Quarantine routing | BOT-019 |
| `.skilled/skills/system-skilled-bots/backend/tests/event-poll-clickup.vitest.ts` | The ClickUp poll, its catch-up pass and the report | BOT-366 |
| `.skilled/skills/system-skilled-bots/backend/tests/approval.vitest.ts` | Unapproved and drifted definitions | BOT-018, BOT-019, BOT-024 |
| `.skilled/skills/system-skilled-bots/backend/tests/post-commit-leg.test.sh` | The post-commit enqueue leg through the real hook | BOT-025 |
| `$REPO_ROOT/.skilled/skills/system-skilled-bots/backend/tests/conversation.vitest.ts` | Chat transcripts and the at-bot address | BOT-026, BOT-027 |
| `$REPO_ROOT/.skilled/skills/system-skilled-bots/backend/tests/cli-chat.vitest.ts` | The chat verb and its transcript | BOT-026 |
| `$REPO_ROOT/.skilled/skills/system-skilled-bots/backend/tests/bot-identity.vitest.ts` | Session titles, the rename, the alias and the per-bot AGENTS.md | BOT-160, BOT-161, BOT-162, BOT-163, BOT-164, BOT-166, BOT-167 |
| `$REPO_ROOT/.skilled/skills/system-skilled-bots/backend/tests/approval-ladder.vitest.ts` | The approval rung and the answer scope | BOT-028, BOT-029 |
| `$REPO_ROOT/.skilled/skills/system-skilled-bots/backend/tests/action-kind.vitest.ts` | The action kind on the item and the inbox line | BOT-030 |
| `.skilled/skills/system-skilled-bots/backend/tests/run-record.vitest.ts` | The working-place line on the record | BOT-046 |
| `.skilled/skills/system-skilled-bots/backend/tests/dispatch.vitest.ts` | The working-place line in the prompt | BOT-046 |
| `.skilled/skills/system-skilled-bots/backend/tests/status.vitest.ts` | The branch and the tree on the status row | BOT-047 |
| `$REPO_ROOT/.skilled/skills/system-skilled-bots/backend/tests/memory.vitest.ts` | Memory append, block, bounds and the swap in a parked prompt | BOT-048, BOT-049, BOT-050, BOT-368 |
| `$REPO_ROOT/.skilled/skills/system-skilled-bots/backend/tests/apps.vitest.ts` | The apps filter and unknown servers | BOT-051, BOT-052 |
| `$REPO_ROOT/.skilled/skills/system-skilled-bots/backend/tests/secrets.vitest.ts` | Secret set and list | BOT-053 |
| `$REPO_ROOT/.skilled/skills/system-skilled-bots/backend/tests/secret-matcher.vitest.ts` | Redaction and the literal check | BOT-054, BOT-055 |
| `.skilled/skills/system-skilled-bots/backend/tests/readiness.vitest.ts` | The note on an old stored secret | BOT-364 |
| `$REPO_ROOT/.skilled/skills/system-skilled-bots/backend/tests/skills.vitest.ts` | Skill loading and the two byte caps | BOT-056, BOT-057 |
| `$REPO_ROOT/.skilled/skills/system-skilled-bots/backend/tests/skill-proposal.vitest.ts` | The skill proposal and its review item | BOT-032 |
| `$REPO_ROOT/.skilled/skills/system-skilled-bots/backend/tests/channel-link.vitest.ts` | The link code and the roster | BOT-033, BOT-034 |
| `$REPO_ROOT/.skilled/skills/system-skilled-bots/backend/tests/channel-approval.vitest.ts` | The approval index and the reply grammar | BOT-033 |
| `$REPO_ROOT/.skilled/skills/system-skilled-bots/backend/tests/channel-queue.vitest.ts` | The durable send queue and the unknown state | BOT-058 |
| `$REPO_ROOT/.skilled/skills/system-skilled-bots/backend/tests/channel-setup.vitest.ts` | The step sheets, the Slack manifest and the sheet lines setup prints without inline code marks | BOT-184 |
| `$REPO_ROOT/.skilled/skills/system-skilled-bots/backend/tests/busy-wait.vitest.ts` | Busy bot waits | BOT-091, BOT-096 |
| `$REPO_ROOT/.skilled/skills/system-skilled-bots/backend/tests/dispatch-group.vitest.ts` | Process group and heartbeat lease | BOT-092 |
| `$REPO_ROOT/.skilled/skills/system-skilled-bots/backend/tests/pid-reuse.vitest.ts` | Reused pid claims | BOT-093 |
| `$REPO_ROOT/.skilled/skills/system-skilled-bots/backend/tests/lease-refresh-window.vitest.ts` | A lease never looks free while its holder refreshes it | BOT-091 |
| `$REPO_ROOT/.skilled/skills/system-skilled-bots/backend/tests/lease-heartbeat.vitest.ts` | Heartbeat during a dispatch and a reused owner pid | BOT-092, BOT-093 |
| `$REPO_ROOT/.skilled/skills/system-skilled-bots/backend/tests/live-run-token.vitest.ts` | Working runs judged by the lease start token | BOT-093 |
| `$REPO_ROOT/.skilled/skills/system-skilled-bots/backend/tests/channel-transports.vitest.ts` | A second message carries the first and its reply on every transport; reset, refusal, redelivery and threads | BOT-110, BOT-111, BOT-112, BOT-113, BOT-114 |
| `$REPO_ROOT/.skilled/skills/system-skilled-bots/backend/tests/conversation.vitest.ts` | Channel conversation id, dispatch render, remove, search, prune and isolation | BOT-114, BOT-115, BOT-116, BOT-117, BOT-360 |
| `$REPO_ROOT/.skilled/skills/system-skilled-bots/backend/tests/cli-chat.vitest.ts` | The chat history verbs and the channel column | BOT-114, BOT-115, BOT-116 |
| `$REPO_ROOT/.skilled/skills/system-skilled-bots/backend/tests/queued-run.vitest.ts` | Render at dispatch and the cleared-message fallback | BOT-117 |
| `.skilled/skills/system-skilled-bots/backend/tests/injection-scan.vitest.ts` | The injection rules, the warning on the request and the record, and the `runs show` line | BOT-180 |
| `.skilled/skills/system-skilled-bots/backend/tests/answer.vitest.ts` | Requeueing a quarantined resume under the same id | BOT-197 |
| `.skilled/skills/system-skilled-bots/backend/tests/delivery.vitest.ts` | The fatigue-threshold notice to a failure target, quiet hours and the repeat window | BOT-200, BOT-362 |
| `.skilled/skills/system-skilled-bots/backend/tests/cli-steer.vitest.ts` | Accepted and refused steers through the CLI | BOT-218 |
| `.skilled/skills/system-skilled-bots/backend/tests/steer.vitest.ts` | Live Pi delivery and the fallback queue | BOT-218 |
| `.skilled/skills/system-skilled-bots/backend/tests/approval-ladder.vitest.ts` | The revoke line and the empty list after it | BOT-221 |
| `.skilled/skills/system-skilled-bots/backend/tests/standing-permission.vitest.ts` | A revoke that opens the queued question again | BOT-221 |
| `.skilled/skills/system-skilled-bots/backend/tests/workflow.vitest.ts` | The approve output, its JSON form and its refusals | BOT-222 |
| `.skilled/skills/system-skilled-bots/backend/tests/chain.vitest.ts` | The drain following an approved chain | BOT-222 |
| `.skilled/skills/system-skilled-bots/backend/tests/take-back.vitest.ts` | Taking an answer back, the hold bound and the child refusal on the answer | BOT-350, BOT-351 |
| `.skilled/skills/system-skilled-bots/backend/tests/drain-hold.vitest.ts` | The drain's wait for a held request and its not-before time | BOT-351 |
| `.skilled/skills/system-skilled-bots/backend/tests/cli-questions.vitest.ts` | The `--answers` list form through the CLI | BOT-352 |
| `.skilled/skills/system-skilled-bots/backend/tests/cli-run.vitest.ts` | The child refusal through the run verb | BOT-353 |
| `.skilled/skills/system-skilled-bots/backend/tests/state-root.vitest.ts` | The cursor line and the cursor file | BOT-354 |
| `.skilled/skills/system-skilled-bots/backend/tests/runner-hardening.vitest.ts` | The stuck judge verdict | BOT-355 |
| `.skilled/skills/system-skilled-bots/backend/tests/run-control.vitest.ts` | The output ceiling | BOT-356 |
| `.skilled/skills/system-skilled-bots/backend/tests/request-queue.vitest.ts` | The retry, the quarantine and the capped record | BOT-356, BOT-357 |
| `.skilled/skills/system-skilled-bots/backend/tests/queue-priority.vitest.ts` | The priority field, the cost guess and the order of a drain | BOT-370 |
| `.skilled/skills/system-skilled-bots/backend/tests/definition.vitest.ts` | The run keys' bounds and refusals | BOT-355, BOT-356, BOT-357 |
| `.skilled/skills/system-skilled-bots/backend/tests/standing-permission.vitest.ts` | The grant refusals and the kinds that always ask | BOT-358 |

---

## 20. FEATURE CATALOG CROSS-REFERENCE INDEX

The feature inventory of this mode lives in [`../references/feature-catalog/feature-catalog.md`](../references/feature-catalog/feature-catalog.md). Every row names the catalog entry its scenario exercises most directly. An entry that serves several modes stands in the hub catalog.

| Feature ID | Feature Name | Category | Feature File | Catalog Entry |
|---|---|---|---|---|
| BOT-012 | A manual run completes and leaves one record | Manual Run | [BOT-012](manual-run/manual-run-completes.md) | [bot-runner](../references/feature-catalog/features--running-a-bot.md#bot-runner) |
| BOT-013 | A run past its timeout fails with an environment class | Manual Run | [BOT-013](manual-run/manual-run-timeout.md) | [bot-runner](../references/feature-catalog/features--running-a-bot.md#bot-runner) |
| BOT-014 | A run that asks a question parks and holds the next run | Manual Run | [BOT-014](manual-run/needs-you-park-and-hold.md) | [needs-you-items](../references/feature-catalog/features--needs-you-and-vault.md#needs-you-items) |
| BOT-015 | Answering a needs-you item resumes the parked run | Manual Run | [BOT-015](manual-run/answer-resumes-parked-run.md) | [needs-you-answer](../references/feature-catalog/features--needs-you-and-vault.md#needs-you-answer) |
| BOT-016 | A worktree bot runs in its own tree and the clean tree is removed | Worktree And Delivery | [BOT-016](worktree-and-delivery/worktree-run-cleans-up.md) | [worktree-isolation](../references/feature-catalog/features--running-a-bot.md#worktree-isolation) |
| BOT-017 | A desktop delivery target sends one notice and records it | Worktree And Delivery | [BOT-017](worktree-and-delivery/desktop-delivery-recorded.md) | [run-delivery](../references/feature-catalog/features--messages-and-tickets.md#run-delivery) |
| BOT-018 | An event queued twice runs once when the queue drains | Request Queue | [BOT-018](request-queue/enqueue-dedupe-and-drain.md) | [request-queue](../references/feature-catalog/features--requests-and-skills.md#request-queue) |
| BOT-019 | A request for a paused bot is quarantined, not run | Request Queue | [BOT-019](request-queue/drain-quarantines-paused-bot.md) | [queue-drain](../references/feature-catalog/features--requests-and-skills.md#queue-drain) |
| BOT-024 | A request for a bot whose BOT.md changed after approval is quarantined | Request Queue | [BOT-024](request-queue/drift-refused-before-run.md) | [definition-approval](../references/feature-catalog/features--running-a-bot.md#definition-approval) |
| BOT-025 | A commit in an opted-in repository queues one request | Request Queue | [BOT-025](request-queue/commit-enqueues-request.md) | [commit-triggered-requests](../references/feature-catalog/features--requests-and-skills.md#commit-triggered-requests) |
| BOT-026 | A chat message appends one human and one bot message | Conversations | [BOT-026](conversations/chat-appends-one-message.md) | [bot-conversations](../references/feature-catalog/features--conversations-and-memory.md#bot-conversations) |
| BOT-027 | An at-bot address routes the message and an unknown bot is refused | Conversations | [BOT-027](conversations/at-bot-routing.md) | [bot-conversations](../references/feature-catalog/features--conversations-and-memory.md#bot-conversations) |
| BOT-028 | A parked chat run is answered with scope once and the resume replies | Conversations | [BOT-028](conversations/park-answer-scope-once.md) | [bot-conversations](../references/feature-catalog/features--conversations-and-memory.md#bot-conversations) |
| BOT-029 | A denied scope records a denial and an unsupported scope is refused | Conversations | [BOT-029](conversations/scope-deny-and-unsupported.md) | [bot-conversations](../references/feature-catalog/features--conversations-and-memory.md#bot-conversations) |
| BOT-030 | The grant rides on the item, on the inbox line and on the resumed run | Conversations | [BOT-030](conversations/grants-on-the-item.md) | [bot-conversations](../references/feature-catalog/features--conversations-and-memory.md#bot-conversations) |
| BOT-031 | A remember line becomes a proposal and only confirm appends it | Conversations | [BOT-031](conversations/memory-proposal-confirm.md) | [bot-conversations](../references/feature-catalog/features--conversations-and-memory.md#bot-conversations) |
| BOT-032 | A skill proposal writes a draft and a review item, and a stale target is refused | Conversations | [BOT-032](conversations/skill-proposal-review.md) | [bot-conversations](../references/feature-catalog/features--conversations-and-memory.md#bot-conversations) |
| BOT-033 | A terminal chat links with a one-time code and answers a prompt by number | Conversations | [BOT-033](conversations/channel-link-and-reply.md) | [bot-conversations](../references/feature-catalog/features--conversations-and-memory.md#bot-conversations) |
| BOT-034 | A chat whose actor left the roster cannot answer an item | Conversations | [BOT-034](conversations/channel-non-approver.md) | [bot-conversations](../references/feature-catalog/features--conversations-and-memory.md#bot-conversations) |
| BOT-046 | The prompt names the working place, its branch and the run folder | Working Place | [BOT-046](working-place/working-place-line.md) | [working-place-line](../references/feature-catalog/features--run-control-and-results.md#working-place-line) |
| BOT-047 | Status prints the branch and the worktree the last run recorded | Working Place | [BOT-047](working-place/status-branch-and-worktree.md) | [working-place-line](../references/feature-catalog/features--run-control-and-results.md#working-place-line) |
| BOT-048 | Remember appends one line, lists it and forgets it by id | Memory | [BOT-048](memory/remember-appends-and-lists.md) | [bot-memory](../references/feature-catalog/features--conversations-and-memory.md#bot-memory) |
| BOT-049 | The memory block reaches the prompt and a false flag keeps it out | Memory | [BOT-049](memory/memory-block-injected.md) | [bot-memory](../references/feature-catalog/features--conversations-and-memory.md#bot-memory) |
| BOT-050 | The memory file refuses a sixty-first entry, a long text and an unsafe bot id | Memory | [BOT-050](memory/memory-bound-refuses.md) | [bot-memory](../references/feature-catalog/features--conversations-and-memory.md#bot-memory) |
| BOT-051 | A bot's apps filter the run's utcp config and reach the child | Apps | [BOT-051](apps/apps-filter-utcp-config.md) | [per-bot-apps](../references/feature-catalog/features--messages-and-tickets.md#per-bot-apps) |
| BOT-052 | An unknown app name is refused by name and the checker fails on it | Apps | [BOT-052](apps/apps-unknown-server.md) | [per-bot-apps](../references/feature-catalog/features--messages-and-tickets.md#per-bot-apps) |
| BOT-053 | Secret set reads stdin, list prints no value and forget is idempotent | Vault | [BOT-053](vault/secret-set-and-list.md) | [secret-vault](../references/feature-catalog/features--needs-you-and-vault.md#secret-vault) |
| BOT-054 | A named secret reaches the child environment and the record names it | Vault | [BOT-054](vault/secret-reaches-child.md) | [secret-vault](../references/feature-catalog/features--needs-you-and-vault.md#secret-vault) |
| BOT-055 | A secret printed by the child is redacted and the run is not delivered | Vault | [BOT-055](vault/secret-in-output-redacted.md) | [secret-vault](../references/feature-catalog/features--needs-you-and-vault.md#secret-vault) |
| BOT-056 | A named skill's body reaches the prompt inside its own block | Skills | [BOT-056](skills/skills-list-injects-body.md) | [bot-skills](../references/feature-catalog/features--requests-and-skills.md#bot-skills) |
| BOT-057 | Both byte caps refuse before the prompt is built | Skills | [BOT-057](skills/skills-over-budget.md) | [bot-skills](../references/feature-catalog/features--requests-and-skills.md#bot-skills) |
| BOT-058 | A queued send is written before the I/O and an unknown send is never retried | Channels | [BOT-058](channels/queue-unknown-not-retried.md) | [messaging-channels](../references/feature-catalog/features--messages-and-tickets.md#messaging-channels) |
| BOT-091 | A request for a busy bot waits for the bot instead of going to quarantine | Request Queue | [BOT-091](request-queue/busy-bot-request-waits.md) | [queue-drain](../references/feature-catalog/features--requests-and-skills.md#queue-drain) |
| BOT-092 | A run past its timeout ends every process its executor started | Manual Run | [BOT-092](manual-run/timeout-ends-process-group.md) | [bot-runner](../references/feature-catalog/features--running-a-bot.md#bot-runner) |
| BOT-093 | A reused pid leaves an orphaned claim and a stale lease recoverable | Request Queue | [BOT-093](request-queue/reused-pid-claim-and-lease.md) | [queue-drain](../references/feature-catalog/features--requests-and-skills.md#queue-drain) |
| BOT-096 | A chat message to a busy bot waits and is answered once the bot is free | Conversations | [BOT-096](conversations/chat-to-busy-bot-waits.md) | [bot-conversations](../references/feature-catalog/features--conversations-and-memory.md#bot-conversations) |
| BOT-110 | A Telegram chat follows its own conversation across three turns | Conversations | [BOT-110](conversations/telegram-chat-follows-its-history.md) | [bot-conversations](../references/feature-catalog/features--conversations-and-memory.md#bot-conversations) |
| BOT-111 | A Slack chat follows its own conversation across three turns | Conversations | [BOT-111](conversations/slack-chat-follows-its-history.md) | [bot-conversations](../references/feature-catalog/features--conversations-and-memory.md#bot-conversations) |
| BOT-112 | A Signal chat follows its own conversation across three turns | Conversations | [BOT-112](conversations/signal-chat-follows-its-history.md) | [bot-conversations](../references/feature-catalog/features--conversations-and-memory.md#bot-conversations) |
| BOT-113 | A WhatsApp chat follows its own conversation across three turns | Conversations | [BOT-113](conversations/whatsapp-chat-follows-its-history.md) | [bot-conversations](../references/feature-catalog/features--conversations-and-memory.md#bot-conversations) |
| BOT-114 | A chat reset clears its conversation and keeps the bot's memory | Conversations | [BOT-114](conversations/chat-reset-keeps-memory.md) | [bot-conversations](../references/feature-catalog/features--conversations-and-memory.md#bot-conversations) |
| BOT-115 | Chat list names each conversation's channel and search finds stored text literally | Conversations | [BOT-115](conversations/chat-list-and-search.md) | [bot-conversations](../references/feature-catalog/features--conversations-and-memory.md#bot-conversations) |
| BOT-116 | Chat delete removes one conversation and prune removes only the old ones | Conversations | [BOT-116](conversations/chat-delete-and-prune.md) | [bot-conversations](../references/feature-catalog/features--conversations-and-memory.md#bot-conversations) |
| BOT-117 | A chat message queued behind a running one sees that run's reply | Conversations | [BOT-117](conversations/queued-message-sees-reply-ahead.md) | [bot-conversations](../references/feature-catalog/features--conversations-and-memory.md#bot-conversations) |
| BOT-140 | A run refused by its model provider waits for the provider instead of failing | Run Control | [BOT-140](run-control/provider-outage-waits.md) | [run-control-and-recovery](../references/feature-catalog/features--run-control-and-results.md#run-control-and-recovery) |
| BOT-141 | A bot's postcheck turns a clean run into a failed one when the check fails | Run Control | [BOT-141](run-control/postcheck-decides-the-run.md) | [run-control-and-recovery](../references/feature-catalog/features--run-control-and-results.md#run-control-and-recovery) |
| BOT-142 | A run that answers with the no-update marker is recorded as no update and delivers nothing | Run Control | [BOT-142](run-control/no-update-run-sends-nothing.md) | [run-control-and-recovery](../references/feature-catalog/features--run-control-and-results.md#run-control-and-recovery) |
| BOT-143 | A claim whose drain died is retried when it never dispatched and set aside when it may have | Run Control | [BOT-143](run-control/orphaned-claim-triage.md) | [run-control-and-recovery](../references/feature-catalog/features--run-control-and-results.md#run-control-and-recovery) |
| BOT-144 | An answered run reopens the harness session its question was asked in | Run Control | [BOT-144](run-control/answered-run-reopens-its-session.md) | [run-control-and-recovery](../references/feature-catalog/features--run-control-and-results.md#run-control-and-recovery) |
| BOT-145 | bots stop ends a live run and records it as stopped by the operator | Run Control | [BOT-145](run-control/stop-ends-a-live-run.md) | [run-control-and-recovery](../references/feature-catalog/features--run-control-and-results.md#run-control-and-recovery) |
| BOT-146 | With drainLanes set, a quick bot runs beside a slow one instead of waiting for it | Run Control | [BOT-146](run-control/drain-lanes-run-bots-side-by-side.md) | [run-control-and-recovery](../references/feature-catalog/features--run-control-and-results.md#run-control-and-recovery) |
| BOT-147 | A run that writes nothing for its stall bound is ended as stalled, and a live run shows its progress | Run Control | [BOT-147](run-control/stall-watchdog-and-progress.md) | [run-control-and-recovery](../references/feature-catalog/features--run-control-and-results.md#run-control-and-recovery) |
| BOT-148 | A routine whose until check is not met continues at once, up to its count | Run Control | [BOT-148](run-control/until-continues-to-its-count.md) | [run-control-and-recovery](../references/feature-catalog/features--run-control-and-results.md#run-control-and-recovery) |
| BOT-153 | A chat message to a busy bot says it waits instead of ending with no reply | Run Control | [BOT-153](run-control/chat-to-busy-bot-waits.md) | [run-control-and-recovery](../references/feature-catalog/features--run-control-and-results.md#run-control-and-recovery) |
| BOT-154 | A bot that opts in runs an interrupted request again as a recovery that checks what already happened | Run Control | [BOT-154](run-control/opt-in-orphan-recovery.md) | [run-control-and-recovery](../references/feature-catalog/features--run-control-and-results.md#run-control-and-recovery) |
| BOT-155 | A dead run's child that still works shows in bots activity and bots stop ends it | Run Control | [BOT-155](run-control/leftover-child-shown-and-stopped.md) | [run-control-and-recovery](../references/feature-catalog/features--run-control-and-results.md#run-control-and-recovery) |
| BOT-160 | A conversation is named by its first message and renamed by the operator | Bot Identity | [BOT-160](bot-identity/chat-title-and-rename.md) | [bot-identity-and-titles](../references/feature-catalog/features--conversations-and-memory.md#bot-identity-and-session-titles) |
| BOT-161 | A reset or a delete drops the title with its conversation | Bot Identity | [BOT-161](bot-identity/chat-title-goes-with-its-conversation.md) | [bot-identity-and-titles](../references/feature-catalog/features--conversations-and-memory.md#bot-identity-and-session-titles) |
| BOT-162 | A long first message is cut to a short title and a secret never becomes one | Bot Identity | [BOT-162](bot-identity/chat-title-cut-and-secret-free.md) | [bot-identity-and-titles](../references/feature-catalog/features--conversations-and-memory.md#bot-identity-and-session-titles) |
| BOT-163 | An alias addresses a bot like its id and is shown in its replies | Bot Identity | [BOT-163](bot-identity/alias-address-and-display.md) | [bot-identity-and-titles](../references/feature-catalog/features--conversations-and-memory.md#bot-identity-and-session-titles) |
| BOT-164 | The checker refuses a shared alias and an alias that is an id, and status carries the alias | Bot Identity | [BOT-164](bot-identity/alias-uniqueness-and-status.md) | [bot-identity-and-titles](../references/feature-catalog/features--conversations-and-memory.md#bot-identity-and-session-titles) |
| BOT-165 | A Telegram chat addresses a bot by its alias | Bot Identity | [BOT-165](bot-identity/telegram-alias-address.md) | [bot-identity-and-titles](../references/feature-catalog/features--conversations-and-memory.md#bot-identity-and-session-titles) |
| BOT-166 | A bot's AGENTS.md comes before its body in every chat | Bot Identity | [BOT-166](bot-identity/agents-md-before-every-chat.md) | [bot-identity-and-titles](../references/feature-catalog/features--conversations-and-memory.md#bot-identity-and-session-titles) |
| BOT-167 | An edited AGENTS.md waits for approval and an oversized one is refused | Bot Identity | [BOT-167](bot-identity/agents-md-approval-and-bounds.md) | [bot-identity-and-titles](../references/feature-catalog/features--conversations-and-memory.md#bot-identity-and-session-titles) |
| BOT-180 | A request that tries to redirect the bot runs and carries a warning on the request, the record and runs show | Request Queue | [BOT-180](request-queue/injection-warning-audit-only.md) | [request-queue](../references/feature-catalog/features--requests-and-skills.md#request-queue) |
| BOT-184 | Channel setup prints its step sheet without inline code marks | Channels | [BOT-184](channels/setup-sheet-prints-plain.md) | [messaging-channels](../references/feature-catalog/features--messages-and-tickets.md#messaging-channels) |
| BOT-197 | A quarantined resume can be queued again | Manual Run | [BOT-197](manual-run/quarantined-resume-requeued.md) | [needs-you-answer](../references/feature-catalog/features--needs-you-and-vault.md#needs-you-answer) |
| BOT-200 | A fatigue stop still notifies its target | Worktree And Delivery | [BOT-200](worktree-and-delivery/fatigue-stop-notice.md) | [run-delivery](../references/feature-catalog/features--messages-and-tickets.md#run-delivery) |
| BOT-218 | bots steer sends a message to a run in flight | Run Control | [BOT-218](run-control/steer-a-running-bot.md) | [steer-a-running-bot](../references/feature-catalog/features--run-control-and-results.md#steer-a-running-bot) |
| BOT-221 | bots grants list and revoke show and end a standing grant | Run Control | [BOT-221](run-control/grants-list-and-revoke.md) | [needs-you-answer](../references/feature-catalog/features--needs-you-and-vault.md#needs-you-answer) |
| BOT-222 | bots workflow approve approves one workflow file by its hash | Run Control | [BOT-222](run-control/workflow-approve.md) | [queue-drain](../references/feature-catalog/features--requests-and-skills.md#queue-drain) |
| BOT-350 | Taking back an answer reopens the item and drops its resume | Run Control | [BOT-350](run-control/answer-take-back.md) | [needs-you-answer](../references/feature-catalog/features--needs-you-and-vault.md#needs-you-answer) |
| BOT-351 | Holding an answer delays its resume and an over-long hold is refused | Run Control | [BOT-351](run-control/answer-hold-delays-resume.md) | [needs-you-answer](../references/feature-catalog/features--needs-you-and-vault.md#needs-you-answer) |
| BOT-352 | Answering several questions with --answers takes one entry per question | Run Control | [BOT-352](run-control/answer-several-with-answers-flag.md) | [needs-you-answer](../references/feature-catalog/features--needs-you-and-vault.md#needs-you-answer) |
| BOT-353 | A run started inside a bot run is refused and reads stay open | Run Control | [BOT-353](run-control/run-inside-bot-run-refused.md) | [run-guards](../references/feature-catalog/features--running-a-bot.md#run-guards) |
| BOT-354 | The cursor of a bot moves on only when a completed run prints one | Run Control | [BOT-354](run-control/cursor-moves-on-completed-runs.md) | [run-guards](../references/feature-catalog/features--running-a-bot.md#run-guards) |
| BOT-355 | The stuck judge ends a run whose tool error repeats | Run Control | [BOT-355](run-control/stuck-judge-ends-run.md) | [run-guards](../references/feature-catalog/features--running-a-bot.md#run-guards) |
| BOT-356 | The output cap cuts a long output | Run Control | [BOT-356](run-control/output-cap-cuts-long-output.md) | [run-guards](../references/feature-catalog/features--running-a-bot.md#run-guards) |
| BOT-357 | The retry timeout gives a timed-out request another pass | Run Control | [BOT-357](run-control/retry-timeout-opt-in.md) | [run-guards](../references/feature-catalog/features--running-a-bot.md#run-guards) |
| BOT-358 | A grant for a kind that always asks is refused | Run Control | [BOT-358](run-control/grant-kind-always-asks-refused.md) | [needs-you-answer](../references/feature-catalog/features--needs-you-and-vault.md#needs-you-answer) |
| BOT-359 | A person runs a bot, answers its question and sees the end | Manual Run | [BOT-359](manual-run/person-runs-bot-answers-sees-end.md) | [needs-you-answer](../references/feature-catalog/features--needs-you-and-vault.md#needs-you-answer) |
| BOT-360 | A chat searches its own older lines | Conversations | [BOT-360](conversations/chat-searches-its-own-older-lines.md) | [bot-conversations](../references/feature-catalog/features--conversations-and-memory.md#bot-conversations) |
| BOT-361 | A cold resume carries what the parked run said | Manual Run | [BOT-361](manual-run/resumed-run-knows-what-was-done.md) | [needs-you-answer](../references/feature-catalog/features--needs-you-and-vault.md#needs-you-answer) |
| BOT-362 | Quiet hours hold a notice and a repeat window tells the same news once | Worktree And Delivery | [BOT-362](worktree-and-delivery/quiet-hours-and-repeat-window.md) | [run-delivery](../references/feature-catalog/features--messages-and-tickets.md#run-delivery) |
| BOT-363 | A watch check gates a run on a reading | Manual Run | [BOT-363](manual-run/watch-check-gates-a-run.md) | [watch-check](../references/feature-catalog/features--run-control-and-results.md#watch-check) |
| BOT-364 | An old stored secret gets a readiness note and never its value | Vault | [BOT-364](vault/old-secret-notice.md) | [secret-vault](../references/feature-catalog/features--needs-you-and-vault.md#secret-vault) |
| BOT-365 | Meeting notes become proposed tickets only after a confirm | Manual Run | [BOT-365](manual-run/meeting-notes-become-tickets.md) | [ticket-proposals](../references/feature-catalog/features--messages-and-tickets.md#ticket-proposals) |
| BOT-366 | The catch-up key checks and the status note reads without ClickUp | Request Queue | [BOT-366](request-queue/clickup-catch-up.md) | [routine-layer](../../skilled-bot-scheduling/references/feature-catalog/features--routines.md#routine-layer) |
| BOT-368 | A resumed run reads the facts of now | Memory | [BOT-368](memory/resumed-run-reads-newer-memory.md) | [bot-memory](../references/feature-catalog/features--conversations-and-memory.md#bot-memory) |
| BOT-370 | A bot with a short spend window runs its high priority requests first | Request Queue | [BOT-370](request-queue/priority-with-short-window.md) | [queue-drain](../references/feature-catalog/features--requests-and-skills.md#queue-drain) |
