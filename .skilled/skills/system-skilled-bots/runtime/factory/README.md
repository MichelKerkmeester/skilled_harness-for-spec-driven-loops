---
title: "Software factory: setup, feeder, rules and publisher"
description: "TypeScript modules that take work from tickets, pull requests and chores, run one bot at a time beside a factory clone, check what it changed and publish it as a pull request."
trigger_phrases:
  - "software factory code folder"
  - "factory profile setup"
  - "factory publisher guard"
  - "factory feeder cycle"
  - "factory ticket trackers"
  - "factory design parity"
version: 1.2.0.1
---

# Software factory: setup, feeder, rules and publisher

---

## 1. OVERVIEW

`factory/` holds the host code of the software factory. None of it asks a model. It reads the settings of one repository, picks one piece of work by the rules of its bots, runs that bot in the factory clone or in a tree beside it, checks the exact tree the bot produced, commits and pushes it and talks to GitHub as your GitHub App. The front door is `../../scripts/factory.cjs`, which parses the arguments and holds no rule of its own.

- A bot can edit every file of a checkout, so no setting of the factory is read from a working file. The origin remote names the repository, and the profile comes from the user's state folder or from the HEAD commit of the factory clone in it. Settings from a commit run no command and no preview until a person has approved them.
- The commit is built through a temporary index. No hook runs, and HEAD, the real index and the branches stay as they were.
- The tree that the guard checked is the tree of the commit that is pushed.
- A process can die between any two steps of a cycle. What a step is about to do is on disk first, so the next cycle goes on from there.

---

## 2. FILES

These are the modules of the settings, the setup and the publisher.

| File | Responsibility |
|---|---|
| `profile.ts` | The profile type, its closed-key parser, the way from a checkout to the profile, the approval of committed settings and the refusal of secrets stored in a file |
| `propose.ts` | A first profile proposed from the manifests, git and `bots/config.json` of a repository. It writes nothing |
| `setup.ts` | The eight setup steps that fit a factory to a repository |
| `factory-state.ts` | The paths of the state folder, record reads and the lock that lets one process work on a repository |
| `records.ts` | Types and parsers for the work item, the bot job, the publish job, the review record and the result line, plus the plan digest |
| `github-client.ts` | One App token per purpose, checked against the asked rights, and the calls for pull requests, comments, checks and issues |
| `diff-guard.ts` | The rules on the exact tree that will be pushed |
| `commit-build.ts` | The clone baseline, the temporary index, the tree, the commit, its private ref and the push |
| `outgoing-text.ts` | Commit, pull request, comment, ticket and rule issue text, with a secret scan over each |
| `publisher.ts` | The order of the publish steps, the written intents and the restart after a kill |

These are the modules of the feeder and its rules.

| File | Responsibility |
|---|---|
| `tracker.ts` | The one interface over a ticket tracker and the clipping of ticket text |
| `tracker-clickup.ts` | The interface over one ClickUp list, plus the list of tagged tasks and file uploads to a task |
| `tracker-github.ts` | The interface over the issues of the profile's repository, where a state is a label, plus the App's own issues |
| `rules/ticket.ts` | When a ticket starts a run, what the bot is told and what each end of a run means |
| `rules/review.ts` | One review for each head of a pull request and what the reviewer's answer means |
| `rules/fix.ts` | When a failed check or a blocking finding starts a repair of an open pull request |
| `rules/upkeep.ts` | When a chore is due, which packet its items share and when it pauses |
| `rules/parity.ts` | Which repair round of a design check is kept and how a check ends |
| `rules/standards.ts` | Which rule file of `sk-code` is compared with which code, whether the answer is believed and which findings become an issue |
| `clone-prep.ts` | The kept work, the reset of the clone, the setup command, the digest of a parked clone, the fetch of a pull request head or a branch, the package cache and the release of trees |
| `host-check.ts` | Whether this host may start the bots of the profile, judged on the start command of each one |
| `feeder.ts` | One cycle: finish old work, then start at most one new run |
| `person-verbs.ts` | What a person does from a terminal: the loop, `approve`, `answer`, `status`, `ui` and `parity` |

These are the modules of the design check.

| File | Responsibility |
|---|---|
| `design-map.ts` | The committed `bots/design-map.json`, Figma links, approved components and what a branch changes of them |
| `design-figma.ts` | The frozen design of one check, read from Figma |
| `capture.ts` | Pictures and measured values of the running pages of one commit, under confinement |
| `capture-lock-linux.ts` | The bubblewrap lock of a capture on Linux, its tools and its process list |
| `parity-compare.ts` | One design frame held against the values measured on the page |
| `component-use.ts` | Whether a page uses the approved component the design shows and why a value on it is wrong |
| `parity-report.ts` | The local page, the picture sheets and the pull request part of a design check |

The folder imports `../lib/`, the CLI detection and lock code of `system-deep-loop`, the recipe code of `../../scripts/recipe-instantiate.cjs` and, for `rules/standards.ts`, the rule code of `sk-code-quality`. Nothing in `../lib/` imports it.

---

## 3. COMMANDS

Run from the root of a Skilled checkout that is not the factory clone. `--repo` takes any checkout of the target repository, because the profile says where the clone is.

```bash
node .skilled/skills/system-skilled-bots/scripts/factory.cjs check --repo <checkout>
node .skilled/skills/system-skilled-bots/scripts/factory.cjs approve <bot> --repo <checkout>
node .skilled/skills/system-skilled-bots/scripts/factory.cjs cycle --repo <checkout>
node .skilled/skills/system-skilled-bots/scripts/factory.cjs run --repo <checkout>
node .skilled/skills/system-skilled-bots/scripts/factory.cjs answer <item> "<text>" --repo <checkout>
node .skilled/skills/system-skilled-bots/scripts/factory.cjs status --repo <checkout>
node .skilled/skills/system-skilled-bots/scripts/factory.cjs ui --repo <checkout>
node .skilled/skills/system-skilled-bots/scripts/factory.cjs publish <job-id> --repo <checkout>
node .skilled/skills/system-skilled-bots/scripts/factory.cjs approve --profile --repo <checkout>
node .skilled/skills/system-skilled-bots/scripts/factory.cjs parity <entry|Figma link|components> --branch <name> --repo <checkout>
node .skilled/skills/system-skilled-bots/scripts/factory.cjs parity <task id> --repo <checkout>
node .skilled/bin/bots.cjs setup factory [<bot-id>] --repo <checkout>
```

| Verb | Does |
|---|---|
| `check` | Reads the profile and prints the state folder and every value, or refuses by name. It does not run the host check of section 9 |
| `approve <bot>` | Shows the bot's `BOT.md`, `bots/config.json`, its `AGENTS.md`, the skill references and what changed since the last approval, then records an approval after a typed `yes`. It needs a terminal and names any open question the approval withdraws |
| `approve --profile` | Shows the settings of the committed `bots/factory.json`, later only the changed lines, then records an approval after a typed `yes`. It needs a terminal |
| `cycle` | Runs one cycle of section 8 |
| `run` | Repeats the cycle every `pollSeconds` until it is stopped. Each failing cycle in a row doubles the wait, up to 30 minutes |
| `answer <item> "<text>"` | Stores your answer to the open question of an item and queues the run that goes on with it. The next cycle starts it. When the question has options, the first word has to be one of them, in the same case |
| `answer <item> --answers <json>` | Answers an item with several questions. The list holds one entry per question in print order and the word rule runs per choice question. A text for such an item refuses `batch-needs-answers` and this list form on a single question item refuses `answers-need-batch` and both write nothing. A lost resume queues the same stored list again so the repeat reads as the same decision |
| `status` | Prints the heartbeat, the hold, every item that is not `done` or `failed`, what the last cycle skipped and the requests that were put away. With a `standards` bot it adds each rule file with its last check. It takes no lock |
| `parity <task id>` | Asks for one full design check of a ClickUp task, with or without its tag, and prints the name of its item. It stores the request in `F/check-requests/` and takes no lock, so it works beside a running feeder. The next listing takes it up. A request made during a check of the same task waits until that one is over. When the feeder looks stopped, it adds a line with `heartbeat-stale` and still exits 0. It takes no `--branch` |
| `parity <entry, link or components> --branch <name>` | Holds a branch against its design and prints the path of a local page, `F/evidence/local/<n>/page.html`. `components` asks for the use of the approved components on every entry. It starts no bot, writes nothing to GitHub, a tracker or an item and holds the factory lock |
| `ui` | Opens the terminal app of the bots runtime on the factory's bots. It takes no lock, so it works beside a running feeder. It exits with the status of the app |
| `publish <job-id>` | Runs the publish job `jobs/<job-id>.json` to its end. It is safe to repeat after a kill. A finished job answers with its stored result and calls nothing. The feeder calls it by itself |
| `bots.cjs setup factory` | Runs the setup steps `profile`, `bots`, `secrets`, `merge`, `clone`, `old-profile`, `approve` and `job`. Each looks at the real state first, so a stopped run goes on. `--check` only reports. Without a terminal it prints the commands that wait, writes nothing and exits 4 with `setup-needs-tty`. A run exits 0 when done, 5 while waiting, 1 for a failure that may go well later and 4 for a refusal. Inside a bot run it exits 2 |

Every verb but `check` and `status` refuses with `inside-bot-run` when `SKILLED_BOT_RUN_ID` is set or `AI_SESSION_CHILD` is `1`. `cycle` and `run` also refuse with `inside-ai-session` when the environment or a parent process shows a coding CLI, so start them from a plain terminal or a service. `--repo` is the current folder when it is left out. Every verb takes `--json`, and `ui` uses it for a refusal only. A success goes to stdout and a refusal to stderr as `<reason>: <detail>`. With `--json` both are one document on stdout. `run` prints one answer per cycle.

`run` ends by itself only on `inside-bot-run`, `inside-ai-session`, `claim-stuck` or a profile that does not load at its start. Any other word is printed and tried again. `claim-stuck` needs a new process, so run `run` under something that starts it again. `pollSeconds` is read once at the start. Ctrl-C ends the running bot, records its run and ends the feeder.

While the app is open, leave starts to the feeder and start no factory bot from it. A run started by hand holds every cycle with `run-outside-feeder`, its edits lie in the factory clone and the next reset removes them from there. Answering a question in the app is fine. The next cycle leaves the answer alone for the 10 seconds in which you can take it back. An answer taken back later, before its run started, puts the item back to `waiting`.

### Exit codes

| Exit | Meaning |
|---|---|
| 0 | Success. For `publish`: `published`, `commented` or `nothing-to-publish`. For `cycle`: see the words below |
| 1 | Something failed and may go well later. A publish job stays open, with `result` null |
| 2 | Wrong arguments |
| 4 | A refusal, which a person has to look at |

| Exit | Words of `publish` | The job |
|---|---|---|
| 1 | `job-missing`, `job-unreadable`, `baseline-missing`, `tree-build-timeout`, `naming-failed`, `push-failed`, `github-auth`, `github-permission-missing`, `github-unavailable`, `secret-store-unreadable` | Stays open. Run `publish` again after the cause is gone |
| 4 | `inside-bot-run`, `locked`, `secret-in-file` and every profile refusal | Not read, so nothing is stored |
| 4 | `head-moved`, `not-approved` | Ends with this word as its result |
| 4 | `refused:<reason>`, where the reason is a guard word of section 11 or one of `job-invalid`, `item-missing`, `item-invalid`, `launch-unlocked`, `branch`, `pull-request-closed`, `pull-request-foreign`, `git-head`, `git-pointer`, `git-config`, `git-filter`, `link-replaced`, `design-map-unreadable`, `tree-build-failed` | Ends with this as its result |

`check` refuses with `repository-unknown`, `state-path-unsafe`, `profile-missing`, `profile-unreadable`, `profile-mode-unsafe`, `profile-conflict`, `unknown-key`, `field-missing`, `field-invalid`, `repository-mismatch`, `secret-in-file` or `git-pointer`, all with exit 4, and with `baseline-missing` or `secret-store-unreadable`, both with exit 1. Every verb that loads the profile can give these words.

`approve` refuses with `bot-unknown`, `clone-missing`, `definition-missing`, `definition-invalid`, `approval-needs-terminal`, `approval-declined` or `definition-changed`, which says that a file changed while you were reading. `approve --profile` refuses with `profile-missing`, `approval-needs-terminal`, `actor-unknown`, `approval-declined` or `profile-changed`. `parity` refuses with `design-not-set`, `branch-invalid`, `link-invalid`, `branch-missing`, `dependencies-changed`, `design-map-missing`, `entry-unknown`, `unmapped`, `run-outside-feeder`, `profile-unapproved` or a word of the profile, the lock, the vault, the clone, the design or the capture. `parity <task id>` refuses with `design-not-set`, `parity-not-set` (no ClickUp tracker with `parity` or no bot with that rule), `task-unknown`, `author-not-allowed` or a word of the profile or the vault, and exits 1 with `tracker-unknown` when ClickUp does not answer. `answer` refuses with `item-unknown`, `no-open-question`, `answer-word-unknown`, `actor-unknown`, `batch-needs-answers` or `answers-need-batch` or a word of the queue such as `item-expired`. All of these exit 4. `item-unreadable` and `questions-unreadable`, which `approve` can give too, exit 1. `status` prints the state and then exits 1 with `heartbeat-stale` when no cycle has run or the last beat is older than three times `pollSeconds`, and at least 90 seconds. `ui` refuses with `runtime-tree-missing`, `clone-missing`, `bots-state-missing`, `clone-state-root-set` or `clone-job-installed`, all with exit 4, and with `ui-failed`, exit 1.

---

## 4. FIRST-TIME SETUP

The state folder is `<state home>/system-skilled-bots/factory/<owner>/<name>/`, lower case. The state home is `XDG_STATE_HOME`, else `~/.local/state`. It is called `F` below.

`bots.cjs setup factory` walks a repository through committed settings, bot files, secrets, the clone, the approvals and the job. It is the other way to steps 3 to 8.

1. Run `check`. With no profile it exits 4 with `profile-missing` and prints the full path.
2. Make the folder and keep it private.

```bash
F="${XDG_STATE_HOME:-$HOME/.local/state}/system-skilled-bots/factory/example-owner/example-repo"
mkdir -p "$F" && chmod 700 "$F"
```

3. Save the example profile below as `$F/profile.json`, edit it and run `chmod 600 "$F/profile.json"`. It must be a plain file and no link, and neither the file nor `F` may be writable by your group or by other users. No program writes this file, because its commands run as code.
4. Make the factory clone. Its committed `bots/config.json`, if it has one, must set no `stateRoot`, no `sandbox.provider` other than `off` and a `needsYou.expiryDays` equal to `limits.questionDays`, which is 7 in both when left out. No installed job may run on the clone.

```bash
git clone https://github.com/example-owner/example-repo.git "$F/clone"
```

5. Create the GitHub App of section 6 and store its key and each tracker token as section 7 says.
6. Run `check` again. It exits 0 and prints the values.
7. Commit a `bots/<id>/BOT.md` for each bot of the profile on the base branch. The recipes are in `../../assets/recipes/`. A bot needs a locked start: `cli-codex`, or `cli-claude-code` with `read-only`. Its `budget.timeoutSeconds` may not be higher than `limits.runSeconds`, and it may not set `delegate`, `apps`, `secrets`, `egress`, `precheck`, `postcheck`, `deliver` or `locked_start: false`. Then run `git -C "$F/clone" pull --ff-only`, because `approve` reads the files of the clone.
8. Run `approve <bot>` for each bot. A change of a pinned file asks for a new approval, and the cycle says so with `approval-needed` and the command.
9. Make sure the base branch has CI. With no check run and no commit status on its newest 5 commits the cycle stops with `no-ci`.
10. Run `cycle` once, read what it says, then start `run`.

---

## 5. PROFILE

### Example profile

```json
{
  "version": 1,
  "repository": { "host": "github.com", "owner": "example-owner", "name": "example-repo" },
  "base": "main",
  "commands": { "setup": "npm ci", "test": "npm test" },
  "trackers": [
    {
      "kind": "github",
      "scope": "example-owner/example-repo",
      "triggerState": "factory",
      "states": {
        "working": "factory:working",
        "waiting": "factory:waiting",
        "review": "factory:review",
        "failed": "factory:failed",
        "done": "factory:done"
      },
      "allowedAuthors": ["example-owner"]
    }
  ],
  "allowedPaths": ["src/", "test/", "README.md"],
  "bots": {
    "factory-ticket": { "rule": "ticket", "stops": ["plan"] },
    "factory-review": { "rule": "review" }
  },
  "identity": { "appId": 123456, "installationId": 12345678, "keySecret": "github-app-key" }
}
```

A key that is not listed here is refused as `unknown-key` with its dotted name.

### A committed profile

The same settings can be committed to the repository as `bots/factory.json`. Its `commands` and the preview of a design check run only after `approve --profile` recorded the digest of the file in `F/profile-approval.json`. Else the word is `profile-unapproved`. The factory reads it from the HEAD commit of `F/clone`, never from the working files. It must not hold `clone`, and once it exists it is the profile that counts. A `profile.json` that is still there must say the same in every value but `clone`, else the answer is `profile-conflict` with the first field that differs.

| Field | Default | Meaning |
|---|---|---|
| `version` | required | `1` |
| `repository` | required | `host`, `owner` and `name`. The host is `github.com` and the name must match the origin remote |
| `base` | required | The branch pull requests target |
| `clone` | `F/clone` | Absolute path of the factory clone. It must not be `F` or a folder above it |
| `branchTemplate` | `factory/{item}-{attempt}` | Must hold `{item}` and one of `{attempt}` and `{number}` |
| `commands` | `test` required | `setup`, `test`, `lint` and `build` |
| `trackers` | required | At most one of each kind. Each has `kind` (`clickup` or `github`), `scope`, `triggerState`, `states` (`working`, `waiting`, `review`, `failed`, `done` and `queued`, which defaults to `triggerState`), `allowedAuthors` and `tokenSecret`. A `github` tracker may leave out `tokenSecret`. A `clickup` tracker may add `parity` (`tag`, `state`) |
| `specTrack` | `specs/factory/001-tickets` | A folder under `specs/` where a bot may write packets |
| `protectedPaths` | `[]` | Added to the built-in protected list and never replacing it |
| `allowedPaths` | required | What a bot may change outside `specTrack`. Not empty |
| `limits` | see below | `openPullRequests` 3, `fixAttempts` 2, `runsPerDay` 6, `questionDays` 7, `runSeconds` 3600, `maxDiffLines` 1500, `maxDiffFiles` 40. With `design` also `parityRounds` 3, `parityEntries` 20 |
| `pollSeconds` | `120` | Seconds between cycles |
| `bots` | required | Bot id to `rule` (`ticket`, `review`, `upkeep`, `fix`, `parity` or `standards`), `stops` (`plan`, `protected-path`) and `chores`. Only `upkeep` may have more than one bot. A `standards` bot has no `stops` or `chores` and may set `ruleChanges`, which needs `allowedPaths` to cover `.skilled/skills/sk-code/` |
| `design` | none | `tokenSecret`, `fileKeys`, `preview` and `stories`, for a design check |
| `identity` | required | `appId`, `installationId` and `keySecret`, the vault name of the App key |

`bots.cjs setup factory` proposes `allowedPaths` from the tracked files of the repository and asks you to confirm the list.

A path entry is a folder ending in `/`, a file name for any depth or a path from the root. There are no wildcards.

---

## 6. GITHUB APP PERMISSIONS

Create the App with no webhook and install it only on the repositories the factory serves.

| Repository permission | Level |
|---|---|
| Contents | Read and write |
| Pull requests | Read and write |
| Issues | Read and write |
| Checks | Read-only |
| Commit statuses | Read-only |
| Actions | Read-only |
| Metadata | Read-only, added by GitHub |

Each token is asked for one repository and one purpose: publish (contents and pull requests write), read, or issues (issues write). A grant that differs from the request is refused as `github-auth`.

---

## 7. STORING THE APP KEY AND TRACKER TOKENS

The key lives in the login keychain as base64 of its DER form, which fits the keychain where the PEM text does not. A row in the vault index that says the key lies in a file is refused as `secret-in-file`, because a sandboxed bot can read files.

```bash
openssl rsa -in app.private-key.pem -outform DER | base64 | tr -d '\n' \
  | SKILLED_BOTS_STATE_ROOT="$F/bots-state" node .skilled/bin/bots.cjs secret set github-app-key --store keychain --repo "$F/clone"
```

Check it without showing the value, then delete the `.pem` file.

```bash
SKILLED_BOTS_STATE_ROOT="$F/bots-state" node .skilled/bin/bots.cjs secret list --repo "$F/clone"
```

The list shows `github-app-key keychain` and two times.

### ClickUp token

A `clickup` tracker needs a personal API token in the keychain, under the name in its `tokenSecret`. The command reads it from stdin, so it stands in no file and no shell history.

```bash
read -rs TOKEN
printf '%s' "$TOKEN" | SKILLED_BOTS_STATE_ROOT="$F/bots-state" node .skilled/bin/bots.cjs secret set clickup-token --store keychain --repo "$F/clone"
unset TOKEN
```

The tracker entry then looks like this. `scope` is the list id, the states are statuses of that list and `allowedAuthors` holds ClickUp user ids.

```json
{
  "kind": "clickup",
  "scope": "901234567890",
  "triggerState": "factory",
  "states": { "working": "in progress", "waiting": "waiting", "review": "review", "failed": "failed", "done": "complete" },
  "allowedAuthors": ["1234567"],
  "tokenSecret": "clickup-token"
}
```

The factory knows its own comments by the user of the token, so that user may not be an allowed author. The cycle then stops with `tracker-token-is-author`. Use a token of a separate account. A `github` tracker uses the App and needs no token.

---

## 8. FEEDER CYCLE

One cycle holds the repository lock and goes through these steps in order.

1. Run the host check of section 9. When it refuses over a bot definition or a config of the clone and nothing holds the clone, reset the clone to the newest base once, run `commands.setup` and check again. So a repaired base gets through by itself.
2. With a `parity` bot, store which ClickUp tasks ask for a design check: the ones under `F/check-requests/` and the ones that newly stand in the state with the tag of `parity`. This happens again every `pollSeconds` while a bot runs, and also when step 1 refuses over the clone.
3. Finish publish jobs that have no result, then every item that was at work when a cycle ended. Remove the trees that nobody needs any more.
4. Judge the items that wait for an answer. An answered one resumes first.
5. Write tracker states and comments that are still open, look at the pull requests of items in review, then file the rule issues that found no place before.
6. Stop while anything owns the edits in the clone. Then check `runsPerDay`, `openPullRequests` and CI.
7. Ask the rules in the order `fix`, `review`, `parity`, `ticket`, `upkeep`, `standards` for one run. At the `openPullRequests` limit only `fix` and `review` are asked. Claim the item, prepare the clone, queue the request, run it and publish the result.

A claim of the fix bot counts one repair of the item in the same write, at most `fixAttempts`. The bot of a pull request works in a tree under `F/trees/` at the head of that pull request. A tree that should be gone and is not stands in the heartbeat as `tree-not-removed` and holds nothing up. The bot job file also carries `allowedPaths` and `protectedPaths`.

| Rule | Starts a run | After it |
|---|---|---|
| `review` | For a head of a pull request whose checks have ended and that has no review | Stores the record under `F/reviews/` and comments on the pull request |
| `fix` | For a failed check or a blocking finding | Publishes one more commit or hands the pull request to a person |
| `upkeep` | For a chore that is due | Pauses a chore for 7 days after two failures in a row |
| `parity` | For a round of a design check | Keeps a round only when fewer checks fail and nothing that was right is wrong. The best round is published |
| `standards` | Once a day for one rule file, unless its last pull request is open. An item that was given back goes first, also on a later day. Its recipe is `factory-standards` | Refuses the whole answer on one wrong finding |

A ticket starts a run when it stands in the trigger state and a person who may start work wrote it. For ClickUp the creator has to be in `allowedAuthors`, and an empty list allows nobody. For a GitHub issue the author and the person who set the trigger label both need write or admin access, and also have to be in `allowedAuthors` when it is not empty. The bot reads the title, the description and the newest comments of allowed people, clipped. In a repository that owns its `sk-code` rules, an issue that the App itself opened on a rule starts only after a person with write access set the trigger label.

A run that asks a question puts the item on `waiting` and holds the whole clone until the question is answered or expires. The ticket gets a comment with the question, the plan and the `answer` command. A batch item shows every question in the comment and the command carries `--answers` with one empty entry per question. A secret in any question or split over two of them keeps all bot text out of the comment. No batch answer approves a plan. A failed run is not retried. A new attempt starts when a person puts the ticket back in the trigger state, after its pull request is closed and the tracker took the last state. A provider outage costs no attempt, and the request waits for the provider.

### What a reset removes

Before a run the feeder fetches the base branch, saves unpublished work of the clone as a commit under `refs/factory/kept/`, resets the clone and runs `git clean -ffdx`. That removes every ignored file of the clone, such as `node_modules` and build output, and `commands.setup` has to make them again. It also removes `.git/hooks`, `.git/modules`, the content of submodules and any `.git` in a folder with tracked files. An untracked `.skilled` link that leads to the runtime tree stays. Untracked links that other tools made in the clone are removed. Kept work holds no ignored file. When work cannot be kept, the item's history and the next `status` say `work-not-kept`. Keep nothing of your own in the factory clone.

### Words of `cycle`

A run that ended gives the word of its ending, such as `published`, `question` or `blocked`, with the item as the detail. It exits 0, a failed ticket too.

| Exit | Words | When |
|---|---|---|
| 0 | `question-open`, `resume-pending`, `request-pending`, `run-outside-feeder` | Something owns the edits in the clone |
| 0 | `day-cap`, `pull-request-cap`, `nothing-to-do` | Nothing may or needs to start |
| 1 | `unpublished-work`, `bot-job-invalid`, `questions-unreadable`, `item-unreadable`, `day-unreadable`, `packets-unreadable`, `review-unreadable` | A record of the factory is open or does not read |
| 1 | `tracker-unknown`, `pull-requests-unknown`, `ci-unknown` | A query failed. Nothing is counted |
| 1 | `bot-disabled`, `bot-paused` | The bot is switched off or paused. The message holds the command that lifts it |
| 1 | `setup-failed`, `setup-timeout`, `setup-dirty`, `fetch-failed`, `reset-failed`, `baseline-failed`, `baseline-missing`, `config-unreadable`, `drain-stopped`, `host-not-active`, `claim-stuck`, `tree-build-timeout`, `host-file-invalid`, `queue-move-failed`, `request-vanished` | The host failed, not the ticket. The claim stays and no attempt is added |
| 4 | `no-ci`, `approval-needed`, `tracker-token-is-author`, `push-token-left`, `skilled-link-changed`, `git-pointer`, `git-config`, `field-invalid` | A person has to change something |
| 1 | `pull-query-failed`, `checks-read-failed`, `diff-read-failed`, `spec-read-failed`, `ticket-read-failed`, `review-rules-read-failed` | A rule could not read what it judges by. A claim that met this is kept |
| 1 | `design-unavailable`, `capture-failed`, `export-failed` | A step of a design check failed on this host or at Figma |
| 4 | `item-answer-changed` | The answer was changed or taken back while the cycle ran. The next cycle reads the new one |
| 4 | `standards-invalid` | `F/standards.json` does not read |
| 4 | `profile-unapproved` | A command or a preview of committed settings waits for `approve --profile`. A design check keeps its place and counts no try |
| 1 | `secret-store-unreadable` | The keychain or the secret index does not read |
| 4 | `secret-unknown` | The vault holds no secret under a name of the profile |
| 4 | The words of section 9 | The host check refuses |
| 4 | `locked`, `inside-bot-run`, `inside-ai-session` and every profile refusal | The cycle never began |

`locked` says that another process holds the repository. A publish job that the feeder runs holds the lock too.

A design check tells its task `Design parity: queued`, with the word of what holds it, or that the creator is not allowed. When ClickUp does not give the list, `status` shows `tracker-unknown` and the list is read again after `pollSeconds`. Any other fault of the listing while a bot runs is shown as its own word or as `arrivals-failed`, and the next cycle lists again. A requested task that is gone is shown as `task-gone`. `evidence-missing`, exit 4, says that a record the cycle needs for an item is gone.

A `standards` item files its rule issues before it leaves `working`. A GitHub refusal there ends the cycle with its word and keeps the item for the next one. An issue whose text holds a secret or no longer gives back its rule is not filed and `status` shows `issue-not-filed` with `secret` or `rule-text-changed`.

---

## 9. HOST CHECK

The host check runs at the start of each cycle and again after a reset. It builds the start command of each bot and judges that command, because no config file shows the connectors of an account. It starts no bot.

| Word | Refuses |
|---|---|
| `clone-missing` | The profile's clone has no `.git` |
| `runtime-tree-missing`, `runtime-tree-writable` | The Skilled tree the host runs from is absent, or lies in the clone, in `F/trees/`, in `/tmp` or in `TMPDIR` |
| `secret-in-file` | A factory secret lies in the file store |
| `drain-job-installed`, `clone-job-installed` | A drain job or a job on the clone is installed, or a job file does not read |
| `identity-mismatch`, `clone-state-root-set`, `question-days-mismatch` | The clone's `bots/config.json` names another repository or a `stateRoot`, or its expiry days differ from `limits.questionDays` |
| `codex-network-open` | A Codex start command or the clone's `.codex/config.toml` opens the network or asks for full access, or that file does not read |
| `codex-web-search-live` | A Codex start command lacks `web_search="disabled"` |
| `connector-configured` | A start command can reach a connector, or the clone's `.codex/config.toml` names a server |
| `launch-unlocked` | Any other part of the locked start is missing, the definition opts out of it or `sandbox.provider` is not `off` |
| `run-limit-too-high` | A bot's `budget.timeoutSeconds` is higher than `limits.runSeconds` |
| `capture-unavailable` | A Linux host lacks a tool of the capture lock. The detail names the tool and the package that carries it |

The check shows that each lock is in the command. No paid run has shown yet that a CLI honors it.

### The `lock-config` result

`lock-config` is the row that a paid reach run records on whether a locked Codex run loads the servers of the clone's own `.codex/config.toml`. It has not been measured, so no Codex version is recorded. Until then a clone whose `.codex/config.toml` names any server is refused as `connector-configured`. When the run has happened, its result holds for the Codex version it was measured with, so measure again before you trust a new one.

### The capture lock on Linux

A design check photographs a page under the lock of the host. On macOS that lock is a seatbelt profile. On Linux it is bubblewrap over a root that holds only the system folders to read and the one capture folder to write. Each run starts in a network space of its own with nothing but its loopback in it. A normal user cannot enter the network space of another process. The preview and the browser therefore reach each other through wrappers that run inside their locks and forward bytes over a unix socket in a bridge folder. Only those two locks bind that folder. The browser keeps its own sandbox inside that lock on Linux.

A Linux host needs two programs for a capture. The package `bubblewrap` carries `bwrap`. The package `chromium` carries the browser on Debian. On Ubuntu that package carries a snap wrapper, which cannot run inside the lock and is refused by name. The `google-chrome` package carries a browser outside snap there. Fonts for the pages stand in the system folders and are read from there. A browser build or a node install outside the system folders is bound with its install folder, so the libraries of the browser and the tools beside node stand inside the lock. A host without one of these programs is refused as `capture-unavailable` with the package named.

Inside a Docker container the nested lock needs a fresh `/proc` of its own, which the masked paths of a plain container refuse. In the trial such a container had to run privileged. Adding the Docker option `systempaths=unconfined` got the lock past the fresh proc in a hardened container. It then stopped at the hostname step under the seccomp profile of the bots image. The capture refuses in a container that does not allow the lock. The refusal carries the words of bubblewrap with the setting named. It should also run with an init that reaps ended processes, such as the init of Docker, so helpers of an ended lock do not stay behind as zombies. On a plain Linux host no container setting of that kind is needed, but a host that forbids user namespaces to normal users refuses the lock in the same way. Ubuntu can forbid them through AppArmor. Ubuntu 26.04 also loads the AppArmor profile `bwrap-userns-restrict`, which takes every capability from what runs inside `bubblewrap`. The lock starts there and the sandbox of the browser does not, so the capture ends with `capture-failed` and names that profile. A comparison uses pictures of one system only, because fonts are drawn differently on macOS and on Linux. Liberation Sans stands for Arial and for Helvetica on Linux. Liberation Serif stands for Times New Roman there. Liberation Mono stands for Courier New there. The capture accepts those stand-ins and refuses a font that no installed font covers.

---

## 10. PUBLISH FLOW

The job's `mode` is `open` (new branch and pull request), `update` (one commit onto an existing pull request) or `comment`. For `open` and `update`, `publish` takes the lock, checks the clone against its baseline and the approval, builds the tree, runs the guard, commits under `refs/factory/jobs/<job-id>`, pushes that one commit, writes the pull request or comment and records the result in the job. Each step is written before it starts and first looks whether it is already done. The push never uses force, and a remote head that moved ends the job as `head-moved`. A `comment` job makes no commit and no push. It checks the head of the pull request and posts the text.

A job with `sourceCommit`, made by a design repair, publishes that very commit. It must lie under `refs/factory/parity/`. It opens a new pull request into `baseBranch`, the branch that was checked, and goes on only while the checked commit is still in it. A refused job can store a `detail`.

`publish` also refuses a branch outside the template or equal to the base, `main`, `master` or the remote default (`branch`), a closed pull request (`pull-request-closed`), an `update` of a pull request whose head is in another repository (`pull-request-foreign`) and a run that opted out of the locked start or whose run record cannot be read (`launch-unlocked`). Only a job with `runId` null, which a person makes by hand, needs no run record.

A bot with the stop `plan` publishes a change only after a person approved the job's question. The answer's first word has to be `approve`, in lower case, and an answer from a standing grant or with the scope `deny` does not count. Otherwise the job ends as `not-approved`. A `comment` job asks for no approval.

---

## 11. GUARD

The first rule that hits gives the word, in this order.

| Word | Refuses |
|---|---|
| `diff-size` | More changed files than `maxDiffFiles` or more added and removed lines than `maxDiffLines` |
| `file-size` | A file over 1 MiB |
| `submodule` | A submodule or nested repository |
| `symlink` | A link that is absolute, leaves the tree or can lead into `.git` |
| `secret-file` | `.env*`, `*.pem`, `*.key`, `*.p12`, `*.pfx`, `id_rsa*`, `id_ed25519*`, `.npmrc`, `.netrc`, without regard to case |
| `rule-file-edit` | A change to a rule file of `sk-code` that this bot may not edit |
| `protected-path` | The built-in list or `protectedPaths`, compared without case |
| `path-not-allowed` | A change outside `allowedPaths` and `specTrack` |
| `not-changed-by-branch` | For a design repair only: an edit or deletion in a file the checked branch did not change, or a repair whose branch files are not known. A file the repair creates itself counts as its own |
| `measuring-attribute`, `fixture-switch` | For a design repair only: a change to an attribute the comparison measures by, or an added switch of a preview address |
| `test-deleted` | A deleted file on a test path |
| `test-skipped` | An added skip marker on a test path |
| `secret` | A known stored value or a token shape in added lines or paths |
| `packet-unfinished` | The item's packet is not `Complete` or still holds a template value |

The built-in protected list covers `.github/`, `bots/`, the runtime folders (`.agents/`, `.claude/`, `.codex/`, `.opencode/`, `.pi/`, `.vibe/`), `opencode.json`, `.skilled/bin/`, `.skilled/hooks/`, `.skilled/scripts/git-hooks/`, `.githooks/`, `.husky/`, `.mcp.json` and at any depth `AGENTS.md`, `AGENTS.override.md`, `CLAUDE.md`, `CLAUDE.local.md`, `.gitattributes` and `.gitmodules`.

For a bot with the stop `protected-path`, a person can approve a protected path by naming it exactly in the approved question. A file under `.github/workflows/` can never be approved.

### Known limits

- The guard reads the tree and runs no code. CI on the pull request is the only test proof.
- Test paths and skip markers are fixed lists. A test weakened in another way passes.
- The secret scan finds stored values and known token shapes in added lines and paths. Other secrets pass.
- The packet rule reads the status row and looks for template values. It reads no review verdict.
- Files that git ignores are not part of the commit, and nothing says that they were left out.
- A config entry that was already there when the clone baseline was taken is not refused. A hook that such an entry names can still run, and a filter it names runs while the tree is built, before `git-filter` refuses the path.
- A damaged `F/git-baseline.json` gives `baseline-missing` in every cycle until a person has looked at the clone and removes the file. The next reset writes a new one.
- If someone resets the branch to an older commit while a push runs, the push still goes through and brings the removed commits back.
- Closing words such as `Fixes #7` in a title stay live. The pull request takes the title as written, apart from mentions, CI skip words, control characters and anything past 200 characters, and a squash merge can carry it into a commit message, where GitHub acts on such words.
- An answer that GitHub repeats on every try, such as a 422 when the pull request is opened, reads as `github-unavailable`. The job stays open until a person acts.
- Refusing `publish` inside a bot run is not a security boundary.
- The keychain does not separate the programs of one user.
- After a hard kill, a push token file can stay under `F/bots-state` for up to an hour, where a sandboxed Codex run can read it. The next `publish` removes it.
- While something holds the clone, a refusal over a bot definition or a config stays, also when the base is already repaired. Answer the open question or finish what `status` names.
- A bot's CLI that is missing on the host reads as `launch-unlocked`, which the feeder cannot tell from a fault of the base. While nothing holds the clone, each such cycle resets it and runs `commands.setup` again.
- A question of an item that has already ended holds the clone until it is answered or expires.
- A resumed run that edited files and then lost its executor, for one by a provider limit, ends the item as `parked-changed`. Nobody approved the files as they stand then, so the work needs a new attempt and a new approval.
- A `clickup` ticket with more than 100 comments newer than the factory's own can get one of them twice.

---

## 12. VALIDATION

```bash
cd .skilled/skills/system-skilled-bots/runtime && npm run typecheck && npx vitest run tests/factory-
```

Expected result: the type check prints nothing and every `factory-*` suite passes.

---

## 13. RELATED

- [Runtime overview](../README.md)
- [Runtime tests](../tests/README.md)
- [Scripts](../../scripts/README.md)
