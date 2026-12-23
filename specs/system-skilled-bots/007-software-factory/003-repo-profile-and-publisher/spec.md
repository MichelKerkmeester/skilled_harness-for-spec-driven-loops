---
title: "Feature Specification: Phase 3: repo-profile-and-publisher"
description: "Lock how bots start, then build the repository profile reader and the publisher that checks a bot's changes, commits them, pushes one exact commit and opens or updates a pull request. No model is called."
trigger_phrases:
  - "repo profile and publisher"
  - "phase 3 repo profile and publisher"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 3: repo-profile-and-publisher

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P0 |
| **Status** | In Progress |
| **Created** | 2026-12-22 |
| **Branch** | `main` |
| **Parent Spec** | ../spec.md |
| **Phase** | 3 of 9 |
| **Predecessor** | 002-factory-live-probe |
| **Successor** | 004-feeder-and-ticket-trackers |
| **Handoff Criteria** | `factory.cjs publish <job-id>`, run twice on one hand-made `open` job in the scratch repository, leaves exactly one pull request |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 3 of 9** of the software factory packet. Its first work locks how the shared launcher starts bots. Then it builds the two parts that need no model: the reader of the repository profile and the publisher.

**Scope Boundary**: The modules that `../shared-contract.md` section 2 assigns to phase 003, the entry program with `check` and `publish`, their tests and a README for the code folder. Before that, the locked starts of contract section 9 in the shared launcher and in the two places of the bots runtime that call it. The names, record shapes, modes, result words and exit codes are the contract's and are not repeated as new rules here.

**Dependencies**:
- Phase 002 measured that a sandboxed Codex child can read the file store. The operator chose the login keychain (Q025, contract section 8), so nothing holds the start back.
- The clone and the state folder of phase 002, for the paid proof of the locked starts. The proof waits until phase 002 no longer uses the clone.
- The scratch repository from phase 002, for the last task.
- A GitHub App made by the operator, for the last task only. No test needs it.

**Deliverables**:
- Locked starts for every read-only Claude run and every Codex bot run, with one opt-out key for a bot outside the factory, their tests and one recorded paid proof
- Eight modules in `runtime/factory/` and the program `scripts/factory.cjs`
- Eight test suites with a fake GitHub and a bare git remote
- One recorded live publish in the scratch repository
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
A Codex bot in the `workspace-write` sandbox can edit files but cannot commit, and the runtime's own delivery stops when there is no commit (research G2). That delivery also needs a worktree, checks nothing in the diff and pushes a branch by name (G3, G16). So today no write bot in the factory clone can reach a pull request, and nothing would stop a leaked key or an edited CI file on the way out.

A bot also starts with the operator's own setup. The Claude reviewer of phase 002 had the operator's connectors and a shell. The Codex bots loaded allow rules, one of which allows `git push origin main`, and could search the web. A secret in a file was readable to them.

### Purpose
A bot starts with nothing it does not need. A finished bot run becomes one checked commit on one pull request, or a refusal with a reason word, and a kill at any point loses and duplicates nothing.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ ls .skilled/skills/system-skilled-bots/runtime/factory; rg -n '"(lib|tests|factory)/' .skilled/skills/system-skilled-bots/runtime/tsconfig.json; rg -n '^(export )?function (parsePrivateKey|signAppJwt)' .skilled/skills/system-skilled-bots/runtime/lib/github-app.ts
ls: .skilled/skills/system-skilled-bots/runtime/factory: No such file or directory
18:    "lib/**/*.ts",
19:    "tests/**/*.ts"
173:function parsePrivateKey(value: string): Result<KeyObject> {
264:export function signAppJwt(appId: number | string, key: KeyObject, now: Date = new Date()): string {
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Lock the start of every read-only Claude run and every Codex bot run in the shared launcher, and prove it with two paid runs.
- Let a bot opt out with one `BOT.md` key, `locked_start: false`, and refuse to publish the work of a factory bot that did.
- Find out in the same paid runs whether a locked bot reaches a server that the clone's `.codex/config.toml` names (Q028).
- Accept the App key as base64 of DER, so that it fits the login keychain, and refuse a factory secret whose vault row has the backend `file`.
- Remove a leftover push token at every start of `publish`.
- Read and check `profile.json`, and refuse a wrong field by its dotted name.
- Hold one repository lock, and write every state file atomically.
- Build one commit from a work folder through a temporary index, without hooks and without moving HEAD.
- Refuse a tree by the rules in `plan.md` section 3, each with its own word.
- Run a publish job in the modes `open`, `update` and `comment`, also when the work folder is a linked worktree and not the clone.
- Finish a killed job on the next start without a second commit, branch, pull request or comment.
- Prove it once against the real GitHub with a hand-made diff.

### Out of Scope
- The verbs `approve`, `cycle`, `run`, `answer`, `status` and `ui` - phase 004 adds them to the same program.
- Tracker calls - phase 004 owns the adapters. The `linked` step here writes the pull request to the work item, and phase 004 tells the tracker.
- The checks before each bot run: the sweep of push tokens, the start refusals and the runtime tree - phase 004.
- A change to the operator's own Claude or Codex settings files - they stay as they are. The one exception is a trust entry for the scratch clone, which the operator adds for the paid runs and takes out after them.
- A lock on Claude runs that may write, or on the Codex runs of the deep loop - Q026 names neither.
- Making a publish job or taking the clone baseline in normal use - the feeder does both. This phase gives it the functions.
- A committed settings file `bots/factory.json` for the profile - phase 007.
- A change to the runtime's own delivery in `lib/pull-request.ts` - its bots keep working as they do.
- Merging and approving - always a person.

### Files to Change

`RT` is `.skilled/skills/system-skilled-bots/runtime` and `DL` is `.skilled/skills/system-deep-loop/runtime`. The rows before `RT/factory/profile.ts` are the locked starts. The ten rows from there on are the contract's. The last column of the others says what fails without them.

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `DL/scripts/fanout-run.cjs` | Modify | The flags of contract section 9 in `buildClaudeLineageCommand` and `buildCodexLineageCommand` |
| `RT/lib/definition.ts` | Modify | The key `locked_start`, `true` by default. Without it no bot can opt out |
| `RT/lib/posture.ts`, `RT/lib/run-record.ts` | Modify | `lockedStart: false` in the honored posture and in the run record, only for a bot that opted out. The publisher reads it there |
| `RT/lib/runner.ts` | Modify | Hands the choice to the dispatch |
| `.skilled/skills/system-skilled-bots/scripts/bot-check.cjs` | Modify | One line for a bot that opted out |
| `RT/lib/dispatch.ts` | Modify | `lineageCommandBuilder` asks for the locked Codex start and passes the job folder |
| `RT/lib/sandbox.ts` | Modify | `sandboxLineageCommand` builds the command of a bot that runs in a provider sandbox. Without it that Codex run would start unlocked |
| `DL/tests/unit/combo-matrix.vitest.ts`, `DL/tests/unit/fanout-run.vitest.ts` | Modify | The first pins the read-only Claude arguments and fails without the change. The second gets the new cases |
| `RT/tests/dispatch.vitest.ts`, `RT/tests/sandbox.vitest.ts` | Modify | The command a bot gets on both paths |
| `RT/tests/definition.vitest.ts`, `RT/tests/posture.vitest.ts`, `RT/tests/run-record.vitest.ts`, `RT/tests/bot-check.vitest.ts` | Modify | The key, its default, a bad value, the record and the printed line |
| `.skilled/skills/system-skilled-bots/assets/bot-template.txt`, `.skilled/skills/system-skilled-bots/skilled-bot-creation/README.md`, `.skilled/skills/system-skilled-bots/skilled-bot-creation/references/bot-definition.md`, `.skilled/skills/system-skilled-bots/feature-catalog/definition/bot-definition-contract.md` | Modify | They list and count the keys of a `BOT.md` |
| `.skilled/skills/system-deep-loop/deep-research/references/protocol/loop-protocol.md`, `.skilled/skills/system-deep-loop/deep-review/references/protocol/loop-protocol.md` | Modify | They print the Claude command, which is no longer true for `read-only` |
| `.skilled/skills/system-skilled-bots/USER-GUIDE.md`, `.skilled/skills/system-skilled-bots/skilled-bot-execution/references/run-queue-and-answer.md` | Modify | They tell people to keep the App key in a file, that a bot reaches the checkout's servers and that the Codex answer is UNKNOWN. The guide also lists the `BOT.md` keys in two places |
| `RT/factory/profile.ts` | Create | Profile type, closed-key parser, the way from `--repo` to the profile, printed values |
| `RT/factory/factory-state.ts` | Create | Paths under `F`, atomic writes, the repository lock |
| `RT/factory/records.ts` | Create | Work item, bot job, publish job, result line, plan digest |
| `RT/factory/github-client.ts` | Create | One token per purpose, pull request and comment calls |
| `RT/factory/diff-guard.ts` | Create | The rules on the exact tree |
| `RT/factory/commit-build.ts` | Create | Clone baseline, temporary index, tree, commit, private ref, push |
| `RT/factory/outgoing-text.ts` | Create | Commit, pull request and comment text, and the secret scan |
| `RT/factory/publisher.ts` | Create | Order of the steps, intents, restart |
| `.skilled/skills/system-skilled-bots/scripts/factory.cjs` | Create | Entry program with `check` and `publish` |
| `RT/tsconfig.json` | Modify | Add `factory/**/*.ts` to `include` |
| `RT/lib/github-app.ts` | Modify | Export `parsePrivateKey` and let it read base64 of DER too. Without the export the key reading would exist twice. Without DER the key does not fit the keychain |
| `RT/tests/github-app.vitest.ts` | Modify | One case for each of the two DER forms |
| `RT/factory/README.md` | Create | The code folder README, with the first-time setup. Without it a person has no example profile to copy |
| `RT/tests/factory-*.vitest.ts` | Create | Eight suites: profile, records, state, github-client, diff-guard, commit-build, outgoing-text, publisher. The program is tested in the publisher and profile suites |
| `RT/tests/support/factory-support.ts` | Create | One temp world: clone, bare remote, state folder, profile. Five suites would each copy it |
| `RT/tests/support/factory-publish-driver.cjs` | Create | Runs one publish in its own process so that a test can kill it. A kill inside the test process would end the test |
| `RT/tests/support/fake-github.ts` | Modify | Add comments, one pull request by number, closed state, refused permissions and one failed answer |
| `RT/README.md`, `RT/tests/README.md`, `.skilled/skills/system-skilled-bots/scripts/README.md` | Modify | One row each for the new folder, suites and program |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:watch-set -->
### Watch Set
```text
.skilled/skills/system-skilled-bots/runtime/tsconfig.json
.skilled/skills/system-skilled-bots/runtime/lib/github-app.ts
.skilled/skills/system-skilled-bots/runtime/tests/support/fake-github.ts
.skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs
.skilled/skills/system-skilled-bots/runtime/lib/dispatch.ts
.skilled/skills/system-skilled-bots/runtime/lib/sandbox.ts
.skilled/skills/system-skilled-bots/runtime/lib/definition.ts
.skilled/skills/system-skilled-bots/runtime/lib/posture.ts
```
<!-- /ANCHOR:watch-set -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-001 | `check` prints the values of a correct profile with the defaults filled in, and refuses a wrong one by field name | A correct profile exits 0. An unknown key `limits.foo` exits 4 and prints `unknown-key: limits.foo` |
| REQ-002 | The profile is found from `--repo` through the origin remote and never through a file a bot can edit | A `bots/config.json` in the clone that names another identity or state root changes nothing |
| REQ-003 | An `open` job on a clean diff gives one commit, one pushed branch and one pull request, and the job result is `published` | The bare remote holds one new branch at the job's commit and the fake holds one pull request |
| REQ-004 | Every guard rule refuses its planted diff with its own word, and nothing is pushed | One planted test per rule in `plan.md` section 3 prints `refused:<rule>` with no new remote ref |
| REQ-005 | A changed HEAD, git pointer or git config, or a path with a git filter, stops the job before a commit is made | Results `refused:git-head`, `refused:git-pointer`, `refused:git-config` and `refused:git-filter` |
| REQ-006 | The push names the exact commit id and carries no force option. A remote head that is not the expected one ends the job as `head-moved` | The recorded push arguments hold `<commit>:refs/heads/<branch>` with no `+` and no `--force`. A moved remote branch keeps its tip |
| REQ-007 | A kill before or after each step finishes on the next start with no second branch, commit, pull request or comment | The kill table in `plan.md` section 5 passes in all rows |
| REQ-008 | A bot with the stop `plan` is published only when a person approved its question | Eight answer cases. Only the plain `approve` by a person publishes. The others end `not-approved` |
| REQ-009 | An `update` job adds one commit on the pull request head from a linked worktree that is not the clone | The remote branch moves from `expectedHead` to a commit whose only parent is `expectedHead`, and the clone's HEAD and files stay as they were |
| REQ-010 | A `comment` job posts one comment and makes no commit and no push | One comment after two starts, and the remote refs are unchanged |
| REQ-011 | Every text that leaves is scanned for known secrets and token shapes first | A vault value planted in the job text, in a file name and in base64 form is refused as `secret`, and the fake received no request that holds it |
| REQ-019 | Every read-only Claude run starts by default without a shell, connectors, configured servers and settings files, and no Claude run that may write changes | The read-only command holds `--strict-mcp-config`, `--restricted` and `--tools` with `Read,Grep,Glob`, and `--add-dir` when a job folder is given. The command for the two other modes is the same as before |
| REQ-020 | Every Codex bot run in any repository starts by default without the operator's rules, config and web search, and a Codex run of the deep loop changes only when it asks for `disabled` web search | The bot command holds `--ignore-rules`, `--ignore-user-config`, `web_search="disabled"` and the settings of `plan.md` section 3 on both paths. The pinned Codex arguments of the deep loop stay as they are. The opt-out is REQ-026 |
| REQ-021 | `check` and `publish` refuse a secret the profile names when its vault row has the backend `file` | Both exit 4 with `secret-in-file` and the secret's name, and no value is read or printed |
| REQ-022 | A push token that a killed `publish` left behind is gone after the next start | After each row of the kill table no token file is left under `F/bots-state` |
| REQ-023 | The App key is accepted as base64 of DER beside today's forms | A 2048-bit key in both DER forms gives a key object, and the old forms still do |
| REQ-024 | The locked starts are proven in the scratch clone before any phase calls them measured | A reviewer run gets neither marker and its first log event shows no connector. A reach run prints `web-search=absent`, and its session file shows no web tool and no search result |
| REQ-025 | The factory's programs load no compiled code from the temp folder, which a Codex run may write | `factory.cjs` run with an empty `TMPDIR` leaves no `tsx-` folder there, and the environment of a push holds `TSX_DISABLE_CACHE=1` |
| REQ-026 | A bot opts out of the locked start only with `locked_start: false` in its `BOT.md`. Its Codex runs keep `--ignore-rules` | Without the key, and with `true`, the command is the locked one. With `false` a read-only Claude command is the one of before the lock, and a Codex command adds `--ignore-rules` and nothing else. Any other value is refused as `locked_start-invalid`. The bot check prints one `INFO: locked-start` line for that bot, and its old approval no longer matches |
| REQ-027 | The publisher refuses the work of a factory run that opted out | A job in any mode whose run record holds `lockedStart: false` ends `refused:launch-unlocked`, with no commit, push or GitHub write. A `runId` without a readable record ends the same way |
| REQ-028 | The paid reach run also settles whether a locked bot reaches a server that the clone's `.codex/config.toml` names, without an extra run | `scratch/locked-launch.md` holds one row `lock-config` with `reached`, `not-reached` or `no-verdict`, the output that shows the server is on without the lock and the Codex version |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-012 | Each token purpose asks for exactly the rights in contract section 8 and refuses a wider or narrower grant | Three mints with three permission sets. A wider grant is refused as `github-auth` |
| REQ-013 | One process works on a repository at a time, and `publish` runs under the lock of the process that started it | A second publish is refused as `locked`. A child of the holder proceeds. A dead holder is taken over |
| REQ-014 | `publish` refuses to start inside a bot run | With `SKILLED_BOT_RUN_ID` set or `AI_SESSION_CHILD=1` it exits 4 with `inside-bot-run` and reads no state |
| REQ-015 | A failure that is not a decision about the job leaves the job open for the next start | A 500 from GitHub exits 1 with `github-unavailable`, `result` stays null and the next start ends `published` |
| REQ-016 | Commit, pull request and branch text pass this repository's message rules | `validate-message.mjs` exits 0 for all three |
| REQ-017 | The publisher works against the real GitHub with the operator's App | One hand-made `open` job and one `comment` job in the scratch repository end `published` and `commented`, and a second start of each adds nothing |
| REQ-018 | A person can set up the profile, the App and the key from the README alone | The README holds a complete example profile that `check` accepts, the App's permissions and the command that stores the key in the login keychain. It never says `--store file` |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `npx vitest run tests/factory-` in `RT` passes with one planted test for each guard rule and each row of the kill table.
- **SC-002**: The whole runtime suite and `npm run typecheck` pass, and so do both in `DL`, with no test lost against the count taken before the first edit.
- **SC-003**: The scratch repository holds exactly one pull request and one comment after two starts of each hand-made job.
- **SC-004**: `scratch/locked-launch.md` holds a `go` for the reviewer run and for the reach run.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | The login keychain as the only store (Q025) | A child that can read the App key can push without any check | `secret-in-file` refuses a file row. Bot network stays off, because network access opens the keychain |
| Dependency | The clone of phase 002 | The paid proof cannot run while phase 002 uses it | Only the proof waits. The rest of the phase goes on |
| Risk | The lock reaches more than the factory | Every read-only Claude run and every Codex bot of any repository loses servers, hooks and settings | A bot that needs them sets `locked_start: false` and is approved again. `plan.md` section 3 lists who is touched. The lock is one commit of its own, so it can be reverted alone |
| Risk | An opted-out read-only Claude bot runs under the operator's Claude allow rules again | Medium, for that bot only. The lock has no Claude flag that drops the rules and keeps the connectors | The guide says so. No factory bot can opt out |
| Risk | The locked Claude start does not work. No run has tried it | High for phases 005 and 006, which need the reviewer | The paid proof comes right after the lock. A `no-go` goes to the operator and no flag is dropped to make it pass |
| Dependency | The GitHub App | No live proof | Only the last task waits for it. All tests use a key pair made for the test |
| Risk | The bot edits a file that steers the publisher, such as `bots/config.json` | High. The rules would come from the bot | The profile path never comes from the checkout's files (REQ-002), and all rules read the profile outside the clone |
| Risk | The clone is trusted because the child cannot write `.git`, and that is wrong on some host | High. A filter or hook would run | The baseline, the filter check and the git pins run on every start |
| Risk | The guard misses a loosened test or an unknown key format | Medium | Known limit of the research, section 7.3. The reviewer and the person carry it. The README says so |
| Risk | The secret scan refuses harmless text because a value in the operator's environment looks like a secret | Low. A stuck job | The refusal names the key that matched and never its value |
| Default D4 | One serial clone and one run at a time | The lock and the clone baseline rest on it | Confirmed by the operator |
| Default D7 | The limits `maxDiffLines: 1500` and `maxDiffFiles: 40` | A larger change is refused | Confirmed by the operator. One profile edit changes them |
| Default D11 | A standing permission to push branches of the profile's template | Without it no push may happen | Confirmed by the operator. The live task asks first. The publisher refuses every other branch name |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS
<!-- /ANCHOR:nfr -->

### Performance
- **NFR-P01**: No call waits without a bound: 10 seconds for one GitHub request, 30 seconds for a local git command and 120 seconds for a push, the bounds `lib/pull-request.ts:149-151` uses.
- **NFR-P02**: The guard reads no file content before the file count and the blob sizes have passed their limits.

### Security
- **NFR-S01**: The `publish` token is asked for by the `publish` verb only. The feeder's process never holds it.
- **NFR-S02**: No token or key appears in a git argument, a remote URL, a state record, the output or an error text. The token sits in one `0600` file for the length of a push.

### Reliability
- **NFR-R01**: Every start either ends with a result or leaves a job that the next start can finish.
- **NFR-R02**: No test opens a connection beyond the loopback address.

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: a work folder with no change ends `nothing-to-publish`, exit 0, with no commit, ref or GitHub call that writes. An empty comment text ends `refused:job-invalid`.
- Maximum input: 41 changed files, 1,501 changed lines or one blob over 1 MiB is refused as `diff-size` or `file-size` before content is read.
- Failure path: a job that names a missing item ends `refused:item-missing`, exit 4. A finished job started again prints its stored result and calls nothing.
- Ignored files: a file that git ignores is left out of the commit and is not refused, because `node_modules/` and build output are always there. This is narrower than research section 10 step 2, which lists an ignored file among the refused plants. CI shows a file that is missing.
- Nested repository: `git update-index` skips a folder that holds its own `.git`, prints a warning and exits 0. The listing step refuses it as `submodule` before that.
- Closed pull request: when a person closed the pull request of the job's branch, the job ends `refused:pull-request-closed` and opens no second one.
<!-- /ANCHOR:edge-cases -->

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 20/25 | Nine new code files, about 1,500 lines, and about as much test code. The lock and its opt-out key add about 100 lines in eight existing files and about 200 lines of tests (*estimate*) |
| Risk | 23/25 | Credentials, a push and untrusted file content. The lock changes how existing bots and read-only Claude runs start |
| Research | 6/20 | The design is settled. Open are the comment right of the App and the live proof of the lock |
| **Total** | **49/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- Can a sandboxed Codex child read the vault? Answered: it reads the file store. It does not reach the keychain while its network is off. The key lives in the login keychain (Q025).
- Does the locked Claude start work, and does the pin remove the web search tool? UNKNOWN. The paid proof settles both.
- Does `--ignore-user-config` also stop the hooks in `~/.codex/hooks.json`? UNKNOWN. The help text names only `config.toml`. The reach run records what it sees.
- Does a locked Codex run load the clone's own `.codex/config.toml`? UNKNOWN. The row `lock-config` of the paid reach run settles it, and phase 004 acts on it.
- Can a locked read-only bot read a skill that it names by reference? Probably not when the Skilled tree lies outside the clone, because the prompt gives an absolute path (`skillReferenceLine`, `lib/dispatch.ts:750`) and `--restricted` confines the file tools. Not tested. The reviewer of phase 005 names none and gets its review rules in the job folder.
- Is `pull_requests: write` alone enough to post a comment on a pull request? GitHub lists the call under both Issues and Pull requests and does not say whether one is enough. UNKNOWN. The live task settles it. If it is not enough, a comment uses the `issues` token and the contract changes first.
- May the publisher push branches of the profile's template without a yes each time (D11)? Answered: yes, for that pattern only.
<!-- /ANCHOR:questions -->

---
