---
title: "skilled-bot-execution: Manual Testing Playbook"
description: "Operator index for the skilled-bot-execution mode: running, queueing and draining a bot, answering its questions, chatting with it, linking a channel, and what a run can reach."
version: 1.0.14.0
---

# skilled-bot-execution: Manual Testing Playbook

> **EXECUTION POLICY**: Every scenario runs for real. The one stand-in is the model: the shipped test executor, `backend/tests/fixtures/stub-executor`, stands first on PATH, so the real runner, recursion guard, records, queue, worktree and delivery code run end to end and no model is called. The only verdicts are `PASS`, `FAIL` or `SKIP`, and every `SKIP` names its blocker.

This is the operator index for running, queueing and draining a bot, answering its questions, chatting with it, linking a channel, and what a run can reach. Each scenario stands in one file with its prompt, its commands and its expected signals. The routing scenarios of this mode and the scenarios of the terminal screen stand in the [hub playbook](../../manual-testing-playbook/manual-testing-playbook.md).

<!-- playbook-index:start, written by playbook.cjs sync -->
| Category | ID | Name | What it checks | Style |
| --- | --- | --- | --- | --- |
| manual-run | BOT-012 | [A manual run completes and leaves one record](manual-run/manual-run-completes.md) | One dispatch, exit 0, one terminal record and a dispatch receipt under the state root. | single |
| manual-run | BOT-013 | [A run past its timeout fails with an environment class](manual-run/manual-run-timeout.md) | A run that outlives `timeoutSeconds` being stopped at the bound and recorded as a timeout. | single |
| manual-run | BOT-014 | [A run that asks a question parks and holds the next run](manual-run/needs-you-park-and-hold.md) | A decision marker parking the run with exit 5, the inbox listing the item and a second run being refused until it is answered. | single |
| manual-run | BOT-015 | [Answering a needs-you item resumes the parked run](manual-run/answer-resumes-parked-run.md) | `bots answer` queueing one resume request, a repeated answer staying a duplicate and the drain running the resumed bot to completion. | single |
| manual-run | BOT-092 | [A run past its timeout ends every process its executor started](manual-run/timeout-ends-process-group.md) | A run that outlives `timeoutSeconds` ending the executor and every process it started, not only the direct child. | single |
| manual-run | BOT-197 | [A quarantined resume can be queued again](manual-run/quarantined-resume-requeued.md) | This scenario runs the focused answer test and confirms a quarantined resume is requeued once with the same request id. | single |
| manual-run | BOT-359 | [A person runs a bot, answers its question and sees the end](manual-run/person-runs-bot-answers-sees-end.md) | A person runs a bot, answers its parked question and sees the resumed run finish. | single |
| manual-run | BOT-361 | [A cold resume carries what the parked run said](manual-run/resumed-run-knows-what-was-done.md) | A cold resume carries the last words of the parked run before the question. | single |
| manual-run | BOT-363 | [A watch check gates a run on a reading](manual-run/watch-check-gates-a-run.md) | A watch check gates a run on a reading, silent while quiet or cooling. | single |
| manual-run | BOT-365 | [Meeting notes become proposed tickets only after a confirm](manual-run/meeting-notes-become-tickets.md) | Meeting notes become proposed tickets only after a confirm, with write subverbs refused inside a bot run. | single |
| worktree-and-delivery | BOT-016 | [A worktree bot runs in its own tree and the clean tree is removed](worktree-and-delivery/worktree-run-cleans-up.md) | A run happening in a numbered tree outside the checkout and that tree being removed after a clean run. | single |
| worktree-and-delivery | BOT-017 | [A desktop delivery target sends one notice and records it](worktree-and-delivery/desktop-delivery-recorded.md) | A completed run sending one macOS desktop notice and recording that send as attempted. | single |
| worktree-and-delivery | BOT-200 | [A fatigue stop still notifies its target](worktree-and-delivery/fatigue-stop-notice.md) | This scenario runs the focused delivery test and verifies the failure reaching the fatigue threshold still tells the failure target. | single |
| worktree-and-delivery | BOT-362 | [Quiet hours and a repeat window](worktree-and-delivery/quiet-hours-and-repeat-window.md) | Quiet hours hold a notice and a repeat window tells the same news once. | single |
| request-queue | BOT-018 | [An event queued twice runs once when the queue drains](request-queue/enqueue-dedupe-and-drain.md) | The request queue identity guard and deduplication: a mismatched shell pin is refused, while a repeated event stays one request and the drain runs it once. | single |
| request-queue | BOT-019 | [A request for a paused bot is quarantined, not run](request-queue/drain-quarantines-paused-bot.md) | The drain moving a paused bot's request to quarantine with its reason and leaving the watched folder empty. | single |
| request-queue | BOT-024 | [A request for a bot whose BOT.md changed after approval is quarantined, not run](request-queue/drift-refused-before-run.md) | The drain refusing a queued run whose definition changed since the operator approved it, and on a fresh approval letting the next request run. | single |
| request-queue | BOT-025 | [A commit in an opted-in repository queues one request and never runs a bot](request-queue/commit-enqueues-request.md) | One request per commit for a git-hook bot, and on a commit inside a bot run or with the leg switched off queuing nothing. | single |
| request-queue | BOT-091 | [A request for a busy bot waits for the bot instead of going to quarantine](request-queue/busy-bot-request-waits.md) | A request queued while the bot is inside another run being deferred with no attempt counted until the bot is free, then run by a later drain. | single |
| request-queue | BOT-093 | [A reused pid leaves an orphaned claim and a stale lease recoverable](request-queue/reused-pid-claim-and-lease.md) | A claim and a lease whose pid now belongs to a later process reading as orphaned and reclaimable instead of live. | single |
| request-queue | BOT-180 | [A request that tries to redirect the bot runs and carries a warning on the request, the record and runs show](request-queue/injection-warning-audit-only.md) | A request that tries to redirect the bot runs and carries a warning on the request and the record. | single |
| request-queue | BOT-366 | [The catch-up key checks and the status note reads without ClickUp](request-queue/clickup-catch-up.md) | The catch-up key checks its refusals and the status note reads a catch-up report without ClickUp. | single |
| request-queue | BOT-370 | [A bot with a short spend window runs its high priority requests first](request-queue/priority-with-short-window.md) | A bot with a short spend window runs its high priority requests first. | single |
| conversations | BOT-026 | [A chat message appends one human and one bot message](conversations/chat-appends-one-message.md) | A chat message appends one human and one bot message and dispatches exactly one run. | single |
| conversations | BOT-027 | [An at-bot address routes the message and an unknown bot is refused](conversations/at-bot-routing.md) | `@<bot-id>` at the start of a message routes it to that bot, and that a message naming a bot with no BOT.md is refused `bot-unknown` with nothing appended. | single |
| conversations | BOT-028 | [A parked chat run is answered with scope once and the resume replies](conversations/park-answer-scope-once.md) | A parked chat run is answered with scope once and the resume replies in the same conversation. | single |
| conversations | BOT-029 | [A denied scope records a denial and an unsupported scope is refused](conversations/scope-deny-and-unsupported.md) | A denied scope records a denial and an unsupported scope is refused with nothing written. | single |
| conversations | BOT-030 | [The grant rides on the item, on the inbox line and on the resumed run](conversations/grants-on-the-item.md) | The grant rides on the item, on the inbox line and on the resumed run. | single |
| conversations | BOT-031 | [A remember line becomes a proposal and only confirm appends it](conversations/memory-proposal-confirm.md) | A remember line becomes a proposal and only confirm appends it. | single |
| conversations | BOT-032 | [A skill proposal writes a draft and a review item, and a stale target is refused](conversations/skill-proposal-review.md) | A skill proposal writes a draft and a review item, and a stale target is refused. | single |
| conversations | BOT-033 | [A link code needs a roster owner, and a terminal chat answers a prompt by number](conversations/channel-link-and-reply.md) | A link code needs a roster owner, and a terminal chat answers a prompt by number. | single |
| conversations | BOT-034 | [A chat whose actor left the roster cannot answer an item](conversations/channel-non-approver.md) | A chat whose actor left the roster cannot answer an item, and the last owner cannot be removed. | single |
| conversations | BOT-096 | [A chat message to a busy bot waits and is answered once the bot is free](conversations/chat-to-busy-bot-waits.md) | A chat message to a busy bot waits and is answered once the bot is free. | single |
| conversations | BOT-110 | [A Telegram chat follows its own conversation across three turns](conversations/telegram-chat-follows-its-history.md) | A Telegram chat follows its own conversation across three turns through the local stand-in, on the stub executor and on pi DeepSeek V4.1 Flash. | single |
| conversations | BOT-111 | [A Slack chat follows its own conversation across three turns](conversations/slack-chat-follows-its-history.md) | A three-line fixture conversation through the Slack local stand-in proves each later run was handed the earlier lines and their replies. | single |
| conversations | BOT-112 | [A Signal chat follows its own conversation across three turns](conversations/signal-chat-follows-its-history.md) | A three-line fixture conversation through the Signal local stand-in proves each later run was handed the earlier lines and their replies. | single |
| conversations | BOT-113 | [A WhatsApp chat follows its own conversation across three turns](conversations/whatsapp-chat-follows-its-history.md) | A three-line fixture conversation through the WhatsApp local stand-in proves each later run was handed the earlier lines and their replies. | single |
| conversations | BOT-114 | [A chat reset clears its conversation and keeps the bot's memory](conversations/chat-reset-keeps-memory.md) | A chat reset clears its conversation and keeps the bot memory file unchanged. | single |
| conversations | BOT-115 | [Chat list names each conversation's channel and search finds stored text literally](conversations/chat-list-and-search.md) | Chat list names each conversation channel and search finds stored text literally. | single |
| conversations | BOT-116 | [Chat delete removes one conversation and prune removes only the old ones](conversations/chat-delete-and-prune.md) | Chat delete removes one conversation and prune removes only the old ones, with refusals first. | single |
| conversations | BOT-117 | [A chat message queued behind a running one sees that run's reply](conversations/queued-message-sees-reply-ahead.md) | A chat message queued behind a running one sees that run reply before its own answer. | single |
| conversations | BOT-360 | [A chat searches its own older lines with --conversation](conversations/chat-searches-its-own-older-lines.md) | A chat searches its own older lines with --conversation and notes how many are left out. | single |
| working-place | BOT-046 | [The prompt names the working place, its branch and the run folder](working-place/working-place-line.md) | The prompt names the working place, its branch and the run folder. | single |
| working-place | BOT-047 | [Status prints the branch and the worktree the last run recorded](working-place/status-branch-and-worktree.md) | Status prints the branch and the worktree the last run recorded. | single |
| memory | BOT-048 | [Remember appends one line, lists it and forgets it by id](memory/remember-appends-and-lists.md) | Remember appends one line, lists entries with counts and forgets one by id. | single |
| memory | BOT-049 | [The memory block reaches the prompt and a false flag keeps it out](memory/memory-block-injected.md) | The memory block reaches the prompt and a false flag keeps it out. | single |
| memory | BOT-050 | [The memory file refuses a sixty-first entry, a long text and an unsafe bot id](memory/memory-bound-refuses.md) | The memory file refuses a sixty-first entry, a long text and an unsafe bot id. | single |
| memory | BOT-368 | [A resumed run reads the facts of now](memory/resumed-run-reads-newer-memory.md) | A resumed run reads the memory facts of the answer moment, not the park moment. | single |
| apps | BOT-051 | [A bot's apps filter the run's utcp config and reach the child](apps/apps-filter-utcp-config.md) | A bot apps filter the run utcp config to the named servers and pass the file to the child. | single |
| apps | BOT-052 | [An unknown app name is refused by name and the checker fails on it](apps/apps-unknown-server.md) | An unknown app name is refused by name, the checker fails on it and a shared run is refused. | single |
| vault | BOT-053 | [Secret set reads stdin, list prints no value and forget is idempotent](vault/secret-set-and-list.md) | Secret set reads stdin, list prints no value and forget is idempotent. | single |
| vault | BOT-054 | [A named secret reaches the child environment and the record names it](vault/secret-reaches-child.md) | A named secret reaches the child environment and the record names it without the value. | single |
| vault | BOT-055 | [A secret printed by the child is redacted and the run is not delivered](vault/secret-in-output-redacted.md) | A secret printed by the child is redacted and the run is not delivered. | single |
| vault | BOT-364 | [An old stored secret gets a readiness note and never its value](vault/old-secret-notice.md) | An old stored secret gets a readiness note and never its value. | single |
| skills | BOT-056 | [A named skill's body reaches the prompt inside its own block](skills/skills-list-injects-body.md) | A named skill body reaches the prompt inside its own block after memory. | single |
| skills | BOT-057 | [Both byte caps refuse before the prompt is built](skills/skills-over-budget.md) | Both byte caps on skill bodies refuse before the prompt is built. | single |
| channels | BOT-058 | [A queued send is written before the I/O and an unknown send is never retried](channels/queue-unknown-not-retried.md) | A queued send is written before the I/O and an unknown send is never retried. | single |
| channels | BOT-184 | [Channel setup prints its step sheet without inline code marks](channels/setup-sheet-prints-plain.md) | Channel setup prints its step sheet without inline code marks and writes nothing on no answer. | single |
| run-control | BOT-140 | [A run refused by its model provider waits for the provider instead of failing](run-control/provider-outage-waits.md) | A run refused by its model provider waits for the provider instead of failing. | single |
| run-control | BOT-141 | [A bot's postcheck turns a clean run into a failed one when the check fails](run-control/postcheck-decides-the-run.md) | The `postcheck` command running after a clean run and failing the run with class `author` when it exits non-zero. | single |
| run-control | BOT-142 | [A run that answers with the no-update marker is recorded as no update and delivers nothing](run-control/no-update-run-sends-nothing.md) | An answer starting with `[NO-UPDATE]` marking the run `noUpdate` and leaving its declared delivery unsent. | single |
| run-control | BOT-143 | [A claim whose drain died is retried when it never dispatched and set aside when it may have](run-control/orphaned-claim-triage.md) | An orphaned claim with no dispatch evidence going back to the inbox, and one whose run left a lease side file going to quarantine. | single |
| run-control | BOT-144 | [An answered run reopens the harness session its question was asked in](run-control/answered-run-reopens-its-session.md) | A cli-claude-code or cli-pi run starting with a session id and its resume reopening that same session once the question is answered. | single |
| run-control | BOT-145 | [bots stop ends a live run and records it as stopped by the operator](run-control/stop-ends-a-live-run.md) | `bots stop <bot>` ending the bot's run in flight, the run recording `stopped-by-operator`, and a second stop finding nothing to stop. | single |
| run-control | BOT-146 | [With drainLanes set, a quick bot runs beside a slow one instead of waiting for it](run-control/drain-lanes-run-bots-side-by-side.md) | `drainLanes` in the bots config letting one drain pass run bots that cannot collide side by side, capped at the count. | single |
| run-control | BOT-147 | [A run that writes nothing for its stall bound is ended as stalled, and a live run shows its progress](run-control/stall-watchdog-and-progress.md) | A run that writes nothing for its stall bound is ended as stalled, and a live run shows progress. | single |
| run-control | BOT-148 | [A routine whose until check is not met continues at once, up to its count](run-control/until-continues-to-its-count.md) | `continue: <n>` in a routine block queuing one continuation after an unmet until check, keyed by the series, and stopping at the count. | single |
| run-control | BOT-153 | [A chat message to a busy bot says it waits instead of ending with no reply](run-control/chat-to-busy-bot-waits.md) | A chat message to a busy bot says it waits instead of ending with no reply. | single |
| run-control | BOT-154 | [A bot that opts in runs an interrupted request again as a recovery that checks what already happened](run-control/opt-in-orphan-recovery.md) | `recovery: true` turning an orphan that had started into a re-queued recovery run whose prompt names the interrupted run, at most twice a day. | single |
| run-control | BOT-155 | [A dead run's child that still works shows in bots activity and bots stop ends it](run-control/leftover-child-shown-and-stopped.md) | A dead run child that still works shows in bots activity and bots stop ends it. | single |
| run-control | BOT-218 | [bots steer sends a message to a run in flight](run-control/steer-a-running-bot.md) | `bots steer` landing one message beside a live run and on the refusals that write nothing. | single |
| run-control | BOT-221 | [bots grants list and revoke show and end a standing grant](run-control/grants-list-and-revoke.md) | `bots grants list` showing a live standing grant and on `bots grants revoke` ending it and reopening a question the grant answered. | single |
| run-control | BOT-222 | [bots workflow approve approves one workflow file by its hash](run-control/workflow-approve.md) | `bots workflow approve` storing the sha256 of one workflow file so the drain follows its chain until the file changes. | single |
| run-control | BOT-350 | [Taking back an answer reopens the item and drops its resume](run-control/answer-take-back.md) | Taking back an answer reopens the item and drops its waiting resume. | single |
| run-control | BOT-351 | [Holding an answer delays its resume and an over-long hold is refused](run-control/answer-hold-delays-resume.md) | Holding an answer delays its resume and an over-long hold is refused. | single |
| run-control | BOT-352 | [Answering several questions with --answers takes one entry per question](run-control/answer-several-with-answers-flag.md) | Answering several questions with --answers takes one entry per question. | single |
| run-control | BOT-353 | [A run started inside a bot run is refused and reads stay open](run-control/run-inside-bot-run-refused.md) | The child bar that refuses the writing verbs inside a bot run with `bots: child-write-refused` and exit 2, while the reading verbs keep working. | single |
| run-control | BOT-354 | [The cursor of a bot moves on only when a completed run prints one](run-control/cursor-moves-on-completed-runs.md) | The cursor of a bot moves on only when a completed run prints one. | single |
| run-control | BOT-355 | [The stuck judge ends a run whose tool error repeats](run-control/stuck-judge-ends-run.md) | The stuck judge ends a run whose tool error repeats. | single |
| run-control | BOT-356 | [The output cap cuts a long output](run-control/output-cap-cuts-long-output.md) | The output cap cuts a long output and records it with class budget. | single |
| run-control | BOT-357 | [The retry timeout gives a timed-out request another pass](run-control/retry-timeout-opt-in.md) | The retry timeout gives a timed-out request another pass. | single |
| run-control | BOT-358 | [A grant for a kind that always asks is refused](run-control/grant-kind-always-asks-refused.md) | A grant for a kind that always asks is refused, while scope once is accepted. | single |
| bot-identity | BOT-160 | [A conversation is named by its first message and renamed by the operator](bot-identity/chat-title-and-rename.md) | A conversation is named by its first message and renamed by the operator. | single |
| bot-identity | BOT-161 | [A reset or a delete drops the title with its conversation](bot-identity/chat-title-goes-with-its-conversation.md) | A reset or a delete drops the conversation title with the conversation file. | single |
| bot-identity | BOT-162 | [A long first message is cut to a short title and a secret never becomes one](bot-identity/chat-title-cut-and-secret-free.md) | A long first message is cut to a short title and a secret never becomes one. | single |
| bot-identity | BOT-163 | [An alias addresses a bot like its id and is shown in its replies](bot-identity/alias-address-and-display.md) | An alias addresses a bot like its id and is shown in its replies. | single |
| bot-identity | BOT-164 | [The checker refuses a shared alias and an alias that is an id, and status carries the alias](bot-identity/alias-uniqueness-and-status.md) | The checker refuses a shared alias and an alias that is an id, and status carries the alias. | single |
| bot-identity | BOT-165 | [A Telegram chat addresses a bot by its alias](bot-identity/telegram-alias-address.md) | A Telegram line addressed `@<alias>` through the transport's own inbound path is stored and queued under the bot id, and that the drain answers it. | single |
| bot-identity | BOT-166 | [A bot's AGENTS.md comes before its body in every chat](bot-identity/agents-md-before-every-chat.md) | A bot AGENTS.md comes before its body in every chat prompt. | single |
| bot-identity | BOT-167 | [An edited AGENTS.md waits for approval and an oversized one is refused](bot-identity/agents-md-approval-and-bounds.md) | An edited AGENTS.md waits for approval and an oversized one is refused. | single |

Scenarios: 90 across 12 categories. Next free ID: BOT-371.
<!-- playbook-index:end -->

## How to run

### Realistic Test Model

1. An operator phrases a request the way a user would.
2. The operator runs the commands of the scenario and records each command, its output and its exit status.
3. The scenario passes only when every expected signal appears and nothing contradicts it.

### Command notation

- Each scenario gives one bash block, run in order in one shell. A block that builds a throwaway world removes it in its last step.
- `pbots <verb> ...` runs `.skilled/bin/bots.cjs` with HOME inside the world, PATH starting at the stub executor and `--repo` pointing into the world. The block defines it.
- `records` prints one line per run record under the world's state root: run id, bot id, exit reason, exit class, delivery entries, worktree path and worktree evidence, separated by ` | `.
- `echo "exit=$?"` after a command shows its exit status: 0 completed, 1 run failure, 2 usage, 3 recursion guard, 4 refused before dispatch, 5 awaiting decision, 6 a chat message that waits for a busy bot or its provider, 7 host too busy for a backup, 70 internal error.

### Run order

- The stub runs build their own temp world, so they can run side by side, and each one runs its block in a single shell from start to finish.
- BOT-058 needs one free local port for its stand-in daemon. Run it alone so the port is not taken.
- The `VARIANT=external` runs go one at a time, because each calls a real model.
- No wave may run from inside an AI runtime session.

### Result persistence

<!-- MANUAL_PLAYBOOK_RESULT_PERSISTENCE_CONTRACT -->
> **COMPLETION**: A scenario run is complete only after its `PASS`, `FAIL` or `SKIP` outcome and reason are recorded into `.skilled/skills/system-skilled-bots/manual-testing-playbook/z_benchmark/reports/<dated-run-label>/` by the recorder command in `.skilled/skills/system-skilled-bots/manual-testing-playbook/z_benchmark/README.md` section 4, with `--playbook .skilled/skills/system-skilled-bots/skilled-bot-execution/manual-testing-playbook`. The command passes `--grader` and `--evidence-class` so the record names who judged it and whether it ran on a stub or on a live model. A run never edits this corpus.

## Rules

### Preconditions

- The working directory is the repository root.
- Runtime scenarios need macOS, node, git and the installed dependencies under `.skilled/skills/system-skilled-bots/backend/node_modules`. BOT-017 also needs a logged-in desktop session. BOT-197 and BOT-200 need `pnpm` but no interactive terminal, and each of their commands sets `SKILLED_BOTS_STATE_ROOT` inside its temporary folder.
- BOT-110 to BOT-117, BOT-180, BOT-184 and every scenario from BOT-140 to BOT-167 that stands here run once with the stub executor and once with `VARIANT=external`. BOT-091 to BOT-093 and BOT-096 run their second pass as a separate live block or section in the same page instead of the `VARIANT` switch. The external run needs the `pi` CLI logged in to opencode-go and network access, and each send costs one short DeepSeek V4.1 Flash call.
- Run the runtime scenarios from a plain terminal, never from inside an AI runtime session. The CLI refuses `run`, `drain` and `answer` from a bot child with `bots: child-write-refused` and exit 2, and the recursion guard refuses a dispatch whose ancestry names an executor. That is a setup `SKIP`, not a product `FAIL`.
- Neither the repository path nor any temp path may contain an executor word: `claude`, `codex`, `opencode` or `vibe`.
- Every scenario with a throwaway world uses the identity `local/bots-playbook`, a `pb-` bot id and a state root inside its own temp folder, so it never touches a real bot's state.

### Evidence

- The full terminal transcript of the scenario's command block, with every `exit=` line.
- Whatever the scenario's Evidence section names, such as a `records` line, a folder listing or a status output.

### Review

- A scenario passes only when every expected signal appears, every exit matches and the record, folder or status evidence agrees with the printed lines.
- A `SKIP` names its blocker: the platform, a missing tool, a missing login or an executor word in the environment.

## Release

- The mode is ready only when no scenario is `FAIL`.

## Automated test cross-reference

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

## Manual run

Ten scenarios on `bots run` by hand: a clean completion, a timeout, a timed-out run whose helper processes all end, a run that parks on a question and the answer that resumes it. BOT-197 checks an answer whose resume request was quarantined. BOT-359 follows one conversation in which a person runs a bot, answers its question and sees the end. BOT-361 checks that a resumed run which starts cold reads the last words of the run that asked. BOT-363 checks a watch that lets a run start only when a reading stays past its threshold. BOT-365 checks that meeting notes become proposed tickets and that nothing is posted.

## Worktree and delivery

Four scenarios on where a run works and how it tells the operator it finished. BOT-200 checks the notice sent when a failure reaches the fatigue threshold. BOT-362 checks a notice held in quiet hours and the same news told once.

## Request queue

Nine scenarios on queued runs: a repeated event stays one run, a refused request goes to quarantine instead of looping, a bot whose definition changed after approval is not run, and a commit queues a request without running anything. Two more cover a busy bot's request that waits instead of failing and a reused pid that never keeps a dead claim or lease alive, and BOT-180 a request whose text tries to redirect the bot, which still runs and carries a warning. A queued run uses only an approved definition, so each drain scenario approves its bot with `bots enable` first. BOT-025 queues and never drains, so it needs no approval. BOT-366 checks the limits a bot sets to catch up on a long ClickUp backlog and calls no provider. BOT-370 gives a bot more waiting requests than its spend window can pay for and checks that the important one runs first.

## Conversations

These drive `bots chat` in the CLI: one message and its transcript, the at-bot address, the parked answer and its scope, the grants on the item, the two proposals, the two channel paths, a fixture conversation sent to a busy bot, a three-turn fixture conversation on each of Telegram, Slack, Signal and WhatsApp through the transport's local stand-in, the reset that keeps memory, the list and search, the search of one chat, the delete and prune, and a message queued behind a running one. The conversations held in the terminal screen stand at the hub root.

## Working place

Two scenarios on the working-place line the prompt carries and the branch and tree status prints.

## Memory

Four scenarios on `remember`, the injected memory block, the file bounds and the facts a resumed run reads.

## Apps

Two scenarios on the apps filter and an unknown server name.

## Vault

Four scenarios on `secret set`, the secret reaching the child, the redaction of a printed secret and the note on an old one.

## Skills

Two scenarios on the skill block and the two byte caps.

## Channels

Two scenarios: the durable send queue, the `unknown` state and the channel list, with the listener line the list prints, and the step sheet `bots setup channel` prints without inline code marks.

## Run control

These control and recover runs: a provider outage that waits, a postcheck that decides the run, a no-update answer that sends nothing, an orphaned claim judged by its dispatch evidence, a resumed run that reopens its harness session, `bots stop`, drain lanes, the stall watchdog and live progress, a routine that continues to its count, the notice a chat sender gets when the bot is busy, the opt-in recovery of an interrupted request and a dead run's child that still works. The later ones add steering a run in flight, listing and revoking standing grants and approving a workflow file. BOT-350 to BOT-358 add taking an answer back, holding an answer, the batch answer list, the child bar, the cursor, the stuck judge, the output cap, the retry timeout and the grant kind that always asks. BOT-140 to BOT-155 each run once with the stub executor and once with `VARIANT=external` on pi DeepSeek V4.1 Flash.

## Bot identity

These cover who a bot is and what its sessions are called: a conversation named by its first message and renamed by the operator, the title that goes with a reset or a delete, the cut and the secret scan on a title, an alias that addresses a bot and is shown in its replies, the checker's alias uniqueness and the alias in the status payload, an alias addressed from a Telegram chat, the per-bot `AGENTS.md` before the body in every chat, and the approval and size bound that guard it. Each runs once with the stub executor and once with `VARIANT=external` on pi DeepSeek V4.1 Flash. The same names on the terminal screen stand at the hub root.

## Feature catalog cross-reference index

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
