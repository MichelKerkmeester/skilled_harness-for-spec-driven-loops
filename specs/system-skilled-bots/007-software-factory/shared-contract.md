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
| Tests | `runtime/tests/factory-*.vitest.ts`, with fakes in `runtime/tests/support/` |
| Type check | Phase 003 adds `factory/**/*.ts` to `include` in `runtime/tsconfig.json` |
| CI | No workflow change. The path filter already covers `.skilled/skills/system-skilled-bots/**` |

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

Exit codes follow `lib/run-context.ts`: 0 ok, 1 failure, 2 usage, 4 refused. Every verb except `check` and `status` refuses with `inside-bot-run` when `SKILLED_BOT_RUN_ID` is set or `AI_SESSION_CHILD` is `1`. No phase uses another word for it. That bars the ordinary case and is not a security boundary.

---

## 2. MODULES

| File in `runtime/factory/` | Phase | Owns |
|----------------------------|-------|------|
| `profile.ts` | 003 | Profile type, closed-key parser, refusals |
| `factory-state.ts` | 003 | Paths of section 3, atomic JSON writes, the repository lock |
| `records.ts` | 003 | Types and parsers for the work item, bot job, publish job and result line |
| `github-client.ts` | 003 | One token per purpose and the REST calls |
| `diff-guard.ts` | 003 | Checks on the exact tree that will be pushed |
| `commit-build.ts` | 003 | Temporary index, tree, commit and ref |
| `outgoing-text.ts` | 003 | Commit, pull request and comment text, and the secret scan on all of it |
| `publisher.ts` | 003 | Order of the steps, intents and restart |
| `tracker.ts` | 004 | The tracker interface |
| `tracker-clickup.ts`, `tracker-github.ts` | 004 | One adapter each |
| `clone-prep.ts` | 004 | Fetch, reset, dependency install and the parked digest |
| `host-check.ts` | 004 | Codex network and web search state, connector servers, installed drain job |
| `feeder.ts` | 004 | The cycle, the hold, claims, counts and endings |
| `rules/ticket.ts` | 004, body wired in 005 | When a ticket starts a run |
| `rules/review.ts`, `rules/upkeep.ts` | 005 | When a review or a chore starts |
| `rules/fix.ts` | 006 | When a failed check or a finding starts the fixer, with one shared count |
| `propose.ts`, `setup.ts` | 007 | The proposed profile from the repository's manifests, and the ordered setup steps |

A rule file exports one `FactoryRule`: `{ kind, propose(context): Promise<Proposal[]>, onResult(context, result): Ending }`. The feeder calls the rules in the order fix, review, ticket, upkeep and starts at most one run per cycle.

**The shapes phase 004 builds and phases 005 and 006 fill:**

- A `Proposal` is one of three. `start` holds item id, bot id, request key, prompt text, input files by name and an optional `workCommit`. `skip` holds an item id or null and a reason word, which `status` shows. `end` holds an item id and an `Ending`, for an item that ends without a run.
- An `Ending` holds the item state, the last ending's word and reason, an optional review record (section 3) and at most one publish job.
- The context holds the profile, the items, the publish jobs, the review records, today's date, a clock, the open pull requests as a result that can fail and the diff of two commits in the clone. It also holds two reads that return a `Result`: one file at a commit in the clone, and a ticket by tracker and id.
- A cycle stores every `end` it is given and then starts the first `start`.

---

## 3. STATE FOLDER

`F` is `<user state root>/factory/<owner>/<name>/`, lower case, with owner and name from the origin remote. The user state root is what `userStateRoot({ stateRoot: null }, env)` in `lib/state-root.ts` gives with `SKILLED_BOTS_STATE_ROOT` removed. The name `factory` holds no slash, so `identityKeys` in `lib/status-index.ts` never reads it as a repository. Folders are `0700` and files `0600`.

| Path under `F` | Holds |
|----------------|-------|
| `profile.json` | The profile, until phase 007 moves it to the committed file `bots/factory.json` |
| `profile-approval.json` | From phase 007: digest of the approved `bots/factory.json`, who approved it and when |
| `clone/` | Default place of the factory clone |
| `bots-state/` | The bots state root of this factory, passed as `SKILLED_BOTS_STATE_ROOT` |
| `trees/` | Bot trees, from phase 006, passed as `SPECKIT_WORKTREE_BASE` |
| `lock/` | One lock with its holders' pids and start times. It is stale when no holder lives. `publish` joins it when its parent process holds it |
| `heartbeat.json` | Time, cycle count, current step and the skips of the last cycle, which `status` prints |
| `items/<item-id>.json` | One work item |
| `days/<yyyy-mm-dd>.json` | Runs started that day |
| `jobs/<job-id>.json` | One publish job, its intent and its result |
| `reviews/<item-id>-<head>.json` | The review record of one head: `{version, itemId, head, runId, verdict, findings, notChecked, failures}`. `failures` lists `{runId, word}` for each review that gave no usable answer, and `verdict` is null until one did. The feeder writes it in phase 005 before the publish job, and phase 006 reads it |
| `job/current.json` | The one file a bot reads |
| `job/input/` | Diff, log tail, findings and changed-file list for the current run |
| `git-baseline.json` | HEAD, git pointer and git config of the clean clone |

**Why a bots state root of its own.** Two checkouts of one repository share one identity and so one queue (`lib/request-drain.ts:799-810`). In the normal root, a drain in the operator's own checkout could run a factory request there, and the feeder's drain could run the operator's other bots inside the factory clone. A pinned root removes both. The cost is that `bots inbox` shows factory questions only with the variable set, so the plan comment prints the full `factory.cjs answer` command.

**The clone.** Its committed `bots/config.json` sets no `stateRoot`, and no installed hub job runs with `--repo` on the clone. Either one beats the pinned variable in the `bots` commands (`jobEnv`, `lib/installer.ts:1243`), so `bots secret set` or `bots inbox` would use the wrong root. The host check of phase 004 refuses both. Until phase 007 a person makes the clone from the README of phase 003, and `prepareClone` refuses `clone-missing`. A repository has one factory host and one home folder there.

**Kept work.** Before each reset, `prepareClone` saves a dirty clone as a commit at `refs/factory/kept/<item-id>-<attempt>`, built by `commit-build.ts`. Item and attempt come from the old `job/current.json`, or are `unknown` and `0` without one. A taken name gets `-2`, `-3` and so on. A tree equal to one under `refs/factory/jobs/` is not saved again. When the tree cannot be built, the item's history says `work-not-kept` with the word and the reset goes on. Without this, refused, given-up and failed work is lost, because `refs/factory/jobs/<job-id>` exists only after the guard passed. Nothing deletes these refs in the first version.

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
- `fixAttempts` lives on the `pr-<number>` item and is shared by the CI fixer and the rotation. A new head never resets it.
- `attempt` grows by one with every claim of the item, whichever rule claims it. A claim that is given back keeps its number used.
- `claim` is `{botId, workCommit}`, written with the claim. It is kept while the item is `working`, and while it is `waiting` on a question. An ending clears it to null. A resume neither rewrites it nor raises `attempt`. After a kill the feeder asks that bot's rule for the same proposal again, with the item as it was before the claim, and raises no count.
- `lastEnding` is `{word, reason, runId, at, tracker}`, and `tracker` is `pending` or `written`.
- `history` is append-only: time, from, to, reason.
- The publisher writes `branch`, `headCommit` and `pullRequest`. The feeder writes every other field.

**The pull request item.** For every `open` job with the result `published`, the feeder creates `pr-<number>` if it is absent, when it finishes jobs at the start of a cycle and before the first item leaves `working`. It has state `review`, `source` set to the first item's id, the pull request, branch, head commit and packet fields of that item and `fixAttempts` 0. The review and fix rules look only at `pr-` items in state `review`.

**Where an ending is told.** A `clickup-` or `github-` item gets its state and comment on the ticket. A `pr-` item has no state to set. It gets one comment on the pull request, through the GitHub adapter and the `issues` token, only when it ends `failed` or `waiting` while the pull request is open. A `chore-` item has no tracker, so `tracker` is `written` at once.

**Bot job, `job/current.json`.**
`{version, itemId, kind, attempt, requestKey, packetNumber, packetPath, base, baseCommit, workCommit, commands, inputs, limits}`

The feeder writes it before the drain. The child can read it and cannot write it. It holds no ticket text. Ticket text goes only through the request's prompt, inside the runtime's untrusted block.

**Publish job, `jobs/<job-id>.json`.**
`{version, id, itemId, botId, runId, questionId, mode, workFolder, baseCommit, expectedHead, pullRequest, text, step, result}`

- `id` is the run id, so one finished run never makes two jobs.
- `mode` is `open`, `update` or `comment`.
- `workFolder` is the clone for a shared run and the kept tree for a fixer run.
- `expectedHead` is the pull request head the job was made for. A different remote head ends the job as `head-moved`.
- `step` is the last intent, written before its action: `checked`, `committed`, `pushed`, `opened`, `linked`, `finished`.
- `result` is `published`, `commented`, `refused:<rule>`, `head-moved`, `nothing-to-publish` or `not-approved`.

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
| Job `refused:<rule>` or `not-approved` | `failed`, the job result | the same | the same | the same |
| Job `head-moved` | `failed`, `head-moved` | the same | `review`, `head-moved` | `failed`, `person-pushed` |
| The question expired | `failed`, `question-expired` | the same | the same | the same |
| Pull request merged | `done`, `merged` | the same | `done`, `merged` | `done`, `merged` |
| Pull request closed unmerged | `failed`, `pull-request-closed` | the same | the same | the same |

A failed review leaves the item in `review`, so the fixer can still repair a failed check. It adds one entry to `failures`. Two entries on one head stop the review rule with `review-failed-twice`. A fix that stays in `review` has spent an attempt and the next cycle may use the next one.

---

## 6. REQUEST TO RUN

The feeder imports the queue and the drain. It does not parse CLI output, because no `bots` verb links a request id to a run id.

1. `buildRequest` and `enqueueRequest` give the request id. Source is `factory`. The key is `<item id>:<attempt>`, or `<item id>:<head commit>:<attempt>` for a pull request.
2. `drainQueue` returns one line per request with `requestId`, `outcome`, `runId` and `run` (`lib/request-drain.ts:102-113`).
3. `run.kind` is `completed` with the answer, `awaiting-decision` with the item id, `failed` with a reason or `refused` with a cause (`lib/runner.ts:397-407`).
4. After a crash the feeder finds the run by the `requestId` in the run record's request join (`lib/run-record.ts:164`).

Both calls get the clone as checkout root and an environment with `SKILLED_BOTS_STATE_ROOT` set to `F/bots-state`. The feeder is the only drainer of that root. It refuses to start while a drain job is installed there.

**No AI session around the feeder.** The runner refuses a nested run as `recursion-guard-env` or `recursion-guard-ancestry` (`detectFromAncestry` in the deep-loop `executor-audit.ts:986`). `cycle` and `run` make the same check before they claim anything and refuse `inside-ai-session`, because a refused run would otherwise fail the ticket. So a person starts every live cycle from a plain terminal, or the host job of phase 007 does. An agent that builds a phase can read the results and never start one.

---

## 7. PLAN STOP

1. The ticket bot ends run 1 with one question and the options `approve`, `change` and `reject`.
2. The feeder records `parkedDigest` over the clone's changed files and `planDigest` over the packet's `spec.md` and `plan.md`. The bot ticks `tasks.md` while it builds, so that file is left out. It posts the plan to the ticket with the answer command.
3. A person answers with `factory.cjs answer <item> "<text>"`. `change:` takes free words.
4. The feeder drains the resume only while `parkedDigest` still matches.
5. The publisher accepts the item when the answer starts with `approve`, its scope is not `deny`, `by` is set and `grantId` is absent. Otherwise the job ends `not-approved`.

A change to the plan after approval does not stop the publish. The pull request text says that the plan changed, by comparing `planDigest`. An item without one is not compared.

Answering by a reply on the ticket is not in the first version. `answerItem` stores a surface, and only `terminal` or a linked channel is valid (`lib/needs-you.ts:55`), so a ticket reply would be recorded as something it is not.

---

## 8. IDENTITIES AND SECRETS

All secrets are in the bots vault under `F/bots-state`, read by name. No bot definition names one.

| Purpose | Token | Permissions |
|---------|-------|-------------|
| `publish` | GitHub App installation token | contents write, pull requests write |
| `read` | GitHub App installation token | contents, pull requests, checks, statuses, actions and issues read |
| `issues` | GitHub App installation token | issues write |
| ClickUp | Personal or bot token, named by `tokenSecret` | the one list |

`github-client.ts` mints its own tokens with `signAppJwt`, because `mintInstallationToken` refuses any other set of rights (`lib/github-app.ts:239-249`). Phase 003 leaves that function as it is.

`publish` runs as its own process and is the only one that asks for the `publish` token. The feeder starts it. Both run as the same OS user, so this is order and not a boundary.

**Open until the probe.** Whether a sandboxed Codex child can read the vault, through the file backend or the system keychain, is UNKNOWN. Phase 002 measures it. If it can, phase 003 does not start until the operator has chosen where the key lives.

---

## 9. BOT DEFINITIONS

Each bot is written once, as a recipe in `.skilled/skills/system-skilled-bots/assets/recipes/<name>/`. The scratch repository gets an instantiated copy. The names are `factory-ticket`, `factory-review`, `factory-upkeep` and `factory-fix`.

| Bot | Rule | Runtime | Sandbox | Isolation | Stops |
|-----|------|---------|---------|-----------|-------|
| `factory-ticket` | ticket | `cli-codex` | `workspace-write` | `shared` | `plan` |
| `factory-review` | review | `cli-claude-code` | `read-only` | `shared`, and `worktree` from phase 006 | none |
| `factory-upkeep` | upkeep | `cli-codex` | `workspace-write` | `shared` | none |
| `factory-fix` | fix | `cli-codex` | `workspace-write` | `worktree` | `protected-path` |

No bot sets `deliver`, a grant or a bypass. Every write bot sets `budget.timeoutSeconds: 3600`. Each recipe prints one command, `factory.cjs approve <bot>`, because `bots enable` would write the approval into the wrong state root.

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

**Verb.** `parity <task id> [--branch <name>]` queues a check. `parity <map entry or Figma link> --branch <name>` measures at once under the lock, writes a local page and starts no bot, pull request or tracker write. `parity components --branch <name>` does the same for component use on every mapped entry.

**Modules.** `rules/parity.ts`, `design-map.ts`, `design-figma.ts`, `capture.ts`, `parity-compare.ts`, `component-use.ts` and `parity-report.ts`.

**Rule.** The order becomes fix, review, parity, ticket, upkeep. `FactoryRule` gains an optional `prepare(context, item)`, called after the claim and before the hand-over. It returns input files, an `Ending` or a time until which the claim is given back. `onResult` may return a promise, and an `Ending` may set the item back to `queued`. The feeder stores the parity listing before step 9 of the cycle and on its poll interval during a run. At the pull request cap the rule waits.

| Section | Added |
|---------|-------|
| 3 | `evidence/<item>/<check>/` holds the design, pictures, values and page. `packages/<lockfile digest>/` holds packages of a merge base. Round commits are at `refs/factory/parity/<item>/<check>/<round>`. Nothing deletes them in the first version |
| 4 | `design: {tokenSecret, fileKeys, preview, stories}`, where `stories` is optional and both commands may hold `{port}`. Without `design` the rule is off. `trackers[].parity: {tag, state}`, `limits.parityRounds: 3` and `limits.parityEntries: 20`. A bot's `rule` may be `parity` |
| 5, item | Id `parity-<task id>` and the block `parity: {check, entries, designVersions, branch, startCommit, rounds, best, seenAway, notBefore}`. The item holds its own pull request, so a parity job makes no `pr-` item and the review and fix bots leave it alone |
| 5, bot job | `kind` may be `parity`. `baseCommit` is the start commit |
| 5, publish job | `baseBranch`, by default the profile's `base`, and `sourceCommit`. With `sourceCommit` the publisher reads no work folder, requires a ref under `refs/factory/parity/` whose only parent is `baseCommit`, runs the guard again and pushes that commit. It publishes while `baseCommit` is an ancestor of the remote head of `baseBranch`, else `head-moved`. The job id is `<item>-<check>` |
| 5, where told | A parity item gets one comment on arrival, one closing comment with files and at most one follow-up about CI. It never sets a state or a tag. The marker is `<item id>/<check>/<arrival, result or ci>` |
| 6 | The key is `<item id>:<work commit>:<attempt>` |
| 8 | A read-only Figma token with `file_content:read` and `file_metadata:read`, named by `design.tokenSecret`. It lasts 90 days at most and `check` warns 14 days before. Code of a branch or a bot runs outside the bot sandbox only through `capture.ts`, after its self-test |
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
| No round was kept | `failed`, `gave-up` | Full page, not published, with the diff |
| The run failed, or the bot ended with another word | The best earlier round if there is one, else `failed` with that word | Full page, or design and before |
| Job `refused:<rule>` or `head-moved` | `failed`, the job result | Full page, not published, with the diff |
| `branch-missing`, `branch-unclear`, `no-design-link`, `unmapped`, `selector-not-unique`, `design-missing`, `dependencies-changed`, `previous-fix-open` | `waiting`, that word | Text with the next step |
| `fork-head`, `branch-instructions`, `preview-failed` at the start commit, `capture-invalid`, `capture-not-confined` | `failed`, that word | Text with the end of the log |
| Figma limit or outage | `queued`, `design-unavailable` | Nothing |
| Pull request merged or closed | As for a ticket | Nothing |

---

## 13. ADDED BY PHASE 009

The sk-code alignment bot adds the rows below. It needs phases 003 to 005 only. The operator's answers behind them are Q022 to Q024 in `decision-record.md`.

**Module and rule.** `rules/standards.ts`, last in the order, after upkeep. It starts at most one check a day. `FactoryRule` stays as it is.

| Section | Added |
|---------|-------|
| 2, ending | `reports`, a list of issues the feeder files before the item leaves `working` |
| 3 | `standards.json`: the last check of each rule file |
| 4 | A bot's `rule` may be `standards`. Only one bot may have it, and it has no stops and no `chores`. Its own field `ruleChanges`, false by default, says that sk-code is developed in this repository |
| 5, item | Id `rules-<yyyy-mm-dd>`. It follows the chore column of the ending words and gets the ending word `finding-invalid` with state `failed` |
| 5, publish result | `refused:rule-file-edit`, for this rule only: a tree that changes `.skilled/skills/sk-code/`, or anything under `.skilled/` while `ruleChanges` is off |
| 7 | A rule question is an issue and never a parked question, so it holds nothing |
| 8 | The `issues` token also creates issues. An issue the factory's App wrote may start a ticket only with a `factory-rule-change` marker as its last line, a matching key, `ruleChanges` on and a trigger label set by an allowed person. Every other issue of the App is refused as before |
| 9 | `factory-standards`: rule `standards`, `cli-codex`, `workspace-write`, `shared`, no stops |
