---
title: "sk-git: Workflows and remotes"
description: "Feature catalog for workflow playbooks and remote platform integration."
version: 1.1.6.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "numbered worktree workflows"
  - "create a git worktree"
  - "fast-merge worktree lifecycle"
  - "detached experiment worktree"
  - "conventional commit workflows"
  - "scoped staging discipline"
  - "atomic commit strategy"
  - "filter development artifacts"
  - "message contract enforcement"
  - "enforced rules block"
  - "validate-message.mjs"
  - "commit message gate"
  - "doctor git"
  - "sk-git setup check"
  - "hook gate settings"
  - "change commit rules"
  - "finish and integration workflows"
  - "four integration options"
  - "discard failed experiment branch"
  - "create github release tag"
  - "large reorg playbook"
  - "mass git mv renames"
  - "toolchain on main after merge"
  - "leftover ignored cruft cleanup"
  - "gitkraken mcp integration"
  - "gitlens launchpad"
  - "gitlens commit composer"
  - "cross-platform pull request"
  - "github mcp integration"
  - "remote github operations"
  - "create pull request programmatically"
  - "github issue management tools"
---

# sk-git: Workflows and remotes

[All features](feature-catalog.md) · [Numbered worktree workflows](#numbered-worktree-workflows) · [Conventional commit workflows](#conventional-commit-workflows) · [Template-driven message contract](#template-driven-message-contract) · [Repository settings and setup check](#repository-settings-and-setup-check) · [Finish and integration workflows](#finish-and-integration-workflows) · [Large reorg playbook](#large-reorg-playbook) · [GitKraken MCP integration](#gitkraken-mcp-integration) · [GitHub MCP integration](#github-mcp-integration)

---

## Numbered worktree workflows

Use this when an AI works on a feature in its own isolated directory instead of your current checkout. It wraps raw `git worktree` usage in a seven-step workflow built around the numbered naming grammar and reports status at the end.

### How it works

- Git worktrees are isolated working directories that share one repository database, so an AI can work on several features in parallel without stash chaos or context switching.
- The AI asks you to choose between creating a git worktree and working on the current branch and waits for your explicit selection.
- The seven steps gather inputs, verify safety, create the worktree, install dependencies, verify a clean baseline and report status.

#### Directory and safety

- Named feature worktrees live under the repo-local `.worktrees/` home, which is normally already gitignored.
- The AI verifies this with `git check-ignore` before creating anything.
- If the directory is not ignored, it adds the pattern, asks for approval and commits the change before proceeding, so worktree contents are never tracked by accident.

#### Lifecycle strategies

- All named strategies share the `worktrees/{NNN}-{slug}` branch and the `.worktrees/{NNN}-{slug}` directory. A dedicated branch uses `branches/{NNN}-{slug}`.
- They differ only in how the branch is managed afterward.
- Fast-merge (the default) is a short-lived branch merged straight back after testing.
- Long-running keeps the same branch across multiple days for PR review.
- Detached experiment uses a numbered but unbranched detached HEAD for throwaway work.
- Promoting it later means creating a fresh `worktrees/NNN-slug` branch from that commit.

#### Project setup and baseline

- After creation the AI auto-detects the project's dependency manager and installs dependencies.
- It recognizes npm/yarn/pnpm/bun, Cargo, pip/poetry, Go modules, monorepo workspace tooling and Corepack's `packageManager` field.
- It takes the baseline from the last green CI or recorded run and runs the test suite only when none exists.
- A failing baseline is reported to you rather than silently proceeding. You decide whether to investigate or continue.

### Limits

- The workflow applies only once you have explicitly chosen to create a worktree. The AI never decides this on its own.
- It never creates a branch directly with `git branch`, `git checkout -b` or `git switch -c`.
- Worktree branches are created only through `git worktree add -b`, in practice via the naming allocator's `create` command.
- A dedicated branch without a worktree is created only via `create-branch`.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/sk-git/references/worktree-workflows.md` | Document | Seven-step workflow reference: inputs, directory, safety, creation, setup, baseline, report |
| `.skilled/skills/sk-git/assets/worktree-checklist.md` | Document | Pre-flight worktree creation checklist |
| `.skilled/skills/sk-git/scripts/worktree-naming.sh` | Code | Underlying allocator invoked by the creation step |
| `.skilled/skills/sk-git/manual-testing-playbook/worktree-setup/fresh-feature-isolated-worktree.md` | Playbook | Validates the fast-merge worktree-creation path end to end |
| `.skilled/skills/sk-git/manual-testing-playbook/worktree-setup/current-branch-no-worktree.md` | Playbook | Validates the Option-B (current branch) path is honored |
| `.skilled/skills/sk-git/manual-testing-playbook/worktree-setup/stay-on-main-no-feature-branches.md` | Playbook | Validates the AI never autonomously creates a branch |

### Related

- [Conventional commit workflows](#conventional-commit-workflows)
- [Large reorg playbook](#large-reorg-playbook)

---

## Conventional commit workflows

Use this to turn a set of changes into one or more well-formed commits. It keeps each commit atomic and self-contained and protects other sessions' uncommitted work on a shared tree.

### How it works

- The procedure analyzes and categorizes changed files, filters out internal artifacts, decides between a single commit and multiple commits, writes a Conventional-Commits-shaped message and verifies readiness before committing.

#### Message contract

- Every authored subject follows `type(scope)[!]: imperative summary`.
- Type is chosen by a fixed first-match priority order: `release`, `docs`, `fix`, `feat`, `perf`, `refactor`, `test`, `ci`, `build`, `style`, `revert`/`merge` and `chore`.
- Scope is a stable, lowercase subsystem name selected by an equally fixed priority order. It is never a numeric packet or phase identifier.
- The subject targets 80 characters and never exceeds 100.
- Every authored commit carries a prose body that says why, however few paths it stages. Trailers alone do not count as a body.
- The commit-msg and pre-push hooks, an agent gate and CI enforce this structure from the "Enforced rules" block in the commit template, with no bypass.

#### Commit identity and search

- Every commit ends with a contiguous trailer paragraph.
- Packet work carries `Spec: <track>/<packet>[/<phase>...]`, the packet's path below `specs/` with any nested phase included and without the `specs/` segment itself.
- The packet query below is anchored on that line. A leading `specs/` would hide every commit for that packet.
- A stamped commit carries `Commit-Id: NNNNNNN`, a seven-digit zero-padded ordinal minted once in commit order and never reissued.
- The stamper keeps an existing id on amend because the amended commit already owns it.
- A cherry-pick drops the copied id and mints a fresh one, because the picked commit keeps its own.
- The `commit-msg` hook whitelists both keys, refuses an id that is not exactly seven digits and refuses an id that already belongs to another commit.
- Its duplicate scan excludes `HEAD`, so an amend never collides with itself. It passes over a commit with the same author email and author date, which is the copy a rebase leaves behind.
- Reading a commit back needs no new tooling, because `git log` already reads the trailer paragraph. The identifier queries also live in `references/quick-reference.md`. Three queries cover the common cases:

```bash
# Commits for one packet
git log -E --grep='^Spec: sk-git/028'

# Find a commit by its identifier
git log --fixed-strings --grep='Commit-Id: 0009113'

# List every stamped identifier
git log --format='%h %(trailers:key=Commit-Id,valueonly)'
```

- A packet query returns every commit that names that packet. An identifier query returns the one commit that owns the ordinal. The values query pairs each commit hash with its id across the whole history.

#### Artifact filtering

- Internal development artifacts (coverage reports, personal notes, temporary analysis files) and non-conventionally placed files (misplaced tests, wrong-location configs) are excluded from staging outright.

#### Scoped-staging discipline

- Before staging, the AI snapshots both the unstaged and the already-staged state (`git status --short`, `git diff --cached --name-only`), because unrelated work can already be sitting in the index before it starts.
- It then stages only its own explicit pathspecs, never a directory unless every file under it is its own.
- It asserts the staged set against a deny-pattern of known-unrelated paths before committing.
- If unrelated work was already committed by mistake, `git reset --mixed HEAD~1` un-commits while preserving working-tree contents, so the AI can re-stage precisely and recommit.

### Limits

- It never stages with a broad `git add -A` or `git add .`, so another session's uncommitted or already-staged work cannot be swept into the commit.
- Excluded artifacts are never added to `.gitignore`, since exclusion from a specific commit is not the same claim as "this should never be tracked".
- A commit that touches no packet omits the `Spec:` line.
- Git-generated subjects (`Merge `, `Revert "`, `fixup!`, `squash!`, `amend!`) are preserved unchanged rather than reformatted. Merge and squash messages are generated by Git and stay untouched.
- A repository is stamped only when its local `skilled.commitId` setting is true, when it ships the sk-git allocator or spec-kit, or when its last 50 commits carry an id. `git config --local skilled.commitId false` opts a repository out. Any other repository is left alone.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/sk-git/references/commit-workflows.md` | Document | Seven-step commit workflow, decision matrix, scoped-staging procedure |
| `.skilled/skills/sk-git/assets/commit-message-template.md` | Document | Repository-specific worked message examples and AI author procedure |
| `.skilled/scripts/git-hooks/commit-msg` | Code | Structural enforcement of the subject/body contract, including the trailer keys and the duplicate-id refusal |
| `.skilled/scripts/git-hooks/prepare-commit-msg` | Code | Stamps the `Spec:` and `Commit-Id:` trailer paragraph, keeping an id on amend and re-minting on cherry-pick |
| `.skilled/skills/sk-git/scripts/commit-id-naming.sh` | Code | Allocates the repository-wide ordinal under a lock and rebuilds the high-water mark from history |
| `.skilled/skills/sk-git/manual-testing-playbook/commit-formation/conventional-commit-from-diff.md` | Playbook | Validates message construction from a real staged diff |
| `.skilled/skills/sk-git/manual-testing-playbook/commit-formation/mixed-concerns-split-or-warn.md` | Playbook | Validates split-vs-single-commit decisioning |
| `.skilled/skills/sk-git/manual-testing-playbook/commit-formation/scope-inference-skill-folder.md` | Playbook | Validates scope-selection priority order |
| `.skilled/scripts/git-hooks/tests/prepare-commit-msg.test.sh` | Test | Validates stamping, amend, cherry-pick and foreign-repository handling |
| `.skilled/skills/sk-git/scripts/tests/commit-id-naming.test.sh` | Test | Validates ordinal allocation, the lock and the high-water rebuild |
| `.skilled/skills/sk-git/manual-testing-playbook/commit-formation/find-commits-by-packet-and-id.md` | Playbook | Validates that the packet query, the identifier query and the values query resolve a stamped commit |

### Related

- [Numbered worktree workflows](#numbered-worktree-workflows)
- [Finish and integration workflows](#finish-and-integration-workflows)

---

## Template-driven message contract

Use this to know what rules a commit message, a PR description or a new branch name must meet in this repository. The rules live in the repository's own sk-git templates and one validator enforces them at four gates.

### How it works

- Each of `commit-message-template.md`, `pr-template.md` and `worktree-checklist.md` carries an "Enforced rules" section: a table of rule ids for the reader and a fenced `json` block the gates read.
- Edit the block and every gate follows it. Nothing else in the code names a rule.
- The contract is repository-agnostic. A repository that carries its own copy of a template gets its own rules.

#### Contract resolution

- `resolveContractDir` looks for the templates in a fixed order: the directory git config `skgit.contractDir` names, then `<repo>/.sk-git/`, then `<repo>/.skilled/skills/sk-git/assets`, then the same path under `.opencode`. The first directory that exists wins.
- A rules block that is not valid JSON, or is missing a field a rule needs, throws `ContractError`. Every gate treats that as a block rather than a pass, so a broken contract cannot silently switch enforcement off.

#### One validator, four gates

- `validate-message.mjs` is the only place a rule is evaluated. Every gate calls it.

| Gate | When it runs | What it checks |
|---|---|---|
| `commit-msg` hook | Each local commit | The message being written |
| `pre-push` hook, gate 6 | Each push | The commits this push adds (those no remote-tracking ref and, for an update, no old remote tip already holds), plus a new branch's name, so a `--no-verify` commit is still caught |
| Agent gate (`git-message-gate.mjs`, in all seven runtimes) | Before an agent runs `git commit -m/-F`, `gh pr create/edit --body`, or a branch-creating command | The message, PR body or branch name in the command, before it runs |
| `message-contract` CI workflow | Push and pull request | The pushed commits, the PR body and the branch name |

- Dependabot gets two narrow allowances, both written down where they apply. Its `dependabot/` branches are an allowed pattern in the branch rules block. CI skips the description check for a PR it opened, because it writes its own release-notes description. Its commits are checked like any other.
- Exit 0 means the input passes or the repository declares no rules for that kind. Exit 1 is a violation. The message names each failed rule id. Exit 2 is a broken contract or a usage error, which the gates block on.

#### Range checks

- In range mode the validator reads every message with one `git log` call.
- A `Spec:` trailer passes when the packet exists in the pushed tip or in the commit's own tree, so a later commit that moves a packet does not fail an earlier one.
- The `Commit-Id` uniqueness scan ignores `*/HEAD` and the ref being overwritten, so a rebased branch is not compared with its own old copies.
- An owner with the same author email and author date as the candidate is that commit's rebased or amended copy, not a collision, at commit time and at push time alike.

#### Drift guard

- `--check-template --kind <kind>` checks that the template's prose names every rule id in its block and that every id the prose names exists in the block.
- `message-contract.test.mjs` runs the same drift check on all three shipped templates.

### Limits

- A repository with no rules block is not checked at all.
- A template with no "Enforced rules" heading leaves that kind unenforced.
- There is no bypass variable. The way to change what is enforced is to change the template.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/sk-git/scripts/lib/message-contract.mjs` | Code | Contract resolution, rules-block parsing, commit, PR and branch validators, range context |
| `.skilled/skills/sk-git/scripts/validate-message.mjs` | Code | The one entry point every gate calls |
| `.skilled/skills/sk-git/scripts/hooks/git-message-gate.mjs` | Code | PreToolUse gate for Claude and Codex, and the `evaluateCommand` the other runtimes import |
| `.opencode/plugins/sk-git-message-gate.js` | Code | Throws the gate's refusal from `tool.execute.before` |
| `.skilled/skills/sk-git/scripts/hooks/pi/git-message-gate.ts` | Code | Returns `{ block: true, reason }` from `tool_call` |
| `.skilled/scripts/git-hooks/commit-msg` | Code | Shim that runs the validator on the commit message |
| `.skilled/scripts/git-hooks/pre-push` | Code | Gate 6 runs the validator over the pushed range and new branch names |
| `.skilled/scripts/git-hooks/lib/message-contract-gate.sh` | Code | Validator lookup and the node-free "is a rules block declared" check |
| `.github/workflows/message-contract.yml` | Config | Runs the validator on pushes and pull requests |
| `.skilled/skills/sk-git/assets/commit-message-template.md` | Document | Commit rules block |
| `.skilled/skills/sk-git/assets/pr-template.md` | Document | PR description rules block |
| `.skilled/skills/sk-git/assets/worktree-checklist.md` | Document | Branch naming rules block |
| `.skilled/skills/sk-git/scripts/lib/message-contract.test.mjs` | Test | Resolution, each rule, foreign templates, broken blocks, template drift |
| `.skilled/scripts/git-hooks/tests/commit-msg.test.sh` | Test | The commit-msg shim against a throwaway repository |
| `.skilled/scripts/git-hooks/tests/pre-push-message-contract.test.sh` | Test | Gate 6 against a real bare remote |
| `.opencode/plugins/tests/sk-git-message-gate.test.cjs` | Test | The OpenCode plugin refuses, passes and fails closed on a broken block |
| `.skilled/skills/sk-git/scripts/hooks/pi/git-message-gate.test.ts` | Test | The Pi extension's `.block` verdicts |
| `.skilled/skills/sk-git/manual-testing-playbook/commit-formation/template-rules-block-commits.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/sk-git/manual-testing-playbook/commit-formation/scope-alias-length-target-breaking-sections.md` | Playbook | Scenario that names this feature |

### Related

- [Commit workflow reference](../commit-workflows.md): how an AI forms a commit that passes the contract
- [Conventional commit workflows](#conventional-commit-workflows): the commit grammar the shipped rules block encodes

---

## Repository settings and setup check

Use `/doctor:git` to manage how sk-git is set up in this repository. Its targets switch hook gates, change the commit, PR and branch rules, or check which settings are live without writing anything. A repository adapts sk-git through git config and a `.sk-git/` folder, never by editing the skill.

### How it works

- `/doctor:git` owns those settings. Its `hooks` and `standards` targets change them behind an approval. Its `setup` target checks them in one read-only pass.
- The three targets are `/doctor:git hooks`, `/doctor:git standards` and `/doctor:git setup`.

#### The hooks and standards targets

- `hooks` lists every optional pre-commit, prepare-commit-msg and pre-push gate with its saved setting and switches one in local or global git config (`speckit.hooks.<key>`).
- `standards` copies the shipped templates into `.sk-git/` once and changes a rule in those copies, refusing an edit the validator would reject.
- Both show the exact change and wait for approval. `--dry-run` writes nothing.

#### The setup check

- `setup` runs eleven checks: install, hooks, trust, gates, standards, allowlist, worktrees, commit-id, advisory-rules, suppression and ai-tool-hooks.
- Each prints PASS, FAIL, SKIP, UNKNOWN or DEGRADED with the source it read. A FAIL or DEGRADED row prints a repair command when one is available.
- The trust row passes when the inspected repository's installed hooks point into its own tree.
- The advisory-rules row reads the inspected repository's `.skilled/skills/sk-git/hard-rules.json` file and is DEGRADED when the file is missing.
- The suppression row is DEGRADED when the advisory's own switches mute it.
- The worktrees row runs a dry run of `fsmonitor-daemon-reaper.sh` and adds the line `fsmonitor daemons: <n> main, <n> worktree, <n> stray`, with the command that ends strays when any exist. The line is informational and never changes the verdict.
- A listing that cannot run reads `fsmonitor daemons: not checked (<reason>)`.
- The worktrees row is DEGRADED when the worktree base sits inside the main checkout and more than three linked worktrees exist, because the main checkout's file watcher then sees every file in them. Its repair is `git config speckit.worktreeBase <dir>`.
- The run exits 0 when every row passes or skips, 3 when no row fails and at least one row is UNKNOWN or DEGRADED, 1 when a row fails and 2 on a usage error or crash.
- Its last line is the status with counters: `STATUS=OK checks=<n>`, `STATUS=DEGRADED degraded=<n> skipped=<n> unknown=<n>` or `STATUS=FAIL failed=<n> degraded=<n> skipped=<n> unknown=<n>`. `--json` prints one object for scripts.

### Limits

- The setup check never writes and never runs code from the repository it inspects.
- It loads every helper from its own install and reads hook links in process instead of calling the installer.
- At the start of each run it sets `core.fsmonitor=false` and `log.showSignature=false` in its own process environment and drops `GIT_DIR`, `GIT_WORK_TREE`, `GIT_INDEX_FILE` and `GIT_COMMON_DIR`.
- In-process helpers and every child process see those settings, so the inspected repository's config cannot make a helper start a program.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/commands/doctor/git.md` | Document | Binds the target and loads its workflow |
| `.skilled/commands/doctor/_routes.yaml` | Config | The three routes and their mutation classes |
| `.skilled/commands/doctor/assets/doctor-git-presentation.txt` | Code | Menu, plans, prompts and result templates |
| `.skilled/commands/doctor/assets/doctor-git-hooks.yaml` | Config | The hooks target |
| `.skilled/commands/doctor/assets/doctor-git-standards.yaml` | Config | The standards target |
| `.skilled/commands/doctor/assets/doctor-git-setup.yaml` | Config | The setup target |
| `.skilled/commands/doctor/scripts/git-hook-gates.cjs` | Code | Lists and sets the hook gates |
| `.skilled/commands/doctor/scripts/git-standards.cjs` | Code | Reads and changes the `.sk-git/` rule copies |
| `.skilled/commands/doctor/scripts/git-setup-check.cjs` | Code | The read-only setup battery |
| `.skilled/bin/fsmonitor-daemon-reaper.sh` | Code | The dry run behind the worktrees row's daemon-count line |
| `.skilled/commands/doctor/scripts/tests/git-hook-gates.test.cjs` | Test | Gate listing and switching against throwaway repositories |
| `.skilled/commands/doctor/scripts/tests/git-standards.test.cjs` | Test | Rule copies and edits, each checked by the validator |
| `.skilled/commands/doctor/scripts/tests/git-setup-check.test.cjs` | Test | Every check, the no-write proof and the untrusted-repository cases |
| `.skilled/skills/system-skilled-doctor/manual-testing-playbook/doctor-commands/doctor-git-hooks-list.md` | Playbook | DOC-369 lists every hook gate with its local, global and effective setting |
| `.skilled/skills/system-skilled-doctor/manual-testing-playbook/doctor-commands/doctor-git-hooks-switch-gate.md` | Playbook | Switches one gate after showing the exact git config command and getting an approval |
| `.skilled/skills/system-skilled-doctor/manual-testing-playbook/doctor-commands/doctor-git-hooks-switch-gate-conversation.md` | Playbook | DOC-407 tries the decline and approval branches of a gate switch |
| `.skilled/skills/system-skilled-doctor/manual-testing-playbook/doctor-commands/doctor-git-standards-copy-once.md` | Playbook | Copies the shipped templates into `.sk-git/` once without overwriting the repository's own copies |
| `.skilled/skills/system-skilled-doctor/manual-testing-playbook/doctor-commands/doctor-git-standards-change-rule.md` | Playbook | Changes one rule and points out template prose that still describes the old rule |
| `.skilled/skills/system-skilled-doctor/manual-testing-playbook/doctor-commands/doctor-git-standards-change-rule-conversation.md` | Playbook | DOC-408 tries a declined and an approved rule edit with its prose follow-up |
| `.skilled/skills/system-skilled-doctor/manual-testing-playbook/doctor-commands/doctor-git-standards-refuse-invalid.md` | Playbook | Refuses a rule change the validator would reject |
| `.skilled/skills/system-skilled-doctor/manual-testing-playbook/doctor-commands/doctor-git-setup-check.md` | Playbook | DOC-384 runs all eleven checks with a result and source each and writes nothing |
| `.skilled/skills/system-skilled-doctor/manual-testing-playbook/doctor-commands/doctor-git-target-menu.md` | Playbook | DOC-374 shows the startup menu for a missing target and renders `--dry-run` plans, closing DOC-369 to DOC-374 |

### Related

- [Template-driven message contract](#template-driven-message-contract): the rules the standards target edits

---

## Finish and integration workflows

Use this to integrate completed work. It decides where the owed tests run, presents four integration choices and cleans up the worktree when appropriate.

### How it works

- The flow determines the base branch, presents the choices, executes the chosen one safely and cleans up the worktree when appropriate.
- Under the continuous-integration model a launch-wrapper session's commits are already autosynced to the shared live branch by the time finish runs, so finish is primarily the final PR and merge decision rather than a manual publish step.

#### Test gate and the four options

- The owed suites run once, on the state that will be integrated.
- A full run that already passed on the exact commit counts.
- When the base branch has commits the branch lacks, a local merge postpones the run to the merged result.
- The four options, always presented in the same form, are: merge back to the base branch locally, push and create a pull request, keep the branch as-is, or discard the work.

#### Worktree cleanup

- Merge and discard always remove the worktree afterward. Keep-as-is never removes it.
- Push-and-PR asks you whether to preserve the worktree for addressing review feedback or remove it immediately.

#### Reconciling a worktree push to a shared branch

- `git push origin HEAD:<branch>` from a detached HEAD or an isolated worktree advances the remote branch but never moves the local `<branch>` ref that another checkout has checked out, typically the operator's primary tree.
- The pushed work can look lost when it is only invisible.
- After such a push the AI verifies whether the primary checkout's branch actually contains the pushed commit. If the primary tree is clean it offers a fast-forward.

#### Release creation

- It creates an annotated git tag and also runs `gh release create`. Pushing a tag alone never produces a GitHub release page.
- When publishing release notes from a repo changelog file, the leading `# vX.X.X.X` heading and following blank lines are stripped into a temporary notes file first.
- The release title field already renders the version and title, so a body-leading H1 would duplicate it on the GitHub Releases page. The H1 stays in the changelog file itself, since that heading is the file's identity in the repo.

### Limits

- Nothing is pushed until the owed tests pass. A failing test suite blocks progress until you explicitly override it.
- Discard requires you to type the exact word `discard` after a warning listing every commit that would be permanently deleted. Any other input cancels the discard.
- If the primary tree is dirty, diverged or owned by a concurrent session, the AI never stashes, rebases or resets it. It hands over the safe sync recipe instead, since forcing a sync there risks orphaning that session's in-flight work.
- The release step is available only when you explicitly request it.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/sk-git/references/finish-workflows.md` | Document | Five-step completion flow, release step, primary-checkout reconciliation |
| `.skilled/skills/sk-git/assets/pr-template.md` | Document | PR description structure and examples |
| `.skilled/bin/git-sync.sh` | Code | Publishes a worktree's commits during continuous-integration finish |
| `.skilled/skills/sk-git/manual-testing-playbook/integration-and-pr/finish-merge-to-main.md` | Playbook | Validates the local-merge integration option |
| `.skilled/skills/sk-git/manual-testing-playbook/integration-and-pr/finish-create-pr-with-template.md` | Playbook | Validates the push-and-PR integration option |
| `.skilled/skills/sk-git/manual-testing-playbook/integration-and-pr/branch-cleanup-after-merge.md` | Playbook | Validates post-merge worktree/branch cleanup |
| `.skilled/skills/sk-git/manual-testing-playbook/integration-and-pr/failing-tests-block-merge.md` | Playbook | Validates the test gate blocks integration on failure |

### Related

- [Conventional commit workflows](#conventional-commit-workflows)
- [Numbered worktree workflows](#numbered-worktree-workflows)

---

## Large reorg playbook

Use this for a large rename or reorg that touches dozens or more paths, such as a folder restructure, a phase consolidation or a mass renumber. It has failure modes a handful of ordinary renames does not have.

### How it works

- The runbook does file and rename operations in a worktree only. The spec-kit toolchain and the global memory and vector database reindex run on `main` after merge, never inside the worktree.

#### Why the worktree cannot run the toolchain

- A fresh worktree is a clean checkout of tracked files only, so it does not contain gitignored build dependencies such as `node_modules` and `dist`.
- Toolchains that import from those directories break silently inside a bare worktree. Some crash on a missing module. Some, worse, simply no-op and report success having touched zero files.
- Symlinking dependencies into the worktree does not fix this. Node then resolves paths relative to the symlink target, so a generator can walk the wrong root and exit 0 having done no real work.
- The memory and vector databases are a single global instance, not one per worktree. Running a reindex from inside a reorg worktree would index paths that do not yet exist on `main`, producing stale or duplicate rows once the merge lands.

#### The runbook sequence

1. Snapshot the gitignored databases before touching anything, since `git revert` and `git reset` cannot restore a gitignored directory if a botched reindex corrupts it.
2. Create the worktree from a clean, up-to-date base so the resulting diff is pure rename signal.
3. Perform the renames with `git mv`, not raw `mv` plus `git add`, which can register as delete+add and lose blame continuity.
4. Verify the wave landed as `R`-status before committing. Keep content edits in separate commits from pure renames so rename detection stays reliable.
5. After merging back to `main`, sanity-check the tree for zero tracked files under the old path prefix, confirming the rename moved rather than copied.

#### Post-merge cleanup on main

- Everything from this point runs on `main`, the merged tree being the source of truth.
- `git mv` leaves gitignored cruft (`.DS_Store`, `*.log`, `*.pyc`, build caches) behind in old source directories.
- A scan finds directories with disk files but zero tracked files and nothing committable. Those are removed.
- The spec-kit toolchain (metadata regeneration, strict validation) runs only here, where real `node_modules` and `dist` exist. Any strict-validate result obtained from inside the worktree is treated as meaningless.
- The memory and vector reindex runs here too, exactly once, against the final tree.

### Limits

- For a small number of renames on the current branch, the standard commit workflow is sufficient and this playbook is unnecessary.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/sk-git/references/large-reorg-playbook.md` | Document | Step-ordered runbook: snapshot, worktree rename, merge, post-merge toolchain/DB, verify |
| `.skilled/skills/sk-git/references/worktree-workflows.md` | Document | §9 large-reorg caveats that motivate this playbook |

No test. No dedicated test or playbook scenario exercises the runbook. Verification is its step-by-step checklist.

### Related

- [Numbered worktree workflows](#numbered-worktree-workflows)
- [Conventional commit workflows](#conventional-commit-workflows)

---

## GitKraken MCP integration

Use the `gitkraken.gitkraken_*` tools when a repository lives on a non-GitHub provider or when a task benefits from GitLens AI workflows such as commit composition, PR review triage and launchpad prioritization. GitKraken MCP reaches GitHub, GitLab, Azure DevOps, Bitbucket and Jira through Code Mode's `call_tool_chain`.

### How it works

- Unlike the GitHub MCP integration, which is GitHub-only, the value of GitKraken MCP is specifically its provider breadth and its AI-workflow tools.

#### Local-mutation tools stay on Bash

- GitKraken MCP exposes `git_add_or_commit`, `git_push`, `git_pull`, `git_fetch`, `git_checkout`, `git_branch`, `git_worktree` and `git_stash`.
- All of these are local git mutations that duplicate rules sk-git already enforces: ask-first worktree creation, no direct branch creation and the deterministic conventional-commit message contract.

#### Ask-first-adjacent tools

- `gitlens_start_review` creates a dedicated git worktree internally as part of its own flow, so invoking it is treated as equivalent to creating a worktree. The same ask-first discipline applies.
- `gitlens_start_work` creates and links a branch to an issue, so it is treated as equivalent to the no-direct-branch-creation rule.
- Both are reserved for cases where you have expressed explicit intent for an AI-driven review or work-start flow, not as a default reflex for "review this PR" or "start on this issue".

#### Where GitKraken MCP adds real value

- Cross-provider PR review triage (`gitlens_launchpad`), AI-organized commit composition (`gitlens_commit_composer`) and any PR, issue or repository operation on a non-GitHub provider have no local or GitHub MCP equivalent.
- Those providers are GitLab, Azure DevOps, Bitbucket, Jira and Linear. These operations are the intended use of this integration.
- For GitHub-only PR and issue work, the `gh` CLI or GitHub MCP remain the preferred path unless the same task also spans a non-GitHub provider.

### Limits

- The GitKraken local-mutation tools must never substitute for sk-git's existing Bash-based workflow. The same precedent applies identically to GitHub MCP.
- `app_tool_box` and `app_update_user_preferences` are self-declared "app-only" internal helpers for GitKraken's own hosting apps. An agent must never call them at all.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/sk-git/references/gitkraken-mcp-integration.md` | Document | Tool selection guide, safety rules, full tool inventory, usage/error-handling examples |

No test. No automated test or manual playbook scenario covers this integration yet.

### Related

- [GitHub MCP integration](#github-mcp-integration)

---

## GitHub MCP integration

Use the `github.github_*` tools for full CRUD access to GitHub's remote operations from inside the finish workflow. They cover pull requests, issues and repository reads and are reached through Code Mode's `call_tool_chain`. The integration layers on top of local git and the `gh` CLI rather than replacing them. It needs a Personal Access Token configured in `.utcp_config.json` with the appropriate scopes.

### How it works

- Local operations (commit, diff, status, log, merge, worktree management) stay on local `git` because they are faster and need no network round-trip.
- GitHub MCP is for remote state and collaboration features where its API is richer than `gh` alone.

#### Tool selection

- PR creation and listing work equally well through the `gh` CLI or GitHub MCP. `gh` is simpler for basic operations.
- PR reviews and comments and issue management favor GitHub MCP for its fuller API surface.
- Cross-repository code and repository search route to GitHub MCP.

#### Typical usage

- Calls follow the pattern `github.github_{tool_name}({...})` inside `call_tool_chain`.
- They cover the full pull-request lifecycle (create, list, get, merge, review, get files, status, comments, reviews), the full issue lifecycle (create, get, list, search, comment, update) and repository reads (file contents, branch search, commit listing).

### Limits

- Branch creation is never done through `github_create_branch`. sk-git routes it back to local `git worktree add -b ...` or the allocator's `create-branch` instead.
- This keeps the same no-direct-branch-creation discipline as everywhere else in the skill, so a remote-API shortcut can never bypass the numbered naming grammar or the ask-first worktree rule.
- GitHub MCP's tool set does not cover CI/CD workflow status, logs or branch listing. Those route to the `gh` CLI instead.

### Source

| File | Type | Role |
|---|---|---|
| `.skilled/skills/sk-git/references/github-mcp-integration.md` | Document | Tool selection guide, full tool inventory, usage/error-handling examples |
| `.skilled/skills/sk-git/references/finish-workflows.md` | Document | PR creation as Option 2 of the finish workflow |
| `.skilled/skills/sk-git/manual-testing-playbook/integration-and-pr/finish-create-pr-with-template.md` | Playbook | Exercises the push-and-PR flow this integration is invoked from. It uses the `gh` CLI path. No dedicated GitHub-MCP-tool scenario exists yet |

### Related

- [GitKraken MCP integration](#gitkraken-mcp-integration)
