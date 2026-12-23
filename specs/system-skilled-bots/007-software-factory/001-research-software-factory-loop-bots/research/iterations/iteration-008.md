# Iteration 8: ClickUp trigger end to end and one tracker interface

## Focus
The path from webhook or poll to ticket closure, and the smallest tracker interface for ClickUp and GitHub issues. Gates, answer flow, untrusted input and stuck limits belong to other iterations and are only named here.

## Actions Taken
Read the runtime intake, adapters, ClickUp poll, pull request, App token and dedupe code; used specs/system-skilled-bots/007-software-factory/001-research-software-factory-loop-bots/scratch/scout-trackers.md as web evidence and reopened four official pages (ClickUp webhook health and create-webhook, GitHub failed deliveries and closing keywords). Other web facts below rest on the scout report and were not reopened.

## Findings
1. (P0) Only ClickUp can start a bot: EVENT_SOURCES is ['clickup'] and any other source is refused, although the intake verifies GitHub and Linear. A GitHub issue trigger therefore does not exist today. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/definition.ts:43] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/definition.ts:352] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/event-adapters.ts:112]
2. (P0) A queued ClickUp request renders only event and task_id, a GitHub one only event and action, so a GitHub run could not tell which issue fired it. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/event-adapters.ts:96] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/event-adapters.ts:119] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/event-intake.ts:376] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/request-record.ts:360]
3. (P0) The intake answers a bad signature with 401. ClickUp suspends a webhook immediately on 401, so a wrong or rotated secret suspends it on the first delivery. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/event-intake.ts:331] [SOURCE: https://developer.clickup.com/docs/webhookhealth] The consequence is inference from these two.
4. (P1) ClickUp delivery: failure on non-success or over 7 s, up to five tries per event, suspension at fail_count 100, reactivation by PUT /api/v2/webhook/{id} or on recovery. [SOURCE: https://developer.clickup.com/docs/webhookhealth] Registration is POST /v2/team/{team_id}/webhook with endpoint, events and optional space, folder, list or task id; the response carries the secret. [SOURCE: https://developer.clickup.com/reference/createwebhook] No code in the runtime registers, checks or reactivates a webhook (search: rg -i 'api.clickup|clickup' over runtime/lib without tests, which finds only the poll fetcher, adapters, intake, definition, installer and plist).
5. (P1) GitHub does not redeliver a failed delivery by itself; a script must list and redeliver. [SOURCE: https://docs.github.com/en/webhooks/using-webhooks/handling-failed-webhook-deliveries] There is no GitHub poll: the reconcile step returns early for any provider but ClickUp. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/event-intake.ts:703]
6. (P1) Dedupe exists at two levels: a seen marker per workflow and idempotency key (webhook_id:history_id), plus a shared status:<task>:<enteredAt> marker so webhook and poll do not both run. That history_items.date equals time-in-status since is assumed, not shown. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/request-record.ts:146] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/event-intake.ts:598] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/event-intake.ts:583] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/event-poll-clickup.ts:336]
7. (P1) Events can be lost, never doubled: a crash between marker claim and rename loses the event, and a paused or disabled bot gets 200 (or a poll result) with nothing enqueued, so neither retry nor cursor brings it back. The second half is inference from the continue path and the cursor write. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/request-queue.ts:18] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/event-intake.ts:385] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/event-poll-clickup.ts:405]
8. (P1) The poll fallback covers status entries only; the first pass records now and replays nothing; it reads at most 5 pages; it runs only for a bot holding a cron start beside the event start. A task that enters and leaves the status between passes is missed (inference). [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/event-poll-clickup.ts:33] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/event-poll-clickup.ts:282] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/event-poll-clickup.ts:381] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/event-intake.ts:683]
9. (P0) The runtime writes nothing to a tracker: the only tracker calls are the ClickUp status poll (GET) and GitHub pull request list and create. No task or issue read, comment, status change or permission check exists. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/event-poll-clickup.ts:282] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/pull-request.ts:607] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/pull-request.ts:615] The App token asks only contents and pull_requests write, so GitHub comments and labels need Issues write. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/github-app.ts:123]
10. (P1) The pull request body is fixed text with run and bot id and no ticket link; the title is the tip commit subject. Closing keywords work only in a PR into the default branch. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/pull-request.ts:619] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/pull-request.ts:580] [SOURCE: https://docs.github.com/en/issues/tracking-your-work-with-issues/using-issues/linking-a-pull-request-to-an-issue]
11. (P0) Duplicate pull requests are prevented only for the same head branch and base, while each non-resume worktree run makes a new numbered branch (iteration 2), so a second run of one ticket can open a second PR. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/pull-request.ts:607] [SOURCE: specs/system-skilled-bots/007-software-factory/001-research-software-factory-loop-bots/research/iterations/iteration-002.md:21] The consequence is inference.
12. (P2) Public reach exists: a loopback-only listener, a kept-alive intake job and a named cloudflared tunnel job; a quick tunnel is refused because its hostname changes. The intake reads the signing secret before binding, and the poll reads clickup-api in the operator-side process, so neither token needs to reach the model. [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/event-intake.ts:44] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/event-intake.ts:435] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/installer.ts:1397] [SOURCE: .skilled/skills/system-skilled-bots/runtime/lib/event-intake.ts:547]
13. (P2) The clickup-code-review recipe triggers on a status value, writes a local review file and uses delivery local-only; it neither reads the ticket nor writes back. .utcp_config.json holds a disabled clickup_official OAuth MCP entry; whether it works headless is UNKNOWN. [SOURCE: .skilled/skills/system-skilled-bots/assets/recipes/clickup-code-review/bot.txt:4] [SOURCE: .utcp_config.json:117]

## Interface

Endpoints not reopened this iteration come from specs/system-skilled-bots/007-software-factory/001-research-software-factory-loop-bots/scratch/scout-trackers.md sections 2, 3 and 6; the GitHub issue GET, PATCH and label paths are the standard REST paths and are inference until opened.

| Operation | ClickUp call | GitHub call | In our code |
|---|---|---|---|
| verify and parse event | POST delivery, X-Signature HMAC-SHA256 hex | X-Hub-Signature-256, sha256= prefix | yes, .skilled/skills/system-skilled-bots/runtime/lib/event-adapters.ts:180 |
| register webhook, health | POST /v2/team/{team}/webhook; PUT /v2/webhook/{id} | repo or App webhook settings; list and redeliver deliveries | no |
| getTicket | GET /v2/task/{id}?include_markdown_description=true | GET /repos/{o}/{r}/issues/{n} | no |
| listComments | GET /v2/task/{id}/comment | GET .../issues/{n}/comments | no |
| upsertComment | POST /v2/task/{id}/comment (notify_all required); update-comment endpoint not opened | POST .../issues/{n}/comments; PATCH .../issues/comments/{id} | no |
| setState | PUT /v2/task/{id} {status} | labels endpoints; PATCH issue {state} | no |
| selfId | GET /v2/user | App identity or GET /user | no |
| canAnswer | explicit user-id allowlist | GET .../collaborators/{u}/permission | no |
| pollChanges | GET /v2/team/{team}/task?date_updated_gt + bulk_time_in_status | GET issues?since&labels; comments?since | ClickUp status only, .skilled/skills/system-skilled-bots/runtime/lib/event-poll-clickup.ts:282; GitHub no |
| findOrCreatePR | none (GitHub side) | GET/POST /repos/{o}/{r}/pulls | yes, .skilled/skills/system-skilled-bots/runtime/lib/pull-request.ts:607 |
| linkPullRequest | comment with the PR URL | Closes #n in PR body | no, body fixed at .skilled/skills/system-skilled-bots/runtime/lib/pull-request.ts:619 |

Fields (design, inference):

- TicketRef {tracker, container, id}; Ticket adds {url, title, bodyMarkdown, state, labels[], assignees[], updatedAt, stateEnteredAt?}
- Comment {id, parentId?, authorId, authorIsSelf, bodyMarkdown, createdAt}
- Event {tracker, deliveryId, dedupKey, kind: state|label|assignee|comment, ticketRef, actorId, at}
- Logical state: queued | working | waiting | review | failed | done, mapped per bot to a ClickUp status name or a GitHub label (done on GitHub is closed)

Cannot be mapped:

- ClickUp custom statuses against GitHub open/closed: needs the per-bot map.
- Comment threads: GitHub issue comments have none, so replyTo is optional and an answer needs a short code.
- Repository: implied by a GitHub issue, not by a ClickUp task, so the profile needs a List-to-repo map.
- Entered-status time: ClickUp has time-in-status; for a GitHub label the delivery id or label event is the nearest key (inference).
- Custom fields and markdown attachments: leave out of the interface.
- Permission check: no ClickUp per-user permission call was found by the scout; use an allowlist.

## Order of side effects (design, inference)

1. Intake: verify signature, filter, claim the dedupe marker, enqueue, answer 200. Nothing else inside the 7 s window.
2. Run start, outside the model: re-read the ticket. Stop with no write unless it is still in the trigger state (an event is only a nudge).
3. Suitability, deterministic first: allowed actor, label or assignee; non-empty description; container mapped to this repo; no open PR on the ticket branch. A model judgement may follow; its failure is a comment plus setState(waiting).
4. Claim per ticket: one lock keyed tracker:container:id, shared by webhook, poll and a re-entry.
5. setState(working) (idempotent), then upsertComment with key <ticket>:started (list first, skip or edit the own comment that carries the key and the bot's author id).
6. Work and commit on a deterministic branch bots/<tracker>-<ticketId>.
7. Push, then findOrCreatePR by head and base.
8. linkPullRequest (PR body carries the ticket URL or Closes #n; ClickUp gets upsertComment <ticket>:pr).
9. setState(review), only after steps 7 and 8 succeed.
10. Close on the observed merge, never on PR open: GitHub closes through the keyword when the base is the default branch; otherwise, and for ClickUp, a reconcile pass reads PR merged and calls setState(done).

Each step reads before it writes, so a repeat after a crash finds the earlier effect. A comment POST that succeeds before its id is stored is found again by the marker. A reconcile pass (tickets in working or review with no live run) covers a crash between steps.

## What must be added in code

- definition.ts: github in EVENT_SOURCES; label, assignee and actor filters (today one field equality).
- event-adapters.ts and event-intake.ts: carry ticket identity (GitHub repository, issue number, label, comment id, actor).
- A tracker module with the operations above, run operator-side like deliverPullRequest, with per-bot state and List-to-repo maps.
- github-app.ts: Issues write.
- A per-ticket claim and a ticket-stable branch or resume of the same tree.
- pull-request.ts: ticket link in the body.
- Webhook register, health check and reactivate; GitHub redelivery or issue poll; comment poll for answers; a way to replay events dropped while paused.
- Intake: decide whether a bad signature should keep answering 401 for ClickUp.

## Questions Answered
What does a ClickUp trigger need end to end, and how should one interface cover ClickUp and GitHub issues. Answered at design level; live behaviour below is UNKNOWN.

## Questions Remaining
The other open strategy questions belong to other iterations. UNKNOWN here: ClickUp webhook plan limits, reply webhook shape, event ordering on both trackers, equality of history date and time-in-status since, ClickUp update-comment endpoint, whether the ClickUp MCP server works headless.

## Recommended Next Focus
Specify the tracker module and per-ticket claim as the first build phase, after one throwaway-workspace probe of the history date and reply payload.
