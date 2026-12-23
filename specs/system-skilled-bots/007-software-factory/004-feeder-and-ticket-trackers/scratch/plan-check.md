# Plan check: phase 004 against the built phase 003

Read on 2026-12-22 from the uncommitted work of phase 003 on `8d2317fcf78`. Phase 003 was not closed yet, so the names have to be read once more at the start. `RT` is `.skilled/skills/system-skilled-bots/runtime`. Every row is a proposal. The lead approves it or turns it down by its id in the arguments of `workflows/build-feeder.js`, and the script does not start while one is undecided. Plan and spec were not changed.

## Differences that need an amendment

| Id | The plan expects | Built | Smallest amendment |
|----|------------------|-------|--------------------|
| P01 | The GitHub adapter uses the phase 003 client | `GithubClient` has only `token`, `pullsOfBranch`, `pull`, `createPull`, `findOwnComment`, `createComment` and `withPushToken`. `send` knows `GET` and `POST` only. Its `list` and `call` are not exported. No issue, label, event, permission, open pull request or check read exists | Add `RT/factory/github-client.ts` and `RT/tests/factory-github-client.vitest.ts` to the files of this phase. Only new methods, the old ones stay |
| P02 | `prepareClone` fetches with the `read` token | The git credential helper reads a token file, and only `withPushToken` writes one, always with the `publish` token | Add `withReadToken`, which shares the code. The read token then lies in the token folder for the length of the fetch. Contract section 8 calls the push token the one credential that is ever in a file, so that sentence needs one addition |
| P03 | Merged gives `done`, closed gives `failed` | `PullRequest.state` is `open` or `closed`. Nothing says merged. The fake has no merged state either | Add `merged: boolean` from `merged_at` to `PullRequest` and to the fake |
| P04 | `prepareClone` resets and writes the baseline | `takeGitBaseline` records the git config as it finds it. A config key a bot added before the reset would then count as clean for the publisher. `buildTree` also asks its caller to check the clone state first, because git runs a filter program that the config names | When a baseline exists, call `checkCloneState` with the current HEAD before the first git command that can run a filter. Refuse on `git-pointer` and `git-config`, exit 4, clone untouched |
| P05 | Host words `setup-failed` to `claim-stuck` | `takeGitBaseline` also answers `baseline-failed` and `config-unreadable` | Treat both as host failures, exit 1, claim stays |
| P06 | A dirty clone is saved before a reset | A bot that commits leaves a clean status, and the reset drops its commit | Call the clone dirty when its tree differs from the `baseCommit` of the old `job/current.json`, or from HEAD without one. Use that commit as the parent of the kept commit |
| P07 | `job/current.json` holds `commands` | The profile gives `null` for a missing `setup`, `lint` or `build`. `parseBotJob` accepts a text or no key and refuses `null` | Leave out the keys that are `null` |
| P08 | Plan and ending comments pass the secret scan of `outgoing-text.ts` | `buildComment` takes a `PublishJob` and ends with the marker of the publisher. Quoting and scan are private | Add `buildTicketComment` to `RT/factory/outgoing-text.ts` with a case in its suite |
| P09 | A `start` proposal holds item id, bot id, key, prompt, inputs and `workCommit` | A new item also needs `kind`, `source`, `title` and `url`, or `parseWorkItem` refuses it. The context of contract section 2 names no way to list tickets | Add `item` to the `start` proposal and `trackers` to the context |
| P10 | `onResult` gives one `Ending` | A `done` run needs a job first and its ending words come after the publish | The feeder calls `onResult` twice, once with the answer and once with the job result. The first `Ending` of a `done` run carries the job and the state `working` |
| P11 | Tests start the verbs as processes | `factory.cjs` has no switch for a fake tracker, another vault, a local remote or an ancestor list. Under a coding CLI `cycle` and `run` would always refuse | Add `RT/tests/support/factory-feeder-driver.cjs`, in the form of `factory-publish-driver.cjs`. Cases that need no fake still start `factory.cjs` |
| P12 | The feeder takes its fetch and vault options as arguments | The client takes `apiBase` and uses the global fetch. The publisher has the seam `PublishVault` with `list`, `read` and `known` | Take base addresses and one `PublishVault` in place of a fetch and keychain options |
| P13 | A line `retry` with `claim-orphaned` never ran and waits | A definition with `recovery: true` makes the drain answer `retry` with `claim-recovered`, and that run had started. The plan does not name it | Settle it as a run that started. It then ends `failed` |
| P14 | `launch-unlocked` when section 9 has no locked start | A `sandbox.provider` other than `off` in the clone's `bots/config.json` sends the run through `lib/sandbox.ts`, which builds another command and never passes the job folder | Refuse such a config as `launch-unlocked` |
| P15 | The publish result decides the next step | `publish` exits 4 for a decided job and also for `locked` or a profile refusal that leaves the job open. It writes branch, head and pull request into the item file | Read the job file after the process ends and never judge by exit code. Read the item file again before the feeder writes it |
| P16 | `item-unreadable` | `readFactoryJson` says `missing` or `unreadable` and `parseWorkItem` says `item-invalid` | Print `item-unreadable` for `unreadable` and for `item-invalid` |
| P17 | Exit 1 for query and host words | `factory.cjs` prints exit 4 for every word that is not in its set `FAILURES`. `READ_VERBS` holds `check` only | Add the exit 1 words of the plan to `FAILURES` and `status` to `READ_VERBS`. Hold words with exit 0 come back as a good result |
| P18 | `creator.id` in `allowedAuthors` and App id equal to `identity.appId` | `allowedAuthors` holds texts and ClickUp sends a number. `appId` may be a client id text | Compare as text, GitHub names without case. Take over the App test of `findOwnComment` |
| P19 | A GitHub tracker has a `scope` | The client is bound to the profile's repository, and `parseProfile` does not compare the two | Refuse another scope as `field-invalid` with `trackers[n].scope` before the first call |
| P21 | Step 15 names a stuck claim only | `drainQueue` can also refuse as a whole, as `drain-stopped` or `host-not-active`, with no line. The request is then back in the inbox, and `drain-stopped` can follow a run record that failed as `executor-unavailable` | Print the word, exit 1, keep claim and request. The recovery table treats a record with `executor-unavailable` like a provider outage. A request that stays claimed gives `claim-stuck` |

## Tasks that change

| Task | Finding | Proposal |
|------|---------|----------|
| T003, T034 | `scratch/locked-launch.md` of phase 003 does not exist yet. T034 of that phase writes it | The builder reads the row when he starts. Without a row the refusal is built, which is the safe side |
| T004 | A whole run takes long | Take the closing numbers of phase 003 when nothing under `RT` changed since. Each builder counts his own suites before his first edit |
| T011 | The world has an empty tracker list, no `bots/` folder, no `factory-review` bot and an origin that no test can fetch | The world gets options for them. Fetch takes a test address and `gitPins(true)`. The old calls keep their result |
| T017 | `lastEnding` is parsed with `word`, `reason`, `runId`, `at` and `tracker` | Only the check is left. `records.ts` stays as it is |
| T028, T035 | `bots.cjs ui` asks the program in `BOTS_UI_BIN` for `--version` and wants the right contract number | The stub answers that call first |

## Agrees with the plan

- `readFactoryJson`, `itemFile`, `jobFile`, `factoryPaths` and `acquireFactoryLock` are there. A child joins the lock only as a direct child of the one living holder, so `publish` starts with `node` and no shell.
- `FactoryPaths` has no entry for `trees/` or the token folder. The host check and the feeder join them from `root` and from `identityStatePaths(...).base` with `RUN_TOKEN_FOLDER`.
- The result line, the publish results, the item states and the ticket states use the words of the contract. `flaky` is a known word that a ticket bot may not use.
- `planDigest`, `commitTree` with a free ref name, `buildTree`, `readCommit` and `gitEnv` fit the kept work and the plan digest. `gitEnv` already sets `TSX_DISABLE_CACHE`.
- The functions of `lib/` that the plan names exist and are exported. `buildRequest` is in `lib/request-record.ts`. Two line numbers moved: `sweepRunTokens` to 410 and `lineageCommandBuilder` to 1077.
- The locked commands match contract section 9. Codex also gets `features.plugins=false` and `features.memories=false`. The job folder must exist before the Claude command is built.

## One choice for more work side by side

P20: `feeder.ts` holds the cycle and the functions behind five verbs, so one builder after the other has to write it. A second file `RT/factory/person-verbs.ts` for `runLoop`, `approveBot`, `answerQuestion`, `readStatus` and `openApp` lets two build at once. It needs one row in contract section 2 first. The script does it only when P20 is approved.

## What stays with the lead or the operator

- Approve or refuse P01 to P21. P01, P02, P09, P11 and P20 change files or shapes that the contract or `spec.md` names, so that text is changed first.
- Close and commit phase 003 before the start, or the check that `lib/` is unchanged shows its edits.
- Mark the acceptance rows, `implementation-summary.md` and the status fields and make the commits.
- The two open tracker questions of `spec.md` section 10 need one call each on the scratch list and repository.
