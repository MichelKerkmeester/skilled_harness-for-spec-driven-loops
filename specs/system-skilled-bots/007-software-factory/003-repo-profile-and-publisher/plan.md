---
title: "Implementation Plan: Phase 3: repo-profile-and-publisher"
description: "Eight TypeScript modules beside the bots runtime and one thin program. The publisher builds a commit with git plumbing, checks the tree, pushes one commit id and opens, updates or comments on a pull request."
trigger_phrases:
  - "repo profile and publisher plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 3: repo-profile-and-publisher

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript run through `tsx`, one CommonJS program, git plumbing |
| **Framework** | None. Node built-ins only and no new package |
| **Storage** | JSON files under `F` (contract section 3) and one private git ref per job |
| **Testing** | Vitest in `RT`, a loopback fake GitHub, a bare git remote |

### Overview
Eight modules in `RT/factory/` and the program `scripts/factory.cjs` read the profile and run one publish job from its first check to its last call. The commit is built from a temporary index, so no hook runs and HEAD never moves. A fake GitHub, a bare remote and a kill at every step prove it, and one hand-made diff in the scratch repository proves it live.

`RT` is `.skilled/skills/system-skilled-bots/runtime`. `lib/` is `RT/lib/`. `F` is the state folder of contract section 3.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] Phase 002 has written down whether a sandboxed child can read the vault, and the operator has chosen the key's place if it can
- [ ] `npm run typecheck` and the whole runtime suite pass before the first edit, and the counts are written down
- [ ] `sk-code` is loaded for the code and `sk-doc` for the READMEs

### Definition of Done
- [ ] All acceptance criteria met
- [ ] `cd RT && npx vitest run tests/factory-` prints `Test Files  8 passed (8)`
- [ ] `cd RT && npm run typecheck && npm test` exits 0 with no failed file and no fewer tests than before
- [ ] Docs updated (spec/plan/tasks)
- [ ] No code comment holds a spec path, a phase number or a requirement id. A comment says why the code is so
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Intent log with steps that are safe to repeat. The publisher is a one-shot process.

### Key Components
The modules are the contract's. This section fixes what the contract leaves open.

**From `--repo` to the profile** (`profile.ts`)
1. Read the origin remote of the folder with `git remote get-url origin` through `currentRepository` in the shared `repository-identity.cjs:91`, with `GITHUB_REPOSITORY` removed from its environment. The clone's `bots/config.json` is not read, because a bot can edit it.
2. `F` is `userStateRoot({ stateRoot: null }, env)` with `SKILLED_BOTS_STATE_ROOT` removed (`lib/state-root.ts:121`), then `factory/<owner>/<name>/` in lower case.
3. Read `F/profile.json`. Its `repository` must be the same owner and name.

`--repo` may be any checkout of the repository. The profile's `clone` says where the factory works, so the first `check` can run before the clone exists.

**How a person first writes the profile.** `check` on a repository with none exits 4 with `profile-missing` and prints the full path. The person makes the folder, copies the example from `factory/README.md`, edits it and runs `check` again. No program writes the profile in this phase, because its commands are code and a person has to own them. The same README tells the person how to make the clone at `F/clone`, since nothing else makes it before phase 007.

| `check` refuses with | When |
|---|---|
| `repository-unknown` | No origin remote that names an owner and a name |
| `state-path-unsafe` | `F` holds a character outside `VALUE_PATTERN` (`scripts/recipe-instantiate.cjs:55`, exported at `:466`), which is loaded from there |
| `profile-missing`, `profile-unreadable` | No file, or no JSON object |
| `profile-mode-unsafe` | Other users can write the file |
| `unknown-key: <dotted name>` | A key the contract does not name, at any depth |
| `field-missing: <dotted name>`, `field-invalid: <dotted name>` | A required field is absent, or a value has the wrong type or range |
| `repository-mismatch` | The profile names another repository |

Three field rules go beyond the type. `repository.host` must be `github.com`, because the credential helper answers only that host (`lib/git-credential.ts:109`). `branchTemplate` must hold `{item}` and one of `{attempt}` and `{number}`, or a second attempt would meet the first one's branch. An entry of `protectedPaths` is a folder ending in `/`, a file name for any depth or an exact path from the root. There are no wildcards.

**Reuse of existing code**

| Helper | Today | Use here |
|---|---|---|
| `gitPins`, `transportArgs`, `transportEnv` (`lib/pull-request.ts:210`, `:192`, `:172`) | exported | Import. They hold the reviewed list of git options and the credential helper |
| `configBaseline`, `checkoutConfigProblem`, `configKeyName` (`:300`, `:441`, `:352`) | exported | Import. The config check is the same question |
| `protectedBranches` (`:258`) | exported | Import, for the branch rule |
| `pushArgs` (`:237`) | exported | Not used. It pushes a branch name. The publisher pushes a commit id with the same options |
| `git`, `callApi`, `pullOf`, `apiFailure` (`:247`, `:488`, `:518`, `:526`) | private | Written again, small. The git call needs a temporary index and stdin, and the API call needs a base address and answers that say "try again". Exporting them would tie the runtime's delivery to this caller |
| `signAppJwt` (`lib/github-app.ts:264`) | exported | Import |
| `parsePrivateKey` (`:173`) | private | Export, one word. `signAppJwt` takes its key object |
| `scopeProblem` (`:232`) | private | Written again with the asked rights as an argument, because it reads one fixed set |
| `runTokenFile`, `removeRunToken`, `sweepRunTokens` (`:332`, `:379`, `:393`) | exported | Import. They hold the token file that the credential helper reads |
| `resolveSecret` (`lib/secrets.ts:1005`), `collectAllKnownSecrets` and `findSecretLiteral` (`lib/dispatch.ts:487`, `:505`), `commitTrailer` (`:576`) | exported | Import |
| `readNeedsYouItem` (`lib/needs-you.ts:593`), `readRunRecord` (`lib/run-record.ts:802`) | exported | Import, for the approval and for the links the runner made in a worktree |
| `writeStateFile`, `isSafeSegment`, `userStateRoot` (`lib/state-root.ts:432`, `:446`, `:121`) | exported | Import |
| `BRANCH_NAME_PATTERN` (`lib/definition.ts:273`), `NAMING_SCRIPT` (`lib/isolation.ts:47`) | exported | Import. `{number}` is what `bash <script> allocate worktrees` prints in the clone |
| `unexpectedChanges` (`lib/isolation.ts:626`) | private | Not used. It reads the real index, whose flags can hide a file. A temporary index has none |
| `ownerAlive`, `processStartToken` (`loop-lock.ts:693`, `:665` in the deep-loop runtime) | exported | Import. The runner uses them too |
| `acquireLoopLock` (`loop-lock.ts:740`) and `withStateLock` (`lib/channel.ts:850`) | exported | Not used. The first is one owner with a heartbeat, so `publish` could not join its parent's lock. The second holds for one synchronous call |

**The lock** (`factory-state.ts`). One file in `F/lock/` names its holders, each with pid and start time. It is made with a hard link from a finished temporary file, so two starts cannot both win. It is stale when no holder is alive. The feeder holds the lock while it starts `publish`, so `publish` joins the lock when its parent process is a live holder and adds itself. If the feeder dies, the lock stays held until `publish` ends. Any other caller gets `locked`.

**Clone state** (`commit-build.ts`). `takeGitBaseline` writes `git-baseline.json`. The feeder calls it after each reset.
- `git-head`: HEAD is not `baseCommit` for `open`, or not `expectedHead` for `update`.
- `git-pointer`: the clone's git folder is not the recorded one. For another work folder, its `.git` file must name a folder under the clone's `worktrees/`, and the `gitdir` file there must name the work folder back.
- `git-config`: `checkoutConfigProblem` names a key. A worktree shares the clone's config, so one baseline serves both.

**The commit** (`commit-build.ts`)
1. Read the parent into a temporary index. The parent is `baseCommit` for `open` and `expectedHead` for `update`.
2. List changes with `diff-files` and `ls-files -o --exclude-standard`, both against that index. In a worktree, leave out the links and folders the run record names.
3. Refuse a listed path that ends in `/` (`submodule`) or has a `filter` attribute by `check-attr` (`git-filter`).
4. `update-index --add --remove -z --stdin`, `write-tree`, the guard, `commit-tree`, then `update-ref refs/factory/jobs/<job-id>` with an empty old value.

The private ref keeps the commit from being cleaned up and is how a restart finds it. HEAD, the real index and the branches stay as they were. Author and committer are `Skilled Factory <skilled-factory@example.invalid>`, set by hand. Every git command also runs with `GIT_NO_REPLACE_OBJECTS=1`.

**The guard** (`diff-guard.ts`). It compares the tree with its parent, with renames off, so a moved file is a deletion and an addition. It reads objects by id and never the work folder. The first rule that hits gives the word, in this order:

| Word | Refuses |
|---|---|
| `diff-size` | More than `maxDiffFiles` files, or more than `maxDiffLines` added and removed lines |
| `file-size` | A blob over 1 MiB. A constant, our choice |
| `submodule` | Mode `160000`, or a nested repository in the listing |
| `symlink` | A link whose target is absolute or leaves the tree |
| `secret-file` | `.env*`, `*.pem`, `*.key`, `*.p12`, `*.pfx`, `id_rsa*`, `id_ed25519*`, `.npmrc`, `.netrc` |
| `protected-path` | The built-in list or the profile's list, compared without case |
| `test-deleted` | A deleted file on a test path |
| `test-skipped` | An added line on a test path with a known skip marker |
| `secret` | A known value or a token shape in the added lines or in a path |

- **Built-in protected paths:** `.github/`, `bots/`, `.agents/`, `.claude/`, `.codex/`, `.opencode/`, `.pi/`, `.vibe/`, `opencode.json`, `.skilled/bin/`, `.skilled/hooks/`, `.skilled/scripts/git-hooks/`, `.githooks/`, `.husky/`, `.mcp.json`, and at any depth `AGENTS.md`, `AGENTS.override.md`, `CLAUDE.md`, `CLAUDE.local.md`, `.gitattributes` and `.gitmodules`.
- **Test paths:** a folder named `test`, `tests` or `__tests__`, or a file named like `*.test.*`, `*.spec.*`, `*.vitest.*`, `*_test.*`, `test_*.py` or `*.bats`.
- **Skip markers:** `.skip(`, `.only(`, `.todo(`, `xit(`, `xdescribe(`, `pytest.mark.skip`, `pytest.skip(`, `unittest.skip`, `t.Skip(`, `#[ignore`, `@Disabled` and `@Ignore`.
- **Added lines, not whole files.** The scan reads what the diff adds, because a repository can hold a token-shaped test fixture already. The diff runs with `--text --no-textconv --no-ext-diff`, so no attribute can hide a file from it.
- **Protected path as a stop.** For a bot with the stop `protected-path`, this rule passes when a person approved the job's question. Without that approval the job ends `not-approved`.

Outside the guard, `publisher.ts` adds `branch` (the name does not follow the profile's template, or is the base, `main`, `master` or the remote's default), `pull-request-closed` and `pull-request-foreign` (its head is in another repository). `commit-build.ts` adds the four `git-*` words. `outgoing-text.ts` uses `secret`.

**Text** (`outgoing-text.ts`)
- The commit message holds only the factory's own words: `chore(factory): apply <item id> attempt <n>`, a prose body with bot and file count, and the `Skilled-Bot` trailer. No ticket text goes in, because `[skip ci]` there would switch CI off. This shape, the pull request text and `worktrees/791-bot-github-12` passed `validate-message.mjs` on 2026-12-22.
- The pull request title is the item title, cut to one line, without control characters, CI skip words and `@` names. The body has `## Summary` and `## Test Plan`, the ticket link, bot, run, packet path and the job's `text`. The test plan says that CI is the only test proof.
- When `planDigest` of the packet differs from the work item's, the summary says that the plan changed after it was approved.
- A comment ends with a hidden marker that holds the job id. `text` is the whole comment in `comment` mode. In `update` mode a non-empty `text` becomes a comment.

**Tokens** (`github-client.ts`). A table of three purposes holds the rights of contract section 8. Each mint asks for one repository and one set, and a grant that differs is refused as `github-auth`. For a push, the token is written to the run token file under `F/bots-state` with the job id as run id. The existing helper `bots git-credential` reads it there, and the file goes when the git command ends. After a hard kill it can stay for up to an hour in the folder that also holds the App key's vault. The next start sweeps it.

### Data Flow
Feeder writes `jobs/<job-id>.json` and the item. `publish` takes the lock, checks the clone state and the approval, builds and checks the tree, writes the commit, pushes it, opens the pull request, writes number, branch and head commit to the item and writes the result to the job. The feeder reads the job.

**Exit codes of `publish`:** 0 for `published`, `commented` and `nothing-to-publish`. 4 for `refused:<rule>`, which includes `refused:job-invalid`, `refused:item-missing` and `refused:tree-build-failed`, and for `head-moved`, `not-approved`, `inside-bot-run`, `locked` and any profile refusal. 2 for wrong arguments. 1 for a failure that leaves `result` null: `job-missing`, `job-unreadable`, `baseline-missing`, `naming-failed`, `push-failed`, `github-auth`, `github-permission-missing`, `github-unavailable` or `secret-store-unreadable`. A failure that every retry would repeat ends the job, because a job without a result holds the whole clone. A job file that is no JSON cannot take a result, so `job-unreadable` waits for a person.
<!-- /ANCHOR:architecture -->


---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.

- **Setup** checks the entry gate, takes the baseline numbers and prepares the type check, the key export, the fake and the test world.
- **Implementation** builds state and records, profile, text, GitHub client, guard, commit and publisher, each with its suite.
- **Verification** runs the whole suite, writes the READMEs and proves the publisher in the scratch repository.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

`cd RT && npx vitest run tests/factory-` prints `Test Files  8 passed (8)`. The remote is a bare repository given as `pushUrl` and the API is `startFakeGithub`, both passed as function arguments. The program itself has no switch for either, so a stray variable cannot point it elsewhere. New suites start processes and stay out of `LIGHT_FILES` in `RT/vitest.config.ts`.

**What a step means.** `step` is written before the action of that name begins. A start repeats the action of the last written step and goes on. Every action first looks whether it is already done.

| Step | `open` | `update` | `comment` | Already done when |
|---|---|---|---|---|
| `checked` | clone state, approval, tree, guard, text scan | the same, and the pull request is open with head `expectedHead` | text scan, and the pull request is open with head `expectedHead` | never, it only reads |
| `committed` | branch name into the item, commit, private ref | commit, private ref | - | the private ref exists |
| `pushed` | push to a new branch | push onto `expectedHead` | - | the remote head is the job's commit |
| `opened` | open the pull request | - | - | the branch has a pull request, open or closed |
| `linked` | number, branch and head commit into the item | the same, and the comment | the comment | the item holds them. A comment with the marker was posted by this App |
| `finished` | result into the job | the same | the same | `result` is set |

The guard runs again on the private ref's tree before every push, so a restart never pushes an unchecked commit.

**Remote head.** Read with `ls-remote` just before the push. For `open` it must be absent, for `update` it must be `expectedHead`. Any other value than that or the job's own commit ends as `head-moved`. A push that git rejects reads the head once more: the job's commit goes on, another head ends as `head-moved`, an unchanged one is `push-failed`.

**Kill table.** `factory-publish-driver.cjs` runs `publishJob` with a callback that sends SIGKILL to its own process at one named point. A second, plain start must end the job.

| Mode | Kill points | Rows |
|---|---|---|
| `open` | before and after each of `checked`, `committed`, `pushed`, `opened`, `linked`, and after `finished` | 11 |
| `update` | before and after each of `checked`, `committed`, `pushed`, `linked`, and after `finished` | 9 |
| `comment` | before and after each of `checked`, `linked`, and after `finished` | 5 |

"Before" is after the intent is on disk and before the action. "After" is after the action and before the next intent. Each row checks the result, one commit past the parent, one branch, one pull request and one comment at most. A kill between the number allocation and the item write can burn one worktree number. The naming script never fills gaps, so that is harmless.

**Clone and other folder.** Every `update` test uses a linked worktree at `expectedHead`, made with `git worktree add --detach`, with one linked `node_modules` in the run record. One test points the `.git` file elsewhere and expects `git-pointer`.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

- `git`, `bash` for the naming script and `ps` for the start time. No new package.
- Phase 002's written answer on the vault, before the first edit.
- The scratch repository and the operator's GitHub App, for the last task only. The App needs these repository permissions and no webhook: Contents write, Pull requests write, Issues write, Checks read, Commit statuses read, Actions read. GitHub adds Metadata read by itself. It is installed on the scratch repository only.
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

Trigger: a runtime suite outside `factory-*` fails, or a publish pushes something the guard should have refused. Revert the phase's commits. No runtime module imports the factory, so nothing else changes. For the live task, close the pull request, delete its branch in the scratch repository and suspend the App's installation. Stored state is only `F`.
<!-- /ANCHOR:rollback -->

---


<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

This is new code and no fix. The table is kept because the phase touches credentials, paths and stored state.

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `lib/github-app.ts` | Mints the run token for the runtime's delivery | One export added | `npx vitest run tests/github-app.vitest.ts` passes |
| `lib/pull-request.ts` | The runtime's own push and pull request | Unchanged, five exports used | `git diff --stat` does not name it |
| `.skilled/bin/bots.cjs` `git-credential` | Serves the token file to git | Unchanged, new caller | The live task pushes through it |
| `tests/support/fake-github.ts` | Fake for four suites | Extended, old answers stay the same | `npx vitest run tests/pull-request.vitest.ts tests/github-app.vitest.ts` prints `71 passed`, the number measured on 2026-12-22 |

- **Invariant of the guard:** the tree that was checked is the tree of the commit that is pushed.
- **Adversarial cases:** `.GitHub/workflows/x.yml`, a path with a newline, a path with a leading dash, a link to `../../x`, a file marked `-diff` in `.gitattributes`, an `assume-unchanged` file, a stored secret in base64 and a nested repository.
<!-- /ANCHOR:affected-surfaces -->


<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | Phase 002's vault answer | Implementation |
| Implementation | Setup | Verification |
| Verification | Implementation. The live task also needs the App and the scratch repository | Phases 004, 005 and 006 |
<!-- /ANCHOR:phase-deps -->

---
