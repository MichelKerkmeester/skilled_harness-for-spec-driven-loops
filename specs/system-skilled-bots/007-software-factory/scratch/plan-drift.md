# Plan drift of phases 005 to 009 against the built phase 003

Read on 2026-12-22 from the uncommitted code of this worktree. Phase 004 is not built, so its parts are compared as planned. No plan was changed. "Ran" means that I called the built function and read its answer. "Read" means that I read the code.

`factory/` is `.skilled/skills/system-skilled-bots/runtime/factory/`. The first point of each phase matters most.

| Phase | Points |
|-------|--------|
| 005 | 7 |
| 006 | 8 |
| 007 | 5 |
| 008 | 7 |
| 009 | 6 |

---

## Contract first

These lines reach more than one phase. Fix them in `shared-contract.md` before the plans.

1. **Section 5, bot job.** Say that `inputs` holds bare file names that lie in `F/job/input/`. Say that `commands` leaves out a command the profile does not have. `parseBotJob` refuses a path in `inputs` and a `null` in `commands` (ran). The profile holds `null` for a missing command, so phase 004 may not copy it as it is.
2. **Section 5, ending words.** Add the job result `refused:pull-request-closed`. The feeder then reads the pull request and uses the row for merged or closed. Without it a pull request that a person merged during a run ends as `failed`.
3. **Section 3, paths.** Add `commit-index/` (the temporary index of `buildTree`) and `refs/factory/pull/<number>` of phase 006.
4. **Section 5, texts.** Add one rule: job text in mode `open` and `update` is shown as quoted code. Text in mode `comment` goes out as it is, so its maker escapes it.
5. **Section 4 or 7.** Say that `.github/workflows/` stays refused even when a person approved the path.
6. **Section 5, results.** Say that `tree-build-timeout` leaves the job open for the next start, as the `github-` words do.

---

## Phase 005

1. **The bodies do not say where the inputs are.**
   - Plan: "Its inputs name the diff, the list of changed files, the review rules and the packet's spec."
   - Built: `inputs` can hold bare names only (ran). The reviewer sees `diff.patch` and no folder. Its working folder is the clone, so it would look there and end `blocked`.
   - Amend: add to the review body "The inputs lie in the folder input beside the job file."
2. **The proof of `not-approved` can end as `nothing-to-publish`.**
   - Plan: "A publish job with `questionId: null` ends `not-approved`", with 0 paid runs.
   - Built: the publisher asks for the approval in `guard`, after `buildTree`. A clean clone returns `nothing-to-publish` before that (read).
   - Amend T025: change one allowed file in the clone before the job starts.
3. **A merged pull request reads as a failed review.**
   - Plan: only `head-moved` is named for a comment job.
   - Built: a comment job on a closed or merged pull request ends as `refused:pull-request-closed` (read). The contract turns each `refused:` into `failed`.
   - Amend `onResult` with contract point 2 above.
4. **The index files of `create.sh` can be refused.**
   - Plan: "Change nothing outside the packet except the index files create.sh writes."
   - Built: a changed path outside `specTrack` needs an entry in `allowedPaths`, else `path-not-allowed`. `create.sh` also refreshes the `graph-metadata.json` of the track above when that file exists (read). For the default track that is `specs/factory/graph-metadata.json`.
   - Amend the ticket body: name only index files inside `<spec_folder>` and put any other one back.
5. **`renderReview` has to do more than the plan lists.**
   - Plan: it escapes "markdown links, images, HTML and mentions".
   - Built: `buildComment` sends comment text unchanged (ran with an `@` name and a tag). A lone carriage return also ends a line, which a review of phase 003 found.
   - Amend T013: also cover a lone carriage return and a heading or fence at the start of a line. The job marker needs no work, because the publisher takes it out.
6. **The length limit is planned twice.**
   - Plan: the comment is cut "at 60,000 characters, a constant and our choice".
   - Built: `TEXT_MAX` in `outgoing-text.ts` is 60,000 too and `buildComment` cuts there.
   - Amend: export that constant and use it. Keep the line that says how many findings were left out.
7. **Part of the review record's place exists.**
   - Plan: add the path of the review record to `factory-state.ts`.
   - Built: `FactoryPaths.reviews` is there.
   - Amend: add only a `reviewFile` function beside `itemFile`, plus the type and parser.

---

## Phase 006

1. **Most of T016 is built.**
   - Plan: the publisher gets six steps for a bot tree.
   - Built in `publisher.ts`, `commit-build.ts` and `diff-guard.ts`: the pointer check with `commondir`, `git-head`, leaving out recorded links and folders, the guard against the work commit, a protected path by its whole name, no `allowedPaths` entry for an approved path, workflows always refused, `head-moved` and the push without force.
   - Missing: the check that git lists the tree on its recorded branch and the word `refused:link-replaced`.
   - Amend T016 to those two and cases that prove the rest from a real bot tree. Both go before `buildTree`, because it drops a recorded link by its name and does not look at what stands there.
2. **The commit rule of `checkDiff` blocks a check over several commits.**
   - Plan: "The branch changes a path on the publisher's protected list, compared with the base."
   - Built: when `tree` is a commit, `parent` must be the full id of its only parent. Else the answer is `tree-build-failed`.
   - Amend T019: list the changed names between the merge base and the head and ask `isProtectedPath` for each. Do not call `checkDiff` for it.
3. **T014 repeats reads and misses one.**
   - Plan: "Add reads for the pull request's state and head repository, the check results of a commit".
   - Built: `pull(number)` gives state, head commit and head repository. It does not say whether the pull request was merged, which the first row of the start table needs.
   - Phase 004 reads the checks of the base and phase 005 reads the checks of a head, so the checks read is planned three times.
   - Amend T014: add `merged` to `PullRequest`, the suites, the required checks and the log. Reuse the checks read of phases 004 and 005.
4. **A path with a space can open the wrong file.**
   - Plan: the fixer's question "names each file by its full path".
   - Built: the guard takes text in backticks whole and splits everything else at spaces. `my docs/AGENTS.md` without backticks opens `docs/AGENTS.md`.
   - Amend the body: "names each file by its full path in backticks".
5. **The body does not say where the inputs are.** Same as phase 005, point 1. The fixer works in a bot tree, so it is even further from the files.
6. **A pull request closed during the fix.** The endings table has no row for `refused:pull-request-closed`. Its general row would make a merged one `failed`. Add the row of contract point 2.
7. **The private ref is not in the contract.** `refs/factory/pull/<number>` is only in this plan. Add it as contract point 3 says.
8. **The protected list is not exported.**
   - Plan: a test checks that the protected list holds each instruction file.
   - Built: only `isProtectedPath(path, entries)` is exported. Every entry I tried passes it (ran).
   - Amend T017: call it with an empty list for each instruction file.

---

## Phase 007

1. **`bots setup factory` leaves out two protections of `factory.cjs`.**
   - Plan: `.skilled/bin/bots.cjs` parses the command and starts the steps of `factory/setup.ts`.
   - Built: `factory.cjs` sets `TSX_DISABLE_CACHE=1` and gives `tsx` the runtime's own `tsconfig.json`. `registerLoader` in `bots.cjs` does neither (read). A review started `bots list` in a folder with a planted `tsconfig.json` and its code ran. `scripts/bot-check.cjs`, which setup also runs, has the same call.
   - Amend T014: give both calls the runtime's `tsconfig.json` and set the variable before the loader. This is an open P0 of the phase 003 review and is better fixed before phase 005.
2. **A written profile can be refused by its own parser.**
   - Plan: `setup`, `lint` and `build` are "Empty" for several manifests and the values of `profile.json` become the proposal.
   - Built: a missing command must be left out. An empty text and `null` are both `field-invalid` (ran). `parseProfile` returns `null` for a missing one, so its own output does not parse again (ran). `tokenSecret: null` is refused too (ran).
   - Amend T007 and T011: leave out empty fields. Take the proposal from the raw file and compare two parsed profiles without `clone`.
3. **Git is asked before the git pointer is checked.**
   - Plan: the reader runs `git show HEAD:bots/factory.json` in the clone.
   - Built: `loadProfile` is the first step of `publish` and `checkCloneState` checks the pointer later. Phase 003 checks the pointer before any git command, because git follows a redirected `.git`. `pointerProblem` is not exported.
   - Amend T005: export the pointer check, run it first when a baseline exists and use `gitPins` with `gitEnv`.
4. **The test path rule is not exported.**
   - Plan: `allowedPaths` uses "a test path, by the rule of the publisher's guard".
   - Built: `TEST_PATH` is private. `isProtectedPath` can be used for folders as it is (ran for `.skilled` and `.github`).
   - Amend T033: export one `isTestPath` from `diff-guard.ts`.
5. **The App key command is planned twice.**
   - Plan: T022 writes the command that turns the App key into base64 of DER, with `openssl pkey`.
   - Phase 003 T004 writes the same text in the same guide with `openssl rsa`. It is not in the guide yet.
   - Amend T022: link to that paragraph. Use one command in the setup text and the guide.

---

## Phase 008

1. **The pull request table will show as raw code.**
   - Plan: `parity-report.ts` makes "the page, the picture sheets and the pull request table".
   - Built: `buildPullRequestText` puts all job text in a code block inside a quote. A Markdown table comes out as `>     | a | b |` (ran).
   - Amend: write the pull request part as plain text columns or send it as a comment job after the pull request is open. Do not weaken the quote for the other bots.
2. **The clone check refuses a source commit.**
   - Plan: with `sourceCommit` the publisher reads no work folder and `baseCommit` is the start commit on a person's branch.
   - Built: `publishChange` calls `checkCloneState(place, parent)`, which wants HEAD at that commit. The clone is somewhere else, so the job ends as `refused:git-head`.
   - A second round has the same trap: HEAD of its tree is the last round commit and the parent is the start commit.
   - Amend T025: call it with the head of the baseline and skip `buildTree`. In T023 pass the expected HEAD and the parent as two values.
3. **T023 is mostly built and T002 looks for a name that is not there.**
   - Plan: "Take the parent commit as an argument" and T002 searches for `buildCommit`.
   - Built: `buildTree(place, parent, ours)` and `commitTree(place, { tree, parent, message, ref })`. Nothing is called `buildCommit`.
   - Amend T023 to the ref names and their test. Use the two real names in T002 and in the inventories.
4. **The guard has no input for the parity rules.**
   - Plan: T024 changes `diff-guard.ts` only.
   - Built: `DiffGuardInput` holds the trees, part of the profile, the packet, the question and the secrets. The measuring attributes and the fixture switch are not in it and the publisher runs the guard again before the push.
   - Amend T024: add one optional field and name the callers that fill it, `rules/parity.ts` and `publisher.ts`.
5. **The body does not say where the inputs are.** Same as phase 005, point 1.
6. **A repeated round stops on its own ref.**
   - Plan: a killed step is done again.
   - Built: `commitTree` refuses a ref that exists, as `tree-build-failed`.
   - Amend T026: look with `readCommit` first and take that commit.
7. **The map's path is not in the contract.** `bots/design-map.json` is only in this plan. Add it to contract section 12. It is already protected (ran).

---

## Phase 009

1. **`rule-file-edit` cannot be decided with what the guard gets.**
   - Plan: T007 changes `diff-guard.ts` only and the scope table does not name `publisher.ts`.
   - Built: the guard knows neither the bot's rule, nor its stops, nor `ruleChanges`. The publisher knows them.
   - The order matters too. A path under `.skilled/` without an entry ends as `path-not-allowed` and one under `.skilled/bin/` as `protected-path`, before a rule added at the end is asked.
   - Amend T007: add `publisher.ts` to the scope, add one field to `DiffGuardInput` and ask the new rule before `protected-path`.
2. **The key check breaks once the text is made safe.**
   - Plan: the key must equal "the one worked out from the rule file and rule text in the body".
   - Built rule for bot text: quoted as code, attribution words replaced and long text cut. A text read back from such a body is not the first text.
   - Amend T009 and T010: fix one reversible form for the rule file and the rule text, take the quote marks off before the key is worked out and refuse a rule text that the form would change.
3. **Nothing makes the issue text safe.**
   - Plan: only marker strings are removed and the secret scan runs.
   - Built: titles and quotes are cleaned by private functions in `outgoing-text.ts` and an issue does not pass through them. An `@` name, a link or HTML of the model would work in the issue.
   - Amend T010: build the issue in `outgoing-text.ts` with the same title cleaning, quote and scan.
4. **The App can be named by its client id.**
   - Plan: "`performed_via_github_app.id` equals `identity.appId`".
   - Built: `identity.appId` may be a number or a client id and `findOwnComment` accepts both. With a client id the planned test never passes and no rule issue becomes a ticket.
   - Amend T009: export that check from `github-client.ts` and use it.
5. **The issue calls would exist twice.**
   - Plan: T008 lists and creates issues in `tracker-github.ts`.
   - Built: `github-client.ts` holds the tokens, the page limit, the time limit and the failure words and its call and list helpers are private.
   - Amend T008: put both calls in `github-client.ts` and call them from the adapter.
6. **The body does not say where `rule.json` is.** Same as phase 005, point 1.
