# Scout: ClickUp and GitHub issues as triggers for ticket-to-PR loop bots

Read-only research, 2026-12-22. No runtime run, no tracker API call, no credential. "Inference" marks my reasoning; "UNKNOWN" means the opened page does not say.

Path roots: `lib/` = `.skilled/skills/system-skilled-bots/runtime/lib/`. CU = `https://developer.clickup.com`. GH = `https://docs.github.com/en`.

## 0. What matters most

1. Only ClickUp can start a bot: `EVENT_SOURCES = ['clickup']` (lib/definition.ts:43). The intake verifies GitHub and Linear (lib/event-adapters.ts:88-135), but no bot can declare them.
2. A queued GitHub request holds only `event` and `action` (lib/event-adapters.ts:119; lib/event-intake.ts:376), so a run cannot tell which issue fired it.
3. The intake answers a bad signature with 401 (lib/event-intake.ts:331). ClickUp: "Returning a `401` HTTP status code for a webhook will immediately mark it as suspended" (CU/docs/webhookhealth). A wrong or rotated secret therefore suspends the webhook on the first delivery (inference).
4. No tracker read or write exists beyond the ClickUp status poll and GitHub PR list/create.

## 1. ClickUp webhooks

**Events** (CU/docs/webhooks): `taskStatusUpdated`, `taskAssigneeUpdated`, `taskTagUpdated`, `taskCommentPosted`, `taskCommentUpdated`, among others, plus `*`. Note: "Adding an attachment to a task won't trigger the taskUpdated webhook."

**Payload** (CU/docs/webhooks, CU/docs/webhooktaskpayloads): webhook id, `event`, resource id and `history_items` "when available". Items carry `id`, `date` (Unix ms), `user`, `field`, before/after; comment events nest the comment id and `text_content`. Recommended dedup: "Use `{{webhook_id}}:{{history_item_id}}` as an idempotency key", which our adapter does (lib/event-adapters.ts:88-111). The examples reuse one history id for a comment's post and its edit, so an edit can dedupe away (inference). Task events also fire `taskUpdated`.

**Signature** (CU/docs/webhooksignature): HMAC-SHA256 of the body, hex, header `X-Signature`, secret returned at creation. Matches lib/event-adapters.ts:180. No signed timestamp is documented.

**Delivery** (CU/docs/webhookhealth):
- Failing if "a request takes longer than 7 seconds to complete".
- "we will retry the webhook up to five times for each event."
- "If the `fail_count` reaches 100, the webhook will be marked as suspended."
- "Webhooks are immediately suspended when a `410` status code is received" (and 401, above).
- Reactivate with `PUT /api/v2/webhook/{webhook_id}`. The page also describes automatic recovery once the endpoint succeeds again. Retry spacing and replay of missed events: UNKNOWN.

**Scope** (CU/reference/createwebhook): `POST /v2/team/{team_id}/webhook`, optionally narrowed by one of `space_id`, `folder_id`, `list_id`, `task_id`. A webhook is tied to its creator's token; "If the user who created a webhook is disabled, the webhook remains but stops triggering" (CU/docs/webhooks).

**Plan limits:** webhook count and plan availability UNKNOWN. **Rate limits** (CU/docs/rate-limits), per token per minute: Free Forever, Unlimited, Business 100; Business Plus 1,000; Enterprise 10,000. Over limit gives 429 with `X-RateLimit-Limit`, `-Remaining`, `-Reset`.

## 2. ClickUp reads, writes, tokens

| Need | Call | Source |
|---|---|---|
| Task with markdown | `GET /v2/task/{id}?include_markdown_description=true` | CU/reference/gettask |
| Comments | `GET /v2/task/{id}/comment`, newest first, 25 per page, page with `start` + `start_id` | CU/reference/gettaskcomments |
| Replies | `GET` / `POST /v2/comment/{comment_id}/reply` (parent not returned by GET) | CU/reference/getthreadedcomments, createthreadedcomment |
| Add comment | `POST /v2/task/{id}/comment` with `comment_text` or `comment_markdown`; `notify_all` required | CU/reference/createtaskcomment |
| Set status | `PUT /v2/task/{id}` with `status` | CU/reference/updatetask |
| Custom fields | values on the task; `POST` set-value endpoint | CU/reference/setcustomfieldvalue |
| Attachments | listed in Get Task; upload multipart, max 1 GB | CU/reference/gettask, CU/docs/attachments |

- Custom field limit: "Free Forever Plans have 60 uses of Custom Fields"; each set-value call counts and uses "do not reset" (CU/docs/customfields). Keep loop state out of custom fields on free plans.
- Tokens (CU/docs/authentication): personal `pk_` ("Personal tokens never expire") or OAuth ("The access token currently does not expire. This is subject to change."). OAuth narrows by Workspace only; no per-action or per-List scopes are documented. Inference: the only narrowing is a dedicated bot user with restricted access.

## 3. GitHub issues

**Events** (GH/webhooks/webhook-events-and-payloads): `issues` with `labeled` (`issue`, `label`) or `assigned` (`issue`, `assignee`); `issue_comment` `created` (`comment`, `issue`; fires on PRs too). Subscribing needs Issues read. Payloads carry a `sender` user. "Payloads are capped at 25 MB"; our intake caps at 1 MiB (lib/event-adapters.ts, `INTAKE_BODY_LIMIT_BYTES`), so a larger one gets 413.

**Signature** (GH/webhooks/using-webhooks/validating-webhook-deliveries): `X-Hub-Signature-256`, `sha256=` + HMAC-SHA256, constant-time compare. Implemented.

**Delivery:**
- 2XX "within 10 seconds" (GH/webhooks/using-webhooks/best-practices-for-using-webhooks).
- "GitHub does not automatically redeliver failed webhook deliveries" (GH/webhooks/using-webhooks/handling-failed-webhook-deliveries); REST endpoints list and redeliver.
- "You can redeliver webhook deliveries that occurred in the past 3 days" (GH/webhooks/testing-and-troubleshooting-webhooks/redelivering-webhooks).
- A redelivery keeps the same `X-GitHub-Delivery` (best-practices page), so our seen marker absorbs it.

**Fine-grained permissions** (GH/rest/authentication/permissions-required-for-fine-grained-personal-access-tokens):

| Action | Permission |
|---|---|
| Read issue, list comments | Issues read |
| Comment, label, assign, edit issue | Issues write |
| Open PR | Pull requests write |
| Write file contents via REST | Contents write (workflow files also list Workflows write) |
| Read a user's repo permission | Metadata read |

The comment and label endpoints are also listed under Pull requests (for PR numbers, inference). Our App run token asks only `contents: 'write', pull_requests: 'write'` (lib/github-app.ts:123), so issue comments and labels need Issues write added.

**Closing keywords** (GH/issues/tracking-your-work-with-issues/using-issues/linking-a-pull-request-to-an-issue): close, closes, closed, fix, fixes, fixed, resolve, resolves, resolved; "interpreted only when the pull request targets the repository's default branch". Our PR body is fixed text with no issue reference (lib/pull-request.ts:619).

**author_association** (GH/rest/issues/comments; meanings from https://docs.github.com/public/fpt/schema.docs.graphql): OWNER, MEMBER, COLLABORATOR ("invited to collaborate"), CONTRIBUTOR ("previously committed"), FIRST_TIME_CONTRIBUTOR, FIRST_TIMER, MANNEQUIN, NONE. It is a relationship, not a permission level (inference).

**Rate limits** (GH/rest/using-the-rest-api/rate-limits-for-the-rest-api): user tokens 5,000/hour; installations 5,000 to 12,500; content creation "no more than 80 content-generating requests per minute" and 500 per hour.

## 4. Matching a person's answer to a waiting question

This whole section is design inference on the cited facts.

Store per waiting question: tracker, repo or List, ticket id, question comment id, the bot's user id, asked-at, allowed user ids, and the needs-you item id (`answerItem`, lib/answer.ts:356 onward, already queues the resume).

| Step | ClickUp | GitHub |
|---|---|---|
| Match | Post the question as a task comment; accept a reply in its thread. Whether a reply's webhook names its parent: UNKNOWN, so read the thread after any `taskCommentPosted` | Issue comments show no parent field (GH/rest/issues/comments). Require a short code such as `/answer q7f3 ...`, or take the first allowed comment after the question while only one is open |
| Who | `history_items[].user.id`, an integer (CU/docs/webhooks) | `comment.user`, `sender` |
| Allowed | Explicit id allowlist; optionally check `GET /v2/task/{id}/member` (CU/reference/gettaskmembers). Membership is not authority | `GET /repos/{o}/{r}/collaborators/{u}/permission`, require write or admin (GH/rest/collaborators/collaborators); `author_association` as a cheap prefilter only |
| Skip own | Compare with `GET /v2/user` (CU/reference/getauthorizeduser); also keep posted comment ids. With a personal token the bot is that human, so use a separate account | App: `user.type`, `performed_via_github_app.id` (GH/rest/issues/comments). PAT: compare user id; keep posted ids |

A hidden text marker alone is forgeable by anyone who can comment, so id checks must come first. The answer text is untrusted input to the run. Today `handleIntakeEvent` has no sender check at all (lib/event-intake.ts:327 onward), and the one `field.equals` filter (lib/request-record.ts:432) cannot express an allowlist or "not me".

## 5. Duplicate, late, missing, out-of-order; polling

| Case | ClickUp | GitHub |
|---|---|---|
| Duplicate | retries; key `webhook_id:history_id` | manual redelivery, same GUID |
| Late / out of order | ordering guarantee UNKNOWN | ordering UNKNOWN (best-practices page is silent) |
| Missing | suspension, 5 retries exhausted | no auto retry |

Rule for both (inference): treat an event as a nudge, re-read the ticket, and start only if it is still in the trigger state and no run holds that ticket. Nothing in the intake does the re-read or a per-ticket lock.

**ClickUp poll, built** (lib/event-poll-clickup.ts, lib/event-intake.ts:698): lists team tasks by `date_updated_gt`, then `bulk_time_in_status`. Gaps:
- Status entries only; no comments, assignees or tags.
- Webhook and poll share `status:<task>:<enteredAt>`; that `history_items.date` equals time-in-status `since` is assumed. The file itself calls its provider facts "inferred, not confirmed".
- First pass records "now" and replays nothing (lib/event-poll-clickup.ts:381).
- Over 5 pages fails with `page-limit` without moving the cursor (lines 33, 303). Inference: a backlog above 500 updated tasks would fail every later pass.
- A task that entered and left the status between polls is missed (inference: only `current_status` is read).

**GitHub poll, not built** (lib/event-intake.ts:703 returns early for non-ClickUp). Proposed: list issues with `since` and `labels` (GH/rest/issues/issues) and comments with `since` (GH/rest/issues/comments), using conditional requests: a 304 "does not count against your primary rate limit" when authorized (GH/rest/using-the-rest-api/best-practices-for-using-the-rest-api). `since` is by update time, so dedupe by comment id. A label added then removed between polls is missed. Alternative for missed webhooks: list failed deliveries and redeliver within 3 days.

## 6. One small interface

Yes for the loop's needs, if state is abstract (inference).

```
Ticket   { tracker, container, id, url, title, bodyMarkdown, state, labels[], assignees[], attachments[] }
Comment  { id, parentId?, authorId, authorIsSelf, bodyMarkdown, createdAt, updatedAt }
Event    { tracker, deliveryId, dedupKey, kind: state|label|assignee|comment, ticketRef, actorId, at }

verifyAndParse(headers, raw) -> Event
getTicket(ref) -> Ticket
listComments(ref, since) -> Comment[]
addComment(ref, markdown, replyTo?) -> commentId
setState(ref, logicalState)          // queued | working | waiting | review | failed
canAnswer(ref, userId) -> bool
selfId() -> userId
pollChanges(cursor) -> { events, cursor }
linkPullRequest(ref, prUrl)
```

**What does not map**

| Concept | ClickUp | GitHub | Handling |
|---|---|---|---|
| State | free custom statuses | open/closed + labels | per-bot map from logical state to status name or label |
| Threads | native | none on issue comments | `replyTo` optional; correlation code on GitHub |
| Custom fields | yes, limited on free | not in the issue calls studied | leave out of the interface |
| PR link | comment the URL (native GitHub integration not researched) | closing keyword | `linkPullRequest` |
| Repository | not implied by a task | implied by the issue | per-bot List-to-repo config |
| Permission check | no per-user permission call found | permission endpoint | allowlist first |

**Have / missing**

| Piece | Have | Missing |
|---|---|---|
| Verify, size cap, dedup | both, lib/event-adapters.ts, lib/request-record.ts:146 | nothing for the basics |
| Trigger | ClickUp types + one field equality | GitHub in `EVENT_SOURCES`; label/assignee/actor filters |
| Ticket identity in prompt | ClickUp `task_id` | GitHub repo, issue number, label, comment id, actor |
| Public reach | loopback listener (lib/event-intake.ts:44); `tunnel:intake` job (.skilled/bin/bots.cjs:126) | webhook registration and health check |
| Reads and writes | ClickUp status poll; GitHub PR list/create (lib/pull-request.ts:547) | task/issue read, comments, set state, self id, permission check; Issues permission |
| Waiting questions | needs-you items and resume (lib/answer.ts) | posting them to a tracker and accepting the reply |
| Fallback | ClickUp status poll | comment/assignee poll; any GitHub poll |

**Existing recipe** (`.skilled/skills/system-skilled-bots/assets/recipes/clickup-code-review/`): triggers on `taskStatusUpdated` where `history_items.0.after.status` equals the review status, finds a branch containing the task id, writes a local review file; `delivery: local-only`. It never reads the ticket or writes to ClickUp. Its `commands` store only the webhook secret and register no webhook.

Connector route: per-bot apps filter `.utcp_config.json` servers (lib/apps.ts:152). Whether a ClickUp or GitHub server there could supply these calls was not checked: UNKNOWN. Inference: the interface above is safer on the operator side, keeping tokens out of the model's run.

## Still UNKNOWN (test on a throwaway workspace and repo)

ClickUp webhook plan limits; reply webhook payload shape; event ordering on both; history date versus time-in-status `since`; whether a GitHub App bot can be an assignee (not researched; prefer a label trigger).
