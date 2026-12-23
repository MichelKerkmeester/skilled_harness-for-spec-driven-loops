# Cross-check of iteration 8

Independent read-only check by an Opus 5.6 agent. Where it disagrees with the iteration, reopen the named line.

Verdicts: {'partly_wrong': 16, 'confirmed': 15}

## Design impact

Keep the main direction: a tracker module outside the model, read before write, one claim per ticket and close only on merge. Change these points in the plan.

1. Do not make 'add GitHub as an event source' the entry gate. The first build can use an operator-side poller that calls `bots enqueue` with a ticket key and bounded ticket text. It works for both trackers, needs no public tunnel, and recovers from pauses, suspension and lost deliveries because it reads current ticket state. Webhooks then become a speed-up.
2. If webhooks are used, plan for one List-scoped webhook per checkout, a non-401 answer for ClickUp, a health check with reactivation and alert, a second port or own proxy for GitHub, and a fix for the poll page-limit wedge.
3. Give the tracker its own token with its own permission set. Do not add Issues write to the shared TOKEN_PERMISSIONS, because that would break existing pull request delivery.
4. Rework the side-effect order: the claim has an owner and a stale rule, a retry may continue a ticket already in 'working', an open own pull request means continue, and every run end (failed, timed out, parked) writes a tracker state.
5. A stable ticket branch needs changes in isolation.ts and the worktree naming script, continuation from the remote branch because the push never forces, and a tree based on the delivery base. Until then, one bot, one run and one tree per ticket, resumed after a question, is the safe shape.
6. GitHub events need at least two ANDed filters (action and label), nested identity fields and a sender check.
7. Comment answers need a new path from a tracker comment to the existing answer function. They cannot come through the event trigger as built.
8. For ClickUp comments, use PUT /v2/comment/{id} for updates after probing its required fields, page through all comments when looking for the marker, and store the comment id locally. Do not rely on the ClickUp MCP server for unattended runs.

Still to probe on a throwaway workspace: history date against time-in-status, the reply payload, event ordering and comment update without an assignee.

## Verdicts

### Finding 1: only ClickUp can start a bot

**partly_wrong**. runtime/lib/definition.ts:43 and :352 confirm EVENT_SOURCES=['clickup']; runtime/tests/definition.vitest.ts:641 pins it. But definition.ts:37 lists the trigger kinds cron, queue, git-hook, manual and event. .skilled/bin/bots.cjs:1419-1428 enqueues any bot with --source, --event-id, --key and --prompt. USER-GUIDE.md:2144 shows `bots enqueue triage --source ci --event-id build-4812 --prompt ...`. request-record.ts:134 accepts any lower-case source word.

Correction: Only ClickUp can be declared as a webhook event source. A GitHub issue can already start a bot today, with its number and a dedupe key, through a host-side poller or CI step that calls `bots enqueue <bot> --source github --event-id ... --prompt ...`. A cron bot with `cursor: true` can also poll GitHub.

### Finding 2: queued request carries only event+task_id or event+action

**confirmed**. event-adapters.ts:95 and :119 promptFields; event-intake.ts:376 renders only those; request-record.ts:360-375 drops any field not on the list and any non-scalar. The poll path renders the same two ClickUp fields (event-intake.ts:733). GitHub's issue number is nested, and the renderer reads only top-level own fields, so adding 'issue.number' to the list would render nothing.

### Finding 3: a bad signature gets 401 and ClickUp suspends

**confirmed**. event-intake.ts:331 returns 401. The ClickUp webhookhealth page, opened, says: 'Returning a 401 HTTP status code for a webhook will immediately mark it as suspended.' The secret is resolved once at listener start (event-intake.ts:435-439), so a rotation also needs a restart. The doc comment at event-intake.ts:319-320 and USER-GUIDE.md:1976 onward wrongly say 401 lets the provider retry.

Correction: The consequence is still inference, but it follows directly. The code comment and the user guide state the opposite and need fixing with the code.

### Finding 4: ClickUp delivery, suspension and registration

**partly_wrong**. The webhookhealth page confirms over 7 s counts as failure, five tries, and suspension at fail_count 100. It says automatic return to active happens for a FAILING webhook whose endpoint recovers. A SUSPENDED one gets no events and needs PUT /api/v2/webhook/{id}. It also says 'Failed events will not be resent', that no notification is sent on a health change, and that 410 suspends at once. The createwebhook page confirms the POST path, required endpoint and events, the four optional location ids and the secret in the response.

Correction: Reactivation from suspended is by PUT only. 'On recovery' applies to the failing state. Missed events are never replayed, so every suspension needs a catch-up read. No code registers, checks or reactivates a webhook: correct.

### Finding 5: no GitHub auto-redelivery and no GitHub poll

**confirmed**. The GitHub handling-failed-webhook-deliveries page says 'GitHub does not automatically redeliver failed deliveries' and describes the list-and-redeliver script. event-intake.ts:703 returns [] for any provider but clickup.

### Finding 6: two-level dedupe, history date equality assumed

**partly_wrong**. deriveIdempotencyKey and eventDigest(botId,key) at request-record.ts:146-160; status-entry id at event-intake.ts:583-604; poll `since` at event-poll-clickup.ts:332-336. The status marker applies only to taskStatusUpdated with history_items[0].field === 'status' (event-intake.ts:598-604). event-poll-clickup.ts:258 calls the provider facts 'inferred, not confirmed'.

Correction: Correct for status events. Every other ClickUp event type has only the webhook_id:history_id marker. Two ClickUp webhooks covering one non-status event have different webhook ids, so both run. The marker is per bot, not per ticket.

### Finding 7: events can be lost, never doubled

**partly_wrong**. Loss on crash is documented at request-queue.ts:17-18. Paused and disabled bots get 200 with nothing enqueued (event-intake.ts:380-387), and the poll cursor still advances (event-poll-clickup.ts:403-405). 'Never doubled' does not hold: if history date and time-in-status differ, webhook and poll build different ids and both run, which finding 6 itself leaves open. A failed rename also loses the event without a crash: request-queue.ts:234-239 keeps the inner marker and returns a failure, so the intake answers 500 and the provider's retry meets EEXIST as 'duplicate'.

Correction: Events can be lost on a crash, on a failed rename, or while paused or disabled. They can be doubled if the two clocks differ or two webhooks overlap on a non-status event. Paused events claim no marker, so a replay or redelivery would be accepted.

### Finding 8: poll covers status entries only, 5 pages, needs a cron start

**partly_wrong**. event-poll-clickup.ts:33, :276-303, :381 and event-intake.ts:683 confirm status only, 5 pages, a first pass that records now, and the cron opt-in. But :303 throws PollFailure('page-limit') when 5 pages are not enough, and the cursor is written only after success (:403-405).

Correction: It does not read 5 pages and carry on. It fails the whole pass and keeps the old cursor, so once more than about 500 tasks changed since the cursor every later pass fails too, until someone edits the cursor file. The query covers the whole team, not one List. The poll floor is 15 minutes.

### Finding 9: the runtime writes nothing to a tracker; the App token lacks Issues

**confirmed**. A search of runtime/lib for API calls finds only the ClickUp GETs (event-poll-clickup.ts:224, :282, :316), the App token mint (github-app.ts:290) and pulls GET and POST (pull-request.ts:607, :615). github-app.ts:123 is {contents:'write', pull_requests:'write'}. The intake also reads GitHub pull_request 'opened' events to close delegated runs (event-intake.ts:349), but that is not a tracker write.

Correction: Nuance: GitHub's App permissions page lists the issue comment and label endpoints under both 'Issues' and 'Pull requests'. Issues write is needed for real issues and for PATCH issue state. Comments and labels on pull requests may already work with the current token (inference).

### Finding 10: fixed pull request body, closing keywords need the default branch

**confirmed**. pull-request.ts:619 fixed body; :580 title from the tip commit subject, falling back to '<bot>: run <id>'. The GitHub linking page says keywords 'are interpreted only when the pull request targets the repository's default branch'.

Correction: A `Closes #n` in the commit message also closes the issue once merged into the default branch, though the pull request is not listed as linked. That route needs no runtime change.

### Finding 11: a second run of one ticket can open a second pull request

**confirmed**. pull-request.ts:606-613 looks only for state=open with the same head and base. isolation.ts:523-535 creates and requires worktrees/NNN-<bot>. runner.ts:2495-2540 reuses a tree only on resume. bots enqueue and the intake have no ticket key.

Correction: Still inference, but the code supports it. The lookup is state=open, so a closed or merged pull request on the same branch also leads to a new one.

### Finding 12: loopback listener, tunnel, tokens stay operator-side

**partly_wrong**. event-intake.ts:44 and :435, installer.ts:1397 confirm the loopback host, secret-before-bind and quick-tunnel refusal. But the listener serves one provider with one secret on one port, a second intake on the same port is refused (USER-GUIDE.md:1992), and tunnel:intake forwards to a single origin port (installer.ts:1039-1043, plist-render.ts:332).

Correction: Public reach exists for one provider per checkout. ClickUp and GitHub at the same time need two ports, and the built-in tunnel job reaches only one of them. The other needs an own proxy (`--tunnel own`) or a runtime change.

### Finding 13: clickup-code-review recipe and the MCP entry

**partly_wrong**. assets/recipes/clickup-code-review/bot.txt has the status filter, delivery: local-only and a local review file; it does not read or write the ticket. .utcp_config.json:117-133 has the disabled mcp-remote entry. ClickUp's MCP server page, opened, says it requires OAuth 2.1 with PKCE and 'you cannot authenticate using your own API keys or Auth access tokens', with a daily call cap by plan.

Correction: Recipe part confirmed. The headless question is mostly answerable: no token login exists, so it needs an interactive OAuth grant first. Whether mcp-remote then refreshes unattended is untested. Do not build the bots on it.

### Table: verify and parse event

**confirmed**. event-adapters.ts:180-189 does constant-time HMAC-SHA256 hex over raw bytes, with an empty prefix for clickup and 'sha256=' for github. The ClickUp webhooksignature page confirms X-Signature in hex.

### Table: register webhook and health

**confirmed**. createwebhook.md shows POST /v2/team/{team_id}/webhook and PUT /v2/webhook/{webhook_id}. GitHub documents list and redeliver endpoints for repository, organisation and App webhooks. No runtime code calls any of them.

### Table: getTicket and listComments

**partly_wrong**. ClickUp gettask.md confirms include_markdown_description. gettaskcomments.md says newest first, 25 per page, paged by start and start_id. GitHub's REST page lists GET /repos/{owner}/{repo}/issues/{issue_number} and .../comments.

Correction: Paths are right. The row omits that ClickUp returns only the newest 25 comments. A 'list first, find my marker' upsert that reads one page posts a duplicate on a busy task.

### Table: upsertComment, ClickUp update endpoint 'not opened'

**partly_wrong**. https://developer.clickup.com/reference/updatecomment.md: PUT /v2/comment/{comment_id}, 'Replace the content of a task commment', with comment_text, assignee and resolved all marked required. createtaskcomment.md confirms notify_all is required. GitHub PATCH /repos/{owner}/{repo}/issues/comments/{comment_id} exists.

Correction: The endpoint exists, so upsert can edit in place on ClickUp. The documented schema takes plain comment_text only and requires assignee and resolved, so a markdown comment may lose formatting and sending no assignee must be probed.

### Table: setState

**confirmed**. The ClickUp updatetask.md page covers /v2/task/{task_id}; GitHub's page lists PATCH /repos/{owner}/{repo}/issues/{issue_number} and the label endpoints. I did not read the status property inside the ClickUp PUT schema itself.

### Table: selfId and canAnswer

**confirmed**. GitHub lists GET /repos/{owner}/{repo}/collaborators/{username}/permission. ClickUp's plan page lists only user and guest management as Enterprise-only, so an id allowlist is a fair choice. GET /v2/user rests on the scout report; I did not open it.

### Table: pollChanges

**confirmed**. event-poll-clickup.ts:281-282 and :316 use the team task list plus bulk_time_in_status. GitHub issue and comment lists document `since`.

Correction: Carries the page-limit wedge from finding 8.

### Table: findOrCreatePR and linkPullRequest

**confirmed**. pull-request.ts:607 GET and :615 POST; the body at :619 has no ticket link.

### Design: Repository row, ClickUp webhook needs a List-to-repo map

**partly_wrong**. createwebhook.md accepts list_id, and an intake belongs to one checkout (event-intake.ts IntakeContext). The ClickUp webhooks page says each webhook has its own unique secret, while the intake holds one secret per provider (event-intake.ts:435).

Correction: One List-scoped webhook per repository checkout already gives the mapping with no code. Several webhooks into one intake cannot work today: the second webhook's events fail the signature check, get 401 and suspend that webhook.

### Order of side effects, steps 1 to 4 (re-read, suitability, claim)

**partly_wrong**. Step 2 stops with no write unless the ticket is still in the trigger state, while step 5 moves it to working. A run retried by the queue (request-queue.ts:49, RETRY_BOUND 3) then sees 'working' and stops. Step 3 also refuses when an open pull request exists on the ticket branch, which contradicts step 7's find.

Correction: As written a crash after step 5 strands the ticket, and changes requested on an open pull request can never be reworked. The start check must accept 'working' when the claim belongs to this ticket's dead run, and must treat an open own pull request as 'continue'. The claim needs an owner and a stale-owner rule and must be taken before the re-read decides.

### Order of side effects, steps 5 to 9

**partly_wrong**. No hook exists for these steps. runner.ts:2326-2332 runs only a precheck in the source checkout; deliverPullRequest runs after the child ends (runner.ts:3388-3390) and only when the result is completed (:3376). The precheck gets no secret (:2361-2362).

Correction: The order is sound, but needs new operator-side steps before dispatch and after delivery, plus a failure path. A failed, timed-out or parked run never reaches steps 7 to 9, so setState(failed or waiting) must be wired to every run end.

### Step 6 and 'ticket-stable branch' change

**partly_wrong**. isolation.ts:535 rejects any branch that is not worktrees/NNN-<bot>, so bots/<tracker>-<id> fails as worktree-create-failed. pull-request.ts:237-243 pushes with no force, so a branch recreated from a new HEAD is a non-fast-forward push and fails. The base is the checkout's HEAD (isolation.ts:506-508), not the delivery base.

Correction: Not possible as written. It needs a change in isolation.ts and the naming script, and a second run must fetch and continue the existing remote branch or reopen the kept tree. Pull request branch validation itself (definition.ts:273) would accept the name.

### Step 10: close only on an observed merge

**confirmed**. The GitHub linking page confirms auto-close on merge into the default branch only. No merge observer exists: the intake reads only pull_request 'opened' (event-intake.ts:349).

Correction: Sound, but it needs a new reconcile job or a pull_request 'closed' handler.

### Change: github in EVENT_SOURCES plus label, assignee and actor filters

**partly_wrong**. Adding the word passes parsing, and one field filter {path: label.name, equals: X} already covers a label. But request-record.ts:432-436 applies one equality to every listed event, and GitHub sends the action separately from the event name. Tests pin the current list: definition.vitest.ts:641 and bot-check.vitest.ts:684-695.

Correction: One word is enough to start a run, but `issues` with label.name would match both labeled and unlabeled. So at least two ANDed conditions (action and label) are needed, along with nested ticket identity. Tests, the bot checker, bot-definition.md:54 and USER-GUIDE.md:1996 must change too.

### Change: github-app.ts Issues write

**partly_wrong**. github-app.ts:299 requests TOKEN_PERMISSIONS on every mint, and scopeProblem (:239-248) refuses a token missing any requested permission or holding extras. GitHub's page says a token 'cannot be granted permissions that the app was not granted'.

Correction: Adding it to the shared constant would break pull request delivery for every installation that has not accepted Issues write, and would widen the push token. Mint a separate tracker token with its own permission set. github-app.vitest.ts:244 and USER-GUIDE.md:2735 pin the present set.

### Change: tracker module run operator-side like deliverPullRequest

**confirmed**. deliverPullRequest runs in the runner after the child's leftovers are ended (runner.ts:3387-3390), so an operator-side module fits the existing pattern.

Correction: Works in principle. Adding it before dispatch means a token file exists before the child starts, which the current code avoids on purpose (runner.ts:3387), so the token must be dropped before dispatch.

### Change: keep or drop 401 for ClickUp

**confirmed**. event-intake.ts:331 is shared by all providers and several tests in event-intake.vitest.ts expect 401. By ClickUp's page only 401 and 410 suspend at once; other errors raise fail_count.

Correction: Make it per adapter, for example 400 or 403 for ClickUp. That only slows suspension to a fail_count of 100, so a health check and alert are still required.

### Unanswered list: webhook plan limits

**partly_wrong**. https://developer.clickup.com/docs/apis-available-by-plan.md says the public API is available on all plans and lists the plan-limited endpoints; webhooks are not among them.

Correction: Availability by plan is answered: webhooks are not plan-limited there. A maximum number of webhooks is still unknown, as are reply payload shape and event ordering.

## Missed

- `bots enqueue` already carries free text, a source and a dedupe key for any bot, so a small operator-side GitHub or ClickUp poller can start ticket runs with full identity and no change to the event schema: /Users/michelkerkmeester/MEGA/Development/Skilled/.skilled/bin/bots.cjs:1419 and USER-GUIDE.md:2144. Using `--key <tracker>:<ticket>:<entry>` also gives ticket-level dedupe. Enqueue is refused inside a bot child (bots.cjs:515), so the poller cannot itself be a bot run.
- Cron bots can hold a cursor (`cursor: true`, SKILLED_BOT_CURSOR, `[CURSOR] <value>`), a built-in base for polling GitHub issues or CI: /Users/michelkerkmeester/MEGA/Development/Skilled/.skilled/skills/system-skilled-bots/USER-GUIDE.md:569 and runtime/lib/state-root.ts:1331.
- One intake holds one secret per provider, while each ClickUp webhook has its own secret (https://developer.clickup.com/docs/webhooks). A second webhook into the same intake gets 401 and is suspended: runtime/lib/event-intake.ts:435.
- ClickUp and GitHub cannot both be public through the built-in tunnel job: one provider per port, one port per tunnel: runtime/lib/installer.ts:1039 and runtime/lib/plist-render.ts:332.
- Poll wedge: more than 5 full pages throws page-limit and leaves the cursor in place, so the poll stays broken: runtime/lib/event-poll-clickup.ts:303 and :403.
- A failed rename loses the event without a crash, because the inner seen marker stays and the provider's retry is called a duplicate: runtime/lib/request-queue.ts:234-239.
- The poll cursor and the webhook both drop work while a bot is paused, and ClickUp states 'Failed events will not be resent' (https://developer.clickup.com/docs/webhookhealth), so a state-based catch-up (list tickets now in the trigger state) is the only reliable recovery, more reliable than replaying events.
- A tracker comment cannot answer a parked question. The intake only builds kind 'run' requests (runtime/lib/event-intake.ts:389 and :730). While an answered question waits for its resume, the bot's other queued runs are held (runtime/lib/runner.ts:2148-2157).
- A bot has one event start with one equality filter for all its events (runtime/lib/request-record.ts:432), so a status filter plus a comment event cannot live in one bot: the comment event never matches the status field.
- The bot's own comments and status changes also fire ClickUp webhooks and nothing filters the sender. A status map that returns a ticket to the trigger state after a failure would start it again without limit: runtime/lib/event-intake.ts:355.
- A workflow file's `start` event is never read at run time, so a tracker event cannot start a chain directly: USER-GUIDE.md:1891. It starts the first step's bot, and later steps get no ticket data (iteration-002.md findings 4 and 5).
- The GitHub intake is not idle: an opened pull_request event closes the loop for delegated cloud runs (runtime/lib/event-intake.ts:349). That handler could be extended to observe merges.
- A new worktree starts from the checkout's current HEAD, not the delivery base (runtime/lib/isolation.ts:506), so a ticket pull request can include unrelated local commits.
