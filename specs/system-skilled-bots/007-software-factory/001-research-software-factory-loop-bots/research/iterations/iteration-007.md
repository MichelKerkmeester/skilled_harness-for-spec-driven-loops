# Iteration 7: The per-bot gate and the answer path

## Focus
Which stops each bot needs, how a definition would declare them, the path of a stop today and what a ClickUp or GitHub answer would need. ClickUp webhook mechanics (signature, retries, comments API) and stuck-loop limits belong to other iterations and are not worked out here.

## Actions Taken
- Read the prompt pack, KNOWN CONTEXT, iterations 2 and 3 matches and the cross-check matches.
- Read the marker parser, needs-you, answer, resume, chat approval, roster, event intake and pull request code.
- Opened pause and resume sources in machinist, Archon, Symphony and claude-code-action.
- Ran no runtime, test or gateway; state log untouched.

## Findings
1. Only one marker parks a run: [NEEDS-DECISION] <question>, with optional [OPTION] lines directly after it and one [ARGS] <json> line. The first marker wins. An empty question, a bad ARGS line or an undeclared action kind fails the run instead of parking it. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts:973-1022] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:3021-3031] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:3162-3165]
2. The other markers: [SILENT] printed by a precheck ends the run as precheck-silent before the work; [NO-UPDATE] on a completed run only flags nothing-to-tell; [REMEMBER] raises a memory proposal after completion. The last two stop nothing. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:1008-1009] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:3203] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:3267] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts:80-83]
3. An inbox item stores id and runId, botId, identity, question, options, createdAt, expiresAt, evidence paths, the exact parked prompt, specFolder, answer (text, time, by, scope, surface), resumeRequestId, kind, the grant, approved arguments with digest and nonce, conversationId, replyTarget and askedMessageId. It has no ticket id, ticket version, branch, pull request number or gate name. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/needs-you.ts:86-99] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/needs-you.ts:120-170] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:3086-3113]
4. An answer is checked for text, scope, surface, actor and roster, taken under an item lock, refused if the item is expired or withdrawn, written on the item and turned into one resume request keyed by the item id. Sending it again reports duplicate. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/answer.ts:385-447] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/answer.ts:544-547] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/answer.ts:683-699]
5. A NO records scope deny and still resumes the run, whose prompt says not to do the declined action and to carry on only with other work. There is no separate reject-and-close or changes-requested outcome: any other text is just the answer the resumed run is told to follow. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/answer.ts:423-424] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/needs-you.ts:850-871]
6. Silence: the item expires after needsYou.expiryDays (default 7, set per repository, not per bot), is never answered automatically, then stops holding the bot and refuses a later answer. Whether anyone is told of the expiry and what prunes the kept worktree are UNKNOWN (not traced). [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/needs-you.ts:438-455] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/repo-config.ts:186] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/needs-you.ts:786-796] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/answer.ts:544]
7. A changed ticket is not detected. An item is withdrawn only when the bot is removed or disabled or its approval pins change, and the resume replays the parked prompt. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/needs-you.ts:652-690] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/needs-you.ts:850-857]
8. One open question holds the whole bot, not just its ticket: the dispatch looks up any open decision item of the bot id. A scheduled or queued start is also held while an answered item awaits its resume. A ticket bot with a plan gate therefore handles one waiting ticket at a time. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/needs-you.ts:786-796] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:2100-2109] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:2150-2163]
9. A resume reuses the parked run's kept worktree and branch, its spec folder and its exact prompt (working-place and end-time lines rewritten), plus question, options, answer, approved arguments and scope. It refuses if the tree was not kept or the worktree setting changed. No transcript or output of the parked run is added. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:1355-1366] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:1440-1455] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:2165] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:2461-2467] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/needs-you.ts:850-871]
10. Question delivery: a parked run tells its declared delivery targets, and the chat channels slack, discord, telegram, teams, whatsapp, signal, imessage, email, sms, matrix, ntfy and webpush each have an answer call into answerItem; a chat that only notifies gets title and outcome without the question. The terminal reads open items itself. No GitHub or ClickUp channel module exists (ls runtime/lib: channel-* files only for those chats and the terminal). [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/delivery.ts:196-197] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/delivery.ts:239] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/delivery.ts:521-525] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-terminal.ts:226] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-slack.ts:716-724] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-email.ts:1266-1276]
11. The inbox CLI is bots answer <item-id> <text> with --as, --scope and --expires; --as for another person needs a tty and a bot child is refused the verb. The terminal app answers by running that same answer verb. [SOURCE: .skilled/bin/bots.cjs:160] [SOURCE: .skilled/bin/bots.cjs:515] [SOURCE: .skilled/bin/bots.cjs:697-704] [SOURCE: .skilled/skills/system-skilled-bots/runtime/bots-tui/src/cli/write.rs:150]
12. The answer's author is checked for chat and terminal. Chat: the sender must be the person linked to that chat, a group cannot approve and the roster must name an owner. Terminal: a present roster must name the actor, a missing one refuses nothing. A schema 2 roster narrows approvers per bot and action kind. The name is asserted by the OS user or --as, not proven. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-slack.ts:648-654] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-approval.ts:1418] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/answer.ts:433-436] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-link.ts:204-217] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/answer.ts:510-521]
13. A typed chat reply carries no item id: yes, no or a number is refused as ambiguous when several prompts wait, and other text goes to the newest prompt that chat holds. A ClickUp or GitHub reply route needs an explicit item id or one waiting item per ticket. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-approval.ts:1420-1448]
14. Event intake matches bots by event type and one optional field, with no check of who acted; the ClickUp adapter renders only event and task_id and the GitHub adapter only event and action. rg for comment|pull_request_review|review in event-adapters.ts, event-poll-clickup.ts and event-intake.ts found no comment or review handling, so no comment or review can answer an item today. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/event-intake.ts:355-356] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/event-intake.ts:376] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/event-adapters.ts:95] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/event-adapters.ts:119]
15. Pull request delivery looks up an existing pull request before creating one, using the run's branch. Because only a resume reuses a branch, a later event run for requested changes would push a new branch and so open a second pull request (inference from iteration 2 finding 6 and these lines). [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/pull-request.ts:607-617] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:3390-3397]
16. Machinist frees the runner while waiting, restores the pinned commit on approval, cancels on deny or timeout and fails an automated job that reaches a gate with no timeout. [SOURCE: specs/system-skilled-bots/context/repositories/machinist-main/docs/factory.md:373-385]
17. Archon approval nodes can capture the reviewer's text and route authored decisions, with rework as a loop that ends in the wait. Symphony holds the gate in ticket states (Human Review, Merging, Rework) and treats Rework as a reset: close the pull request and start a fresh branch. [SOURCE: specs/system-skilled-bots/context/repositories/Archon-main/packages/docs-web/src/content/docs/guides/approval-nodes.md:223-253] [SOURCE: specs/system-skilled-bots/context/repositories/symphony-main/elixir/WORKFLOW.md:113-115] [SOURCE: specs/system-skilled-bots/context/repositories/symphony-main/elixir/WORKFLOW.md:253-259]
18. claude-code-action checks the actor's write permission before acting, a check our intake lacks. [SOURCE: specs/system-skilled-bots/context/repositories/claude-code-action-main/src/github/validation/permissions.ts:86]

### Trace: ticket to pull request, plan answered by ClickUp comment, then changes requested
1. ClickUp status event starts the bot with event and task id only. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/event-intake.ts:355-356] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/event-intake.ts:376] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/event-adapters.ts:95] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/event-adapters.ts:119] Missing: ticket text fetch and a ticket key on the run (fetch can live in the bot with a secret).
2. The run plans, commits, prints [NEEDS-DECISION] and parks; tree, branch, packet and prompt are kept. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:1355-1366] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:1440-1455] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:2165] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:2461-2467] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/needs-you.ts:850-871] Missing: nothing forces the stop, it is prompt text (inference from the parser being the only park path, [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:3021-3031]); per-ticket packet binding (iteration 2).
3. The question goes to chat delivery targets. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/delivery.ts:196-197] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/delivery.ts:239] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/delivery.ts:521-525] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-terminal.ts:226] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-slack.ts:716-724] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/channel-email.ts:1266-1276] Missing: posting it as a ClickUp comment with the item id.
4. A person comments on ClickUp. Missing: comment event payload and text fetch, comment to item match (task id plus item id), author mapping to a roster name, ignore the bot's own comment, call to answerItem with a new surface such as tracker:clickup (surfaces are only terminal and channel). [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/answer.ts:72-75] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/event-intake.ts:355-356] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/event-intake.ts:376] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/event-adapters.ts:95] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/event-adapters.ts:119]
5. answerItem queues the resume and the same tree and branch continue to commit, then delivery opens the pull request. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/answer.ts:385-447] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/answer.ts:544-547] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/answer.ts:683-699] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/pull-request.ts:607-617] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:3390-3397] Missing: staleness check of the ticket before resuming.
6. A reviewer requests changes. Missing: review event fields (PR number, branch, review state, author permission), a map from PR to the original branch, packet and prompt, a run that checks out that branch instead of HEAD, fetching review threads as untrusted text, a revision cap and replies on the threads. No parked item exists because the earlier run completed (inference from [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:3021]).

Simplest route for step 6 (inference): after opening the pull request the run parks again with [NEEDS-DECISION] "review the pull request", so the existing resume carries tree, branch and packet and a changes-requested review is just the answer. It needs delivery for a parked run, which today happens only for a completed one (iteration 2 finding 7), and it keeps the bot held. The alternative is a branch-continuation run keyed by PR number, which frees the bot.

### Proposed definition field
One optional `gates` block, enforced by the runner, with approvers left in the roster so there is one place for who may answer.

| Key | Values | Meaning |
|---|---|---|
| `stops` | `plan`, `pull-request` | Where the bot waits or hands over |
| `replyFrom` | `inbox`, `clickup`, `github` | Extra reply routes; inbox and linked chats always work |
| `expiryDays` | positive integer | Overrides needsYou.expiryDays; silence cancels, never approves |
| `maxRevisions` | positive integer | Change rounds before the bot stops and reports |

```yaml
# ticket to pull request
gates: {stops: [plan, pull-request], replyFrom: [clickup, github], expiryDays: 3, maxRevisions: 2}
# CI and bug fixer
gates: {stops: [pull-request], replyFrom: [github], maxRevisions: 2}
# review and fix rotation
gates: {stops: [pull-request], replyFrom: [github], maxRevisions: 3}
# upkeep
gates: {stops: [pull-request], expiryDays: 14, maxRevisions: 1}
```

The numbers are our own proposal. The pull-request stop means: never merge, open the PR, wait for a person. All four also keep the ad hoc [NEEDS-DECISION] stop. Dropping the plan stop on three bots narrows the operator default of plan and pull request to where a plan exists to approve; the operator can add it back per bot.

### What must be added in code
- `gates` key in definition.ts with validation (definition blocks refuse unknown keys today). [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/definition.ts:390]
- Gate name, ticket id and branch/PR on the needs-you item; hold per ticket, not per bot.
- Runner-enforced plan stop: park when a run that owes a plan ends without approval.
- Tracker reply intake: comment and review events, author mapping and permission check, matching by item id or one item per ticket, a tracker answer surface, question posted back as a comment.
- Outcomes approve, reject (end, no resume, use the existing no-resume option [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/answer.ts:659-681]), changes (resume with the text, counted).
- Ticket snapshot hash on the item, compared at resume.
- Branch continuation for review changes; expiry notice and kept-tree cleanup if the untraced paths lack them.

## Questions Answered
- How should a per-bot gate setting work (which stops, how a person answers from ClickUp, GitHub or the bots inbox, how the run resumes with its context), given what the bots inbox and answer flow do today? (current behaviour traced and a design proposed; the design is untested).

## Questions Remaining
Nine strategy questions stay open for this iteration; ClickUp transport and loop limits overlap with sibling iterations. UNKNOWN: expiry notification, pruning of an expired parked tree, fate of a queued request refused by the hold, exact words that read as NO for a decision item.

## Sources Consulted
- .skilled/bin/bots.cjs:160
- .skilled/bin/bots.cjs:515
- .skilled/bin/bots.cjs:697-704
- .skilled/skills/system-skilled-bots/runtime/bots-tui/src/cli/write.rs:150
- .skilled/skills/system-skilled-bots/runtime/lib/answer.ts:385-447
- .skilled/skills/system-skilled-bots/runtime/lib/answer.ts:423-424
- .skilled/skills/system-skilled-bots/runtime/lib/answer.ts:433-436
- .skilled/skills/system-skilled-bots/runtime/lib/answer.ts:510-521
- .skilled/skills/system-skilled-bots/runtime/lib/answer.ts:544
- .skilled/skills/system-skilled-bots/runtime/lib/answer.ts:544-547
- .skilled/skills/system-skilled-bots/runtime/lib/answer.ts:683-699
- .skilled/skills/system-skilled-bots/runtime/lib/channel-approval.ts:1418
- .skilled/skills/system-skilled-bots/runtime/lib/channel-approval.ts:1420-1448
- .skilled/skills/system-skilled-bots/runtime/lib/channel-email.ts:1266-1276
- .skilled/skills/system-skilled-bots/runtime/lib/channel-link.ts:204-217
- .skilled/skills/system-skilled-bots/runtime/lib/channel-slack.ts:648-654
- .skilled/skills/system-skilled-bots/runtime/lib/channel-slack.ts:716-724
- .skilled/skills/system-skilled-bots/runtime/lib/channel-terminal.ts:226
- .skilled/skills/system-skilled-bots/runtime/lib/delivery.ts:196-197
- .skilled/skills/system-skilled-bots/runtime/lib/delivery.ts:239
- .skilled/skills/system-skilled-bots/runtime/lib/delivery.ts:521-525
- .skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts:80-83
- .skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts:973-1022
- .skilled/skills/system-skilled-bots/runtime/lib/event-adapters.ts:119
- .skilled/skills/system-skilled-bots/runtime/lib/event-adapters.ts:95
- .skilled/skills/system-skilled-bots/runtime/lib/event-intake.ts:355-356
- .skilled/skills/system-skilled-bots/runtime/lib/event-intake.ts:376
- .skilled/skills/system-skilled-bots/runtime/lib/needs-you.ts:120-170
- .skilled/skills/system-skilled-bots/runtime/lib/needs-you.ts:438-455
- .skilled/skills/system-skilled-bots/runtime/lib/needs-you.ts:652-690
- .skilled/skills/system-skilled-bots/runtime/lib/needs-you.ts:786-796
- .skilled/skills/system-skilled-bots/runtime/lib/needs-you.ts:850-857
- .skilled/skills/system-skilled-bots/runtime/lib/needs-you.ts:850-871
- .skilled/skills/system-skilled-bots/runtime/lib/needs-you.ts:86-99
- .skilled/skills/system-skilled-bots/runtime/lib/pull-request.ts:607-617
- .skilled/skills/system-skilled-bots/runtime/lib/repo-config.ts:186
- .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:1008-1009
- .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:1355-1366
- .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:1440-1455
- .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:2100-2109
- .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:2150-2163
- .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:2165
- .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:2461-2467
- .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:3021-3031
- .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:3086-3113
- .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:3162-3165
- .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:3203
- .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:3267
- .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:3390-3397
- specs/system-skilled-bots/context/repositories/Archon-main/packages/docs-web/src/content/docs/guides/approval-nodes.md:223-253
- specs/system-skilled-bots/context/repositories/claude-code-action-main/src/github/validation/permissions.ts:86
- specs/system-skilled-bots/context/repositories/machinist-main/docs/factory.md:373-385
- specs/system-skilled-bots/context/repositories/symphony-main/elixir/WORKFLOW.md:113-115
- specs/system-skilled-bots/context/repositories/symphony-main/elixir/WORKFLOW.md:253-259

## Assessment
- New information ratio: 0.8
- Questions addressed: per-bot gate
- Questions answered: per-bot gate

## Reflection
- Worked: reading the parser and answer path as code showed the bot-wide hold, which the docs-level view had not raised.
- Did not work: a chat-only reading of the channels does not transfer to tracker comments, which have no link record.
- Next time: trace the expiry sweep and hold refusal first.

## Recommended Next Focus
Design the tracker reply route and per-ticket hold together with the ClickUp trigger iteration, and decide between re-parking after the pull request and a branch-continuation run.
