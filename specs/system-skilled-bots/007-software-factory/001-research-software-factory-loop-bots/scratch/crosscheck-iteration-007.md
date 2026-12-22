# Cross-check of iteration 7

Independent read-only check by an Opus 5.6 agent. Where it disagrees with the iteration, reopen the named line.

Verdicts: {'partly_wrong': 19, 'confirmed': 12, 'refuted': 2, 'unverifiable': 1}

## Design impact

1. Fix the hold before shipping any plan gate. Today a waiting plan sends every other ticket event to quarantine for good. Either hold per ticket, or defer held event requests and raise the 6-hour wait bound. This comes before the `gates` key.
2. Do not plan the CI fixer or review rotation as GitHub-event bots without first adding `github` to EVENT_SOURCES, plus rendered PR fields and an actor permission check. A cron or poll start with a scoped token is the route that works now.
3. Shrink `gates`. Drop `pull-request` as a stop, since `deliver: pull-request` already opens and never merges. Add `replyFrom` and `maxRevisions` only with the code that honours them. Start with a plan stop and a per-bot expiry.
4. Make the plan stop a real phase: a read-only or packet-only planning step, checked, then an item the runner writes itself. Give it fixed options (approve, change, reject), so grants and bypass cannot answer it and chat buttons or numbers can.
5. Give the plan text its own delivery (ticket comment or linked file), because the question is one line.
6. Route change text through `bots answer`, the terminal app or a tracker comment. Chat free text starts a new run instead.
7. Pin gated bots to cli-pi or cli-claude-code if they must keep their context across the stop; other executors resume cold from the prompt and tree.
8. Register any tracker answer surface as the `channel` roster class, or it bypasses the missing-roster and terminal-only checks.
9. Choose branch continuation, keyed by the PR number already on the run record, over parking again after the PR opens. Re-parking blocks the bot, expires and is lost on any re-approval.
10. Add an expiry sweep that comments on the ticket, reports the lapse and settles the kept tree. None of that exists, and 'silence cancels' is not true today.

## Verdicts

### Finding 1: only [NEEDS-DECISION] parks a run

**partly_wrong**. dispatch.ts:973-1022 confirms the parser, first marker wins, empty and bad-ARGS signals. runner.ts:3025-3031 fails only a declaration outside the known kinds. runner.ts:3049-3075 and 3131-3148: a live standing grant or whole-bot bypass answers the question at once through answerByGrant and clears delivery. runner.ts:2994-3002: a stopped or timed-out run is never decoded.

Correction: It is the only parking marker, but parking does not guarantee a human stop: a live grant or bypass can answer it immediately. A question with NO declared kind is fine and becomes 'other' (or the kind its words name); only an unknown declared kind fails. A marker printed before a timeout or budget stop is ignored. The question is only the rest of one line, so a multi-line plan cannot travel in it.

### Finding 2: [SILENT], [NO-UPDATE], [REMEMBER]

**confirmed**. runner.ts:1008-1009 returns precheck-silent only for the precheck helper's stdout. runner.ts:3203 only sets seed.noUpdate on a completed run. runner.ts:3267 parses remember only when completed, and 3314-3341 files it under a sentinel bot id that holds no bot.

### Finding 3: inbox item fields

**confirmed**. needs-you.ts:120-170 and the closed ITEM_KEYS list at 178-208 hold no ticket, branch, PR or gate field, and validateNeedsYouItem refuses unknown keys at 270-271. Useful nuance: item.runId leads to the run record, which holds branch and worktreePath (runner.ts:1347-1374).

### Finding 4: answer checks, lock, one resume request, duplicate

**confirmed**. answer.ts:385-447 (text, scope, surface, actor, roster, lock), 544-548 (expired, withdrawn), 683-709 (resume keyed by item.id). Nuance: the same text and scope reports duplicate, different text is refused item-answered-differently (553-563), and a quarantined resume is queued again (678-698).

### Finding 5: NO records deny and still resumes; no reject-and-close or changes-requested outcome

**confirmed**. answer.ts:424 and needs-you.ts:838, 865-869. approval-ladder.ts:59-64 lists the words: exactly deny, no, n, reject, trimmed and case-insensitive. --scope deny also records deny. So 'No, change X' or 'reject: wrong approach' is stored as scope once and the resumed prompt says 'Continue the work ... following the answer'.

### Finding 6: 7-day expiry, never auto-answered, late answer refused; notification and tree pruning UNKNOWN

**partly_wrong**. repo-config.ts:186, needs-you.ts:443-445, 786-800 and answer.ts:544 confirm the expiry part. The unknowns are answerable: expiry is derived at read time and never written, and I found no expiry notice in delivery or gateway code, only `bots inbox` listing (bots.cjs:4251-4274) and a late chat reply (channel.ts:1483). USER-GUIDE.md:393: a tree kept for a parked question 'stays until you reclaim it with the worktree reaper'.

Correction: Nothing in the runtime prunes the tree and I found no push notice on expiry. Reclaiming is the manual .skilled/bin/worktree-reaper.sh --numbered. 'Never answered automatically' covers silence only: grants and bypass can answer at ask time (finding 1).

### Finding 7: changed ticket not detected

**confirmed**. needs-you.ts:652-689 checks only BOT.md removed, the disabled switch, and approval missing or changed. approval.ts:146-157: the approval key covers the definition, bots/config.json, AGENTS.md and skill reference digests. So any edit and re-approval of those files, including a shared config change, withdraws every open item of the bot.

### Finding 8: one open question holds the whole bot, so it handles one waiting ticket at a time

**partly_wrong**. needs-you.ts:786-801 and runner.ts:2100-2114 confirm the hold. request-drain.ts:293 quarantines a request refused by awaiting-decision-hold as held-needs-you; USER-GUIDE.md:677 says 'quarantined ... and never replayed'. awaiting-resume-hold is instead deferred (request-drain.ts:201), up to a 6-hour age bound (request-queue.ts:65, 834).

Correction: Other tickets do not wait their turn. Every ticket event drained while a question is open goes to quarantine and is never replayed. The iteration left this as UNKNOWN; it is the biggest functional gap for a plan gate.

### Finding 9: resume reuses tree, branch, spec folder and prompt; no transcript of the parked run is added

**refuted**. runner.ts:2657-2673: 'a resumed run reopens the session its parked run left ... while the harness still holds it'. dispatch.ts:288-335: cli-pi reuses --session-id, cli-claude-code uses --resume when its session file still exists. manual-testing-playbook/run-control/answered-run-reopens-its-session.md (BOT-144) tests this. The tree, branch, spec folder and prompt part is right (runner.ts:1355-1380, 2165; needs-you.ts:850-871).

Correction: On cli-pi and cli-claude-code the resume reopens the parked run's own harness session, so the earlier conversation is present. Other kinds (codex, opencode, vibe and so on), or a missing Claude session file, start cold from the composed prompt only. Executor choice therefore decides whether context survives the gate.

### Finding 10: question delivery and channel list

**confirmed**. Each of the 12 named chat modules has exactly one answerItem( call and no GitHub or ClickUp channel file exists. delivery.ts:521-525 gives a notify-only chat only the title and outcome. delivery.ts:226-233: delivery local-only sends nothing. Nuance: the notice carries the question line, the kept tree path and branch, never the plan text (delivery.ts:268-287).

### Finding 11: bots answer CLI, --as, child refusal, TUI

**partly_wrong**. bots.cjs:160 also lists --target. bots.cjs:515 refuses 'answer' for a bot child. bots.cjs:698 enforces the tty rule for another person's name. write.rs:139-153 runs answer_argv. bots.cjs:668-676 calls the child bar 'not an authentication: a child that clears the marker is not stopped by it'.

Correction: The options also include --target, and --scope takes once, deny, always or bypass. The child refusal is an environment marker, not a security boundary.

### Finding 12: answer author check

**confirmed**. channel-slack.ts:648-658, channel-approval.ts:1418 and 1482 (group refusal for typed and pressed answers), answer.ts:432-436, channel-link.ts:204-218, answer.ts:510-521.

### Finding 13: typed chat reply; other text goes to the newest prompt

**refuted**. channel-approval.ts:1595-1604: parseReply yields only number, yes, no, not-a-choice (0 or a leading zero) or chat. channel-approval.ts:1413: a 'chat' line returns before any prompt is looked up, and the channel then starts a NEW run with it (channel-slack.ts:748-750). channel-terminal.ts:277 and 315 do the same. The ambiguity refusal for yes, no and numbers (1443-1445) is right.

Correction: Free text never answers a prompt through this shared chat reply path or the line terminal. It becomes a chat message to a bot, and that run meets the hold. Only YES/NO, a number or a button press answers. Free-text answers such as 'change X' work only through `bots answer` or the terminal app's typed answer.

### Finding 14: event intake checks no actor, renders few fields, no comment or review can answer an item

**partly_wrong**. definition.ts:43: EVENT_SOURCES = ['clickup'], asserted at tests/definition.vitest.ts:641. USER-GUIDE.md:1996: a GitHub or Linear listener answers 200 with bots:[] for every event 'because no bot can declare that source'. event-intake.ts:349-353: an opened pull_request event is used only to match delegated runs. The field filter takes any payload path (definition.ts:364-377, request-record.ts:432-436).

Correction: The conclusion holds, but the bigger fact is missing: no bot can be started by any GitHub event at all today. For ClickUp a bot can already list a comment event name and filter on one exact payload value (this could even be a user id), but it receives only event and task_id.

### Finding 15: a later event run opens a second PR

**confirmed**. pull-request.ts:606-613 finds an open PR only by the same head branch and base. runner.ts:3390-3397 passes the run's own tree branch. Iteration 2 finding 6 covers new branches per run. Still inference as labelled. isolation.ts:690-692: a tree with commits is kept as 'unmerged', so the first run's tree and branch usually still exist to continue on.

### Finding 16: Machinist gate

**confirmed**. machinist-main/docs/factory.md:360-385: frees the slot, restores the pinned commit, deny or timeout cancels, an automated job without timeout fails. Also relevant: it carries a plan in a `details` file and comments on the originating issue (360-372).

### Finding 17: Archon and Symphony

**partly_wrong**. approval-nodes.md:217-263 supports the Archon part (in 0.20 this is the `wait:` form; approval/capture_response is shown as 'Before'). symphony WORKFLOW.md:113-115 and 253-259 support Rework as a reset. But WORKFLOW.md:111 says a Todo ticket with a PR already attached is a 'feedback/rework loop' that addresses comments and returns to Human Review.

Correction: Symphony has two paths: an incremental feedback loop on the existing PR, and the full Rework reset. The first is the closer precedent for branch continuation.

### Finding 18: claude-code-action write permission check

**confirmed**. permissions.ts:86-100 checks each actor, with exceptions through allowedNonWriteUsers. It also checks the upstream run's actor and the fork owner for workflow_run events (45-76), which matters for a CI-fixer bot.

### Trace steps 1-3: event start, park, question to chat

**partly_wrong**. runner.ts:3098-3100 stores the prompt and spec folder; 3439-3442 keeps the tree. Only a one-line question is delivered (dispatch.ts:979, delivery.ts:279). postcheck and spec_validate run only in the clean, no-question branch (runner.ts:3166-3201). recipes/review-then-fix/bot.txt is a shipped bot that parks before changing anything, the nearest precedent.

Correction: Add to 'missing': the plan text itself has no delivery path, and neither postcheck nor spec_validate runs on a parked plan. A commit before the question is optional, because the tree is kept with uncommitted work too.

### Trace step 4: tracker surface such as tracker:clickup

**partly_wrong**. needs-you.ts:55-67 (AnswerOrigin, isAnswerOrigin) and 300 (item validation) also refuse it, beyond answer.ts:72-75 and 324-329. The checks at answer.ts:422, 434 and 533 test surface === 'channel' exactly.

Correction: A new surface also needs AnswerOrigin and item validation changes. It must map to the 'channel' roster class. As a separate third class it would skip the missing-roster refusal and the terminal-only limits on bypass and ungated grants.

### Trace step 5: answer resumes and delivery opens the PR

**confirmed**. answer.ts:683-699, runner.ts:3376-3418. Conditions: the definition declares pull-request delivery, the resumed run completes, there is a commit after baseCommit and the GitHub App is configured (pull-request.ts:567-575).

### Trace step 6: requested changes, missing pieces

**partly_wrong**. The gaps are real. runner.ts:3416 stores the PR number, URL and branch on the run record, and event-intake.ts:259-281 already scans run records by branch for delegated PRs.

Correction: The data for a PR-to-run map already exists on the run record; only a lookup for normal runs is missing. The first missing piece is a GitHub event source in definition.ts:43, which the trace does not name.

### Proposal: re-park after opening the PR

**partly_wrong**. runner.ts:3376-3377 gives a non-completed run pull state none / run-not-completed. pull-request.ts:606-613 would update the same branch's PR on resume. Hold and quarantine: request-drain.ts:293. Expiry: needs-you.ts:443-445. Withdrawal on re-approval: needs-you.ts:675-688. Resume prompt nests the previous one (needs-you.ts:850-871) under a 32,000 character budget (dispatch.ts:557).

Correction: Not simple in effect. While a PR waits for review, all other events of that bot are quarantined for up to 7 days, any bot or config re-approval strands the PR, and each round lengthens the prompt. A branch-continuation run is the better default.

### Table row: stops (plan, pull-request)

**partly_wrong**. pull-request.ts:615-620 already opens the PR and says 'Merging it is a person's call'. The existing deliver and base frontmatter keys (definition.ts FRONTMATTER_KEYS, 275-311) turn that on.

Correction: `pull-request` as a stop adds nothing beyond `deliver: pull-request` and creates no waiting item, so it is a second switch for the same thing. Only `plan` is new behaviour.

### Table row: replyFrom (inbox, clickup, github)

**partly_wrong**. Neither route exists: definition.ts:43 has no github source, event-adapters.ts:95 renders no comment text, and surfaces are terminal and channel only. 'Linked chats always work' holds for yes/no/number only (channel-approval.ts:1595-1604).

Correction: The key would validate a promise the runtime cannot keep until both intake routes are built. Add it with the first working route, not before.

### Table row: expiryDays; 'silence cancels'

**partly_wrong**. needsYouExpiry is called with context.config.needsYou.expiryDays at runner.ts:3094, so a per-bot override there is easy. Expiry today only derives a state; nothing cancels, closes the tree, or reports to the ticket.

Correction: The override works for an item. 'Cancels' needs a new sweep. On upkeep, `expiryDays: 14` with only a pull-request stop has no effect, because no item exists unless the bot re-parks.

### Table row: maxRevisions and the YAML values

**partly_wrong**. No revision counter exists on the item or run record. The continuation series (runner.ts:3468-3480) counts unmet until checks, not reviews. The iteration labels the numbers as its own proposal.

Correction: It needs a durable counter keyed by PR or ticket. The three `replyFrom: [github]` examples cannot work today, since no bot can take a GitHub event.

### Dropping the plan stop on three bots

**unverifiable**. A design choice. recipes/review-then-fix/bot.txt does have a natural pre-fix stop (it asks before applying fixes), which weakens the claim that review and fix has no plan to approve.

Correction: Keep it an operator decision; for review and fix, a 'which findings to fix' stop already has a shipped precedent.

### Add: `gates` key in definition.ts, cited line 390

**partly_wrong**. definition.ts:390 is the unknown-key check inside the trigger block. Top-level keys are refused at definition.ts:631-635 against FRONTMATTER_KEYS (275-311).

Correction: Would work, but the edit goes at 275-311 and 631. Adding the key to an existing bot changes its digest, so it needs re-approval and withdraws its open questions.

### Add: gate/ticket/PR fields and hold per ticket

**partly_wrong**. Item fields need ITEM_KEYS and the validator (needs-you.ts:178-208, 268-411). Per-ticket hold touches holdForBot, itemAwaitingResume (823-835), runner.ts:2100-2163 and request-drain.ts:293. leaseKey is identity, bot and spec folder (runner.ts:497-499), so runs stay serial while the spec folder is static.

Correction: Feasible but wider than one lookup. Unreadable items must still hold the bot. A smaller first step is to defer held event requests instead of quarantining them, but the 6-hour WAIT_AGE_BOUND_MS must then also change.

### Add: runner-enforced plan stop at run end

**partly_wrong**. runner.ts:3021-3166 evaluates the marker only after the child ends. Grants and bypass can answer an option-free question (3042-3065). An item with options is never eligible for either.

Correction: As written it checks after the bot may already have coded the whole ticket. Use a separate plan phase (read-only, or a check that only packet files changed), then have the runner write the item itself. Give it explicit options such as approve, change, reject, which also keeps grants and bypass from answering it.

### Add: outcomes; reject uses the existing no-resume option

**partly_wrong**. answer.ts:653-673 supports resume:false and drops a queued resume. The only callers I found are bots enable and bots resume (bots.cjs:5862, 5889); no CLI flag or channel passes it. Cited 659-681 is the wrong span. The kept tree is not finished on that path.

Correction: The function works, but the CLI, terminal app and channels need a way to ask for it, and a reject also needs tree handling and a ticket reply. Free-text 'changes' cannot come from chat today (finding 13).

### Add: ticket snapshot hash compared at resume

**partly_wrong**. The runtime never fetches ticket text: event-adapters.ts:95 passes event and task_id, and iteration 2 finding 1 agrees.

Correction: It works only if the runtime, not the bot, fetches the ticket at start and at resume. It should hash title, description and acceptance fields only, or the bot's own comment and status change will make every ticket look stale.

### Add: branch continuation, expiry notice, kept-tree cleanup

**confirmed**. Needed: only a resume reopens a tree (runner.ts:2498, isolation.ts:584). No runtime prune exists (USER-GUIDE.md:393). reopenBotWorktree is a usable base. The PR step compares the shared git config against a kept baseline (runner.ts:3401), which is removed when a run completes (3438), so a continuation must take a new one.

## Missed

- No bot can be started by a GitHub event: EVENT_SOURCES = ['clickup']. /Users/michelkerkmeester/MEGA/Development/Skilled/.skilled/skills/system-skilled-bots/runtime/lib/definition.ts:43, stated in /Users/michelkerkmeester/MEGA/Development/Skilled/.skilled/skills/system-skilled-bots/USER-GUIDE.md:1996. This blocks the CI fixer and review rotation as event bots; polling on cron works without it.
- Events drained while a question is open are quarantined as held-needs-you and never replayed. /Users/michelkerkmeester/MEGA/Development/Skilled/.skilled/skills/system-skilled-bots/runtime/lib/request-drain.ts:293 and USER-GUIDE.md:677
- Standing grants and the whole-bot bypass can answer a plan question with no person reading it. /Users/michelkerkmeester/MEGA/Development/Skilled/.skilled/skills/system-skilled-bots/runtime/lib/runner.ts:3042-3065 and 3131-3148
- Resume reopens the harness session on cli-pi and cli-claude-code only. /Users/michelkerkmeester/MEGA/Development/Skilled/.skilled/skills/system-skilled-bots/runtime/lib/runner.ts:2657-2673 and runtime/lib/dispatch.ts:288-326
- Free text typed in chat never answers a prompt; it starts a new chat run. /Users/michelkerkmeester/MEGA/Development/Skilled/.skilled/skills/system-skilled-bots/runtime/lib/channel-approval.ts:1413 and 1595-1604
- The question is one line and the notice carries no plan text or attachment. /Users/michelkerkmeester/MEGA/Development/Skilled/.skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts:979 and runtime/lib/delivery.ts:268-287
- Postcheck and spec_validate do not run when a run parks, so a plan can be put up for approval unchecked. /Users/michelkerkmeester/MEGA/Development/Skilled/.skilled/skills/system-skilled-bots/runtime/lib/runner.ts:3166-3201
- Re-approving a bot after any change to BOT.md, bots/config.json, AGENTS.md or a pinned skill withdraws its open questions. /Users/michelkerkmeester/MEGA/Development/Skilled/.skilled/skills/system-skilled-bots/runtime/lib/approval.ts:146-157 and runtime/lib/needs-you.ts:675-688
- The manual reaper may remove a parked tree: --numbered takes a clean numbered tree whose branch is already in HEAD after 48 idle hours, and I found no needs-you check in the script; the resume is then refused parked-worktree-missing. A plan left uncommitted or committed protects the tree. Inferred from the header rules, not run. /Users/michelkerkmeester/MEGA/Development/Skilled/.skilled/bin/worktree-reaper.sh:26-37 and runtime/lib/runner.ts:1362
- PR number, URL and branch are already stored on the run record, and a branch-to-run scan exists for delegated runs. /Users/michelkerkmeester/MEGA/Development/Skilled/.skilled/skills/system-skilled-bots/runtime/lib/runner.ts:3416 and runtime/lib/event-intake.ts:239-304
- A shipped recipe already parks before acting and resumes on the answer. /Users/michelkerkmeester/MEGA/Development/Skilled/.skilled/skills/system-skilled-bots/assets/recipes/review-then-fix/bot.txt
- A question whose words read as send, merge, deploy or credentials becomes an argument-bound approval, so plan wording changes its handling. /Users/michelkerkmeester/MEGA/Development/Skilled/.skilled/skills/system-skilled-bots/runtime/lib/action-kind.ts:42 and runtime/lib/needs-you.ts:519-545
