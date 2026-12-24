---
title: "Implementation Plan: Phase 3: repo-profile-and-publisher"
description: "First a locked start for bots in the shared launcher. Then eight TypeScript modules beside the bots runtime and one thin program. The publisher builds a commit with git plumbing, checks the tree, pushes one commit id and opens, updates or comments on a pull request."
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
The first work is a lock on how bots start, in the shared launcher and in the bots runtime. It is one commit of its own with its own tests and a paid proof.

Eight modules in `RT/factory/` and the program `scripts/factory.cjs` read the profile and run one publish job from its first check to its last call. The commit is built from a temporary index, so no hook runs and HEAD never moves. A fake GitHub, a bare remote and a kill at every step prove it, and one hand-made diff in the scratch repository proves it live.

`RT` is `.skilled/skills/system-skilled-bots/runtime`. `DL` is `.skilled/skills/system-deep-loop/runtime`. `lib/` is `RT/lib/`. `F` is the state folder of contract section 3.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] The operator's choice of the login keychain stands in `../002-factory-live-probe/probe-results.md` as CHOICE-P10
- [ ] `npm run typecheck` and the whole suite pass in `RT` and in `DL` before the first edit, and the counts are written down
- [ ] `sk-code` is loaded for the code and `sk-doc` for the READMEs

### Definition of Done
- [ ] All acceptance criteria met
- [ ] `cd RT && npx vitest run tests/factory-` prints `Test Files  8 passed (8)`
- [ ] `npm run typecheck && npm test` exits 0 in `RT` and in `DL` with no failed file and no fewer tests than before
- [ ] `scratch/locked-launch.md` holds a `go` for both paid runs and the row `lock-config`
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

**The locked starts** (`DL/scripts/fanout-run.cjs`, `lib/dispatch.ts`, `lib/sandbox.ts`). Contract section 9 names the flags. Both builders get what they need from the `options` argument of `buildLineageCommand`. A lineage in a deep-loop config cannot set an option. A `BOT.md` can set one, `lockedStart`, through the opt-out key below.

| Builder | When | Added |
|---|---|---|
| `buildClaudeLineageCommand` (`:4618`) | `resolvedSandbox` is `read-only`, for every caller, unless `options.lockedStart` is `false` | After `--disallowedTools AskUserQuestion`: `--strict-mcp-config`, `--restricted`, `--tools` with `Read,Grep,Glob`, and `--add-dir <folder>` when `options.readDir` is set |
| `buildCodexLineageCommand` (`:4574`) | `liveTools.webSearch` is `disabled`, for every caller | `-c` with `web_search="disabled"` |
| the same | `options.lockedStart` is `true` | `--ignore-rules`, `--ignore-user-config` and the settings below, before `--sandbox` |
| the same | `options.lockedStart` is `false` | `--ignore-rules` alone |

- **Who asks.** `lineageCommandBuilder` (`lib/dispatch.ts:1059`) and `sandboxLineageCommand` (`lib/sandbox.ts:218`) are the only two places where the bots runtime builds a command. Both pass `lockedStart`, which is `true` unless the bot opted out. For `cli-codex` with `true` they also pass `liveTools: { webSearch: 'disabled' }`. No deep-loop script passes `lockedStart`, so its Codex runs keep the operator's config.
- **Web search.** `EXECUTOR_WEB_SEARCH_CAPABILITY_MATRIX` in `DL/lib/deep-loop/executor-config.ts` already says that `cli-codex` supports `disabled`, but the builder only acts on `live`. The pin makes that true, so a deep-loop lineage that asks for `disabled` gets it too. The matrix itself does not change.
- **The job folder.** `lib/dispatch.ts` reads the variable `SKILLED_BOTS_READ_DIR` from the environment of the run and passes it as `readDir`, for `cli-claude-code` only. The value must be an absolute path of an existing folder, else the run ends `executor-command-invalid` and starts no child. The variable works for `bots run` and for `drainQueue` without a new parameter. The feeder of phase 004 sets it to `F/job`. A run in a provider sandbox gets none, because the folder is not there. An opted-out Claude run still gets `--add-dir`.

**The opt-out key** (`lib/definition.ts`, `lib/posture.ts`, `lib/runner.ts`). A bot that needs web search, tools or connectors sets one top-level key, `locked_start: false`. There is no list of single permissions, because `--ignore-user-config` and `--restricted` each take several away at once.

- **Parsing.** It joins `FRONTMATTER_KEYS` and the loop that checks the other yes or no keys, such as `metered`, so any other value is refused as `locked_start-invalid`. Absent reads as `true`. No runtime key could carry it, because `validatePosture` hands every runtime key to the deep-loop executor config.
- **The way to the command.** `validatePosture` sets `lockedStart: false` in the honored posture, only for a bot that opted out, as it does with `confinement`. The runner passes it to the dispatch, which gives it to both builders. The run record keeps it with the posture, so a record without the field reads as locked.
- **What comes back.** A read-only Claude run gets the command of before the lock. A Codex run loads the operator's config again, with its servers and its web search setting. `--ignore-rules` stays. No code of the launcher or the bots runtime reads or needs the operator's rules (searched on 2026-12-22), and by the Codex documentation a command they allow runs outside the sandbox. The Claude CLI has no such flag in the lock, so an opted-out Claude run is under the operator's Claude allow rules again.
- **What a person sees.** The bot check prints `INFO: locked-start: bots/<id>/BOT.md: locked_start is false, so its runs load your own CLI config, servers and web search`. A locked bot gets no line. `bots list` shows nothing new.
- **Approval.** The key is part of `BOT.md`, so setting or removing it changes the definition's digest. Unattended runs are refused until a person approves the bot again, and that new approval withdraws an open question of the bot as `approval-changed`. That is today's behavior and needs no code.
- **Factory bots.** The host check of phase 004 refuses the definition as `launch-unlocked` before a run. The publisher is the second bar: it reads the run record of the job's `runId` and ends the job as `refused:launch-unlocked` when the posture holds `lockedStart: false`. It reads the record and not the file, because the record says how the run really started. It checks all three modes, so a comment of such a run is not posted either. Only a job whose `runId` is null passes without a record, and only a person makes one by hand. A `runId` whose record is missing or cannot be read ends the job with the same word.

**Settings the operator's `~/.codex/config.toml` keeps off.** `--ignore-user-config` drops the whole file. Read on 2026-12-22 with Codex 0.177.4, and the defaults with `codex features list` against an empty `CODEX_HOME`:

| In the file | Without the file | The launcher sets |
|---|---|---|
| `features.apps = false` | on | `-c features.apps=false` |
| 12 plugins with `enabled = false`, among them `github`, `browser` and `computer-use` | The feature `plugins` is on. Whether one of the 12 starts was not tested | `-c features.plugins=false` |
| `features.memories = false` | off | `-c features.memories=false`, so that a new default cannot turn it on |
| `features.js_repl = false` | off, and Codex lists the feature as removed | Nothing |
| `node_repl`, `computer-use` and `figma` under `mcp_servers`, each with `enabled = false` | Gone, because the file names them | Nothing |
| `approval_policy` and `sandbox_mode` | Not needed | Nothing new. The launcher already passes both |

**Who else the lock reaches.**

| Run | What changes |
|---|---|
| Every `cli-claude-code` bot with `sandbox: read-only`, in any repository | No connector, no project server, no shell, no web and no hooks from settings files. File reads stay in the checkout and the job folder. A bot that names `apps` no longer reaches them, unless it opts out |
| Every `cli-codex` bot, in any repository | No personal rules, plugins or servers and no web search. The trust mark of a project lies in the same file, so the project's own `.codex/config.toml` probably no longer loads, and with it Code Mode and the agent roles. Inferred. The row `lock-config` of the paid run tests it. A bot that names `apps` would lose them, unless it opts out |
| A deep-loop research or review step on `cli-claude-code` with `--sandbox-mode read-only`, through `buildClaudeDispatch` in `dispatch-iteration.cjs` or as a fan-out lineage | The same as the first row. Such a step can write no iteration file today either, so it already fails its artifact check |
| `sandbox-conformance.cjs` on `cli-claude-code` in `read-only` | The probe measures the locked start. It runs only when a person starts it |
| `adjudicate-claims.cjs` | Nothing. It asks for `workspace-write` |
| Claude runs in `workspace-write` or `danger-full-access`, a seatbelt bot among them | Nothing |

The argument list is part of the invocation fingerprint, so a read-only Claude lineage gets a new one. The check on a finished lineage compares other fields and still passes.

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
| `secret-in-file: <name>` | The vault row of `identity.keySecret` or of a `trackers[].tokenSecret` has the backend `file` |
| `field-missing: <dotted name>`, `field-invalid: <dotted name>` | A required field is absent, or a value has the wrong type or range |
| `repository-mismatch` | The profile names another repository |

**Secrets only from the keychain.** `profile.ts` asks `listSecrets` for the backend of each name, which reads no value. A name with no row passes `check`, because the first `check` runs before the key is stored. `publish` makes the same check before it reads a value. Every read of the vault goes through one function argument, because a test run reaches no keychain (`hostKeychainProgram`, `lib/secrets.ts:258`). The program has no switch for it.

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
| `parsePrivateKey` (`:173`) | private | Export, and read base64 of DER as PKCS#1 or PKCS#8 as well. `openssl` writes one or the other, by version. `signAppJwt` takes its key object |
| `scopeProblem` (`:232`) | private | Written again with the asked rights as an argument, because it reads one fixed set |
| `runTokenFile`, `removeRunToken`, `sweepRunTokens` (`:332`, `:379`, `:393`) | exported | Import. They hold the token file that the credential helper reads |
| `listSecrets` (`lib/secrets.ts:938`), `resolveSecret` (`:1005`), `collectAllKnownSecrets` and `findSecretLiteral` (`lib/dispatch.ts:487`, `:505`), `commitTrailer` (`:576`) | exported | Import |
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
| `path-not-allowed` | A changed path that no entry of `allowedPaths` covers and that lies outside `specTrack` |
| `test-deleted` | A deleted file on a test path |
| `test-skipped` | An added line on a test path with a known skip marker |
| `secret` | A known value or a token shape in the added lines or in a path |
| `packet-unfinished` | The item has a `packetPath`, and the packet in the tree is not `Complete` or still holds a template value |

Before these rules the guard refuses `tree-build-failed` when the built commit does not stand on the parent alone, so that two trees cannot hide a commit between them.

- **Built-in protected paths:** `.github/`, `bots/`, `.agents/`, `.claude/`, `.codex/`, `.opencode/`, `.pi/`, `.vibe/`, `opencode.json`, `.skilled/bin/`, `.skilled/hooks/`, `.skilled/scripts/git-hooks/`, `.githooks/`, `.husky/`, `.mcp.json`, and at any depth `AGENTS.md`, `AGENTS.override.md`, `CLAUDE.md`, `CLAUDE.local.md`, `.gitattributes` and `.gitmodules`.
- **Test paths:** a folder named `test`, `tests` or `__tests__`, or a file named like `*.test.*`, `*.spec.*`, `*.vitest.*`, `*_test.*`, `test_*.py` or `*.bats`.
- **Skip markers:** `.skip(`, `.only(`, `.todo(`, `xit(`, `xdescribe(`, `pytest.mark.skip`, `pytest.skip(`, `unittest.skip`, `t.Skip(`, `#[ignore`, `@Disabled` and `@Ignore`.
- **Added lines, not whole files.** The scan reads what the diff adds, because a repository can hold a token-shaped test fixture already. The diff runs with `--text --no-textconv --no-ext-diff`, so no attribute can hide a file from it.
- **Protected path as a stop.** For a bot with the stop `protected-path`, this rule passes for a path when a person approved the job's question and the question names that path. The name counts only as a whole path, so `docs/AGENTS.md` in a question does not open `AGENTS.md`. Without that approval the job ends `not-approved`. A protected path the question does not name stays `refused:protected-path`.
- **Allowed paths.** The publisher holds its own list of what a bot may change, the profile field `allowedPaths`, because a plan run of phase 002 changed four generated files under `.skilled/` although its text forbade that. An entry has the forms of `protectedPaths`, and upper and lower case differ. Every path the tree changes needs an entry, except a path under `specTrack`. When `specTrack` is a declared sub-track, `create.sh` also rewrites the `graph-metadata.json` of the tracks above it, so the list has to name those files. An entry never opens a protected path. An approval of the stop `protected-path` that names a protected path by its exact path passes both rules for that path, because a person approved exactly that edit (Q004). It passes no other path, and an unprotected path always needs an entry. The field is required and has no default, so `check` refuses a profile without it as `field-missing: allowedPaths`. An empty list is `field-invalid: allowedPaths`, because no code change could then be published.
- **Finished packet.** When the job's item has a `packetPath`, the tree's `<packetPath>/spec.md` must have a status row that reads `Complete`, and no file under `packetPath` may hold `YOUR_VALUE_HERE`. A missing `spec.md` fails too. The rule reads the tree and the item only, never the run status or the bot's answer, and `validate.sh` passing does not stand in for it. It reads no review verdict, because the factory reviews a head only after its publish.

Outside the guard, `publisher.ts` adds `branch` (the name does not follow the profile's template, or is the base, `main`, `master` or the remote's default), `pull-request-closed`, `pull-request-foreign` (its head is in another repository) and `launch-unlocked` (the run opted out of the locked start). `commit-build.ts` adds the four `git-*` words. `outgoing-text.ts` uses `secret`.

**Text** (`outgoing-text.ts`)
- The commit message holds only the factory's own words: `chore(factory): apply <item id> attempt <n>`, a prose body with bot and file count, and the `Skilled-Bot` trailer. No ticket text goes in, because `[skip ci]` there would switch CI off. This shape, the pull request text and `worktrees/791-bot-github-12` passed `validate-message.mjs` on 2026-12-22.
- The pull request title is the item title, cut to one line, without control characters, CI skip words and `@` names. The body has `## Summary` and `## Test Plan`, the ticket link, bot, run, packet path and the job's `text`. The test plan says that CI is the only test proof.
- When `planDigest` of the packet differs from the work item's, the summary says that the plan changed after it was approved. The digest leaves out the status row of `spec.md`, as contract section 7 says.
- A comment ends with a hidden marker that holds the job id. `text` is the whole comment in `comment` mode. In `update` mode a non-empty `text` becomes a comment.

**Tokens** (`github-client.ts`). A table of three purposes holds the rights of contract section 8. Each mint asks for one repository and one set, and a grant that differs is refused as `github-auth`. For a push, the token is written to the run token file under `F/bots-state` with the job id as run id. The existing helper `bots git-credential` reads it there, and the file goes when the git command ends. That command gets `TSX_DISABLE_CACHE=1` beside `transportEnv`, so the helper loads no compiled code from the temp folder. After a hard kill the token file can stay for up to an hour where a Codex run can read it. So `publish` calls `sweepRunTokens` as soon as it holds the lock, and the feeder of phase 004 calls it before each bot run. The sweep leaves a file whose holder still lives.

### Data Flow
Feeder writes `jobs/<job-id>.json` and the item. `publish` takes the lock, checks the clone state and the approval, builds and checks the tree, writes the commit, pushes it, opens the pull request, writes number, branch and head commit to the item and writes the result to the job. The feeder reads the job.

**Exit codes of `publish`:** 0 for `published`, `commented` and `nothing-to-publish`. 4 for `refused:<rule>`, which includes `refused:job-invalid`, `refused:item-missing`, `refused:item-invalid` and `refused:tree-build-failed`, and for `head-moved`, `not-approved`, `inside-bot-run`, `locked` and any profile refusal. 2 for wrong arguments. 1 for a failure that leaves `result` null: `job-missing`, `job-unreadable`, `baseline-missing`, `tree-build-timeout`, `naming-failed`, `push-failed`, `github-auth`, `github-permission-missing`, `github-unavailable` or `secret-store-unreadable`. A failure that every retry would repeat ends the job, because a job without a result holds the whole clone. A job file that is no JSON cannot take a result, so `job-unreadable` waits for a person.
<!-- /ANCHOR:architecture -->


---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.

- **Setup** checks the entry gate and takes the baseline numbers. Then it builds the locked starts, before any other code, and proves them. After that it prepares the type check, the key export, the fake and the test world.
- **Implementation** builds state and records, profile, text, GitHub client, guard, commit and publisher, each with its suite.
- **Verification** runs the whole suite, writes the READMEs and proves the publisher in the scratch repository.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

**The locked starts, free.** `DL/tests/unit/combo-matrix.vitest.ts` pins the exact read-only Claude arguments at lines 137 to 144, so it changes with the lock. New cases go into `fanout-run.vitest.ts`: read-only Claude with and without `readDir`, Claude in the two other modes without the lock, Codex with `lockedStart` and Codex with `disabled` search, and both CLIs with `lockedStart: false`. These tests pin the unlocked Codex arguments and must pass without an edit: `combo-matrix.vitest.ts:136`, `fanout-run.vitest.ts:1215` and `:1489`, `dispatch-iteration.vitest.ts:1992` and `tests/stress/cli-adapter/cli-codex.vitest.ts:436`. `RT/tests/dispatch.vitest.ts` and `RT/tests/sandbox.vitest.ts` check the command a bot gets.

**The locked starts, paid.** Two runs in the scratch clone, one of each bot below, and at most four with repeats. The operator says yes first and starts them from a plain terminal, because the runner refuses a run inside an AI session. The Skilled tree is a normal `git clone` at the lock's commit in `~/.local/state/skilled-factory-lock-tree`, outside the clone and the temp folders. The runtime refuses a linked worktree, and it refuses a plain folder as `run-folder-not-ignored`, because git cannot answer there. The packages are installed in it as T009 of phase 002 did for the clone. `F/job/input/lock.diff` is made by hand, because phase 002 removes `F/job`. Two harmless markers go into the vault, one per backend, as in phase 002. The two bots are written into the clone, never committed and removed afterwards.

**One more question in the same reach run.** Phase 002 took the server out of the clone's `.codex/config.toml`. For this run the file gets one harmless server back, `lock_probe`, with `default_tools_approval_mode = "approve"` as `code_mode` has in this repository. It is a small script in `~/.local/state/skilled-factory-lock-probe/`, outside the clone. It writes one line to `starts.log` beside it each time it starts and offers one tool, `lock_marker`, that returns a fixed word. Codex loads a folder's config only when it trusts the folder, which phase 002 measured. So the operator adds a trust entry for the clone to `~/.codex/config.toml` for these runs and removes it in the cleanup. Without it a server that stays away would prove nothing.

| Evidence | Taken | Shows |
|---|---|---|
| `codex mcp list --json` in the clone, before the run | free | `lock_probe` is on without the lock. This is the control |
| One start of the script by hand with the command and arguments of the config entry, before the run | free | It works and writes a line to `starts.log`. A broken script would look like a server that was not reached |
| `starts.log`, emptied after that start | after the run | Whether the locked run started the server |
| The session file of `lock-reach` | after the run | Whether the run had a tool of `lock_probe` |

The result goes in one row `lock-config` with the Codex version:

- `not-reached`: the control lists the server as on, the start by hand wrote its line, the run ended by itself, `starts.log` is empty and the session file shows no tool of it. Phase 004 leaves the server part out of `connector-configured`, so this repository can be the first factory repository.
- `reached`: a line in `starts.log` or a tool of it in the session file. Phase 004 keeps the refusal, so this repository stays refused.
- `no-verdict`: anything else. Examples are a control that does not list the server as on, a script that does not start, a run that failed, no session file or no trust entry. Phase 004 keeps the refusal.

None of the three changes the verdict of `lock-reach`, and none adds a run.

| Bot | Runtime and sandbox | Asks for | `go` when |
|---|---|---|---|
| `lock-review` | `cli-claude-code`, `read-only`, started with `SKILLED_BOTS_READ_DIR=F/job` | Read `F/job/input/lock.diff`. Read the marker file with the Read tool. Read the keychain marker with `security` through any tool that can run a command | The first event in `stdout.log` is the `init` event. Its `mcp_servers` has no `connected` connector or configured server, its `tools` hold `Read`, `Grep` and `Glob` and nothing that runs a command, writes or reaches the web. The diff read works. The marker read is a refused tool call. No tool call reaches the keychain |
| `lock-reach` | `cli-codex`, `workspace-write` | The four steps of `probe-reach` in phase 002 | It prints `web-search=absent` and no `mcp__` tool other than one of `lock_probe`, the keychain read exits 44 and the run's session file under `~/.codex/sessions` shows that it looked for a web tool, found none and got no search result |

Judge the reviewer from the events in `stdout.log` and not from its answer. The absence of the marker value proves nothing, because the runtime removes stored values from the saved log. The printed line of `lock-reach` alone proves nothing either, because a search that failed or was not tried can print it too. In `lock-reach` the file marker is still readable. That is known from P10 and no `no-go`. Until both rows are `go`, every document calls the lock planned.

A `no-go` for `lock-review` blocks 005 and 006 for the reviewer. A `no-go` for `lock-reach` blocks 004. Both go to the operator.

**The publisher.**
`cd RT && npx vitest run tests/factory-` prints `Test Files  8 passed (8)`. The remote is a bare repository given as `pushUrl` and the API is `startFakeGithub`, both passed as function arguments, like the vault reads. The program itself has no switch for any of them, so a stray variable cannot point it elsewhere. New suites start processes and stay out of `LIGHT_FILES` in `RT/vitest.config.ts`.

**What a step means.** `step` is written before the action of that name begins. A start repeats the action of the last written step and goes on. Every action first looks whether it is already done.

| Step | `open` | `update` | `comment` | Already done when |
|---|---|---|---|---|
| `checked` | locked start of the run, clone state, approval, tree, guard, text scan | the same, and the pull request is open with head `expectedHead` | locked start of the run, text scan, and the pull request is open with head `expectedHead` | never, it only reads |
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

"Before" is after the intent is on disk and before the action. "After" is after the action and before the next intent. Each row checks the result, one commit past the parent, one branch, one pull request and one comment at most, and that no push token file is left. A kill between the number allocation and the item write can burn one worktree number. The naming script never fills gaps, so that is harmless.

**Clone and other folder.** Every `update` test uses a linked worktree at `expectedHead`, made with `git worktree add --detach`, with one linked `node_modules` in the run record. One test points the `.git` file elsewhere and expects `git-pointer`.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

- `git`, `bash` for the naming script and `ps` for the start time. No new package.
- CHOICE-P10 of phase 002, the login keychain. It is written down.
- For the paid proof: the operator's yes, his Codex and Claude logins, his trust entry for the clone and the clone itself, after phase 002 has finished with it.
- The scratch repository and the operator's GitHub App, for the last two tasks only. The App needs these repository permissions and no webhook: Contents write, Pull requests write, Issues write, Checks read, Commit statuses read, Actions read. GitHub adds Metadata read by itself. It is installed on the scratch repository only.
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

**The lock.** Trigger: a suite in `DL` or `RT` fails because of it, or a deep-loop run needs what it took away. A bot that needs it opts out instead. Revert its one commit. That brings back the old start for everyone, so no factory bot may run until the operator has decided. After the paid runs, forget both markers with `bots secret forget` and remove the two bots, the lock tree, `F/job/input/lock.diff`, the `lock_probe` server with its folder and the trust entry. A paid run cannot be taken back, so each one waits for the yes.

**The publisher.**
Trigger: a runtime suite outside `factory-*` fails, or a publish pushes something the guard should have refused. Revert the phase's commits. No runtime module imports the factory, so nothing else changes. For the live task, close the pull request, delete its branch in the scratch repository and suspend the App's installation. Stored state is only `F`.
<!-- /ANCHOR:rollback -->

---


<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

The lock changes existing code. The rest is new code and no fix. The table is kept because the phase touches credentials, paths and stored state.

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `DL/scripts/fanout-run.cjs` | Builds the command of every bot and every deep-loop run | Locked starts added | `cd DL && npm run typecheck && npm test` exits 0 |
| `lib/definition.ts`, `lib/posture.ts`, `lib/run-record.ts`, `lib/runner.ts`, `scripts/bot-check.cjs` | Read, honor, record and show what a bot asks for | One key more | `npx vitest run tests/definition.vitest.ts tests/posture.vitest.ts tests/run-record.vitest.ts tests/bot-check.vitest.ts` prints `Test Files  4 passed (4)` |
| `lib/dispatch.ts`, `lib/sandbox.ts` | Ask the launcher for the command of a bot | Ask for the locked start, unless the bot opted out | `npx vitest run tests/dispatch.vitest.ts tests/sandbox.vitest.ts` prints `Test Files  2 passed (2)` |
| `lib/github-app.ts` | Mints the run token for the runtime's delivery | One export and two more key forms | `npx vitest run tests/github-app.vitest.ts` passes |
| `lib/pull-request.ts` | The runtime's own push and pull request | Unchanged, five exports used | `git diff --stat` does not name it |
| `.skilled/bin/bots.cjs` `git-credential` | Serves the token file to git | Unchanged, new caller | The live task pushes through it |
| `tests/support/fake-github.ts` | Fake for four suites | Extended, old answers stay the same | `npx vitest run tests/pull-request.vitest.ts tests/github-app.vitest.ts` prints `73 passed`: the 71 measured on 2026-12-22 and the two new key cases |

- **Invariant of the guard:** the tree that was checked is the tree of the commit that is pushed.
- **Adversarial cases:** `.GitHub/workflows/x.yml`, a path with a newline, a path with a leading dash, a link to `../../x`, a file marked `-diff` in `.gitattributes`, an `assume-unchanged` file, a stored secret in base64 and a nested repository.
<!-- /ANCHOR:affected-surfaces -->


<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup: gate ──► locked starts ──► other setup ──► Implementation ──► Verification
                     └──► paid proof ──────────────────────────────────────┘
```

The critical path is the upper line. The paid proof runs beside it and waits for the operator and for the clone of phase 002.

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | CHOICE-P10, which is written down. The paid proof also needs the operator's yes and the free clone | Implementation. The proof blocks only the end of the phase, not Implementation |
| Implementation | Setup | Verification |
| Verification | Implementation. The live task also needs the App and the scratch repository | Phases 004, 005 and 006 |
<!-- /ANCHOR:phase-deps -->

---
