# Cross-check of iteration 5

Independent read-only check by an Opus 5.6 agent. Where it disagrees with the iteration, reopen the named line.

Verdicts: {'confirmed': 8, 'partly_wrong': 18, 'refuted': 3}

## Design impact

Keep the factory block in bots/config.json, but change the plan around it.
1. Drop the 'gap to fix first'. runner.ts:2853 already passes the approved checkout config to dispatch. Code should use context.config.factory and never re-read from the work folder.
2. Do not rely on postcheck as it stands for the test gate. Add a configurable time limit, keep its output, decide how it is confined, and prefer reading commands.test from context.config over copying it into BOT.md. That removes the copy, the drift check and the character filter. Define what happens when the base is already red.
3. Make setup a code step in the new worktree with its own limit. Nothing today can run it there, and prompt-only setup leaves the test gate unreliable.
4. specTrack needs runtime work to bind a packet per ticket, because the prompt currently forbids spec documents when none is bound.
5. Add the profile step to the existing `bots setup` table (first-run-setup.ts), not a new tool. /bots:create and /doctor:bots cannot write the config.
6. Rework the tracker block: ClickUp needs the team id the existing poller uses, and GitHub issue writes need a permission the App token does not request. Check the origin host before proposing github.
7. Enforce protectedPaths as a diff check before delivery that parks for a person. Give the CI fixer a defined outcome for workflow files.
8. `base` can go in BOT.md only for pull-request bots. The worktree base consumer must also fetch, or the pull request can carry unrelated commits.
9. Plan rollout: ship the reader before any repository adds the block, since older runtimes refuse the whole file, and handle re-approval of every bot after each profile edit.

## Verdicts

### Finding 1: Symphony WORKFLOW.md

**confirmed**. repos/symphony-main/elixir/WORKFLOW.md:1-35 shows tracker, states, hooks, limits, sandbox and then the prompt. workflow.ex:53-75 returns workflow_front_matter_not_a_map for a non-map. config.ex validate_settings returns :missing_tracker_kind, else calls Tracker.validate_config.

### Finding 2: Archon .archon/config.yaml

**confirmed**. repos/Archon-main/packages/core/src/config/config-loader.ts readRepoConfig returns {} only on ENOENT, and every other failure throws. The iteration's UNKNOWN is answerable: config-file.ts:167 collects warnings from unreadKeys, and :381-386 words them as 'unknown key ... is ignored' or a key that is read only in the other scope's file.

Correction: Resolved unknown: Archon warns on unknown or wrong-scope keys and ignores them. It throws on refused values, invalid YAML and unreadable files.

### Finding 3: Fabro project.toml

**partly_wrong**. repos/fabro-main/lib/foundation/fabro-config/src/parse.rs:191-204 validate_version only refuses a legacy `version` key or a `_version` above 1. A missing or non-integer `_version` returns Ok there. Unknown top-level keys are refused, and only some get a rename hint (UnknownTopLevelKey.hint is an Option).

Correction: `_version` is optional, not a required format. Unknown top-level keys are refused, with a rename hint only for known old names. Fabro also refuses `run.prepare` (RemovedRunPrepare) and tells users to move setup into command nodes with an explicit timeout and failure policy, which bears on commands.setup.

### Finding 4: Machinist strict YAML and origin/HEAD merge policy

**confirmed**. repos/machinist-main/internal/config/config.go DecodeStrict sets KnownFields(true) and rewrites errors to 'unknown key X on line N'. docs/configuration.md: the gate reads .machinist/merge-policy.md from origin/HEAD rather than the PR branch, so a pull request cannot weaken its own policy.

Correction: True as stated, but it misses the code enforcement: internal/ship/tripwire.go CheckTripwire diffs base...HEAD and flags workflow files, merge policy, migrations and added skipped tests. That is the direct model for protectedPaths.

### Finding 5 and table row: Cyrus is host side

**partly_wrong**. repos/cyrus-main/packages/core/src/config-schemas.ts RepositoryConfigSchema and apps/cli/src/services/ConfigService.ts load() match the claim: JSON.parse, migrate, log the error, continue with repositories: []. But docs/SETUP_SCRIPTS.md and packages/edge-worker/src/GitService.ts:55,1227 show a repository-root cyrus-setup.sh found in the new worktree and run with a timeout.

Correction: Cyrus routing and base branch are host side, but environment setup is a script committed in the repository and run by code in each new worktree. This contradicts treating setup as prompt text by default.

### Finding 6: bots/config.json strict reader, no test/tracker/base/spec keys

**confirmed**. .skilled/skills/system-skilled-bots/runtime/lib/repo-config.ts:191 TOP_LEVEL_KEYS lists 17 keys, none of them test, build, tracker, base or spec. :385 refuses unknown keys. :519 readRepoConfig yields defaults only on ENOENT.

### Finding 7: overlapping BOT.md keys, unknown key refused

**confirmed**. runtime/lib/definition.ts:275 FRONTMATTER_KEYS holds each named key, and the loop near :630 calls refuse('unknown-key').

Correction: It omits a condition that affects the design: parsePullRequestDelivery refuses `base` without `deliver: pull-request` (base-needs-deliver) and refuses `deliver` with isolation: shared.

### Finding 8: doctor overlap

**partly_wrong**. scripts/bot-check.cjs:281 uses readRepoConfig, which is correct. quality-config-schema.cjs:38 TOP_KEYS are schemaVersion, repository, exclude, checks, checklists, generated, commentHygiene, sensors. .skilled/commands/doctor/sk-code.md:36 and :80 say quality writes the file only after an approved plan and only when none exists.

Correction: quality.json is more than lint-type checks: it also holds checklists, generated files, comment hygiene and sensors. The /doctor:bots half is right.

### Finding 9: no run-time substitution, prompt is AGENTS.md plus body

**partly_wrong**. No template replacement of the body turned up in the runtime files checked, and create-time replacement is as described in bots-create-auto.yaml. But runtime/lib/dispatch.ts:820-867 also composes a spec-folder line, a goal block, working place, memory blocks, skill blocks and references. The goal block (:829) is read from the bound packet's goal.md (:618).

Correction: There is no {{}} substitution at run time, but repository content does reach the prompt by code: the bound packet's goal.md slice, bot AGENTS.md, memory and skill blocks. A named prompt block rendering factory values from context.config would fit this mechanism and be more reliable than asking the model to open a file.

### Finding 10: detector suggestions; test, setup and build must be asked

**partly_wrong**. .skilled/skills/sk-code/sk-code-quality/scripts/lib/quality-config-discovery.cjs: SUGGESTED_SCRIPTS is typecheck, lint, format:check, and readSuggestions adds ruff, mypy, cargo check/clippy, go vet, actionlint and make lint. The exclusion of test scripts is that gate's own policy.

Correction: The detector claim is right, the conclusion does not follow. The same manifests (package.json scripts.test and scripts.build, lockfile type, go.mod, Cargo.toml) allow test, build and setup to be proposed and confirmed. They need new detector code, not a blank question. ruff and mypy suggestions hold a FILES token, so they are not copyable as a shell command.

### Finding 11: origin/HEAD, identity, worktree cut from HEAD

**partly_wrong**. runtime/lib/pull-request.ts:258-264 protectedBranches reads refs/remotes/origin/HEAD and treats absence as normal. isolation.ts:506 resolves HEAD^{commit} as baseCommit. repository-identity.cjs normalizeRemote takes the last two path segments of any remote URL and never checks the host.

Correction: The reads exist, but an owner/name identity does not prove GitHub: a GitLab or Bitbucket origin gives the same shape. The rule 'github when origin is GitHub' needs its own host check. origin/HEAD can be unset, so a fallback question is needed. A declared identity in bots/config.json also outranks env and origin.

### Finding 12: approval pins bots/config.json

**confirmed**. runtime/lib/approval.ts:137 configDigest hashes the whole file, changedSince compares it, and runner.ts:1954 calls checkApproval for every non-manual run.

Correction: Side effect not stated: the digest is whole-file and shared, so editing any factory field (even readyLabel) turns every bot in the repository definition-drifted until each is approved again. A manual run re-approves the drifted config itself (runner.ts manual branch, by: 'manual-run').

### Finding 13 and 'A gap to fix first': dispatch reads the worktree config, no repoConfig passed

**refuted**. runtime/lib/runner.ts:2852-2853, inside the same dispatchHeadless call that starts at :2812, passes `repoConfig: context.config` with the comment 'The sandbox choice comes from the config this run's approval checked, never the copy in its own tree.' git blame dates it 2026-12-18 (46e4e824de30). dispatch.ts:1127 falls back to readRepoConfig(input.cwd) only when repoConfig is absent. run-context.ts:146 reads context.config from the checkout root.

Correction: The runner already reads the checkout copy once and passes it down. No fix is needed first: a factory block on RepoConfig is available as context.config.factory in the runner and dispatch.

### Finding 14: postcheck fits the test command with no new runtime key

**partly_wrong**. runtime/lib/runner.ts:3172-3183 runs it in workDir and fails the run on non-zero. runPrecheck (:964) spawns /bin/sh -c, so && works. The bound is PRECHECK_TIMEOUT_MS = 60_000 (:197), and precheckTimeoutMs is set by no caller outside tests. The environment is commonEnv(env). It is spawned directly, not through the seatbelt wrapper that dispatch.ts applies to the child.

Correction: It works only for suites that finish in 60 seconds. A timeout is recorded as postcheck-failed, class author, counts toward the failure streak and is never retried. No pull request is opened (run-not-completed). It also runs agent-edited code outside seatbelt confinement. A configurable timeout, a confinement decision and a kept test output are needed: stderr is discarded and only the exit code is recorded.

### Finding 15: protectedPaths today

**partly_wrong**. runtime/lib/dispatch.ts:1376 is the only runtime caller and passes git.protectedPaths from gitConfinement (seatbelt.ts:222-315): hooks, config, and other worktrees' HEAD and index. buildSeatbeltProfile emits subpath and literal denies on resolved paths.

Correction: The untraced caller is now known: it only protects git internals. The input takes real paths, not globs, so `.skilled/**` cannot be passed as is. The planned diff check before delivery is the right enforcement point.

### Recommendation: factory block in bots/config.json

**partly_wrong**. repo-config.ts:385 makes any older runtime refuse the whole file as unknown-key. readRepoConfig is called by run-context, identity, installer, request-queue, status-index, channel-queue and first-run-setup.

Correction: The location is sound, but a repository that adds `factory` before its runtime is upgraded loses config reading for every bots verb, not only the factory. Ship the reader first, and document that rollback means removing the block. An `approve all` path or a digest scoped per block is needed to avoid the fleet-wide drift.

### Profile field `base`: copied to BOT.md for T C R U

**partly_wrong**. runtime/lib/definition.ts parsePullRequestDelivery: base without deliver is refused as base-needs-deliver, and shared isolation is refused.

Correction: This works only for bots that declare deliver: pull-request in a worktree. A review bot that comments or pushes to an existing pull request cannot carry base in BOT.md. For those it must come from context.config.

### Profile field `commands.setup`: prompt only

**partly_wrong**. isolation.ts linkSharedPath symlinks shared paths from the main checkout into the worktree. runPrecheck for `precheck` runs in context.checkoutRoot before the tree exists (runner.ts:2327).

Correction: No existing hook can run setup in the worktree, so prompt-only leaves postcheck dependent on the model having installed dependencies. If dependencies are a linked shared path, `npm ci` in a worktree could alter the main checkout (inference, depends on the shared list). Make it a code step with its own timeout, as Cyrus does.

### Profile fields `tracker.*`

**partly_wrong**. runtime/lib/event-poll-clickup.ts:74 and :281 poll by teamId (/team/{id}/task), passed as `--team <id>` at schedule install (skilled-bot-scheduling/references/schedule-lifecycle.md:39). The clickup-code-review recipe already filters on review_status. github-app.ts:123 TOKEN_PERMISSIONS is only contents: write and pull_requests: write, and a wider grant is refused.

Correction: ClickUp intake already exists and is keyed by team, with the status filter in BOT.md; a list id alone cannot drive it. The profile needs teamId or must reuse the install flag. GitHub labels and issue statuses cannot rely on the App token as minted, because it has no issues permission.

### Profile field `specTrack`: prompt use

**refuted**. runtime/lib/dispatch.ts:825 inserts 'Bound spec folder: none. Write no spec documents.' whenever the definition binds no spec_folder. The only other choice is one fixed folder.

Correction: A prompt-only specTrack does not work: the runtime's own line tells a bot without spec_folder to write no spec documents. It needs a code change that creates or binds a packet per ticket and passes it as specFolder.

### Profile field `protectedPaths` defaults

**partly_wrong**. The proposed floor includes .github/workflows/**, .skilled/** and bots/**. github-app.ts:123 requests no workflows permission.

Correction: The floor stops the CI fixer from fixing any workflow-file fault and stops upkeep on .skilled in a repository that carries it. Workflow edits would also be blocked by the App token, since GitHub requires a separate workflows permission (general knowledge, not checked here). Treat a hit as a park-for-person result, as Machinist's tripwire does, rather than a hard failure.

### Code change: add factory to TOP_LEVEL_KEYS with strict reader using BRANCH_NAME_PATTERN

**partly_wrong**. definition.ts:20 imports ISOLATION_VALUES from repo-config.ts, and BRANCH_NAME_PATTERN is defined in definition.ts.

Correction: It works, but importing the pattern creates a module cycle. Move the pattern to a shared leaf module or into repo-config.ts. RepoConfig also needs a typed optional field, not only the key.

### Code change: read the profile once from the approved checkout and pass it down

**refuted**. runner.ts:2853 and run-context.ts:146, as under finding 13.

Correction: Already done. Drop this work item and keep only the rule 'use context.config, never re-read from workDir'.

### Code change: profile init step that detects, asks and writes

**partly_wrong**. runtime/lib/first-run-setup.ts:420 proposeConfig and :750-786 already show the proposed bots/config.json, validate it with parseRepoConfig, ask for confirmation, write it and record the added keys. It keeps existing keys. gitHookTrigger is set the same way at :1002-1040.

Correction: A writer already exists in `bots setup`. Add a factory step to that table instead of a new first-use tool. bots-create-auto.yaml allows only BOT.md as a target and /doctor:bots is read-only, so neither can own the write.

### Code change: /bots:create fills recipe values from the profile

**partly_wrong**. bots-create-auto.yaml allows letters, digits, space and . _ / * , @ + - only, so &&, quotes and colon are refused as the iteration says. The route is a model-followed workflow with Read, Write, Edit, Grep, Glob (commands/bots/create.md:4), not code.

Correction: The rejection claim is right (`npm run test:unit` fails too). Loosening the check alone is unsafe, because the value is pasted into YAML frontmatter: colon-space, # or quotes can change the parse, so it must be written as a quoted scalar. Better: let the runner read commands.test from context.config, which removes the copy, the drift check and the character limit.

### Code change: /doctor:bots checks

**partly_wrong**. bot-check.cjs is the read-only checker and can report missing fields and drift. Commands are shell strings run through /bin/sh (runner.ts:964).

Correction: Feasible, except that binary presence for a compound shell string (cd x && npm test, FOO=1 make) needs shell parsing. Check only a simple first word and call the rest unchecked. The checker also cannot tell which bots are factory bots, since no key marks them.

### Code change: worktree base consumer

**confirmed**. isolation.ts:506 uses checkout HEAD, and no fetch occurs in createBotWorktree. pull-request.ts counts commits from that baseCommit.

Correction: Right that new code is needed. It must also fetch, or resolve origin/<base>; a local branch may be stale. When the checkout sits on a feature branch, today's pull request into base carries that branch's unmerged commits.

### Never from the profile list and 'BOT.md keeps gates, model, budget'

**partly_wrong**. The same bots/config.json already sets sandbox provider, defaultIsolation, seatbelt, egress and allowedExecutorKinds (repo-config.ts:191).

Correction: Fair as a rule for the factory block, but those settings are repository-level in the same file. commands.* is itself unconfined shell run by postcheck, so approval of the block is an approval of code execution and should be worded as such.

### Ruled out: quality.json, BOT.md frontmatter, separate file

**confirmed**. quality-config-schema.cjs:38 has closed keys and the file lives under sk-code. definition.ts refuses unknown keys. approval.ts DefinitionApproval has no field for another file.

## Missed

- The three UNKNOWN items are answerable. postcheck runs through /bin/sh -c with a fixed 60 s limit: .skilled/skills/system-skilled-bots/runtime/lib/runner.ts:197 and :964
- A run can edit bots/config.json in its worktree: seatbelt allows writes to the whole checkout root and denies only git internals (runtime/lib/dispatch.ts:1368-1377, seatbelt.ts:222-315). The edit does not affect that run (runner.ts:2853), but once merged it changes the digest and refuses every bot's unattended runs until re-approved.
- postcheck runs agent-edited code outside the seatbelt wrapper, on the host, before the push token exists: runtime/lib/runner.ts:964 (direct spawn) against dispatch.ts:1355-1382 (only the child is wrapped)
- postcheck failure is terminal: class author, counts toward the fatigue streak, request never run again: runtime/lib/runner.ts:3169-3180 and USER-GUIDE.md:499. A bot therefore needs to run the tests inside its loop too, and a base that is already red fails every run.
- The model is never told why postcheck failed and stderr is dropped, so no fix loop can use it: runtime/lib/runner.ts:964-1005 (child.stderr.resume(), exit code only)
- bots setup already proposes, confirms and writes bots/config.json: runtime/lib/first-run-setup.ts:420 and :750-786
- Runtime prompt says 'Write no spec documents' without a bound spec_folder: runtime/lib/dispatch.ts:825
- GitHub App token is fixed to contents and pull_requests write, so issue labels, issue status and checks need another credential or a permission change: runtime/lib/github-app.ts:123 and :239-249
- ClickUp poll intake already exists and is configured by team id: runtime/lib/event-poll-clickup.ts:74, :281
- Machinist has a deterministic protected-path and skipped-test check that no model can override: specs/system-skilled-bots/context/repositories/machinist-main/internal/ship/tripwire.go (CheckTripwire, protectedPathReason)
- Cyrus runs a repository-committed setup script in each new worktree: specs/system-skilled-bots/context/repositories/cyrus-main/docs/SETUP_SCRIPTS.md and packages/edge-worker/src/GitService.ts:1227
- Whole-file config digest means one profile edit drifts all bots, and a manual run renews approval over drift: runtime/lib/approval.ts:137, runtime/lib/runner.ts:1954 and the manual branch after it
- No bots/config.json or bots/ folder exists in this checkout, so the proposed block has no live example here: /Users/michelkerkmeester/MEGA/Development/Skilled/bots is absent
