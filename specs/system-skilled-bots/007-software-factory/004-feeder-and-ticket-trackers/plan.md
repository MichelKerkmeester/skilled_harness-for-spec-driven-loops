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
This phase adds eight modules under `runtime/factory/`, a few functions to two modules of phase 003 and six verbs to `scripts/factory.cjs`. The feeder runs one ordered cycle that first finishes old work and only then starts new work. The proof is a set of tests that kill the cycle at each step and count runs, jobs and comments after the restart.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] Phase 002 recorded a go
- [ ] Phase 003 recorded the result of its paid runs on the locked starts, the row `lock-config` among them
- [ ] `ls .skilled/skills/system-skilled-bots/runtime/factory/publisher.ts` prints the path
- [ ] `npm test` in `runtime/` passes before the first edit and its counts are written down

### Definition of Done
- [ ] Every row of `acceptance-criteria.md` is `Met`
- [ ] `npm run typecheck` and `npm test` in `runtime/` exit 0, with no fewer passing tests than at the start
- [ ] `git diff --stat <start commit> -- .skilled/skills/system-skilled-bots/runtime/lib .skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs` prints nothing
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
- **`github-client.ts`** of phase 003 gets new methods only: list issues, read one issue, its events and its comments, add and remove a label, read a person's permission, list the open pull requests and read the check runs and statuses of a commit. `send` learns `DELETE` for the label. `PullRequest` gets `merged`, read from `merged_at`. `withReadToken` shares the code of `withPushToken` and puts the `read` token in the run token file for the length of a fetch.
- **`outgoing-text.ts`** of phase 003 gets `buildTicketComment`. It quotes and scans as `buildComment` does and ends with the line of `postComment` below.
- **`clone-prep.ts`**: `prepareClone` and `parkedDigest`. `prepareClone` refuses `clone-missing`. It refuses `run-outside-feeder` while a run is live, because step 5 can prepare a clone before step 9. Before a reset it saves a dirty clone as contract section 3 says, with `commit-build.ts` of phase 003. The reset also removes every ignored path, and `commands.setup` builds them again. The two parts below, on the clone state and on ignored folders, say how.
- **`host-check.ts`**: `checkHost`, read-only. It builds the start command of each profile bot and judges that, because no config file shows the connectors of a Claude account.
- **`feeder.ts`**: `runCycle` and `holdReason`.
- **`person-verbs.ts`**: `runLoop`, `approveBot`, `answerQuestion`, `readStatus` and `openApp`. It imports `feeder.ts` and never the other way round.
- **`rules/ticket.ts`**: `propose` and `onResult`, in the shapes of contract section 2, which this phase builds. A `start` proposal carries `item` with kind, source, title and url, because `parseWorkItem` refuses a new item without them. The rule lists tickets through `trackers` of the context. Phase 005 adds the other rules to the list the feeder walks.

`feeder.ts` takes its clock, the base addresses of ClickUp and GitHub, the fetch address of git, one `PublishVault` (`publisher.ts`), its bot runner and its publish call as arguments with real defaults. The tests replace them.

### The verb `ui`

`factory.cjs ui --repo <checkout>` is one short form of a command that works today:

```text
SKILLED_BOTS_STATE_ROOT="<F>/bots-state" node <skilled>/.skilled/bin/bots.cjs ui --repo "<clone>" --skilled-tree <skilled>
```

`openApp` reads the profile, takes the clone from it and resolves the runtime tree of contract section 3. It looks for each target and refuses the first one that is absent: `runtime-tree-missing`, `clone-missing` or `bots-state-missing`, each with the path and exit 4. It also refuses `clone-state-root-set` when `bots/config.json` in the clone's working files sets a `stateRoot` or cannot be read, and `clone-job-installed` when a hub job runs on the clone. In both cases the `bots` commands behind the app drop the pinned root (`jobEnv`, `lib/installer.ts:1243`), so the app would show other bots and store an answer in the wrong place. Then it starts `bots.cjs ui` of the runtime tree with the terminal handed over and `SKILLED_BOTS_IDENTITY` removed, and exits with that command's status. A screen that was never built is the app's own message, `ui-not-built`.

It takes no lock and starts no bot, so it works while the feeder runs. It refuses `inside-bot-run` as every verb but `check` and `status` does. The app itself does not change.

### What the runtime does today

I read these on 2026-12-22 at `2612e2b345f`. All named functions are exported.

| Question | Finding | What the feeder does |
|----------|---------|----------------------|
| How is a definition approved? | `approveDefinition` (`lib/approval.ts:201`) stores hashes of `BOT.md`, `bots/config.json`, the bot's `AGENTS.md` and each referenced skill under the state root. `checkApproval` (`:328`) refuses a queued run as `definition-unapproved` or `definition-drifted`. `driftedFiles` (`:315`) names the changes. `by` allows only `install`, `enable` and `manual-run` | `approve` calls `approveDefinition` with `by: 'enable'`, as `enableSchedule` does (`lib/installer.ts:1845`). No change in `lib/` |
| What does a new approval do to an open question? | `withdrawnCause` (`lib/needs-you.ts:652`) withdraws it with `approval-changed` when the approved bytes differ | `approve` prints the question it would withdraw before it asks |
| Does the drain follow a pinned state root? | Yes. `drainQueue` (`lib/request-drain.ts:667`) resolves everything from `resolveEnv`, else `env`, and `userStateRoot` (`lib/state-root.ts:121`) lets the pinned variable win | Passes one `env` with `SKILLED_BOTS_STATE_ROOT` set to `F/bots-state` and `SKILLED_BOTS_READ_DIR` set to `F/job` |
| Can a stray variable point it at another repository? | Yes. `resolveIdentity` (`lib/identity.ts:58`) takes `SKILLED_BOTS_IDENTITY` before the checkout | Removes that variable and compares the resolved identity with the profile, else `identity-mismatch` |
| Can the drain run in one long-lived process? | Yes, with three limits below. It reads definition, approval and queue again on each call and changes no working folder. The run is awaited and does not block timers, and the runner's own lease beat relies on that (`lib/runner.ts:2301`) | One process per `run`, one drain at a time, `lanes: 1` and `requestIds` with the one request |
| Limit 1, stop signals | A run catches SIGTERM and SIGHUP, ends its child, records `runner-killed` and marks the whole process as stopping for good (`lib/runner.ts:1755`, `lib/process-stop.ts`). A listener the caller adds for the same signal turns this off (`lib/runner.ts:1666`). SIGINT is not caught, so Ctrl-C leaves the child running | Adds no SIGTERM or SIGHUP listener. Turns SIGINT into SIGTERM |
| Limit 2, a stuck claim | A claim counts as orphaned only when its owner process is gone (`lib/request-queue.ts:750`). If a drain fails after the claim, the same living process can never recover it | Ends the process with `claim-stuck`. The next start has a new pid and recovers it |
| Limit 3, a repeated failure | The drain puts most failed runs back in the inbox for up to three tries (`lib/request-queue.ts:49`). The second try would start on the first try's edits | Settles the request itself. See the settle rule |
| Does `answerItem` follow the pinned root in one process? | Yes (`lib/answer.ts:385`). It takes an item lock, refuses `item-expired` and `item-withdrawn`, stores the answer and queues the resume. It runs nothing and needs no feeder lock | `answer` calls it with `surface: 'terminal'`. The cycle drains later |
| Does the word matter? | `reject` alone is stored with scope `deny`. `reject: too big` is stored as `once` (`lib/approval-ladder.ts:62`, `:112`) | `answer` checks the first word against the options. The publisher checks the first word too, as contract section 7 says |
| Can a finished run be read back? | Yes. The record holds `request.requestId` (`lib/run-record.ts:164`) and `readRunAnswer` (`lib/runner.ts:1288`) gives the answer again, as long as the run folder exists | Rebuilds the outcome after a crash |
| Where does the run folder lie? | Under `skilledTree` (`runFolderPath`, `lib/state-root.ts:1779`), which `drainQueue` takes as input | Passes the runtime tree of contract section 3. So `stdout.log` lies outside the clone and needs no copy |
| Can the start command be built without a run? | Yes. `validatePosture` (`lib/posture.ts:116`) gives the executor of a definition and `lineageCommandBuilder` (`lib/dispatch.ts:1077`) builds the command. It throws when the CLI is not on `PATH` | `checkHost` builds it with the builder and the input the run gets, and starts nothing |
| Who sweeps push tokens? | The runner does at the start of a run (`lib/runner.ts:1810`), but `sweepRunTokens` (`lib/github-app.ts:410`) ignores a file it cannot remove and keeps one that a living process holds | Sweeps itself before each drain, then reads the folder `git-tokens` (`RUN_TOKEN_FOLDER`, `:132`) and stops while a file is left |

### State the feeder writes

- **Commands**: `job/current.json` leaves out each command that is `null` in the profile, because `parseBotJob` refuses `null`.
- **Item**: contract section 5, `lastEnding` included. The feeder also makes the `pr-<number>` item of that section.
- **Day file**: `{version, date, starts: [{itemId, requestId, at}]}`, by UTC date. One entry per request id, so waiting out an outage counts once.
- **Publish job id**: the run id. The same finished run can then never make two jobs.
- **Request text**: it has the labels `Title:`, `Description:`, `Comments by allowed people:` and, when the attempt before this one ended without a publish, `Last attempt: <word>: <reason>` from `lastEnding`. It stands inside the untrusted block. Only the ticket rule adds the last label.
- **Clipping**: title 300 characters, body 8,000, the five newest allowed comments at 600 each, the reason of the last attempt 400. Each number includes the line that says how much was left out. The runtime refuses a prompt over 32,000 characters with everything in it (`lib/dispatch.ts:557`).

### The cycle

The feeder takes the lock at step 1 and gives it back at the end. "Writes first" is what is on disk before the outside action of that step.

| # | Step | Reads | Writes first | A restart at this point |
|---|------|-------|--------------|-------------------------|
| 1 | Refuse inside a bot run or an AI session. Read the profile. Take the lock | Environment, parent processes, `profile.json`, `lock/` | Lock with pid and start time | Lock of a dead pid is stale and is taken over. A living owner gives `locked` |
| 2 | Beat | none | `heartbeat.json`, then again every 30 seconds and at each step | Nothing to repair |
| 3 | Check the host and the identity | Vault rows, bot definitions at the clone's HEAD commit, built start commands, the clone's Codex config, real path of the runtime tree, drain install record, hub job files, clone identity, the clone's committed `stateRoot` and `needsYou.expiryDays` | The folder `F/job` if it is absent, because the built Claude command names it | Runs again |
| 4 | Finish publish jobs that have no result. Make the `pr-<number>` item of each published `open` job that lacks one | `jobs/`, items | none, the publisher writes its own intents | `publish` is safe to repeat, and an item that exists is left alone |
| 5 | Finish each `working` item, by the recovery table | Item, queue folders, run records | Per row of the recovery table | Same rows apply again |
| 6 | Judge each `waiting` item that has a question | Question state, `parkedDigest` | Expired, withdrawn or changed: `lastEnding`. Answered, and the `disabled` or `paused` switch of `claim.botId` is set: the item stays `waiting`, holds the clone and the cycle stops with `bot-disabled` or `bot-paused`. Answered otherwise: item to `working` with the resume's request id and a day entry, then go to 15 | Judged again. An answer stored without a queued resume is sent to `answerItem` once more with the same text, which queues it |
| 7 | Write tracker states and comments that are still `pending` | Items | none, then `tracker: written` after the call | Setting a state twice is harmless. A comment is looked up by its marker first |
| 8 | Look at pull requests of items in `review` | GitHub | Merged: item `done`. Closed: item `failed` | Read again |
| 9 | Stop with `run-outside-feeder` while `liveRunFiles` (`lib/run-control.ts:94`) names any live run in `F/bots-state`. Stop if anything holds the clone. Of the open question files only a decision counts, and a file with no `kind` is one. The runtime's failure notices and its switch-off question (`isFatigueQuestion`) do not count | Items, question files, queue folders, `jobs/` | none | Judged again |
| 10 | Check the caps and CI | Day file, open pull requests, checks on base | none | Judged again |
| 11 | Ask the rules in order for one proposal. At the pull request cap ask only fix and review. Read the `disabled` and `paused` switches of a proposed bot (`readSwitch`, `lib/switches.ts:86`). When one is set, the proposal becomes a skip with `bot-disabled` or `bot-paused` and the next one is looked at. When nothing else starts, the cycle ends with that word | Trackers, switches | none | Asked again |
| 12 | Claim: item `working`, attempt plus one, `claim` with bot id and work commit, `requestId` empty | Item | The item file | Row "no request yet" of the recovery table, same attempt |
| 13 | Read the ticket again, check the person, prepare the clone, check the host again, check the approval | Tracker, remote, clone, `git-baseline.json`, old `job/current.json` | The kept ref before the reset, `git-baseline.json` after it, by the baseline function of phase 003 | Repeated from here, same attempt |
| 14 | Hand over: packet number, `job/current.json`, `requestId` in the item, day entry, then enqueue | Spec track at base, items | All four before `enqueueRequest` | The same key gives the same request id, so a second enqueue is a `duplicate` |
| 15 | Sweep the push tokens and stop with `push-token-left` while a file is left. Set the tracker to `working`, then drain this one request | Token folder, inbox | Item already names the request | Recovery table |
| 16 | Record the outcome | Drain line or run record | `runId` or `questionId`, and for a finished run `jobs/<run id>.json`, before the item leaves `working` | Row "done" of the recovery table |
| 17 | Publish | Job | none | Step 4 |
| 18 | End: after a published `open` job the `pr-<number>` item, then item state and `lastEnding` with `tracker: pending`, then tracker state and comment | Job result | The `pr-<number>` item if absent, then the item file | The recovery table finds the job result and repeats this step. Step 7 covers the comment |

A resume counts in the day file and is never held by `runsPerDay`, because it finishes work a person approved.

Step 13 checks the host again because the reset can bring another definition or Codex config. Step 3 reads the definitions at the HEAD commit and not from the working files. Otherwise a definition that a failed run changed would stop each cycle before the reset that restores it. When step 3 refuses such a definition or config and nothing holds the clone, the feeder fetches the newest base, resets the clone to it once and checks again, so a repair on the base branch reaches a clone that stands on the old commit.

Step 6 checks `parkedDigest` right before the drain. A match drains the resume. No match settles the resume request and ends the item `failed` with `parked-changed`.

In step 17 the feeder keeps the lock and starts `factory.cjs publish <job-id>` as its own process. Phase 003 plans that `publish` joins the lock when its parent holds it. If the feeder dies there, the lock stays held until `publish` ends and the next cycle finds the result.

After `publish` ends the feeder reads the job file and never judges by the exit code. Exit 4 stands for a decided job and also for `locked` or a profile refusal that leaves the job open. It reads the item file again before it writes it, because `publish` writes `branch`, `headCommit` and `pullRequest` there. Step 4 does the same.

A `done` run takes two calls of `onResult`. In step 16 the answer gives an `Ending` with the publish job and the state `working`. In step 18 the job result gives the ending of the item.

If a tracker write at step 15 fails, the run still goes on. The ending writes the state later.

### Recovery table for a `working` item

| What is found | Meaning | Action |
|---------------|---------|--------|
| No request yet | Killed between 12 and 14 | Ask the rule of `claim.botId` for the same proposal again, raise no count and go on at step 13 |
| Request id in the item, request in no folder, no run record | Killed before the enqueue landed | As the row above. If the enqueue says `duplicate`, call `forgetSeenMarker` (`lib/request-queue.ts:943`) and enqueue once more |
| Request in the inbox, no failed run record or the newest one failed as `executor-unavailable` | Killed before the drain, or waiting for a provider or for a CLI that is not on `PATH` | If it is not due (`notDueYet`, `:820`), hold with `request-pending`. For a first run prepare the clone again at the `baseCommit` in `job/current.json` and not at the current remote base, so the job file, the packet number, the baseline and the queued prompt still agree. For a resume check the digest. Then drain |
| Request in the inbox, newest run record failed for another reason than an outage or `executor-unavailable` | Killed before the settle | Settle, then end `failed` |
| Request claimed | The drain died | Call the drain. It puts the request back as `claim-orphaned` or `claim-recovered`, reports `claim-child-running` or quarantines it as `claim-orphaned` (`lib/request-drain.ts:698-760`). `claim-recovered` is settled and ends `failed`. The other put back and `claim-child-running` hold. The quarantine goes to the last row |
| Request in `done` | The run finished or parked | Rebuild the outcome from the newest record with this request id. Go on at step 16 |
| Request in `quarantine` with `wait-bound` and a detail that starts with `provider-unavailable` | The provider was out for more than six hours | Keep the claim and queue the same request again, with a new `enqueuedAt`. For a first run call `forgetSeenMarker` and `enqueueRequest`. The row "Request in the inbox" then prepares the clone again. For a resume call `answerItem` with the same answer (`lib/answer.ts:675`) |
| Request in `quarantine` for any other reason | Refused, failed or orphaned | A record that ended well or parked is treated as `done`. Anything else ends `failed` with the quarantine reason |

A copy in the inbox, claimed or done folder counts before the one in quarantine. The quarantined file stays beside the new copy, so without this order the `wait-bound` row would fire again in each cycle.

Every drain of this table goes through the sweep of step 15 first. It also reads both switches first. While one is set, item and request stay as they are and the cycle stops with `bot-disabled` or `bot-paused`, because the drain would quarantine the request of a paused bot.

**The settle rule.** After a drain line `retry` for a run that started, the feeder claims the request and quarantines it with `claimRequest` and `quarantineRequest` (`lib/request-queue.ts:718`, `:890`) under the reason `factory-settled`. The attempt count then has one owner. A line `retry` with reason `claim-recovered` comes from a definition with `recovery: true`. That run had started, so it is settled too. A line `retry` with reason `claim-orphaned` never ran and is left to wait. A line `deferred` is left to wait too. The runtime ends a wait after six hours with `wait-bound`. After a provider outage the item stays `working` and the next cycle queues the request again by the recovery table. After any other cause the item ends `failed`.

**A drain that refuses as a whole.** `drainQueue` can answer `drain-stopped` or `host-not-active` with no line. The cycle prints that word and exits 1. Claim and request stay as they are and the next cycle drains again. When the request is still claimed, the word is `claim-stuck`.

Any request in the inbox that no item names is quarantined as `factory-unknown-request` and shown by `status`. A late answer on an ended item would otherwise block the bot with `awaiting-resume-hold`.

### Hold and stop words

| Word | When | Exit of `cycle` |
|------|------|------|
| `question-open`, `resume-pending`, `request-pending` | The whole-clone hold of step 9 | 0 |
| `run-outside-feeder` | A run that a person started in the terminal app or by hand is live. `prepareClone` refuses with the same word, and then the claim stays and no attempt is added | 0 |
| `clone-held` | `prepareClone` refuses while anything holds the clone, the same hold step 9 stops for. The claim stays and no attempt is added | 4 |
| `unpublished-work` | A publish job still has no result. The message prints the publisher's word | 1 |
| `questions-unreadable`, `item-unreadable` | A file that may own parked work does not read. `item-unreadable` stands for `unreadable` of `readFactoryJson` and for `item-invalid` of `parseWorkItem` | 1 |
| `day-unreadable`, `bot-job-invalid` | The day file of the caps or the old job file of a working item does not read or does not parse, so the cycle stops rather than count or resume from a wrong file | 1 |
| `day-cap`, `pull-request-cap`, `nothing-to-do` | Nothing may or needs to start. `pull-request-cap` still allows a review or a fix | 0 |
| `tracker-unknown`, `pull-requests-unknown`, `ci-unknown` | A query failed, so the step is skipped and nothing is counted | 1 |
| `bot-disabled`, `bot-paused` | The bot is switched off or paused and nothing else could start. The runtime switches a bot off after repeated failures, and its spend window can pause it. A person can do both. The message prints the command that lifts it, with the state root set | 1 |
| `run-limit-too-high` | A profile bot's `budget.timeoutSeconds` is higher than `limits.runSeconds`. The message names the bot and both numbers | 4 |
| `clone-missing` | The profile's clone does not exist. The message points at the README. `ui` uses the word too, and refuses `bots-state-missing` and `runtime-tree-missing` for its two other targets | 4 |
| `setup-failed`, `setup-timeout`, `setup-dirty`, `fetch-failed`, `reset-failed`, `baseline-failed`, `baseline-missing`, `config-unreadable`, `drain-stopped`, `host-not-active`, `claim-stuck` | The host failed, not the ticket. The claim stays and no attempt is added | 1 |
| `no-ci`, `approval-needed`, `identity-mismatch`, `question-days-mismatch`, `tracker-token-is-author` | A person must change something | 4 |
| `git-pointer`, `git-config` | The clone's git folder or git config is not the one of the baseline. The clone stays as it is until a person has looked | 4 |
| `field-invalid` | The `scope` of a GitHub tracker is not the profile's repository. The detail is `trackers[n].scope` | 4 |
| `secret-in-file`, `codex-network-open`, `codex-web-search-live`, `connector-configured`, `launch-unlocked`, `runtime-tree-writable`, `drain-job-installed`, `clone-state-root-set`, `clone-job-installed` | The host check refuses | 4 |
| `push-token-left` | A token file of a push or a fetch is still there after the sweep. The claim stays and no attempt is added | 4 |
| `skilled-link-changed` | An untracked `.skilled` link of the clone does not lead to the runtime tree | 4 |
| `locked`, `inside-bot-run`, `inside-ai-session` and each refusal of the profile read (`repository-unknown`, `state-path-unsafe`, `profile-missing`, `profile-unreadable`, `profile-mode-unsafe`, `unknown-key`, `field-missing`, `field-invalid`, `repository-mismatch`, `secret-in-file`) | The cycle never began | 4 |

`factory.cjs` gives exit 4 for each word outside its set `FAILURES`. So the words with exit 1 go into that set and `status` goes into `READ_VERBS`. A word with exit 0 comes back as a good result and not as a refusal.

`question-days-mismatch` compares `limits.questionDays` with `needsYou.expiryDays` in the clone's `bots/config.json`. The runtime sets the expiry from its own value, so two numbers would let a question die early or live on after its item ended.

**Start checks.** The first six words of the host check, and `push-token-left`, are those of contract section 6. `checkHost` judges a start by the built command and not by the operator's config files:

- `secret-in-file`: the check of phase 003 over the backends that `listSecrets` (`lib/secrets.ts:938`) gives.
- `codex-network-open`: the built Codex command or the clone's `.codex/config.toml` turns the network on or asks for full access.
- `codex-web-search-live`: the built Codex command does not carry `web_search="disabled"`. A missing value counts as live.
- `connector-configured`: a Claude command without `--strict-mcp-config`, a Codex command without `--ignore-user-config` or a server in the clone's `.codex/config.toml`. The last part is built only when the row `lock-config` in `../003-repo-profile-and-publisher/scratch/locked-launch.md` says `reached` or `no-verdict`. With `not-reached` it is left out, because a locked bot does not reach such a server and the refusal would keep this repository out for nothing. The two parts about the command stay in both cases.
- `launch-unlocked`: any other part of contract section 9 is missing, `--add-dir` with `F/job` among them, the bot's CLI and sandbox have no locked start there, its definition sets a key that contract section 6 names, `locked_start: false` among them, the committed `bots/config.json` of the clone sets a `sandbox.provider` other than `off`, or the command cannot be built. Such a provider sends the run through `lib/sandbox.ts`, which builds another command without the job folder. The definition is judged before the command, so a bot that opted out gets this word and not the word of a flag that its command then lacks.
- `runtime-tree-writable`: the real path of the runtime tree lies in the clone, in `F/trees/`, in `/tmp` or in `TMPDIR`.

This shows that the lock is in the command. That the lock works in a live run is for the paid runs of phase 003 to prove.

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
| Job `refused:pull-request-closed` | as merged or closed below, after a read of the pull request | the same | `merged` or `pull-request-closed` |
| Job with another `refused:<rule>`, `head-moved` or `not-approved` | failed | failed | the job result |
| Pull request merged | done | done | `merged` |
| Pull request closed unmerged | failed | failed | `pull-request-closed` |

A new attempt starts when a person puts the ticket back in the trigger state. It needs an item that is not working, has no open question, has no open pull request and whose last tracker write is `written`, or that has no ending yet. That last rule stops a loop when the tracker refuses the state.

### Trackers

| Call | ClickUp | GitHub issues |
|------|---------|---------------|
| `listTriggered` | `GET /v2/list/{id}/task` with `statuses[]`, `order_by=updated`, `include_markdown_description=true`, page by page until `last_page` or page 10. It asks for the state itself, so there is no cursor to get stuck. Past page 10 it works with what it has read | `GET /repos/{o}/{r}/issues` with `labels`, `state=open`, oldest first. Entries with `pull_request` are dropped |
| `startAllowed` | `creator.id`, a number, is compared as text with `allowedAuthors`. An empty list allows nobody. ClickUp names no person for a status change | `GET .../collaborators/{user}/permission` gives `write` or `admin`, for the author and for the actor of the newest `labeled` event with the trigger label. Names are compared without case |
| `listComments` | First page of `GET /v2/task/{id}/comment`, newest first | The last page, found from the issue's comment count |
| `fromSelf` | Author id equals `GET /v2/user` of the token | The App test of `findOwnComment`: `performed_via_github_app` has the id or the client id of `identity.appId`, compared as text |
| `setState` | `PUT /v2/task/{id}` with the mapped status | Add the mapped label, then remove the other mapped labels |
| `postComment` | `comment_markdown` with `notify_all: false` | `POST .../issues/{n}/comments` with the `issues` token |

`postComment` ends its text with the line `Factory ref: <item id>/<question or run id>`. An ending of a `pr-` item without a run puts the head commit there. Before it posts it looks for an own comment with that line and stops when it finds one. It never edits a comment, so the open question on ClickUp comment updates does not matter. `buildTicketComment` makes the whole text, so every plan and ending comment is quoted and scanned in one place.

The GitHub client is bound to the profile's repository and `parseProfile` does not compare the two. So a GitHub tracker with another `scope`, compared without case, is refused as `field-invalid` with `trackers[n].scope` before the first call.

`tracker-token-is-author` refuses a ClickUp token that belongs to an allowed author, because that person's own comments would be read as the factory's.

### Clone state and kept work
A git config key that a bot added would count as clean once `takeGitBaseline` records it, and git runs a filter program that the config names. So when `git-baseline.json` exists, `prepareClone` calls `checkCloneState` with the current HEAD before the first git command that can run a filter. `git-pointer` and `git-config` refuse with exit 4 and leave the clone untouched.

A bot that commits leaves a clean status. So the clone counts as dirty when its tree differs from the `baseCommit` of the old `job/current.json`, or from HEAD without one. That commit is also the parent of the kept commit.

The fetch runs inside `withReadToken`, so the token file is gone before `commands.setup` starts.

### Ignored folders
After the reset `prepareClone` runs `git clean -ffdx` and then `commands.setup`. When `.skilled` is an untracked link it adds `-e /.skilled`, so the link stays, and compares its real path with the runtime tree. It never adds that exclusion for a real `.skilled` folder, because git would then keep the ignored folders inside it. Kept work holds no ignored path. Any other link that `/doctor:symlink` made in the clone, such as `.mcp.json`, is removed. The factory bots name only paths under `.skilled`, so none is made again.

`parkedDigest` leaves ignored paths out, because test runs change them. A resume has no reset, so it can meet an ignored folder that changed while the question was open. That reaches only the sandboxed run: no host program runs from the clone, no commit holds an ignored path and the next reset removes it.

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
- **Verbs and fakes.** `factory.cjs` has no switch for a fake tracker, another vault, a local remote or a list of ancestors, and under a coding CLI `cycle` and `run` always refuse. So `tests/support/factory-feeder-driver.cjs`, in the form of `factory-publish-driver.cjs`, starts the feeder in its own process with them. A case that needs no fake starts `factory.cjs` itself.
- **Counting.** Each restart test asserts the stub run count, the number of jobs and the number of comments.
- **Clock.** Expiry and day changes use an injected clock.
- **Vault.** The store reaches no keychain under a test runner unless the caller names a scratch one (`hostKeychainProgram`, `lib/secrets.ts:262`). So the tests pass one `PublishVault` with their own `list`, `read` and `known`, as the publisher tests do.
- **Temp folders.** `checkHost` takes the list of temp folders as an argument, because the runtime tree of the test world lies in one.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

- Phase 003: profile and record parsers, state paths, lock, GitHub client with `read` and `issues` tokens, the scan for outgoing text and `factory.cjs publish`.
- `git` and Node, both already required by the runtime. No new package.
- Runtime internals that stay unexported: `getJson` (`lib/event-poll-clickup.ts:215`) and `callApi` (`lib/pull-request.ts:488`). The ClickUp adapter writes its own small request function with the same limits. The GitHub adapter uses the phase 003 client with the methods this phase adds, because its `call` and `list` stay private.
- Phase 003: the locked starts in the shared launcher, with the way the job folder reaches `--add-dir`. The feeder and `checkHost` both set `SKILLED_BOTS_READ_DIR` to `F/job`.
- The operator stores the ClickUp token with `bots secret set <name> --store keychain` while `SKILLED_BOTS_STATE_ROOT` names `F/bots-state`.
- `factory.cjs`, the bots runtime and the launcher run from an installed Skilled tree and not from the factory clone, because a bot can write the clone and a reset would swap code under a running process. The tree for skills resolves as in `bots.cjs`, through `resolveSkilledTree` (`lib/installer.ts:704`).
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
| `fanout-run.cjs` | Locked starts of phase 003 | unchanged, its commands are read by `checkHost` | `git diff --stat` over the file is empty |
| `.skilled/bin/bots.cjs` `ui`, `runtime/bots-tui/` | The terminal app | unchanged, new caller | `git diff --stat` over both is empty |
| `scripts/factory.cjs` | Verbs `check` and `publish` | update with six verbs | `factory-verbs.vitest.ts` |
| `runtime/factory/github-client.ts`, `runtime/factory/outgoing-text.ts` | GitHub calls and texts of the publisher | update with new functions and the field `merged`, old results unchanged | `factory-publisher.vitest.ts` keeps its count |
| `tests/support/fake-github.ts` | Fake for app and pull request tests | update with new routes, old answers unchanged | `github-app.vitest.ts` and `pull-request.vitest.ts` still pass |
| `codex-stub.cjs` | Stub for runner tests | update with two directives | `npm test` keeps its count |

Invariants with hostile cases:
- **Hold.** No code path resets the clone while `holdReason` is not empty. When the feeder recovers an item, `holdReason` leaves out that item's own first-run request, or the reset before its drain would refuse itself. A resume is never reset. Cases: open question, unreadable question file, claimed request, job without a result. A live run that the feeder did not start blocks the reset too. Case: a live run file while step 5 wants to prepare the clone.
- **Paths.** An item id is a safe path segment, skipped as `item-id-unsafe`, which `status` shows. Cases: a ClickUp id with `..`, a slash or an empty string.
- **Kept work.** No reset runs on a dirty clone before the ref exists or `work-not-kept` is in the history. Cases: a refused publish, a `gave-up` run, a commit the bot made, no old job file, a taken ref name, a tree that equals a published one and a path with a git filter.
- **Clone state.** When a baseline exists, no git command that can run a filter starts before `checkCloneState` passed. Cases: an added config key, a redirected git pointer, a first prepare without a baseline.
- **Digest.** It covers path, kind of change, file mode and content, reads a link's target and never follows it. It leaves ignored paths out. Cases: same size with other content, a file replaced by a link, a new untracked file, a changed ignored file that keeps the digest.
- **Ignored folders.** No ignored path from before a reset is there when `commands.setup` starts. Cases: changed code in an ignored folder at the root, one inside a tracked `.skilled`, a nested repository, a `.skilled` link that stays and one that leads elsewhere.
- **Push tokens.** No drain starts while a token file is left. Cases: the file of a dead process, a file that cannot be removed, a resume, a fetch that fails.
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
