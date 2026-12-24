---
title: "Shared Contract: Software factory loop bots"
description: "The names, folders, record shapes and program verbs that phases 002 to 009 share, so each phase plan builds against the same interface."
trigger_phrases:
  - "software factory shared contract"
  - "factory feeder publisher contract"
  - "factory profile fields"
importance_tier: "important"
contextType: "planning"
---
# Shared Contract: Software factory loop bots

This file fixes what more than one build phase touches. A phase plan quotes it and never redefines it. A phase that finds a rule here wrong changes this file first and names every other phase the change reaches.

The reasons sit in `001-research-software-factory-loop-bots/research/research.md`, called the research below. Section 11 lists where this contract departs from it. `lib/` means `.skilled/skills/system-skilled-bots/runtime/lib/`.

---

## 1. PROGRAM AND CODE

| Thing | Fixed as |
|-------|----------|
| Code folder | `.skilled/skills/system-skilled-bots/runtime/factory/`, TypeScript, one concern per file. It may import `runtime/lib/`. Nothing in `runtime/lib/` imports it |
| Entry program | `.skilled/skills/system-skilled-bots/scripts/factory.cjs`. It parses arguments, loads the TypeScript the way `.skilled/bin/bots.cjs` does and holds no logic |
| Tests | `runtime/tests/factory-*.vitest.ts`, with fakes and the process drivers `factory-publish-driver.cjs` (003) and `factory-feeder-driver.cjs` (004) in `runtime/tests/support/` |
| Type check | Phase 003 adds `factory/**/*.ts` to `include` in `runtime/tsconfig.json` |
| Shared launcher | `.skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs`. Phase 003 builds the locked starts of section 9 there, in `lib/dispatch.ts` and in `lib/sandbox.ts` as its first work, with the tests that pin the commands. No other phase loosens them |
| CI | No workflow change. The path filters already cover `.skilled/skills/system-skilled-bots/**` and `.skilled/skills/system-deep-loop/**` |

It is not a `bots` verb. The hub has four modes, no factory verb fits one of them and a verb costs edits in the help text, the verb table and the command asset test.

**Verbs**, each with `--repo <checkout>` and `--json`. Any checkout of the repository will do, because the profile says where the clone is:

| Verb | Phase | Does |
|------|-------|------|
| `check` | 003 | Reads the profile and prints its values, or refuses by field name |
| `publish <job-id>` | 003 | Runs one publish job to its end. Safe to repeat after a kill |
| `approve <bot>` | 004 | Shows the definition and its changed files, then records the approval in the factory's bots state root. A person runs it. Phase 007 adds `approve --profile` for the settings file |
| `cycle` | 004 | Runs one feeder cycle and exits |
| `run` | 004 | Repeats `cycle` on the profile's interval until stopped |
| `answer <item> <text>` | 004 | Answers a parked question in the factory's bots state root |
| `status` | 004 | Prints the heartbeat, the hold and every open work item |
| `ui` | 004 | Opens the existing terminal app on the factory's bots state root, its clone and the runtime tree. It starts no bot, and the app does not change for it |

Exit codes follow `lib/run-context.ts`: 0 ok, 1 failure, 2 usage, 4 refused. Every verb except `check` and `status` refuses with `inside-bot-run` when `SKILLED_BOT_RUN_ID` is set or `AI_SESSION_CHILD` is `1`. No phase uses another word for it. That bars the ordinary case and is not a security boundary.

---

## 2. MODULES

| File in `runtime/factory/` | Phase | Owns |
|----------------------------|-------|------|
| `profile.ts` | 003 | Profile type, closed-key parser, refusals |
| `factory-state.ts` | 003 | Paths of section 3, atomic JSON writes, the repository lock |
| `records.ts` | 003 | Types and parsers for the work item, bot job, publish job and result line |
| `github-client.ts` | 003, more calls in 004 | One token per purpose and the REST calls. Phase 004 adds methods and `merged` on `PullRequest`. The old methods stay as they are |
| `diff-guard.ts` | 003 | Checks on the exact tree that will be pushed |
| `commit-build.ts` | 003 | Temporary index, tree, commit and ref |
| `outgoing-text.ts` | 003, ticket comment in 004 | Commit, pull request and comment text, and the secret scan on all of it |
| `publisher.ts` | 003 | Order of the steps, intents and restart |
| `tracker.ts` | 004 | The tracker interface |
| `tracker-clickup.ts`, `tracker-github.ts` | 004 | One adapter each |
| `clone-prep.ts` | 004 | Fetch, reset, rebuild of the ignored folders, dependency install and the parked digest |
| `host-check.ts` | 004 | The built start command of each profile bot, against section 9, and the installed state: runtime tree, drain job and hub jobs. Reading config files is not enough, because no file shows the connectors of a Claude account |
| `feeder.ts` | 004 | The cycle, the hold, claims, counts and endings |
| `person-verbs.ts` | 004 | The functions behind `run`, `approve`, `answer`, `status` and `ui` |
| `rules/ticket.ts` | 004, body wired in 005 | When a ticket starts a run |
| `rules/review.ts`, `rules/upkeep.ts` | 005 | When a review or a chore starts |
| `rules/fix.ts` | 006 | When a failed check or a finding starts the fixer, with one shared count |
| `propose.ts`, `setup.ts` | 007 | The proposed profile from the repository's manifests, and the ordered setup steps |

A rule file exports one `FactoryRule`: `{ kind, propose(context): Promise<Proposal[]>, onResult(context, result): Ending }`. The feeder calls the rules in the order fix, review, ticket, upkeep and starts at most one run per cycle.

**The shapes phase 004 builds and phases 005 and 006 fill:**

- A `Proposal` is one of three. `start` holds item id, bot id, request key, prompt text, input files by name, an optional `workCommit` and `item`, which is `{kind, source, title, url}`. The feeder makes a new work item from `item`. `skip` holds an item id or null and a reason word, which `status` shows. `end` holds an item id and an `Ending`, for an item that ends without a run.
- An `Ending` holds the item state, the last ending's word and reason, an optional review record (section 3) and at most one publish job.
- The feeder calls `onResult` once with the answer of the run. When that `Ending` carries a publish job, its state is `working` and the feeder calls `onResult` again with the job result. The second `Ending` is the one that ends the item.
- The context holds the profile, `trackers` (the adapter of each tracker in the profile, which lists its tickets), the items, the publish jobs, the review records, today's date, a clock, the open pull requests as a result that can fail and the diff of two commits in the clone. It also holds two reads that return a `Result`: one file at a commit in the clone, and a ticket by tracker and id. Phase 005 adds `checks`: a map from the head commit of each `pr-` item in `review` or `working` to the checks of that commit or to the failed read. The review rule also gets `skilledTree`, `mergeBase`, `commitTime` and `numstat`. The fix rule gets those too and `checkSuites`, `requiredChecks` and `checkDetails`.
- A cycle stores every `end` it is given and then starts the first `start` whose bot is neither switched off nor paused. A `start` for such a bot becomes a `skip` with `bot-disabled` or `bot-paused`, and the next one is looked at.

---

## 3. STATE FOLDER

`F` is `<user state root>/factory/<owner>/<name>/`, lower case, with owner and name from the origin remote. The user state root is what `userStateRoot({ stateRoot: null }, env)` in `lib/state-root.ts` gives with `SKILLED_BOTS_STATE_ROOT` removed. The name `factory` holds no slash, so `identityKeys` in `lib/status-index.ts` never reads it as a repository. Folders are `0700` and files `0600`.

| Path under `F` | Holds |
|----------------|-------|
| `profile.json` | The profile, until phase 007 moves it to the committed file `bots/factory.json` |
| `profile-approval.json` | From phase 007: `{version, digest, approvedAt, approvedBy, text}`. `text` is the approved `bots/factory.json` and `digest` is its SHA-256 |
| `clone/` | Default place of the factory clone |
| `bots-state/` | The bots state root of this factory, passed as `SKILLED_BOTS_STATE_ROOT` |
| `trees/` | Bot trees, from phase 006, passed as `SPECKIT_WORKTREE_BASE` |
| `lock/` | One lock with its holders' pids and start times. It is stale when no holder lives. `publish` joins it when its parent process holds it |
| `heartbeat.json` | Time, cycle count, current step and the skips of the last cycle, which `status` prints |
| `items/<item-id>.json` | One work item |
| `days/<yyyy-mm-dd>.json` | Runs started that day |
| `jobs/<job-id>.json` | One publish job, its intent and its result |
| `reviews/<item-id>-<head>.json` | The review record of one head: `{version, itemId, head, runId, verdict, findings, notChecked, failures}`. `failures` lists `{runId, word}` for each review that gave no usable answer, and `verdict` is null until one did. `failures[].runId` is null when that review had no run id. `runId` at the top is null while no review of the head had one. The feeder writes it in phase 005 before the publish job, and phase 006 reads it |
| `job/current.json` | The one file a bot reads |
| `job/input/` | Diff, log tail, findings, changed-file list, the packet's spec and the review rules for the current run |
| `git-baseline.json` | HEAD, git pointer and git config of the clean clone |
| `commit-index/` | The temporary git index of `buildTree`. It is removed when the tree is built, and the next build clears what a killed one left |

**Why a bots state root of its own.** Two checkouts of one repository share one identity and so one queue (`lib/request-drain.ts:799-810`). In the normal root, a drain in the operator's own checkout could run a factory request there, and the feeder's drain could run the operator's other bots inside the factory clone. A pinned root removes both. The cost is that `bots inbox` shows factory questions only with the variable set, so the plan comment prints the full `factory.cjs answer` command.

**The clone.** Its committed `bots/config.json` sets no `stateRoot`, and no installed hub job runs with `--repo` on the clone. Either one beats the pinned variable in the `bots` commands (`jobEnv`, `lib/installer.ts:1243`), so `bots secret set` or `bots inbox` would use the wrong root. The host check of phase 004 refuses both. Until phase 007 a person makes the clone from the README of phase 003, and `prepareClone` refuses `clone-missing`. A repository has one factory host and one home folder there.

**Runtime tree.** The host runs its own programs from one Skilled tree that no bot can write: `factory.cjs`, the bots runtime, the launcher and the spec validator. It is the installed tree of phase 004, resolved with `resolveSkilledTree` (`lib/installer.ts:704`), and never the `.skilled` folder of the clone. The feeder passes it to the drain as `skilledTree`. The host check refuses `runtime-tree-writable` when its real path lies in the clone, in `trees/` or in a temp folder that a Codex run may write. `factory.cjs` sets `TSX_DISABLE_CACHE=1` before it loads `tsx`, because `tsx` keeps compiled code in such a temp folder and loads it again. Each git command that calls the credential helper gets the variable too, because `transportEnv` (`lib/pull-request.ts:172`) leaves it out.

**Run evidence.** The runner writes the run folder, with `stdout.log`, under `skilledTree` (`runFolderPath`, `lib/state-root.ts:1779`). With the runtime tree above it lies outside the clone. A run started by hand with the clone as its tree gets its log copied out of the clone before anyone trusts it.

**Ignored folders.** A bot can write the folders git ignores, such as `runtime/dist` and `node_modules`, and no status or diff shows it. At each reset `prepareClone` removes every ignored path and `commands.setup` builds them again. So `commands.setup` has to build all that a bot needs from them. An untracked `.skilled` link stays, must still lead to the runtime tree and its target is left alone. `commands.setup` right after the reset is the only code of the clone that phases 003 to 007 run on the host. A resume has no reset and so no setup.

**Kept work.** Before each reset, `prepareClone` saves a dirty clone as a commit at `refs/factory/kept/<item-id>-<attempt>`, built by `commit-build.ts`. Item and attempt come from the old `job/current.json`, or are `unknown` and `0` without one. A taken name gets `-2`, `-3` and so on. A tree equal to one under `refs/factory/jobs/` is not saved again. When the tree cannot be built, the item's history says `work-not-kept` with the word and the reset goes on. Without this, refused, given-up and failed work is lost, because `refs/factory/jobs/<job-id>` exists only after the guard passed. A round of a design repair that the guard refused is held at `refs/factory/kept/<item-id>-<check>-r<round>`. The publisher takes no `sourceCommit` that only such a ref holds. Nothing deletes these refs in the first version.

**Pull request heads.** From phase 006 the feeder fetches the head of a pull request to the private ref `refs/factory/pull/<number>` in the clone. It deletes the ref when the pull request closes.

The path of `F` may hold only the characters a recipe value allows (`VALUE_PATTERN` in `scripts/recipe-instantiate.cjs`), because the bot body names `job/current.json` by absolute path. `check` refuses a path outside that set.

---

## 4. PROFILE

Unknown keys are refused by dotted name. No field holds a secret, a sandbox, an executor, a merge switch or prompt text.

| Field | Type and default | Read by |
|-------|------------------|---------|
| `version` | `1` | all |
| `repository` | `{host, owner, name}` | all |
| `base` | string | feeder, publisher |
| `clone` | absolute path, default `F/clone` | all |
| `branchTemplate` | string, default `factory/{item}-{attempt}`. Tokens `{item}`, `{attempt}`, `{number}` | publisher |
| `commands` | `{setup, test, lint, build}`, `test` required | feeder runs `setup`, bots run the rest |
| `trackers` | list of `{kind: clickup or github, scope, triggerState, states, allowedAuthors, tokenSecret}` | feeder |
| `specTrack` | string, default `specs/factory/001-tickets` | feeder, ticket bot |
| `protectedPaths` | list, added to the built-in list and never replacing it | publisher |
| `allowedPaths` | list, required, not empty, no default, entries in the forms of `protectedPaths`. A changed path outside `specTrack` needs an entry, and no entry opens a protected path. An approval that names a protected path by its exact path stands in for the entry of that one path. A path under `.github/workflows/` stays refused even when a person approved it, because the push token may not write there | publisher |
| `limits` | `{openPullRequests: 3, fixAttempts: 2, runsPerDay: 6, questionDays: 7, runSeconds: 3600, maxDiffLines: 1500, maxDiffFiles: 40}` | feeder, publisher |
| `pollSeconds` | integer, default `120` | feeder |
| `bots` | map of bot id to `{rule, stops, chores}`. `stops` holds `plan` or `protected-path`. `chores` is a list of slugs, and the bot body says what each one means. Only the `upkeep` rule may have more than one bot | feeder, publisher |
| `identity` | `{appId, installationId, keySecret}` | publisher, GitHub reads |

`trackers` is a list because the operator chose both trackers from the start. `questionDays` must equal the runtime's `needsYou.expiryDays` (default 7), else the factory refuses `question-days-mismatch`. `runsPerDay`, `maxDiffLines` and `maxDiffFiles` are our choice, not evidence. `runSeconds` is the most a bot of the profile may ask for: the host check refuses `run-limit-too-high` when a definition's `budget.timeoutSeconds` is higher. The definition still sets the limit of the run itself.

This repository needs `branchTemplate: worktrees/{number}-bot-{item}`, because its message rules refuse `factory/ticket-12`. `{number}` comes from the sk-git naming script that `lib/isolation.ts:523` calls.

---

## 5. RECORDS

**Item id.** `clickup-<task id>`, `github-<number>`, `pr-<number>` or `chore-<slug>-<yyyy-mm-dd>`, always a safe path segment.

**Work item.**
`{version, id, kind, source, title, url, state, attempt, packetNumber, packetPath, requestId, runId, questionId, parkedDigest, planDigest, claim, pullRequest, branch, headCommit, fixAttempts, lastEnding, history}`

- `state` is `queued`, `working`, `waiting`, `review`, `failed` or `done`.
- `fixAttempts` lives on the `pr-<number>` item and is shared by the CI fixer and the rotation. A new head never resets it. A claim of a bot with the rule `fix` raises it in the same write. A claim that is given back without a run lowers it again.
- `attempt` grows by one with every claim of the item, whichever rule claims it. A claim that is given back keeps its number used. It puts a `pr-` item back to `review` and any other item back to `queued`.
- `claim` is `{botId, workCommit}`, written with the claim. It is kept while the item is `working`, and while it is `waiting` on a question. An ending clears it to null. A resume neither rewrites it nor raises `attempt`. After a kill the feeder asks that bot's rule for the same proposal again, with the item as it was before the claim, and raises no count.
- `lastEnding` is `{word, reason, runId, at, tracker}`, and `tracker` is `pending` or `written`.
- `history` is append-only: time, from, to, reason.
- The publisher writes `branch`, `headCommit` and `pullRequest`. The feeder writes every other field.

**The pull request item.** For every `open` job with the result `published`, the feeder creates `pr-<number>` if it is absent, when it finishes jobs at the start of a cycle and before the first item leaves `working`. It has state `review`, `source` set to the first item's id, the pull request, branch, head commit and packet fields of that item and `fixAttempts` 0. The review and fix rules look only at `pr-` items in state `review`.

**Where an ending is told.** A `clickup-` or `github-` item gets its state and comment on the ticket. A `pr-` item has no state to set. It gets one comment on the pull request, through the GitHub adapter and the `issues` token, only when it ends `failed` or `waiting` while the pull request is open. It also gets one when the review rule gives up on a head with `review-failed-twice` or `diff-too-large`. A `chore-` item has no tracker, so `tracker` is `written` at once.

**Bot job, `job/current.json`.**
`{version, itemId, kind, attempt, requestKey, packetNumber, packetPath, base, baseCommit, workCommit, commands, inputs, limits, allowedPaths, protectedPaths}`

The feeder writes it before the drain. The child can read it and cannot write it. It holds no ticket text. Ticket text goes only through the request's prompt, inside the runtime's untrusted block.

`inputs` holds bare file names that lie in `F/job/input/`, and `parseBotJob` refuses a path there. `commands` leaves out each command the profile does not have. The parsed profile holds `null` for one and `parseBotJob` refuses `null`, so the feeder may not copy it as it is.

`allowedPaths` is the profile's list. `protectedPaths` is the built-in list with the profile's list behind it, as `protectedPathsOf` in `diff-guard.ts` gives it. They tell the bot before its first edit what the publisher will refuse. The publisher reads the profile and never these two fields. A job from before the fields has neither and still reads.

**Publish job, `jobs/<job-id>.json`.**
`{version, id, itemId, botId, runId, questionId, mode, workFolder, baseCommit, expectedHead, pullRequest, text, step, result, detail}`

- `id` is the run id, so one finished run never makes two jobs. `runId` is null only in a job a person made by hand.
- `mode` is `open`, `update` or `comment`.
- `workFolder` is the clone for a shared run and the kept tree for a fixer run.
- `expectedHead` is the pull request head the job was made for. A different remote head ends the job as `head-moved`.
- `step` is the last intent, written before its action: `checked`, `committed`, `pushed`, `opened`, `linked`, `finished`.
- `result` is `published`, `commented`, `refused:<rule>`, `head-moved`, `nothing-to-publish` or `not-approved`.
- `detail` is optional and says what the result is about, such as the refused path. The publisher stores it with the result, without control characters. A detail that holds a secret is left out. A later call gives it back. A bot can have chosen the text, so a comment shows it as quoted code.
- `result` stays null, and the job open for the next start, after `tree-build-timeout`, `baseline-missing`, `naming-failed`, `push-failed`, `secret-store-unreadable` or one of the `github-` words.
- `text` in mode `open` and `update` is shown as quoted code. In mode `comment` it goes out as it is, so its maker escapes it.

**Commit message.** A factory commit carries the `Skilled-Bot` trailer and no `Commit-Id` trailer. A local git hook of the Skilled repository stamps that id. The publisher builds and pushes its commits with git hooks off on purpose, and other repositories do not have the hook (Q037).

**Unsigned commits.** Factory commits are not signed. Where the base branch demands signed commits, as `main` of the Skilled repository does, they can block a merge, a squash merge included. A person with the right to bypass that rule then merges (Q039).

**Result line.** The last line of a bot's answer is `FACTORY-RESULT: <word>: <reason>`. The words are `done`, `no-change`, `blocked`, `flaky`, `red-base`, `gave-up` and `rejected`. A reviewer ends with `done` and its findings as the JSON block that `rules/review.ts` parses. The words never decide a check. The publisher decides from the tree.

**Ending words.** Each cell is item state and last ending word. A dash means that the rule never gets it. Phases 004 to 006 use this table.

| What happened | Ticket | Chore | Review of a `pr-` item | Fix of a `pr-` item |
|---------------|--------|-------|------------------------|---------------------|
| A question was asked | `waiting`, `question` | `waiting`, `question` | `waiting`, `question` | `waiting`, `question` |
| `done` and job `published` | `review`, `published` | `review`, `published` | - | `review`, `published` |
| `done` and job `commented` | - | - | `review`, the verdict | - |
| `done` and job `nothing-to-publish` | `failed`, `nothing-to-publish` | `failed`, `nothing-to-publish` | - | `failed`, `no-change` |
| `no-change` | `review`, `no-change` | `done`, `no-change` | not allowed | `failed`, `no-change` |
| `blocked` | `waiting`, `blocked` | `failed`, `blocked` | `review`, `blocked`, a failed review | `failed`, `blocked` |
| `red-base` | `waiting`, `red-base` | `failed`, `red-base` | not allowed | `failed`, `red-base` |
| `gave-up` | `failed`, `gave-up` | `failed`, `gave-up` | not allowed | `failed`, `gave-up` |
| `rejected` | `failed`, `rejected` | not allowed | not allowed | `failed`, `rejected` |
| `flaky` | not allowed | not allowed | not allowed | `failed`, `flaky` |
| A word not allowed for the bot | `failed`, `result-word-not-allowed` | the same | a failed review with that word | `review` with that word |
| An unknown word | `failed`, `unknown-result-word` | the same | a failed review with that word | `review` with that word |
| No result line | `failed`, `no-result-line` | the same | a failed review with that word | `review` with that word |
| The run failed, timed out or was killed | `failed`, the runtime's reason | the same | a failed review with the reason | `review` with the reason |
| Job `refused:pull-request-closed` | The feeder reads the pull request and uses the row for merged or closed below | the same | the same | the same |
| Job with another `refused:<rule>` or `not-approved` | `failed`, the job result | the same | the same | the same |
| Job `head-moved` | `failed`, `head-moved` | the same | `review`, `head-moved` | `failed`, `person-pushed` |
| The review rule gives up on a head, without a run | - | - | `review`, `review-failed-twice` or `diff-too-large` | - |
| The fix rule gives up, without a run | - | - | - | `failed` with `fork-head`, `person-pushed`, `fix-attempts-spent`, `finding-survived`, `protected-path-in-branch` or `blocked`. The reason of that `blocked` is `workflow-file` |
| A fix run refused with a `work-commit-` word | - | - | - | `failed`, that word |
| The question expired | `failed`, `question-expired` | the same | the same | the same |
| Pull request merged | `done`, `merged` | the same | `done`, `merged` | `done`, `merged` |
| Pull request closed unmerged | `failed`, `pull-request-closed` | the same | the same | the same |

A failed review leaves the item in `review`, so the fixer can still repair a failed check. It adds one entry to `failures`. Two entries on one head stop the review rule with `review-failed-twice`. A fix that stays in `review` has spent an attempt and the next cycle may use the next one.

After `refused:pull-request-closed` the feeder finds the pull request by the number in the job or the item, else by the item's `branch`. When that read fails, the item stays `working` and the next cycle reads again. When no pull request is found or it is open again, the item ends `failed` with the job result.

---

## 6. REQUEST TO RUN

The feeder imports the queue and the drain. It does not parse CLI output, because no `bots` verb links a request id to a run id.

1. `buildRequest` and `enqueueRequest` give the request id. Source is `factory`. The key is `<item id>:<attempt>`, or `<item id>:<head commit>:<attempt>` for a pull request.
2. `drainQueue` returns one line per request with `requestId`, `outcome`, `runId` and `run` (`lib/request-drain.ts:102-113`).
3. `run.kind` is `completed` with the answer, `awaiting-decision` with the item id, `failed` with a reason or `refused` with a cause (`lib/runner.ts:397-407`).
4. After a crash the feeder finds the run by the `requestId` in the run record's request join (`lib/run-record.ts:164`).

Both calls get the clone as checkout root and an environment with `SKILLED_BOTS_STATE_ROOT` set to `F/bots-state`. The drain's environment also has `SKILLED_BOTS_READ_DIR` set to `F/job`, which gives a read-only Claude run its `--add-dir`. The feeder is the only drainer of that root. It refuses to start while a drain job is installed there.

**Start refusals.** These words are shared. Each exits 4 and starts no bot.

| Word | When | Built in |
|------|------|----------|
| `secret-in-file` | The vault row of a secret the profile names has the backend `file`. `check` and `publish` refuse it too | 003 |
| `push-token-left` | A token file of a push or a fetch is still there after the sweep of section 8 | 004 |
| `codex-network-open` | The built Codex command or the clone's Codex config opens the network | 004 |
| `codex-web-search-live` | The built Codex command does not carry `web_search="disabled"` | 004 |
| `connector-configured` | The built command can reach a connector or another configured MCP server: a Claude command without `--strict-mcp-config`, a Codex command without `--ignore-user-config` or a server in the clone's Codex config. The last part stays or goes by the row `lock-config` that phase 003 records (Q028) | 004 |
| `launch-unlocked` | Any other part of the locked start in section 9 is missing, section 9 has no locked start for the CLI and sandbox of the bot, the clone's `bots/config.json` sets a `sandbox.provider` other than `off`, or the bot's definition sets `delegate`, `apps`, `secrets`, `egress`, `precheck`, `postcheck` or `deliver`, or says `locked_start: false`. The publisher refuses the job of a run that started that way as `refused:launch-unlocked` | 004, the publisher's part 003 |
| `runtime-tree-writable` | A bot can write the runtime tree of section 3 | 004 |

**Approval of the settings.** `profile-unapproved` means that the committed settings have no approval or that they changed after they were read. It is asked before `commands.setup` runs and before a look by the verb `parity`. `approve --profile` ends as `profile-changed` when the file changed while it was shown. It then records nothing.

**No AI session around the feeder.** The runner refuses a nested run as `recursion-guard-env` or `recursion-guard-ancestry` (`detectFromAncestry` in the deep-loop `executor-audit.ts:986`). `cycle` and `run` make the same check before they claim anything and refuse `inside-ai-session`, because a refused run would otherwise fail the ticket. So a person starts every live cycle from a plain terminal, or the host job of phase 007 does. An agent that builds a phase can read the results and never start one.

---

## 7. PLAN STOP

1. The ticket bot ends run 1 with one question and the options `approve`, `change` and `reject`.
2. The feeder records `parkedDigest` over the clone's changed files and `planDigest` over the packet's `spec.md` and `plan.md`, without the `| **Status** |` row of `spec.md`, because the build sets it to `Complete`. The bot ticks `tasks.md` while it builds, so that file is left out. It posts the plan to the ticket with the answer command.
3. A person answers with `factory.cjs answer <item> "<text>"`. `change:` takes free words.
4. The feeder drains the resume only while `parkedDigest` still matches.
5. The publisher accepts the item when the answer starts with `approve`, its scope is not `deny`, `by` is set and `grantId` is absent. Otherwise the job ends `not-approved`.

A change to the plan after approval does not stop the publish. The pull request text says that the plan changed, by comparing `planDigest`. An item without one is not compared.

Answering by a reply on the ticket is not in the first version. `answerItem` stores a surface, and only `terminal` or a linked channel is valid (`lib/needs-you.ts:55`), so a ticket reply would be recorded as something it is not.

---

## 8. IDENTITIES AND SECRETS

Every factory secret lives in the login keychain and never in a file. That holds for the App key, the tracker tokens and the design tokens. A person stores each one with `bots secret set <name> --store keychain`. The vault index under `F/bots-state` holds only the name and the backend, and a row with the backend `file` is refused as `secret-in-file`. No bot definition names a secret.

The App key fits the keychain only as base64 of DER. Phase 003 makes `parsePrivateKey` in `lib/github-app.ts` accept that form as well.

| Purpose | Token | Permissions |
|---------|-------|-------------|
| `publish` | GitHub App installation token | contents write, pull requests write |
| `read` | GitHub App installation token | contents, pull requests, checks, statuses, actions and issues read |
| `issues` | GitHub App installation token | issues write |
| ClickUp | Personal or bot token, named by `tokenSecret` | the one list |

`github-client.ts` mints its own tokens with `signAppJwt`, because `mintInstallationToken` refuses any other set of rights (`lib/github-app.ts:239-249`). Phase 003 leaves that function as it is.

`publish` runs as its own process and is the only one that asks for the `publish` token. The feeder starts it. Both run as the same OS user, so this is order and not a boundary.

**Bot network stays off.** This is a rule about secrets, because network access opens the keychain to a Codex run. No profile field, bot or phase may turn it on.

**Push and fetch tokens.** The only credentials that are ever in a file are the short-lived tokens of a push and of a fetch, because git's credential helper reads them there. `withPushToken` writes the `publish` token and `withReadToken`, which phase 004 adds, the `read` token. Each file stays for the length of its git command. It lies under `F/bots-state`, where a Codex run can read it. The feeder calls `sweepRunTokens` before each bot run, a resume included, and starts none while a file is left.

**Measured in phase 002, P10.** A sandboxed Codex run read a secret from the file backend. It could not read the keychain with its network off. With the network on, the same sandbox reached the keychain item. That test read its attributes and not its value. The operator chose the login keychain (Q025 in `decision-record.md`).

**What stays open.**

- A Codex run can still read other logins on the host, such as `~/.codex/auth.json` and `~/.config/gh/hosts.yml`.
- The keychain does not separate the programs of one user. It is no boundary against other code this user runs.
- Whether a launchd job can read the keychain without a dialog is UNKNOWN. Phase 007 tests it before it installs the feeder job.

---

## 9. BOT DEFINITIONS

Each bot is written once, as a recipe in `.skilled/skills/system-skilled-bots/assets/recipes/<name>/`. The scratch repository gets an instantiated copy. The names are `factory-ticket`, `factory-review`, `factory-upkeep` and `factory-fix`.

| Bot | Rule | Runtime | Sandbox | Isolation | Stops |
|-----|------|---------|---------|-----------|-------|
| `factory-ticket` | ticket | `cli-codex` | `workspace-write` | `shared` | `plan` |
| `factory-review` | review | `cli-claude-code` | `read-only` | `shared`, and `worktree` from phase 006 | none |
| `factory-upkeep` | upkeep | `cli-codex` | `workspace-write` | `shared` | none |
| `factory-fix` | fix | `cli-codex` | `workspace-write` | `worktree` | `protected-path` |

No bot sets `deliver`, a grant or a bypass. No bot reaches a connector or a web search. Every write bot sets `budget.timeoutSeconds: 3600`. Each recipe prints one command, `factory.cjs approve <bot>`, because `bots enable` would write the approval into the wrong state root.

**Locked starts.** The shared launcher adds these to the command by default, for every bot in every repository. No profile field can take them away, and the operator's own settings files stay as they are. One `BOT.md` key can, `locked_start: false`, for a bot that needs web search, tools or connectors (Q029). Its Codex runs still ignore the operator's rules. A factory bot may never hold the key (section 6).

| CLI | Which runs | Added |
|-----|------------|-------|
| `cli-claude-code` | Every `read-only` run, in `buildClaudeLineageCommand` | `--strict-mcp-config`, `--restricted`, `--tools "Read,Grep,Glob"` and `--add-dir` with the job folder `F/job` when the run has one |
| `cli-codex` | Every bot run, in `buildCodexLineageCommand`, asked for by `lib/dispatch.ts` and `lib/sandbox.ts` | `--ignore-rules`, `--ignore-user-config`, `-c web_search="disabled"` and each setting that the operator's config keeps off today, such as `-c features.apps=false` |

The locked Claude start and the web search pin are planned and not proven live. After the lock is built, phase 003 proves them with one or two paid runs. A reviewer run tries both marker reads, gets neither value and shows no connector in its first log event. A reach run prints `web-search=absent`. The same reach run shows whether a locked bot reaches a server that the clone's `.codex/config.toml` names. Until both hold, no phase writes them as measured.

**Files a coding CLI loads by itself.** A pull request branch that changes one of them gets no bot run (phase 006), and the publisher's built-in protected list holds every one of them (phase 003). The list in `lib/isolation.ts` is the source and a test in phase 006 compares the two.

**Work folder for a pull request, phase 006.** A request gets one new optional key, `workCommit`, a full commit id. The runner makes the bot's tree at that commit and still reads the definition, `AGENTS.md` and the config from the checkout root. It needs `isolation: worktree`. The tree is kept until the publisher has finished with it.

---

## 10. DEFAULTS THE OPERATOR CONFIRMED

Confirmed on 2026-12-22, recorded in `decision-record.md` as Q007 to Q009.

| Research id | Confirmed |
|-------------|---------|
| D4 | One serial clone, one run at a time |
| D5 | CI gives agent code no repository secrets |
| D6 | Codex full access is never a fallback |
| D7 | The limits in section 4 |
| D8 | A repository without CI is refused |
| D11 | A standing permission for the publisher to push branches of the profile's template, and nothing else |

---

## 11. WHERE THIS DEPARTS FROM THE RESEARCH

| Research | Here | Why |
|----------|------|-----|
| Two long-running services | One program. The feeder loops and `publish` is a one-shot process it starts | One lock, one heartbeat and one thing to install. A killed job finishes on the next cycle |
| `bots enqueue` and `bots drain` as commands | Direct import | The commands print no run id |
| One state root for bots and factory | A pinned bots root under `F` | Two checkouts share a queue otherwise |
| Recipes written in step 13 | Recipes written with each bot in phases 005 and 006 | A bot written elsewhere first would exist twice |
| `canAnswer` on the tracker interface | Left out | Section 7 |
| `verifyAndParse` on the tracker interface | Left out | The feeder polls and takes no webhook |
| `selfId` on the tracker interface | Left out | Each adapter works out `fromSelf` on a comment |
| `linkPullRequest` on the tracker interface | Left out | The ending comment holds the link |

---

## 12. ADDED BY PHASE 008

The design parity bot adds the rows below. Phases 003 to 007 do not build them, and nothing above changes for the other four bots. The operator's answers behind them are Q018 to Q021 in `decision-record.md`.

**Verb.** `parity <task id>` queues a check and takes no `--branch`. `parity <map entry or Figma link> --branch <name>` measures at once under the lock, writes a local page and starts no bot, pull request or tracker write. `parity components --branch <name>` does the same for component use on every mapped entry.

**Modules.** `rules/parity.ts`, `design-map.ts`, `design-figma.ts`, `capture.ts`, `parity-compare.ts`, `component-use.ts` and `parity-report.ts`.

**Rule.** The order becomes fix, review, parity, ticket, upkeep. `FactoryRule` gains an optional `prepare(context, item)`, called after the claim and before the hand-over. It returns input files, an `Ending` or a time until which the claim is given back. `onResult` may return a promise, and an `Ending` may set the item back to `queued`. The feeder stores the parity listing before step 9 of the cycle and on its poll interval during a run. At the pull request cap the rule waits.

| Section | Added |
|---------|-------|
| 3 | The committed file `bots/design-map.json` holds the map of pages, screens and component variants. It is not under `F`, and the built-in entry `bots/` protects it. `evidence/<item>/<check>/` holds the design, pictures, values and page. `evidence/local/<n>/` holds the page of a look by the verb `parity`. `packages/<key>/` holds packages of a merge base. The key is a digest over the setup command and all lockfiles. Without a lockfile it is a digest over the setup command and the commit. Round commits are at `refs/factory/parity/<item>/<check>/<round>`. Nothing deletes them in the first version |
| 4 | `design: {tokenSecret, fileKeys, preview, stories}`, where `stories` is optional and both commands may hold `{port}`. Without `design` the rule is off. `trackers[].parity: {tag, state}`, `limits.parityRounds: 3` and `limits.parityEntries: 20`. A bot's `rule` may be `parity` |
| 5, item | Id `parity-<task id>` and the block `parity: {check, entries, designVersions, branch, startCommit, rounds, best, seenAway, notBefore}`. The item holds its own pull request, so a parity job makes no `pr-` item and the review and fix bots leave it alone |
| 5, bot job | `kind` may be `parity`. `baseCommit` is the start commit |
| 5, publish job | `baseBranch`, by default the profile's `base`, and `sourceCommit`. With `sourceCommit` the publisher reads no work folder, requires a ref under `refs/factory/parity/` whose only parent is `baseCommit`, runs the guard again and pushes that commit. It publishes while `baseCommit` is an ancestor of the remote head of `baseBranch`, else `head-moved`. The job id is `<item>-<check>`. `oneOffFiles` is optional: the files, by their path from the root, that a finding about a copied component names. Only there may a measuring attribute change |
| 5, publish result | `refused:measuring-attribute`: a repair changes an attribute the design map selects by, outside `oneOffFiles`. `refused:fixture-switch`: a repair adds a use of a query parameter that switches a preview to fixture data. `refused:design-map-unreadable`: `bots/design-map.json` is missing at `baseCommit` or is no JSON. Any other fault of the map gives the reason word of `parseDesignMap`. `refused:rule-file-edit`: a repair changes a rule file while `ruleChanges` is on, as section 13 says |
| 5, where told | A parity item gets one comment on arrival, one closing comment with files and at most one follow-up about CI. It never sets a state or a tag. The marker is `<item id>/<check>/<arrival, result or ci>` |
| 6 | The key is `<item id>:<work commit>:<attempt>` |
| 8 | A read-only Figma token with `file_content:read` and `file_metadata:read`, named by `design.tokenSecret`. It lasts 90 days at most. Code of a branch or a bot runs outside the bot sandbox only through `capture.ts`, after its self-test |
| 9 | `factory-parity`: rule `parity`, `cli-codex`, `workspace-write`, `worktree`, no stops |
| 10 | D11 stays as it is. The pushed branch follows the template, and only the target of the pull request is a person's branch |

**Ending words of a parity item.**

| What happened | Item state and word | Sent |
|---------------|---------------------|------|
| Every layer paired, nothing differs | `done`, `aligned` | Page with design and before |
| Nothing measured differs, something was not judged | `done`, `incomplete` | Page with design and before, gaps first |
| Another round is due | `queued`, `round` | Nothing |
| Published, nothing left | `review`, `published` | Full page |
| Published, differences or gaps left | `review`, `partial` | Full page |
| Every difference has an unknown cause, so no run starts | `failed`, `no-change` | Full page |
| No round was kept | `failed`, `gave-up` | Full page, not published, with the diff |
| The run failed, or the bot ended with another word | The best earlier round if there is one, else `failed` with that word | Full page, or design and before |
| Job `refused:<rule>` or `head-moved` | `failed`, the job result | Full page, not published, with the diff |
| `branch-missing`, `branch-unclear`, `no-design-link`, `unmapped`, `selector-not-unique`, `design-missing`, `dependencies-changed`, `previous-fix-open` | `waiting`, that word | Text with the next step |
| `fork-head`, `branch-instructions`, `preview-failed` at the start commit, `capture-invalid`, `capture-not-confined`, `capture-failed` | `failed`, that word | Text with the end of the log |
| Figma limit or outage | `queued`, `design-unavailable` | Nothing |
| Pull request merged or closed | As for a ticket | Nothing |

---

## 13. ADDED BY PHASE 009

The sk-code alignment bot adds the rows below. It needs phases 003 to 005 only. The operator's answers behind them are Q022 to Q024 in `decision-record.md`.

**Module and rule.** `rules/standards.ts`, last in the order, after upkeep. It starts at most one check a day. It starts nothing as `pull-query-failed`, `standards-open`, `registry-unreadable` or `nothing-due`, and skips a rule file as `governs-nothing` or `rule-file-missing`. The last checks in `status` are printed by `person-verbs.ts`, where `status` lives. `FactoryRule` stays as it is. The rule files are the checklist rows of sk-code's mode registry and the rows with the seat `default`, whose mode is `sk-code-quality`. Rows with the seat `repo-config` stay out (Q036). The answer gives each finding one of the verdicts `code-drift`, `rule-outdated` or `unclear`, and a `rule-outdated` finding a basis of `broken`, `contradiction` or `practice`.

| Section | Added |
|---------|-------|
| 2, ending | `reports`, a list of issues the feeder files before the item leaves `working` |
| 3 | `standards.json`: the last check of each rule file, refused as `standards-invalid` when it does not read |
| 4 | A bot's `rule` may be `standards`. Only one bot may have it, and it has no stops and no `chores`. Its own field `ruleChanges`, false by default, says that sk-code is developed in this repository. With it on, `allowedPaths` must also cover `.skilled/skills/sk-code/`, by that entry or a folder above it, and a profile without it is refused as `field-invalid: allowedPaths` |
| 5, item | Id `rules-<yyyy-mm-dd>`. It follows the chore column of the ending words and gets the ending word `finding-invalid` with state `failed`. An answer whose commit git cannot read is refused as `commit-unreadable`, which stops the cycle and says nothing about the answer |
| 5, publish result | `refused:rule-file-edit`. For this rule: a tree that changes `.skilled/skills/sk-code/` or a file that a `default` row of the checklist registry names, or anything under `.skilled/` while `ruleChanges` is off. With `ruleChanges` on also for every other bot without the stop `plan`: a tree that changes that folder or one of those files. The rows are read at the job's `baseCommit` (Q023, Q040) |
| 7 | A rule question is an issue and never a parked question, so it holds nothing |
| 8 | The `issues` token also creates issues. An issue the factory's App wrote may start a ticket only with a `factory-rule-change` marker as its last line, a matching key, `ruleChanges` on and a trigger label set by an allowed person. A report carries the marker `factory-rule-report` and starts nothing. An issue whose rule file and current text do not read back to the marker's key is not filed, as `rule-text-changed`. Every other issue of the App is refused as before |
| 9 | `factory-standards`: rule `standards`, `cli-codex`, `workspace-write`, `shared`, no stops |
