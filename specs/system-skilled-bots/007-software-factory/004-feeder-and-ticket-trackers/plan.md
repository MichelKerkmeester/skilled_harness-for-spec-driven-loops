---
title: "Implementation Plan: Phase 4: feeder-and-ticket-trackers"
description: "Builds the feeder as a restart-safe cycle over the bots queue, with two tracker adapters behind one interface. Every step writes its intent first and every test runs on fakes and a stub executor."
trigger_phrases:
  - "feeder and ticket trackers plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 4: feeder-and-ticket-trackers

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript on Node, one CommonJS entry program |
| **Framework** | None. It imports the bots runtime in `lib/` |
| **Storage** | JSON files under `F`, temp file and rename |
| **Testing** | Vitest in `runtime/`, fake servers, the stub executor |

### Overview
This phase adds seven modules under `runtime/factory/` and five verbs to `scripts/factory.cjs`. The feeder runs one ordered cycle that first finishes old work and only then starts new work. The proof is a set of tests that kill the cycle at each step and count runs, jobs and comments after the restart.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] Phase 002 recorded a go and the answers on web search and connector servers
- [ ] `ls .skilled/skills/system-skilled-bots/runtime/factory/publisher.ts` prints the path
- [ ] `npm test` in `runtime/` passes before the first edit and its counts are written down

### Definition of Done
- [ ] Every row of `acceptance-criteria.md` is `Met`
- [ ] `npm run typecheck` and `npm test` in `runtime/` exit 0, with no fewer passing tests than at the start
- [ ] `git diff --stat -- .skilled/skills/system-skilled-bots/runtime/lib` prints nothing
- [ ] No code comment names a spec path, a phase number or a requirement id. Comments give the reason only
- [ ] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Restart-safe serial loop.

### Key Components
- **`tracker.ts`**: `listTriggered`, `getTicket`, `listComments`, `startAllowed`, `setState` and `postComment`. Each returns a `Result`, so a failed query is never an empty list. A comment carries `fromSelf` and `authorAllowed`, worked out by the adapter.
- **`tracker-clickup.ts`, `tracker-github.ts`**: one adapter each.
- **`clone-prep.ts`**: `prepareClone` and `parkedDigest`. `prepareClone` refuses `clone-missing`, and before a reset it saves a dirty clone as contract section 3 says, with `commit-build.ts` of phase 003.
- **`host-check.ts`**: `checkHost`, read-only.
- **`feeder.ts`**: `runCycle`, `runLoop`, `holdReason`, `approveBot`, `answerQuestion` and `readStatus`. The contract names no other module for the three person verbs.
- **`rules/ticket.ts`**: `propose` and `onResult`, in the shapes of contract section 2, which this phase builds. Phase 005 adds the other rules to the list the feeder walks.

`feeder.ts` takes its clock, its fetch, its bot runner and its publish call as arguments with real defaults. The tests replace them.

### What the runtime does today

I read these on 2026-12-22 at `2612e2b345f`. All named functions are exported.

| Question | Finding | What the feeder does |
|----------|---------|----------------------|
| How is a definition approved? | `approveDefinition` (`lib/approval.ts:201`) stores hashes of `BOT.md`, `bots/config.json`, the bot's `AGENTS.md` and each referenced skill under the state root. `checkApproval` (`:328`) refuses a queued run as `definition-unapproved` or `definition-drifted`. `driftedFiles` (`:315`) names the changes. `by` allows only `install`, `enable` and `manual-run` | `approve` calls `approveDefinition` with `by: 'enable'`, as `enableSchedule` does (`lib/installer.ts:1845`). No change in `lib/` |
| What does a new approval do to an open question? | `withdrawnCause` (`lib/needs-you.ts:652`) withdraws it with `approval-changed` when the approved bytes differ | `approve` prints the question it would withdraw before it asks |
| Does the drain follow a pinned state root? | Yes. `drainQueue` (`lib/request-drain.ts:667`) resolves everything from `resolveEnv`, else `env`, and `userStateRoot` (`lib/state-root.ts:121`) lets the pinned variable win | Passes one `env` with `SKILLED_BOTS_STATE_ROOT` set to `F/bots-state` |
| Can a stray variable point it at another repository? | Yes. `resolveIdentity` (`lib/identity.ts:58`) takes `SKILLED_BOTS_IDENTITY` before the checkout | Removes that variable and compares the resolved identity with the profile, else `identity-mismatch` |
| Can the drain run in one long-lived process? | Yes, with three limits below. It reads definition, approval and queue again on each call and changes no working folder. The run is awaited and does not block timers, and the runner's own lease beat relies on that (`lib/runner.ts:2301`) | One process per `run`, one drain at a time, `lanes: 1` and `requestIds` with the one request |
| Limit 1, stop signals | A run catches SIGTERM and SIGHUP, ends its child, records `runner-killed` and marks the whole process as stopping for good (`lib/runner.ts:1755`, `lib/process-stop.ts`). A listener the caller adds for the same signal turns this off (`lib/runner.ts:1666`). SIGINT is not caught, so Ctrl-C leaves the child running | Adds no SIGTERM or SIGHUP listener. Turns SIGINT into SIGTERM |
| Limit 2, a stuck claim | A claim counts as orphaned only when its owner process is gone (`lib/request-queue.ts:750`). If a drain fails after the claim, the same living process can never recover it | Ends the process with `claim-stuck`. The next start has a new pid and recovers it |
| Limit 3, a repeated failure | The drain puts most failed runs back in the inbox for up to three tries (`lib/request-queue.ts:49`). The second try would start on the first try's edits | Settles the request itself. See the settle rule |
| Does `answerItem` follow the pinned root in one process? | Yes (`lib/answer.ts:385`). It takes an item lock, refuses `item-expired` and `item-withdrawn`, stores the answer and queues the resume. It runs nothing and needs no feeder lock | `answer` calls it with `surface: 'terminal'`. The cycle drains later |
| Does the word matter? | `reject` alone is stored with scope `deny`. `reject: too big` is stored as `once` (`lib/approval-ladder.ts:62`, `:112`) | `answer` checks the first word against the options. The publisher checks the first word too, as contract section 7 says |
| Can a finished run be read back? | Yes. The record holds `request.requestId` (`lib/run-record.ts:164`) and `readRunAnswer` (`lib/runner.ts:1288`) gives the answer again, as long as the run folder exists | Rebuilds the outcome after a crash |

### State the feeder writes

- **Item**: contract section 5, `lastEnding` included. The feeder also makes the `pr-<number>` item of that section.
- **Day file**: `{version, date, starts: [{itemId, requestId, at}]}`, by UTC date. One entry per request id, so waiting out an outage counts once.
- **Publish job id**: the run id. The same finished run can then never make two jobs.
- **Clipping**: title 300 characters, body 8,000, the five newest allowed comments at 700 each. The runtime refuses a prompt over 32,000 characters with everything in it (`lib/dispatch.ts:557`).

### The cycle

The feeder takes the lock at step 1 and gives it back at the end. "Writes first" is what is on disk before the outside action of that step.

| # | Step | Reads | Writes first | A restart at this point |
|---|------|-------|--------------|-------------------------|
| 1 | Refuse inside a bot run or an AI session. Read the profile. Take the lock | Environment, parent processes, `profile.json`, `lock/` | Lock with pid and start time | Lock of a dead pid is stale and is taken over. A living owner gives `locked` |
| 2 | Beat | none | `heartbeat.json`, then again every 30 seconds and at each step | Nothing to repair |
| 3 | Check the host and the identity | Codex config, connector configs, drain install record, hub job files, clone identity, the clone's committed `stateRoot` and `needsYou.expiryDays` | none | Runs again |
| 4 | Finish publish jobs that have no result. Make the `pr-<number>` item of each published `open` job that lacks one | `jobs/`, items | none, the publisher writes its own intents | `publish` is safe to repeat, and an item that exists is left alone |
| 5 | Finish each `working` item, by the recovery table | Item, queue folders, run records | Per row of the recovery table | Same rows apply again |
| 6 | Judge each `waiting` item that has a question | Question state, `parkedDigest` | Expired, withdrawn or changed: `lastEnding`. Answered: item to `working` with the resume's request id and a day entry, then go to 15 | Judged again. An answer stored without a queued resume is sent to `answerItem` once more with the same text, which queues it |
| 7 | Write tracker states and comments that are still `pending` | Items | none, then `tracker: written` after the call | Setting a state twice is harmless. A comment is looked up by its marker first |
| 8 | Look at pull requests of items in `review` | GitHub | Merged: item `done`. Closed: item `failed` | Read again |
| 9 | Stop if anything holds the clone. Of the open question files only a decision counts, and a file with no `kind` is one. The runtime's failure notices and its switch-off question (`isFatigueQuestion`) do not count | Items, question files, queue folders, `jobs/` | none | Judged again |
| 10 | Check the caps and CI | Day file, open pull requests, checks on base | none | Judged again |
| 11 | Ask the rules in order for one proposal. At the pull request cap ask only fix and review | Trackers | none | Asked again |
| 12 | Read the chosen bot's `disabled` switch (`readSwitch`, `lib/switches.ts:86`) and stop with `bot-disabled` when it is set. Then claim: item `working`, attempt plus one, `claim` with bot id and work commit, `requestId` empty | Item | The item file | Row "no request yet" of the recovery table, same attempt |
| 13 | Read the ticket again, check the person, prepare the clone, check the approval | Tracker, remote, clone, old `job/current.json` | The kept ref before the reset, `git-baseline.json` after it, by the baseline function of phase 003 | Repeated from here, same attempt |
| 14 | Hand over: packet number, `job/current.json`, `requestId` in the item, day entry, then enqueue | Spec track at base, items | All four before `enqueueRequest` | The same key gives the same request id, so a second enqueue is a `duplicate` |
| 15 | Set the tracker to `working`, then drain this one request | Inbox | Item already names the request | Recovery table |
| 16 | Record the outcome | Drain line or run record | `runId` or `questionId`, and for a finished run `jobs/<run id>.json`, before the item leaves `working` | Row "done" of the recovery table |
| 17 | Publish | Job | none | Step 4 |
| 18 | End: after a published `open` job the `pr-<number>` item, then item state and `lastEnding` with `tracker: pending`, then tracker state and comment | Job result | The `pr-<number>` item if absent, then the item file | The recovery table finds the job result and repeats this step. Step 7 covers the comment |

A resume counts in the day file and is never held by `runsPerDay`, because it finishes work a person approved.

Step 6 checks `parkedDigest` right before the drain. A match drains the resume. No match settles the resume request and ends the item `failed` with `parked-changed`.

In step 17 the feeder keeps the lock and starts `factory.cjs publish <job-id>` as its own process. Phase 003 plans that `publish` joins the lock when its parent holds it. If the feeder dies there, the lock stays held until `publish` ends and the next cycle finds the result.

If a tracker write at step 15 fails, the run still goes on. The ending writes the state later.

### Recovery table for a `working` item

| What is found | Meaning | Action |
|---------------|---------|--------|
| No request yet | Killed between 12 and 14 | Ask the rule of `claim.botId` for the same proposal again, raise no count and go on at step 13 |
| Request id in the item, request in no folder, no run record | Killed before the enqueue landed | As the row above. If the enqueue says `duplicate`, call `forgetSeenMarker` (`lib/request-queue.ts:943`) and enqueue once more |
| Request in the inbox, no failed run record | Killed before the drain, or waiting out a provider outage | If it is not due (`notDueYet`, `:820`), hold with `request-pending`. For a first run prepare the clone again at the `baseCommit` in `job/current.json` and not at the current remote base, so the job file, the packet number, the baseline and the queued prompt still agree. For a resume check the digest. Then drain |
| Request in the inbox, newest run record failed for another reason than an outage | Killed before the settle | Settle, then end `failed` |
| Request claimed | The drain died | Call the drain. It puts the request back, reports `claim-child-running` or quarantines it as `claim-orphaned` (`lib/request-drain.ts:698-760`). The first two hold. The third goes to the last row |
| Request in `done` | The run finished or parked | Rebuild the outcome from the newest record with this request id. Go on at step 16 |
| Request in `quarantine` | Refused, failed or orphaned | A record that ended well or parked is treated as `done`. Anything else ends `failed` with the quarantine reason |

**The settle rule.** After a drain line `retry` for a run that started, the feeder claims the request and quarantines it with `claimRequest` and `quarantineRequest` (`lib/request-queue.ts:718`, `:890`) under the reason `factory-settled`. The attempt count then has one owner. A line `retry` with reason `claim-orphaned` never ran and is left to wait. A line `deferred` is left to wait too. The runtime ends a wait after six hours with `wait-bound`, which ends the item `failed`.

Any request in the inbox that no item names is quarantined as `factory-unknown-request` and shown by `status`. A late answer on an ended item would otherwise block the bot with `awaiting-resume-hold`.

### Hold and stop words

| Word | When | Exit of `cycle` |
|------|------|------|
| `question-open`, `resume-pending`, `request-pending` | The whole-clone hold of step 9 | 0 |
| `unpublished-work` | A publish job still has no result. The message prints the publisher's word | 1 |
| `questions-unreadable`, `item-unreadable` | A file that may own parked work does not read | 1 |
| `day-cap`, `pull-request-cap`, `nothing-to-do` | Nothing may or needs to start. `pull-request-cap` still allows a review or a fix | 0 |
| `tracker-unknown`, `pull-requests-unknown`, `ci-unknown` | A query failed, so the step is skipped and nothing is counted | 1 |
| `bot-disabled` | The runtime switched the bot off after repeated failures. The message prints the `bots enable` command with the state root set | 1 |
| `run-limit-too-high` | A profile bot's `budget.timeoutSeconds` is higher than `limits.runSeconds`. The message names the bot and both numbers | 4 |
| `clone-missing` | The profile's clone does not exist. The message points at the README | 4 |
| `setup-failed`, `setup-timeout`, `setup-dirty`, `fetch-failed`, `claim-stuck` | The host failed, not the ticket. The claim stays and no attempt is added | 1 |
| `no-ci`, `approval-needed`, `identity-mismatch`, `question-days-mismatch`, `tracker-token-is-author` | A person must change something | 4 |
| `codex-network-open`, `codex-web-search-live`, `connector-configured`, `drain-job-installed`, `clone-state-root-set`, `clone-job-installed` | The host check refuses | 4 |
| `locked`, `inside-bot-run`, `inside-ai-session`, `profile-invalid` | The cycle never began | 4 |

`question-days-mismatch` compares `limits.questionDays` with `needsYou.expiryDays` in the clone's `bots/config.json`. The runtime sets the expiry from its own value, so two numbers would let a question die early or live on after its item ended.

`clone-job-installed` reads each hub job file and compares its `--repo` with the clone by real path, with the exported `jobCheckout` (`lib/installer.ts:1120`). `checkInstallsFor` is not enough, because it also lists the jobs of the person's own checkout. `inside-ai-session` uses `detectFromAncestry` and `detectFromRuntimeEnv` of the deep-loop `executor-audit.ts` for each kind. The tests pass the ancestor list as an argument, because they may run under a coding CLI themselves.

### Endings

These are the ticket rows of the ending table in contract section 5, with the tracker state added.

| Ending | Item state | Tracker state | Reason word |
|--------|-----------|---------------|-------------|
| Run parked with a question | waiting | waiting, plan comment | `question` |
| `done` and job `published` | review | review, pull request link | `published` |
| `done` and job `nothing-to-publish` | failed | failed | `nothing-to-publish` |
| `no-change` | review | review, note for the person | `no-change` |
| `blocked`, `red-base` | waiting, no question, no hold | waiting | the word, with the bot's reason |
| `rejected` | failed | failed | `rejected` |
| `gave-up` | failed | failed | `gave-up` |
| `flaky`, or another word the bot may not use | failed | failed | `result-word-not-allowed` |
| Unknown word | failed | failed | `unknown-result-word` |
| No result line | failed | failed | `no-result-line` |
| Run failed, timed out, killed or refused | failed | failed | the runtime's reason |
| Question expired | failed | failed | `question-expired` |
| Question withdrawn | failed | failed | `question-withdrawn` with the cause. `bot-disabled` only holds, since it can be lifted |
| Parked files changed | failed | failed | `parked-changed` |
| Job `refused:<rule>`, `head-moved` or `not-approved` | failed | failed | the job result |
| Pull request merged | done | done | `merged` |
| Pull request closed unmerged | failed | failed | `pull-request-closed` |

A new attempt starts when a person puts the ticket back in the trigger state. It needs an item that is not working, has no open question, has no open pull request and whose last tracker write is `written`, or that has no ending yet. That last rule stops a loop when the tracker refuses the state.

### Trackers

| Call | ClickUp | GitHub issues |
|------|---------|---------------|
| `listTriggered` | `GET /v2/list/{id}/task` with `statuses[]`, `order_by=updated`, `include_markdown_description=true`, page by page until `last_page` or page 10. It asks for the state itself, so there is no cursor to get stuck. Past page 10 it works with what it has read | `GET /repos/{o}/{r}/issues` with `labels`, `state=open`, oldest first. Entries with `pull_request` are dropped |
| `startAllowed` | `creator.id` in `allowedAuthors`. An empty list allows nobody. ClickUp names no person for a status change | `GET .../collaborators/{user}/permission` gives `write` or `admin`, for the author and for the actor of the newest `labeled` event with the trigger label |
| `listComments` | First page of `GET /v2/task/{id}/comment`, newest first | The last page, found from the issue's comment count |
| `fromSelf` | Author id equals `GET /v2/user` of the token | `performed_via_github_app.id` equals `identity.appId` |
| `setState` | `PUT /v2/task/{id}` with the mapped status | Add the mapped label, then remove the other mapped labels |
| `postComment` | `comment_markdown` with `notify_all: false` | `POST .../issues/{n}/comments` with the `issues` token |

`postComment` ends its text with the line `Factory ref: <item id>/<question or run id>`. Before it posts it looks for an own comment with that line and stops when it finds one. It never edits a comment, so the open question on ClickUp comment updates does not matter.

`tracker-token-is-author` refuses a ClickUp token that belongs to an allowed author, because that person's own comments would be read as the factory's.

### Data Flow
Tracker to feeder to `items/` and `job/current.json`. Then request queue to run to run record. Then `jobs/` to publisher to pull request. The tracker gets state and comments from the feeder only. The pull request body with the ticket link is the publisher's.
<!-- /ANCHOR:architecture -->


---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup confirms the phase 003 exports, the probe results and the test baseline. Implementation builds adapters, clone preparation, host check, cycle, recovery and verbs in that order, each with its tests. Verification runs the whole suite, one full pass through the real publisher and the restraint checks.

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

The command is `npx vitest run tests/factory-` in `runtime/`. It must exit 0 with no skipped case.

- **Fakes.** ClickUp and GitHub are loopback servers. The git remote is a bare repository in a temp folder. The runtime admits only https transport, so the fetch takes a test-only flag as `gitPins` does (`lib/pull-request.ts:210`).
- **Two kinds of run.** Hold, cap and ending tests replace the runner through `runBot` of `drainQueue`. Restart and signal tests use the real runner with the stub `codex`, because they prove what is on disk.
- **Kill points.** The feeder takes a `checkpoint(name)` function that does nothing by default. A restart test passes one that throws at the named step, then starts a new cycle from the same folders. The two required ones are `after-enqueue` and `after-run`. One test kills a real child process, since a thrown error leaves the same pid alive.
- **Counting.** Each restart test asserts the stub run count, the number of jobs and the number of comments.
- **Clock.** Expiry and day changes use an injected clock.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

- Phase 003: profile and record parsers, state paths, lock, GitHub client with `read` and `issues` tokens, the scan for outgoing text and `factory.cjs publish`.
- `git` and Node, both already required by the runtime. No new package.
- Runtime internals that stay unexported: `getJson` (`lib/event-poll-clickup.ts:215`) and `callApi` (`lib/pull-request.ts:488`). The ClickUp adapter writes its own small request function with the same limits. The GitHub adapter uses the phase 003 client.
- The operator stores the ClickUp token with `bots secret set` while `SKILLED_BOTS_STATE_ROOT` names `F/bots-state`.
- `factory.cjs` runs from an installed Skilled tree and not from the factory clone, because a reset would swap code under a running process. The tree for skills resolves as in `bots.cjs`, through `resolveSkilledTree` (`lib/installer.ts:704`).
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

Trigger: a cycle starts a run it should not or resets a held clone. Stop `factory.cjs run`, then revert the commits of this phase. Nothing in `lib/` imports the new code, so the bots runtime is untouched. State under `F` stays on disk and can be read by hand. Tickets keep the last state the feeder wrote and a person moves them.
<!-- /ANCHOR:rollback -->

---


<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

This phase fixes no bug. It touches security, paths, environment and saved state, so the surfaces are listed.

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `lib/request-drain.ts`, `lib/request-queue.ts` | Queue and drain | unchanged, now also called from `runtime/factory/` | `git diff --stat` over `lib/` is empty |
| `lib/answer.ts`, `lib/approval.ts` | Answers and approvals | unchanged, new caller | Same command |
| `scripts/factory.cjs` | Verbs `check` and `publish` | update with five verbs | `factory-verbs.vitest.ts` |
| `tests/support/fake-github.ts` | Fake for app and pull request tests | update with new routes, old answers unchanged | `github-app.vitest.ts` and `pull-request.vitest.ts` still pass |
| `codex-stub.cjs` | Stub for runner tests | update with two directives | `npm test` keeps its count |

Invariants with hostile cases:
- **Hold.** No code path resets the clone while `holdReason` is not empty. When the feeder recovers an item, `holdReason` leaves out that item's own first-run request, or the reset before its drain would refuse itself. A resume is never reset. Cases: open question, unreadable question file, claimed request, job without a result.
- **Paths.** An item id is a safe path segment. Cases: a ClickUp id with `..`, a slash or an empty string.
- **Kept work.** No reset runs on a dirty clone before the ref exists or `work-not-kept` is in the history. Cases: a refused publish, a `gave-up` run, no old job file, a taken ref name, a tree that equals a published one and a path with a git filter.
- **Digest.** It covers path, kind of change, file mode and content, reads a link's target and never follows it. Cases: same size with other content, a file replaced by a link, a new untracked file.
- **Tracker text.** No tracker value reaches a shell or an argument list.
<!-- /ANCHOR:affected-surfaces -->


<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | Phase 003 closed, phase 002 go | Implementation |
| Implementation | Setup | Verification |
| Verification | Implementation | Phase 005 |
<!-- /ANCHOR:phase-deps -->

---
