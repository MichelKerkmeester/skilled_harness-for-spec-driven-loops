---
title: "Tasks: Phase 3: repo-profile-and-publisher"
description: "Ordered tasks for the locked starts, the profile reader and the publisher, each with one file and one check, from the entry gate to one live publish."
trigger_phrases:
  - "repo profile and publisher tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 3: repo-profile-and-publisher

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:notation -->
## Task Notation

| Prefix | Meaning |
|--------|---------|
| `[ ]` | Pending |
| `[x]` | Completed |
| `[P]` | Parallelizable |
| `[B]` | Blocked |

`RT` is `.skilled/skills/system-skilled-bots/runtime`. `DL` is `.skilled/skills/system-deep-loop/runtime`. `S` is `.skilled/skills/system-skilled-bots/scripts`. `P` is `specs/system-skilled-bots/007-software-factory`. A `vitest` command runs in `RT`, or in `DL` when the command says so, as `npx vitest run <file>`, and "passes" means that it prints `Test Files  1 passed (1)` and exits 0. The tests in a suite are written with the code they prove, in the same task.

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`. A `[x]` task appends `[VERIFIED_AT:<sha>]` naming the commit its Verify ran at, plus `:<digest12>` copied from the `expected_digest` detail EVIDENCE_STATE_FINGERPRINT prints with `--digests` when `spec.md` declares a Watch Set.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

### Gate
- [x] T001 Read P10 and the operator's choice of the login keychain, and stop when either is missing (`P/002-factory-live-probe/probe-results.md`). Verify: `rg '^\| (P10|CHOICE-P10) \|' P/002-factory-live-probe/probe-results.md` prints two rows, the first with `no-go` and the second with `Login keychain`. Result: Both rows are there, `no-go` and `Login keychain`.
- [x] T002 Load `sk-code` for the code and `sk-doc` for the READMEs, and write down the numbers of both suites before the first edit (`P/003-repo-profile-and-publisher/scratch/baseline.txt`). Verify: `npm run typecheck && npm test` exits 0 in `RT` and in `DL`, and `rg 'Tests ' P/003-repo-profile-and-publisher/scratch/baseline.txt` prints two counts. Result: Counted at 8d2317fcf78 before the first edit: RT 3,559 passed and 9 skipped, DL 4,695 passed and 10 skipped, each after a rerun alone of the tests that failed under load (one in RT, three in DL). Both type checks exit 0.

### Locked starts, the first code of the phase
- [x] T029 Add the read-only lock and `options.readDir` to `buildClaudeLineageCommand` (`DL/scripts/fanout-run.cjs`). Change the pinned arguments in `tests/unit/combo-matrix.vitest.ts` and add the cases to `tests/unit/fanout-run.vitest.ts`. Verify: `cd DL && npx vitest run tests/unit/combo-matrix.vitest.ts tests/unit/fanout-run.vitest.ts` prints `Test Files  2 passed (2)`, with `--add-dir` only when a folder is given and no new flag in the two modes that may write. Result: 2 files and 265 tests pass. Taking the locked flags, the folder or the `read-only` limit away makes a test fail.
- [x] T030 Add the `web_search="disabled"` pin and `options.lockedStart` with the settings of `plan.md` section 3 to `buildCodexLineageCommand` (`DL/scripts/fanout-run.cjs`). Verify: the command of T029 prints `Test Files  2 passed (2)`, and `git diff DL/tests/unit/combo-matrix.vitest.ts` shows no change in the `cli-codex` case. Result: The same 265 tests pass and the pinned `cli-codex` case is unchanged. Taking away the search pin, either ignore flag or the limit to runs that ask for the lock makes a test fail.
- [x] T031 Ask for the locked Codex start and the `disabled` search in `lineageCommandBuilder` and `sandboxLineageCommand`, and pass `SKILLED_BOTS_READ_DIR` as `readDir` for Claude (`RT/lib/dispatch.ts`, `RT/lib/sandbox.ts`). Verify: `npx vitest run tests/dispatch.vitest.ts tests/sandbox.vitest.ts` prints `Test Files  2 passed (2)`, with a relative path and a missing folder both refused as `executor-command-invalid` and no child started. Result: Both files pass inside the six of T037. A relative path, a missing folder and a file are each refused with no child started. Each way of leaving the lock or the search pin out of `dispatch.ts` or `sandbox.ts` makes a test fail. The review made the relative-path case name a folder that exists, because the old case passed without the check.
- [x] T037 Add the key `locked_start`, `true` by default, and carry `false` through the posture, the runner and the run record to both builders. Codex then gets `--ignore-rules` alone and Claude no locked flag. Print the `INFO: locked-start` line, and add the key to `bot-template.txt` and to each document that lists or counts the keys (`RT/lib/definition.ts`). Verify: `npx vitest run tests/definition.vitest.ts tests/posture.vitest.ts tests/run-record.vitest.ts tests/bot-check.vitest.ts tests/dispatch.vitest.ts tests/sandbox.vitest.ts` prints `Test Files  6 passed (6)`, with cases for no key, `true`, `false`, `locked_start-invalid`, a stored record without the field, an approval that no longer matches after the edit and the exact command of both CLIs with `false`. `rg -l 'locked_start' .skilled/skills/system-skilled-bots/{USER-GUIDE.md,assets/bot-template.txt,skilled-bot-creation/README.md,skilled-bot-creation/references/bot-definition.md,feature-catalog/definition/bot-definition-contract.md} | wc -l` prints 5. Result: 6 files pass, 291 tests with 1 skipped, and 5 documents name the key. After review a run that is killed or refused early also records the opt-out. Taking the key out of the posture, the runner, the record check, the type check, the bot check or the way into the sandbox makes a test fail.
- [x] T032 Correct the documents that the lock makes untrue: the Claude command in both `loop-protocol.md` files, the reach of `apps` and of shared bots in `USER-GUIDE.md` section 3.3, which also names `SKILLED_BOTS_READ_DIR` and the way to opt out, and the Codex answer in the secrets part of `run-queue-and-answer.md`. Verify: `rg -l 'strict-mcp-config' .skilled/skills/system-deep-loop/deep-research/references/protocol/loop-protocol.md .skilled/skills/system-deep-loop/deep-review/references/protocol/loop-protocol.md .skilled/skills/system-skilled-bots/USER-GUIDE.md | wc -l` prints 3, `rg -c 'SKILLED_BOTS_READ_DIR' .skilled/skills/system-skilled-bots/USER-GUIDE.md` prints 1 or more, and `rg -c 'network egress, is UNKNOWN' .skilled/skills/system-skilled-bots/skilled-bot-execution/references/run-queue-and-answer.md` prints nothing. Result: The three counts are 3, 1 and nothing. The two compiled deep-loop command contracts hold a digest of the `loop-protocol.md` files, so they were built again, one line each. After review each document calls the effect of the lock planned, because no live run has confirmed it.
- [ ] T033 Run both whole suites on the finished lock and commit it alone, so that it can be reverted alone (`P/003-repo-profile-and-publisher/scratch/baseline.txt`). Verify: `npm run typecheck && npm test` exits 0 in `RT` and in `DL`, with no fewer tests than T002 counted. Open in one part: both suites are green (5471 and 4733 passed). The lock was committed in 9ea5a447cfb together with the private recipe change and lands with the whole factory in one commit, so it cannot be reverted alone. `locked_start: false` turns it off for one bot.
- [ ] T034 Operator: after phase 002 has finished with the clone, ask for two paid runs with a cap of four and for the trust entry of the clone, then prepare the markers, the two bots, `F/job/input/lock.diff`, the server `lock_probe` with its control and the lock tree of `plan.md` section 5: `git clone`, checkout of the lock's commit and `npm ci` for `system-deep-loop/runtime`, `system-skilled-bots/runtime` and `system-spec-kit` with its build. Then start both runs from a plain terminal and record command, exit status, log excerpt and verdict, and the row `lock-config` from the reach run (`P/003-repo-profile-and-publisher/scratch/locked-launch.md`). A `no-go` stops here for the operator. Verify: `git -C ~/.local/state/skilled-factory-lock-tree rev-parse HEAD` prints the lock's commit, `jq -c 'select(.subtype == "init") | [.tools, .mcp_servers]' <run folder>/stdout.log` of `lock-review` shows only read tools and no connector, the answer of `lock-reach` holds `web-search=absent`, the excerpt of its session file shows no web tool and no search result, `rg -c '^\| lock-(review|reach) \| go \|' scratch/locked-launch.md` prints 2 and `rg -c '^\| lock-config \| (reached|not-reached|no-verdict) \|' scratch/locked-launch.md` prints 1, with the control output, the line of the start by hand, `starts.log` of the run and the Codex version beside it. Waits for the operator. The two bot files and the diff are prepared in `scratch/lock-proof/`. No paid run was made.
- [ ] T035 Remove both markers, the two bots, the lock tree, `F/job/input/lock.diff`, the server `lock_probe` with its folder and the trust entry of the clone (`P/003-repo-profile-and-publisher/scratch/locked-launch.md`). Verify: `bots secret list` for the state root of the clone prints neither marker, `git status --porcelain` in the clone prints nothing, `codex mcp list` in the clone does not name `lock_probe` and `ls` finds neither the lock tree, `lock.diff` nor `~/.local/state/skilled-factory-lock-probe`. Waits for T034 and so for the operator.

### Other setup
- [x] T003 Add `factory/**/*.ts` to `include` (`RT/tsconfig.json`). Verify: `rg -c 'factory/\*\*' RT/tsconfig.json` prints 1. Result: the count is 1. `npm run typecheck` in `RT` exits 0.
- [x] T004 Export `parsePrivateKey`, let it also read base64 of DER as PKCS#1 and PKCS#8, name that form in its refusal text and change nothing else. Correct the App key command in `USER-GUIDE.md`, which says that the key needs the file store (`RT/lib/github-app.ts`). Verify: `npx vitest run tests/github-app.vitest.ts` passes with one new case for each DER form, and `rg -c 'github-app-key --store file' .skilled/skills/system-skilled-bots/USER-GUIDE.md` prints nothing. Result so far: the code and both DER cases are done and pass in `tests/github-app.vitest.ts`. `USER-GUIDE.md` section 9.4 stores the key as base64 of its DER form in the keychain, and the search prints nothing.
- [x] T005 Extend the fake with comment create and list, one pull request by number with its head, closed pull requests, a refused permission and one failing answer, all off by default (`RT/tests/support/fake-github.ts`). Verify: `npx vitest run tests/pull-request.vitest.ts tests/github-app.vitest.ts` prints `73 passed`, the 71 of before and the two of T004. Result: the two suites print `73 passed`.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

### State, records and profile
- [x] T006 Build the paths under `F`, atomic writes and the repository lock with join by a child, takeover of a dead holder and refusal `locked` (`RT/factory/factory-state.ts`). Verify: `npx vitest run tests/factory-state.vitest.ts` passes, with one test each for two starts at once, a child of the holder, a dead holder with a living child and a reused pid. Result: 13 tests passed. Four processes that raced for the lock of a dead holder were never inside together. After review a child also gets the lock when its parent lets go in the same moment.
- [x] T007 [P] Build the types and parsers of the work item, bot job, publish job and result line, and the plan digest over the packet's `spec.md`, without its status row, and `plan.md` (`RT/factory/records.ts`). Verify: `npx vitest run tests/factory-records.vitest.ts` passes, with one digest for two specs that differ only in the status row, another digest for any other change, a missing result line read as `failed`, an unsafe id refused and an `update` job without `expectedHead` refused as `job-invalid`. Result: done. The review fixed one gap: text behind a lone carriage return in the status row no longer escapes the plan digest. `factory-records.vitest.ts` passes 13 of 13 tests and the runtime typecheck exits 0.
- [x] T008 Build the profile parser with the contract's fields and defaults, `allowedPaths` of `plan.md` section 3, `unknown-key`, `field-missing` and `field-invalid` by dotted name (`RT/factory/profile.ts`). Verify: `npx vitest run tests/factory-profile.vitest.ts -t 'fields'` passes, with one wrong value for every field, an empty `allowedPaths` among them. Result: 96 tests passed under `fields`, with a wrong value for every field.
- [x] T009 Add the way from `--repo` to `F/profile.json` and its refusals (`RT/factory/profile.ts`). Verify: `npx vitest run tests/factory-profile.vitest.ts` passes, with a hostile `bots/config.json`, a set `SKILLED_BOTS_STATE_ROOT` and a set `GITHUB_REPOSITORY` that change nothing. Result: 130 tests passed in the whole file, the hostile config and environment among them. After review it also ignores git settings of the environment and refuses a linked profile, a folder others can write and a `clone` that holds the state folder.
- [x] T036 Add the refusal `secret-in-file` for `identity.keySecret` and each `tokenSecret`, from the vault row alone (`RT/factory/profile.ts`). Verify: `npx vitest run tests/factory-profile.vitest.ts -t 'secret'` passes, with a file row refused by name, a keychain row and a missing row accepted and no value in the output. Result: 5 tests passed under `secret`. A file row is refused by name and no value is printed.
- [x] T010 Build the program with `check`, `--repo`, `--json`, usage errors and the refusal `inside-bot-run` for every verb but `check`, and set `TSX_DISABLE_CACHE=1` before `tsx` is loaded (`S/factory.cjs`). Verify: `npx vitest run tests/factory-profile.vitest.ts -t 'cache'` passes, with a `check` that leaves no `tsx-` folder in an empty `TMPDIR`, `node S/factory.cjs check --repo .` prints `profile-missing` with the full path and exits 4, and `node S/factory.cjs nope` exits 2. Result: The `cache` test passed, and the same load without the variable does leave a `tsx-` folder. `check` printed `profile-missing` with the full path and exit 4, with `XDG_STATE_HOME` on a temporary folder, and `nope` gave exit 2. After review it no longer reads the `tsconfig.json` of the current folder, which could load a bot's code.

### Text and GitHub
- [x] T011 [P] Build the commit, pull request and comment text and the secret scan over each (`RT/factory/outgoing-text.ts`). Verify: `npx vitest run tests/factory-outgoing-text.vitest.ts` passes, with `validate-message.mjs` exit 0 for all three texts, a title that holds `[skip ci]` and `@name` cleaned, a changed plan named, a plan where only the status row changed not named and a planted vault value refused as `secret`. Result: done. The review fixed how the title is cleaned and now shows a bot's text in a pull request or an update comment as quoted code, so nothing in it acts. `factory-outgoing-text.vitest.ts` passes 19 of 19 tests. `validate-message.mjs` exits 0 for the commit message, the pull request body and a templated branch. It has no rule kind for a comment, so the comment is not run through it.
- [x] T012 [P] Build the three token purposes with the exact-grant check, and the calls for pull requests and comments with a page limit and time limit (`RT/factory/github-client.ts`). Verify: `npx vitest run tests/factory-github-client.vitest.ts` passes, with a wider grant refused as `github-auth`, a 422 on the mint as `github-permission-missing`, a 500 as `github-unavailable` and a marker written by another account ignored. Result: `tests/factory-github-client.vitest.ts` passes with 27 tests, nine of them from the review.

### Tree, guard and commit
- [x] T013 Build the test world: clone, bare remote, linked worktree, state folder, profile, vault key and job files (`RT/tests/support/factory-support.ts`). Verify: `cd RT && npm run typecheck` exits 0. Done: `npm run typecheck` exits 0, and a trial test read every record the world writes.
- [x] T014 Build the clone baseline and the checks `git-head`, `git-pointer` and `git-config` for the clone and for a linked worktree (`RT/factory/commit-build.ts`). Verify: `npx vitest run tests/factory-commit-build.vitest.ts -t 'clone state'` passes, with a moved HEAD, a redirected `.git` file, a planted `core.sshCommand` and a planted `filter.x.clean`. Done: the 15 tests of `clone state` pass, each case for the clone and for a linked worktree. The review added a refusal for a `commondir` file in the clone's git folder.
- [x] T015 Build the change list, the temporary index, the tree, the commit and the private ref (`RT/factory/commit-build.ts`). Verify: `npx vitest run tests/factory-commit-build.vitest.ts -t 'tree'` passes, with an `assume-unchanged` file included, an ignored file and a runner's link left out, a filtered path as `git-filter`, a nested repository as `submodule`, no hook run and HEAD, index and branches unchanged. Done: the 14 tests of `tree` pass. The review made a repository in the place of a file end as `submodule`, made a folder that became a link publishable and added a test that the guard judges exactly the paths the tree was built from. A copy without the git pins ran two planted hooks and failed the test.
- [x] T016 Build the guard rules of `plan.md` section 3 in their order (`RT/factory/diff-guard.ts`). Verify: `npx vitest run tests/factory-diff-guard.vitest.ts` passes, with one planted diff for each of the eleven words, one clean diff and the adversarial cases of `plan.md`. Result: done. `factory-diff-guard.vitest.ts` passes 54 of 54 tests, with a planted diff for each of the eleven words, clean diffs and every adversarial case. A file under `.github/workflows/` stays refused even with an approval, because the push token may not write it. The review closed a gap: an `ignore` line in `.gitmodules` hid a moved submodule from the guard. It also made the secret file names count without case and the secret scan read text with two bytes for each letter. A commit that does not stand on the parent alone is refused.
- [x] T017 Add the push of one commit id with the expected remote head, with `TSX_DISABLE_CACHE=1` beside `transportEnv` (`RT/factory/commit-build.ts`). Verify: `npx vitest run tests/factory-commit-build.vitest.ts` passes, with a moved head left as it was and reported as `head-moved`, push arguments that hold no `+` and no `--force` and a push environment that holds the variable. Done: the whole file passes with 35 tests, 6 of them for the push.

### Publisher
- [x] T018 Build `publishJob` for the mode `open`: lock, sweep of leftover push tokens, the check for `secret-in-file`, intents, approval check, branch name, commit, push, pull request, item and result (`RT/factory/publisher.ts`). Verify: `npx vitest run tests/factory-publisher.vitest.ts -t 'open'` passes, with one commit and one pull request for a clean diff, `nothing-to-publish` for none, `refused:branch` for a branch outside the template, a closed pull request not opened again and a file row for the App key refused as `secret-in-file` before any request. Done: the `open` tests pass (36 selected), among them one commit and one pull request, a restart after a GitHub error, a second attempt with a branch of its own and a leftover token of another job cleared. Fourteen planted trees also end with their word and leave the remote as it was. Rerun on 2026-12-23 after the suite was split into four files: `-t 'open'` on this file selects 16 and all pass.
- [x] T038 Refuse a job whose run record holds `lockedStart: false` as `refused:launch-unlocked`, before the clone is read (`RT/factory/publisher.ts`). Verify: `npx vitest run tests/factory-publisher-start.vitest.ts -t 'launch-unlocked'` passes, with an opted-out run refused with exit 4 and no commit, remote ref or GitHub write, the same for a `comment` job and for a `runId` whose record is missing or damaged, a record without the field accepted and a hand-made job with `runId` null accepted. Done: the 7 tests of `launch-unlocked` pass, for an `open` and a `comment` job each with an opted-out, a missing and a damaged record. Rerun on 2026-12-23 after the suite was split into four files: the 7 tests pass.
- [x] T019 Add the approval cases for the stops `plan` and `protected-path` (`RT/factory/publisher.ts`). Verify: `npx vitest run tests/factory-publisher-guard.vitest.ts -t 'approval'` passes, with `approve` by a person as the only one of the eight cases that publishes. An approved question that names `docs/AGENTS.md` publishes that file and ends an edit of `AGENTS.md` as `refused:protected-path`. Done: the 14 tests of `approval` pass, and only `approve` by a person publishes. Rerun on 2026-12-23 after the suite was split into four files: 18 selected and all pass.
- [x] T020 Add the mode `update` from a linked worktree (`RT/factory/publisher.ts`). Verify: `npx vitest run tests/factory-publisher-pull-request.vitest.ts -t 'update'` passes, with the clone's HEAD and `git status` the same before and after, a moved head as `head-moved` and a pull request from another repository as `refused:pull-request-foreign`. Done: the `update` tests pass (20 selected), from a linked worktree and with the clone unchanged. Rerun on 2026-12-23 after the suite was split into four files: 12 selected and all pass.
- [x] T021 Add the mode `comment` with its marker (`RT/factory/publisher.ts`). Verify: `npx vitest run tests/factory-publisher-pull-request.vitest.ts -t 'comment'` passes, with one comment after two starts, an empty text as `refused:job-invalid`, a missing item as `refused:item-missing`, a planted secret refused before any write and no remote ref changed. Done: the `comment` tests pass (16 selected). A marker inside the text of another job is not taken for the job's own. Rerun on 2026-12-23 after the suite was split into four files: 8 selected and all pass.
- [x] T022 Add the `publish <job-id>` verb with the exit codes of `plan.md` section 3 (`S/factory.cjs`). Verify: `AI_SESSION_CHILD=1 node S/factory.cjs publish x --repo .` prints `inside-bot-run` and exits 4, and a unit test holds one job result per exit code. Done: `inside-bot-run` with exit 4 was seen, and one test runs the program for the exit codes 0, 1, 2 and 4.
- [x] T023 Build the driver that kills its own process at a named point, and the 25 rows of the kill table (`RT/tests/support/factory-publish-driver.cjs`). Verify: `npx vitest run tests/factory-publisher-start.vitest.ts -t 'kill'` prints `25 passed`, and each row finds no push token file under the state root. Done: `-t 'kill'` prints `25 passed`. The kill at the push leaves a real token file, and the next start removes it. Rerun on 2026-12-23 after the suite was split into four files: 25 selected and all pass.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T024 Run the type check and the whole suite from the final state, and compare with the baseline (`P/003-repo-profile-and-publisher/scratch/baseline.txt`). Verify: `npm run typecheck && npm test` exits 0 in `RT` and in `DL`, and each count of passed tests is its baseline plus the new ones. Result: the final gate of 2026-12-23 on the merged tree: type check exit 0, bots suite 5471 passed, 9 skipped and 0 failed. Deep-loop suite: type check exit 0, 4733 passed and 0 failed. The starting numbers were 3,559 and 4,695.
- [x] T025 Write the code folder README with module table, first-time setup, the commands that make the clone at `F/clone`, example profile, App permissions, the command that turns the key into base64 of DER and stores it with `--store keychain`, and the known limits of the guard (`RT/factory/README.md`). Verify: `npx vitest run tests/factory-profile.vitest.ts -t 'README example'` passes, reading the example out of the README, and `rg -c 'store file' RT/factory/README.md` prints nothing. Done: the README was checked sentence by sentence against the code, one claim was narrowed (a foreign head is refused for `update` only). The `README example` test passes (1 test) and `rg -c 'store file'` prints nothing.
- [x] T026 [P] Add one row each for the folder, the suites and the program (`RT/README.md`, `RT/tests/README.md`, `S/README.md`). Verify: `rg -l 'factory' RT/README.md RT/tests/README.md S/README.md | wc -l` prints 3. Done: `rg -l 'factory'` over the three READMEs prints 3.
- [ ] T027 Operator: create the GitHub App with Contents write, Pull requests write, Issues write, Checks read, Commit statuses read and Actions read, no webhook, install it on the scratch repository only, and store the key in the login keychain with the command of the README (`RT/factory/README.md`). Run `bots.cjs` from this checkout and never from the clone. Verify: `SKILLED_BOTS_STATE_ROOT=<F>/bots-state node .skilled/bin/bots.cjs secret list --repo <F>/clone` prints the name in `identity.keySecret` with `keychain`. Waits for the operator. The click steps are in `scratch/github-app-steps.md`.
- [ ] T028 Ask the operator for the push, then publish a hand-made diff in the scratch repository as an `open` job and a `comment` job, start each twice, and record commands, outputs and links. After the second starts the operator tries the merge. Note whether the base branch demands signed commits, whether the merge was blocked and whether the bypass was needed. Without that rule on the base branch the try proves nothing about it (`P/003-repo-profile-and-publisher/scratch/live-publish.md`). Verify: `gh api 'repos/<scratch>/pulls?state=all&head=<owner>:<branch>' --jq length` prints 1, and `gh api repos/<scratch>/issues/<n>/comments --jq length` prints 1. `rg -c '^Merge try:' P/003-repo-profile-and-publisher/scratch/live-publish.md` prints 1, and that line holds the three answers. Waits for the operator.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All tasks marked `[x]`
- [ ] No `[B]` blocked tasks remaining
- [ ] Manual verification passed
- [ ] `scratch/locked-launch.md` holds two rows with `go` and one row `lock-config`
- [ ] `scratch/live-publish.md` holds the pull request link and both outputs of the second starts
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Closure gate**: See `acceptance-criteria.md`
- **Shared names and records**: See `../shared-contract.md`
<!-- /ANCHOR:cross-refs -->

---





## Verification Checklist

<!-- ANCHOR:protocol -->
## Verification Protocol

| Priority | Handling | Completion Impact |
|----------|----------|-------------------|
| **[P0]** | HARD BLOCKER | Cannot claim done until complete |
| **[P1]** | Required | Must complete OR get user approval |
| **[P2]** | Optional | Can defer with documented reason |

T001 blocks all code. T029 to T033 and T037 come before every other code task, with T037 between T031 and T032. T038 comes after T018. T034 and T027 wait for the operator. T034 also waits for the clone of phase 002 and blocks T035 and the end of the phase, but not T003 to T026. T027 blocks only T028. Task numbers follow the order they were added and not the order they run.
<!-- /ANCHOR:protocol -->

<!-- ANCHOR:pre-impl -->
## Pre-Implementation

- [x] CHK-001 [P0] P10 and the choice of the login keychain are written down (T001) [EVIDENCE: T001, both rows of the probe results are there]
- [x] CHK-002 [P0] The baseline count of both suites exists in `scratch/baseline.txt` (T002) [EVIDENCE: `scratch/baseline.txt` holds the counts of both suites]
- [x] CHK-003 [P1] `../shared-contract.md` was read again, and each change since this plan is worked in. Result: read again on 2026-12-24 and compared every backticked word of the contract against plan.md, spec.md and tasks.md with rg. The additions since the plan are sections 12 and 13, which the contract marks as added by phases 008 and 009 and says change nothing above for phases 003 to 007, so their words stay in those phases' documents. The one word of this phase that the contract names and plan.md missed, `tree-build-timeout` of section 5, now stands in plan.md under CHK-040. The contract has no history in this branch to diff against, so the changes are judged from its own ADDED BY markers.
<!-- /ANCHOR:pre-impl -->

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] `cd RT && npm run typecheck` exits 0 [EVIDENCE: `npm run typecheck` in `RT` exit 0 on 2026-12-23]
- [x] CHK-011 [P0] `rg -n 'REQ-|phase 0|specs/system-skilled-bots' RT/factory S/factory.cjs` prints nothing outside the README. The default `specTrack` is a value and may stand in the code [EVIDENCE: the command printed nothing on 2026-12-23]
- [x] CHK-012 [P1] `rg -n 'factory/' RT/lib` prints no import [EVIDENCE: the command printed nothing on 2026-12-23]
- [x] CHK-013 [P1] The `sk-code` quality gate passes on the changed files. [EVIDENCE: `quality-gate.cjs --files` over 29 source and test files of this phase on 2026-12-25: exit 0, `NO_BLOCKER_FOUND`, 0 findings. Its six judgement points are for a reader and are not part of this result]
<!-- /ANCHOR:code-quality -->

<!-- ANCHOR:testing -->
## Testing Checklist

- [ ] CHK-020 [P0] Every row of `acceptance-criteria.md` is met. 28 of 31 are met. AC-018, AC-025 and AC-031 wait for the operator.
- [ ] CHK-021 [P0] The live publish is recorded (T028). Waits for the operator.
- [ ] CHK-024 [P0] Both paid runs of the locked starts are recorded as `go` (T034). Waits for the operator.
- [x] CHK-022 [P1] The edge cases of `spec.md` each have a test [EVIDENCE: empty input, size limits, missing item, ignored file, nested repository and closed pull request each have a passing case in the publisher, commit-build and diff-guard suites]
- [x] CHK-023 [P1] Every failure word of `plan.md` section 3 has a test that leaves `result` null [EVIDENCE: the `failure` cases of `tests/factory-publisher-guard.vitest.ts` pass and leave `result` null]
<!-- /ANCHOR:testing -->

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

N/A: this phase builds new code and fixes no reported finding.
<!-- /ANCHOR:fix-completeness -->

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No test key, token or App id is a real one, and no key is in the repository. Result: scanned every tracked file on 2026-12-24 with `git grep -n -E` for private key blocks, `ghs_` `ghp_` `github_pat_`, `xox`, `figd_`, secret-shaped `sk-` runs and App ids. Every hit is made up. Private key blocks: opencode-goal-supervisor.test.cjs:148 (truncated fake body), dispatch-audit.test.mjs:867 (a planted command the audit must redact), factory-setup.vitest.ts:474 (header only, no key body), hold-back.vitest.ts:75 and the hold-back test of packet 010 (both built from random fake bytes). Token shapes: planted fakes in redaction and fake-server tests, among them ghs_left, ghs_odd, ghs_fakeleftover, ghs_fixture, ghs_fake plus random hex minted at fake-github.ts:455, ghp_ plus alphabet sequences, github_pat_11ABCDEFG0..., xoxb-planted, xoxb-perf-bot-token, figd_test-token-value, sk-thisisalonglivetoken123456, sk_live_abcdef123456, and doc placeholders such as ghp_your_token_here, figd_your_token_here and xoxb-your-bot-token. App ids: 4242 with installation 77 in factory-support.ts:44, factory-tracker.vitest.ts:34, factory-profile.vitest.ts:44, factory-github-client.vitest.ts and github-app.vitest.ts, and 123456 with 12345678 in the example profile at factory/README.md:201, all round invented numbers. The test key pairs are generated at runtime by generateKeyPairSync at fake-github.ts:202 and exported at factory-support.ts:243, so no key material is stored. The full hit list is in the report.
- [x] CHK-031 [P0] Each guard word has a planted test that also shows an unchanged remote [EVIDENCE: the `refused tree` cases of `tests/factory-publisher.vitest.ts` pass for each of the eleven words with no push and no write]
- [x] CHK-033 [P0] `check` and `publish` refuse a file row (T036, T018), and no document of this phase tells a person to use the file store for a factory secret. The refusal of a file row passes in both programs. `USER-GUIDE.md` section 9.4 uses the keychain since 2026-12-23.
- [x] CHK-032 [P1] A test searches the job, the item, the output and the error text for the token and finds none [EVIDENCE: `leaves no token in the job, the item or the answer, and none in a file` passes]
<!-- /ANCHOR:security -->

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] `spec.md`, `plan.md` and `tasks.md` name the same reason words. Result: collected the words of the phase's modules and factory.cjs with `rg -o` on 2026-12-24 and compared them with all three documents. plan.md missed three words the code produces and now names them: `tree-build-failed` (the parents check in diff-guard.ts, named after the guard table), `refused:item-invalid` (publisher.ts:593-596, now in the exit 4 list) and `tree-build-timeout` (the RETRYABLE set and commit-build.ts, now in the exit 1 list, as contract section 5 names it). No document names a reason word the code does not have. The backticked words that are not in the code are git flags, Codex feature names, paid-run bot names and lock-config row values, not reason words. Words that later phases added to the shared modules, such as `rule-file-edit`, `measuring-attribute`, `fixture-switch` and `design-map-unreadable`, belong to contract sections 12 and 13 and those phases' documents, so they stay out of this plan. `baseline-failed`, `bot-job-invalid` and the result line words surface first in phase 004 and are named there.
- [x] CHK-041 [P1] Code comments say why and hold no packet name [EVIDENCE: the search for requirement, decision, task and phase ids in the factory files of this phase printed nothing]
- [x] CHK-042 [P2] The three README rows exist (T026) [EVIDENCE: `rg -c factory` finds a match in each of the three READMEs on 2026-12-23]
<!-- /ANCHOR:docs -->

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temporary files are in `scratch/` or a test's own temp folder. Result: checked on 2026-12-24. The test worlds build every folder with tempDir() from tests/support.js under the OS temp dir and set TMPDIR to their own folder (factory-support.ts:185-221). The factory code writes state only under F and the commit index under F/commit-index, and factory.cjs sets TSX_DISABLE_CACHE=1 so no tsx cache lands in TMPDIR (T010). `git status --porcelain` shows no untracked factory file. The 22 untracked files in the worktree are bots-tui Rust sources of another worker, not factory temp files. `scratch/` holds only .gitkeep, baseline.txt and github-app-steps.md.
- [ ] CHK-051 [P1] `scratch/` holds only `baseline.txt`, `locked-launch.md` and `live-publish.md` at the end. Open on 2026-12-24: `ls scratch/` prints .gitkeep, baseline.txt and github-app-steps.md. lock-proof/, lock-proof.sh and workflows/ are gone. locked-launch.md and live-publish.md do not exist yet because T034 and T028 wait for the operator, and github-app-steps.md stays while T027 waits for the operator. The end state is not reached.
<!-- /ANCHOR:file-org -->

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 10 | 7/10 |
| P1 Items | 10 | 8/10 |
| P2 Items | 1 | 1/1 |

**Verification Date**: 2026-12-24, in part
<!-- /ANCHOR:summary -->

---
