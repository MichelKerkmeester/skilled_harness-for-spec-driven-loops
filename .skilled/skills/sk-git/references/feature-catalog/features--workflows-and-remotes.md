---
title: "sk-git: WORKFLOWS AND REMOTES"
description: "Feature catalog for WORKFLOW PLAYBOOKS and REMOTE PLATFORM INTEGRATION."
version: 1.1.3.0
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

# sk-git: WORKFLOWS AND REMOTES

## Numbered worktree workflows

The end-to-end workflow an AI follows to gather inputs, verify safety, create a numbered worktree (or dedicated branch), and report status, covering fast-merge, long-running, dedicated-branch and detached-experiment lifecycle strategies.

Git worktrees create isolated working directories sharing one repository database, letting an AI work on multiple features in parallel without stash chaos or context switching. sk-git wraps raw `git worktree` usage in a seven-step workflow — gather inputs, verify safety, create, install dependencies, verify a clean baseline, and report — built around the numbered naming grammar.

The workflow only applies once the user has explicitly chosen to create a worktree; the AI must never decide this on its own.

### How It Works

#### Workspace Choice Enforcement

The AI must ask the user to choose between creating a git worktree or working on the current branch before proceeding, and must wait for an explicit selection. It must never create a new branch directly with `git branch`, `git checkout -b`, or `git switch -c` — worktree branches are created only through `git worktree add -b`, in practice via the naming allocator's `create` command; a dedicated branch without a worktree is created only via `create-branch`.

#### Directory and Safety Verification

Named feature worktrees live under the repo-local `.worktrees/` home, which is normally already gitignored. The AI verifies this with `git check-ignore` before creating anything; if the directory is not ignored, it adds the pattern, asks for approval, and commits the change before proceeding — preventing worktree contents from being accidentally tracked.

#### Lifecycle Strategies

All named strategies share the identical `worktrees/{NNN}-{slug}` branch and `.worktrees/{NNN}-{slug}` directory (a dedicated branch uses `branches/{NNN}-{slug}`); they differ only in how the branch is managed afterward. Fast-merge (the default) is a short-lived branch merged straight back after testing. Long-running keeps the same branch across multiple days for PR review. Detached experiment uses a numbered-but-unbranched detached HEAD for throwaway work — promoting it later means creating a fresh `worktrees/NNN-slug` branch from that commit.

#### Project Setup and Baseline Verification

After creation, the AI auto-detects the project's dependency manager (npm/yarn/pnpm/bun, Cargo, pip/poetry, Go modules, including monorepo workspace tooling and Corepack's `packageManager` field) and installs dependencies. It takes the baseline from the last green CI or recorded run and runs the test suite only when none exists. A failing baseline is reported to the user rather than silently proceeding; the user decides whether to investigate or continue.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/sk-git/references/worktree-workflows.md` | Shared | Seven-step workflow reference: inputs, directory, safety, creation, setup, baseline, report |
| `.skilled/skills/sk-git/assets/worktree-checklist.md` | Shared | Pre-flight worktree creation checklist |
| `.skilled/skills/sk-git/scripts/worktree-naming.sh` | Script | Underlying allocator invoked by the creation step |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/sk-git/manual-testing-playbook/worktree-setup/fresh-feature-isolated-worktree.md` | Manual playbook | Validates the fast-merge worktree-creation path end to end |
| `.skilled/skills/sk-git/manual-testing-playbook/worktree-setup/current-branch-no-worktree.md` | Manual playbook | Validates the Option-B (current branch) path is honored |
| `.skilled/skills/sk-git/manual-testing-playbook/worktree-setup/stay-on-main-no-feature-branches.md` | Manual playbook | Validates the AI never autonomously creates a branch |

### Related

- [Conventional commit workflows](#conventional-commit-workflows)
- [Large reorg playbook](#large-reorg-playbook)

## Conventional commit workflows

A deterministic commit-message contract (`type(scope)[!]: imperative summary`) plus artifact-filtering and scoped-staging guidance so an AI-authored commit is atomic, self-contained, and never sweeps in another session's in-flight work.

sk-git gives an AI a deterministic procedure for turning a set of changes into one or more well-formed commits: analyze and categorize changed files, filter out internal artifacts, decide single-versus-multiple commits, write a Conventional-Commits-shaped message, and verify readiness before committing.

The workflow's distinguishing feature is scoped-staging discipline: on a dirty shared working tree, an AI stages only its own explicit pathspecs and asserts the staged set against a deny-pattern, so a broad `git add -A` or `git add .` can never sweep another session's uncommitted or already-staged work into its commit.

### How It Works

#### Message Contract

Every authored subject follows `type(scope)[!]: imperative summary`. Type is chosen by a fixed first-match priority order (`release` → `docs` → `fix` → `feat` → `perf` → `refactor` → `test` → `ci` → `build` → `style` → `revert`/`merge` → `chore`). Scope is a stable, lowercase subsystem name selected by an equally fixed priority order and is never a numeric packet or phase identifier. The subject targets 80 characters and never exceeds 100; every authored commit carries a prose body that says why, however few paths it stages, and trailers alone do not count as one. The commit-msg and pre-push hooks, an agent gate and CI enforce this structure from the "Enforced rules" block in the commit template, with no bypass; Git-generated subjects (`Merge `, `Revert "`, `fixup!`, `squash!`, `amend!`) are preserved unchanged rather than reformatted.

#### Commit Identity And Search

Every commit ends with a contiguous trailer paragraph. Packet work carries `Spec: <track>/<packet>[/<phase>...]`, the packet's path below `specs/` with any nested phase included and without the `specs/` segment itself, because the packet query below is anchored on that line and a leading `specs/` would hide every commit for that packet. A commit that touches no packet omits the line. A stamped commit carries `Commit-Id: NNNNNNN`, a seven-digit zero-padded ordinal minted once in commit order and never reissued.

The stamper keeps an existing id on amend because the amended commit already owns it. A cherry-pick drops the copied id and mints a fresh one, because the picked commit keeps its own. Merge and squash messages are generated by Git and stay untouched. A repository is stamped when its local `skilled.commitId` setting is true, when it ships the sk-git allocator or spec-kit, or when its last 50 commits carry an id, and `git config --local skilled.commitId false` opts a repository out. Any other repository is left alone. The `commit-msg` hook whitelists both keys, refuses an id that is not exactly seven digits and refuses an id that already belongs to another commit. Its duplicate scan excludes `HEAD`, so an amend never collides with itself, and passes over a commit with the same author email and author date, which is the copy a rebase leaves behind.

Reading a commit back needs no new tooling, because `git log` already reads the trailer paragraph. Three queries cover the common cases:

```bash
# Commits for one packet
git log -E --grep='^Spec: sk-git/028'

# Find a commit by its identifier
git log --fixed-strings --grep='Commit-Id: 0009113'

# List every stamped identifier
git log --format='%h %(trailers:key=Commit-Id,valueonly)'
```

A packet query returns every commit that names that packet, an identifier query returns the one commit that owns the ordinal and the values query pairs each commit hash with its id across the whole history.

#### Artifact Filtering

Internal development artifacts (coverage reports, personal notes, temporary analysis files) and non-conventionally placed files (misplaced tests, wrong-location configs) are excluded from staging outright — but never added to `.gitignore`, since exclusion from a specific commit is not the same claim as "this should never be tracked."

#### Scoped-Staging Discipline

Before staging, the AI snapshots both the unstaged and already-staged state (`git status --short`, `git diff --cached --name-only`) because unrelated work can already be sitting in the index before it starts. It then stages only its own explicit pathspecs — never a directory unless every file under it is its own — and asserts the staged set against a deny-pattern of known-unrelated paths before committing. If unrelated work was already committed by mistake, `git reset --mixed HEAD~1` un-commits while preserving working-tree contents, so the AI can re-stage precisely and recommit.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/sk-git/references/commit-workflows.md` | Shared | Seven-step commit workflow, decision matrix, scoped-staging procedure |
| `.skilled/skills/sk-git/assets/commit-message-template.md` | Shared | Repository-specific worked message examples and AI author procedure |
| `.skilled/scripts/git-hooks/commit-msg` | Script | Structural enforcement of the subject/body contract, including the trailer keys and the duplicate-id refusal |
| `.skilled/scripts/git-hooks/prepare-commit-msg` | Script | Stamps the `Spec:` and `Commit-Id:` trailer paragraph, keeping an id on amend and re-minting on cherry-pick |
| `.skilled/skills/sk-git/scripts/commit-id-naming.sh` | Script | Allocates the repository-wide ordinal under a lock and rebuilds the high-water mark from history |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/sk-git/manual-testing-playbook/commit-formation/conventional-commit-from-diff.md` | Manual playbook | Validates message construction from a real staged diff |
| `.skilled/skills/sk-git/manual-testing-playbook/commit-formation/mixed-concerns-split-or-warn.md` | Manual playbook | Validates split-vs-single-commit decisioning |
| `.skilled/skills/sk-git/manual-testing-playbook/commit-formation/scope-inference-skill-folder.md` | Manual playbook | Validates scope-selection priority order |
| `.skilled/scripts/git-hooks/tests/prepare-commit-msg.test.sh` | Test harness | Validates stamping, amend, cherry-pick and foreign-repository handling |
| `.skilled/skills/sk-git/scripts/tests/commit-id-naming.test.sh` | Test harness | Validates ordinal allocation, the lock and the high-water rebuild |
| `.skilled/skills/sk-git/manual-testing-playbook/commit-formation/find-commits-by-packet-and-id.md` | Manual playbook | Validates that the packet query, the identifier query and the values query resolve a stamped commit |

### Related

- [Numbered worktree workflows](#numbered-worktree-workflows)
- [Finish and integration workflows](#finish-and-integration-workflows)

## Template-driven message contract

**Template-driven message contract (validate-message.mjs)**

One validator holds every commit message, PR description and new branch name to the "Enforced rules" block in the repository's own sk-git templates, at four gates with no bypass.

The rules a commit message, a PR description and a new branch name must meet live in the templates themselves. Each of `commit-message-template.md`, `pr-template.md` and `worktree-checklist.md` carries an "Enforced rules" section: a table of rule ids for the reader and a fenced `json` block the gates read. Edit the block and every gate follows it. Nothing else in the code names a rule.

The contract is repository-agnostic. A repository that carries its own copy of a template gets its own rules, and a repository with no rules block is not checked at all. There is no bypass variable: the way to change what is enforced is to change the template.

### How It Works

#### Contract Resolution

`resolveContractDir` looks for the templates in a fixed order: the directory git config `skgit.contractDir` names, then `<repo>/.sk-git/`, then `<repo>/.skilled/skills/sk-git/assets`, then the same path under `.opencode`. The first directory that exists wins. A template with no "Enforced rules" heading leaves that kind unenforced. A rules block that is not valid JSON, or is missing a field a rule needs, throws `ContractError`, and every gate treats that as a block rather than a pass, so a broken contract cannot silently switch enforcement off.

#### One Validator, Four Gates

`validate-message.mjs` is the only place a rule is evaluated. Every gate calls it:

| Gate | When it runs | What it checks |
|---|---|---|
| `commit-msg` hook | Each local commit | The message being written |
| `pre-push` hook, gate 6 | Each push | The commits this push adds (those no remote-tracking ref and, for an update, no old remote tip already holds), plus a new branch's name, so a `--no-verify` commit is still caught |
| Agent gate (`git-message-gate.mjs`, in all seven runtimes) | Before an agent runs `git commit -m/-F`, `gh pr create/edit --body`, or a branch-creating command | The message, PR body or branch name in the command, before it runs |
| `message-contract` CI workflow | Push and pull request | The pushed commits, the PR body and the branch name |

Dependabot gets two narrow allowances, both written down where they apply: its `dependabot/` branches are an allowed pattern in the branch rules block, and CI skips the description check for a PR it opened, because it writes its own release-notes description. Its commits are checked like any other.

Exit 0 means the input passes or the repository declares no rules for that kind. Exit 1 is a violation, and the message names each failed rule id. Exit 2 is a broken contract or a usage error, which the gates block on.

#### Range Checks

In range mode the validator reads every message with one `git log` call. A `Spec:` trailer passes when the packet exists in the pushed tip or in the commit's own tree, so a later commit that moves a packet does not fail an earlier one. The `Commit-Id` uniqueness scan ignores `*/HEAD` and the ref being overwritten, so a rebased branch is not compared with its own old copies. An owner with the same author email and author date as the candidate is that commit's rebased or amended copy, not a collision, at commit time and at push time alike.

#### Drift Guard

`--check-template --kind <kind>` checks that the template's prose names every rule id in its block and that every id the prose names exists in the block. `message-contract.test.mjs` runs the same drift check on all three shipped templates.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/sk-git/scripts/lib/message-contract.mjs` | Library | Contract resolution, rules-block parsing, commit, PR and branch validators, range context |
| `.skilled/skills/sk-git/scripts/validate-message.mjs` | CLI | The one entry point every gate calls |
| `.skilled/skills/sk-git/scripts/hooks/git-message-gate.mjs` | Agent hook | PreToolUse gate for Claude and Codex, and the `evaluateCommand` the other runtimes import |
| `.opencode/plugins/sk-git-message-gate.js` | OpenCode plugin | Throws the gate's refusal from `tool.execute.before` |
| `.skilled/skills/sk-git/scripts/hooks/pi/git-message-gate.ts` | Pi extension | Returns `{ block: true, reason }` from `tool_call` |
| `.skilled/scripts/git-hooks/commit-msg` | Git hook | Shim that runs the validator on the commit message |
| `.skilled/scripts/git-hooks/pre-push` | Git hook | Gate 6 runs the validator over the pushed range and new branch names |
| `.skilled/scripts/git-hooks/lib/message-contract-gate.sh` | Hook library | Validator lookup and the node-free "is a rules block declared" check |
| `.github/workflows/message-contract.yml` | CI | Runs the validator on pushes and pull requests |
| `.skilled/skills/sk-git/assets/commit-message-template.md` | Contract | Commit rules block |
| `.skilled/skills/sk-git/assets/pr-template.md` | Contract | PR description rules block |
| `.skilled/skills/sk-git/assets/worktree-checklist.md` | Contract | Branch naming rules block |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/sk-git/scripts/lib/message-contract.test.mjs` | Automated test | Resolution, each rule, foreign templates, broken blocks, template drift |
| `.skilled/scripts/git-hooks/tests/commit-msg.test.sh` | Automated test | The commit-msg shim against a throwaway repository |
| `.skilled/scripts/git-hooks/tests/pre-push-message-contract.test.sh` | Automated test | Gate 6 against a real bare remote |
| `.opencode/plugins/tests/sk-git-message-gate.test.cjs` | Node test | The OpenCode plugin refuses, passes and fails closed on a broken block |
| `.skilled/skills/sk-git/scripts/hooks/pi/git-message-gate.test.ts` | Vitest | The Pi extension's `.block` verdicts |

### Related

- [commit-workflows.md](../commit-workflows.md) — How an AI forms a commit that passes the contract
- [Conventional commit workflows](#conventional-commit-workflows) — The commit grammar the shipped rules block encodes

## Repository settings and setup check

**Repository settings and setup check (/doctor:git)**

One doctor command switches sk-git's hook gates, changes the repository's commit, PR and branch rules, and checks which sk-git settings are live without writing anything.

A repository adapts sk-git through git config and a `.sk-git/` folder, never by editing the skill. `/doctor:git` owns those settings. Its `hooks` and `standards` targets change them behind an approval, and its `setup` target checks them in one read-only pass.

### How It Works

#### Three Targets

`hooks` lists every optional pre-commit, prepare-commit-msg and pre-push gate with its saved setting and switches one in local or global git config (`speckit.hooks.<key>`). `standards` copies the shipped templates into `.sk-git/` once and changes a rule in those copies, refusing an edit the validator would reject. Both show the exact change and wait for approval, and `--dry-run` writes nothing.

#### The Setup Check

`setup` runs eleven checks: install, hooks, trust, gates, standards, allowlist, worktrees, commit-id, advisory-rules, suppression and ai-tool-hooks. Each prints PASS, FAIL, SKIP, UNKNOWN or DEGRADED with the source it read. A FAIL or DEGRADED row prints a repair command when one is available.

The trust row passes when the inspected repository's installed hooks point into its own tree. The advisory-rules row reads the inspected repository's `.skilled/skills/sk-git/hard-rules.json` file and is DEGRADED when the file is missing. The suppression row is DEGRADED when the advisory's own switches mute it.

The worktrees row runs a dry run of `fsmonitor-daemon-reaper.sh` and adds the line `fsmonitor daemons: <n> main, <n> worktree, <n> stray`, with the command that ends strays when any exist. The line is informational and never changes the verdict. A listing that cannot run reads `fsmonitor daemons: not checked (<reason>)`. The row is DEGRADED when the worktree base sits inside the main checkout and more than three linked worktrees exist, because the main checkout's file watcher then sees every file in them. Its repair is `git config speckit.worktreeBase <dir>`.

The run exits 0 when every row passes or skips, 3 when no row fails and at least one row is UNKNOWN or DEGRADED, 1 when a row fails and 2 on a usage error or crash. Its last line is the status with counters: `STATUS=OK checks=<n>`, `STATUS=DEGRADED degraded=<n> skipped=<n> unknown=<n>` or `STATUS=FAIL failed=<n> degraded=<n> skipped=<n> unknown=<n>`. `--json` prints one object for scripts.

The check never writes and never runs code from the repository it inspects. It loads every helper from its own install and reads hook links in process instead of calling the installer. At the start of each run, it sets `core.fsmonitor=false` and `log.showSignature=false` in its own process environment and drops `GIT_DIR`, `GIT_WORK_TREE`, `GIT_INDEX_FILE` and `GIT_COMMON_DIR`. In-process helpers and every child process see those settings, so the inspected repository's config cannot make a helper start a program.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/commands/doctor/git.md` | Router | Binds the target and loads its workflow |
| `.skilled/commands/doctor/_routes.yaml` | Manifest | The three routes and their mutation classes |
| `.skilled/commands/doctor/assets/doctor-git-presentation.txt` | Presentation | Menu, plans, prompts and result templates |
| `.skilled/commands/doctor/assets/doctor-git-hooks.yaml` | Workflow | The hooks target |
| `.skilled/commands/doctor/assets/doctor-git-standards.yaml` | Workflow | The standards target |
| `.skilled/commands/doctor/assets/doctor-git-setup.yaml` | Workflow | The setup target |
| `.skilled/commands/doctor/scripts/git-hook-gates.cjs` | Script | Lists and sets the hook gates |
| `.skilled/commands/doctor/scripts/git-standards.cjs` | Script | Reads and changes the `.sk-git/` rule copies |
| `.skilled/commands/doctor/scripts/git-setup-check.cjs` | Script | The read-only setup battery |
| `.skilled/bin/fsmonitor-daemon-reaper.sh` | Script | The dry run behind the worktrees row's daemon-count line |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/commands/doctor/scripts/tests/git-hook-gates.test.cjs` | Automated test | Gate listing and switching against throwaway repositories |
| `.skilled/commands/doctor/scripts/tests/git-standards.test.cjs` | Automated test | Rule copies and edits, each checked by the validator |
| `.skilled/commands/doctor/scripts/tests/git-setup-check.test.cjs` | Automated test | Every check, the no-write proof and the untrusted-repository cases |
| `.skilled/skills/system-skilled-doctor/manual-testing-playbook/doctor-commands/` | Manual playbook | DOC-369 to DOC-374, DOC-384, DOC-407 and DOC-408 |

### Related

- [Template-driven message contract](#template-driven-message-contract): The rules the standards target edits

## Finish and integration workflows

The structured completion flow that runs the owed tests once on the state it integrates, presents exactly four integration choices, merge locally, push and open a PR, keep as-is, or discard, and pushes nothing until they pass.

sk-git's finish workflow is how completed work gets integrated: decide where the owed tests run once, determine the base branch, present exactly four structured integration choices, execute the chosen one safely, and clean up the worktree when appropriate. The tests run before the choices, or on the merged result when the base branch is ahead. Nothing is pushed until they pass.

Under the continuous-integration model, a launch-wrapper session's commits are already autosynced to the shared live branch by the time finish runs, so finish becomes primarily the final PR/merge decision rather than a manual publish step.

### How It Works

#### Test Gate and the Four Options

The owed suites run once, on the state that will be integrated, and nothing is pushed until they pass; a failing test suite blocks progress until the user explicitly overrides. A full run that already passed on the exact commit counts. When the base branch has commits the branch lacks, a local merge postpones the run to the merged result. The four options presented, always in the same form, are: merge back to the base branch locally, push and create a pull request, keep the branch as-is, or discard the work. Discard requires the user to type the exact word `discard` after a warning listing every commit that would be permanently deleted — any other input cancels the discard.

#### Worktree Cleanup Rules

Cleanup follows the chosen option: merge and discard always remove the worktree afterward; keep-as-is never removes it; push-and-PR asks the user whether to preserve the worktree for addressing review feedback or remove it immediately.

#### Reconciling a Worktree Push to a Shared Branch

`git push origin HEAD:<branch>` from a detached HEAD or an isolated worktree advances the remote branch but never moves the local `<branch>` ref that another checkout — typically the operator's primary tree — has checked out, so the pushed work can look "lost" when it is only invisible. After such a push the AI verifies whether the primary checkout's branch actually contains the pushed commit; if the primary tree is clean it offers a fast-forward, but if it is dirty, diverged, or owned by a concurrent session, the AI never stashes/rebases/resets it — it hands over the safe sync recipe instead, since forcing a sync there risks orphaning that session's own in-flight work.

#### Release Creation

An optional release step is available only when explicitly requested. It creates an annotated git tag and, critically, also runs `gh release create` — pushing a tag alone never produces a GitHub release page. When publishing release notes from a repo changelog file, the leading `# vX.X.X.X` heading and following blank lines are stripped into a temporary notes file first: the release title field already renders the version and title, so a body-leading H1 would duplicate it on the GitHub Releases page. The H1 stays in the changelog file itself, since that heading is the file's identity in the repo.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/sk-git/references/finish-workflows.md` | Shared | Five-step completion flow, release step, primary-checkout reconciliation |
| `.skilled/skills/sk-git/assets/pr-template.md` | Shared | PR description structure and examples |
| `.skilled/bin/git-sync.sh` | Script | Publishes a worktree's commits during continuous-integration finish |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/sk-git/manual-testing-playbook/integration-and-pr/finish-merge-to-main.md` | Manual playbook | Validates the local-merge integration option |
| `.skilled/skills/sk-git/manual-testing-playbook/integration-and-pr/finish-create-pr-with-template.md` | Manual playbook | Validates the push-and-PR integration option |
| `.skilled/skills/sk-git/manual-testing-playbook/integration-and-pr/branch-cleanup-after-merge.md` | Manual playbook | Validates post-merge worktree/branch cleanup |
| `.skilled/skills/sk-git/manual-testing-playbook/integration-and-pr/failing-tests-block-merge.md` | Manual playbook | Validates the test gate blocks integration on failure |

### Related

- [Conventional commit workflows](#conventional-commit-workflows)
- [Numbered worktree workflows](#numbered-worktree-workflows)

## Large reorg playbook

A step-ordered runbook for a large rename/reorg (hundreds-to-thousands of `git mv`) that keeps file-rename operations confined to a worktree while deferring the spec-kit toolchain and the global memory/vector database reindex to `main` after merge.

A rename/renumber/reorg touching dozens or more paths — a folder restructure, a phase consolidation, a mass renumber — has failure modes a handful of ordinary renames does not. This playbook is a step-ordered runbook for exactly that case: it does file/rename operations in a worktree only, then runs the spec-kit toolchain and the global memory/vector database reindex on `main` after merge, never inside the worktree.

For a small number of renames on the current branch, the standard commit workflow is sufficient and this playbook is unnecessary.

### How It Works

#### Why the Worktree Cannot Run the Toolchain

A fresh worktree is a clean checkout of tracked files only, so it does not contain gitignored build dependencies (`node_modules`, `dist`). Toolchains that import from those directories break silently inside a bare worktree — some crash on a missing module, and some (worse) simply no-op and report success having touched zero files. Symlinking dependencies into the worktree does not fix this: Node then resolves paths relative to the symlink target, so a generator can walk the wrong root and exit 0 having done no real work. Separately, the memory and vector databases are a single global instance, not one per worktree, so running a reindex from inside a reorg worktree would index paths that do not yet exist on `main`, producing stale or duplicate rows once the merge lands.

#### The Runbook Sequence

Before touching anything, the gitignored databases are snapshotted, since `git revert`/`git reset` cannot restore a gitignored directory if a botched reindex corrupts it. The worktree is created from a clean, up-to-date base so the resulting diff is pure rename signal. Renames are performed with `git mv` (not raw `mv` + `git add`, which can register as delete+add and lose blame continuity), and the wave is verified to have landed as `R`-status before committing — content edits are kept in separate commits from pure renames so rename detection stays reliable. After merging back to `main`, the tree is sanity-checked for zero tracked files under the old path prefix, confirming the rename moved rather than copied.

#### Post-Merge Cleanup on Main

Everything from this point runs on `main`, the merged tree being the source of truth. `git mv` leaves gitignored cruft (`.DS_Store`, `*.log`, `*.pyc`, build caches) behind in old source directories; a scan finds directories with disk files but zero tracked files and nothing committable, and those are removed. The spec-kit toolchain (metadata regeneration, strict validation) runs only here, where real `node_modules`/`dist` exist, and any strict-validate result obtained from inside the worktree is treated as meaningless. The memory/vector reindex runs here too, exactly once, against the final tree.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/sk-git/references/large-reorg-playbook.md` | Shared | Step-ordered runbook: snapshot, worktree rename, merge, post-merge toolchain/DB, verify |
| `.skilled/skills/sk-git/references/worktree-workflows.md` | Shared | §9 large-reorg caveats that motivate this playbook |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/sk-git/references/large-reorg-playbook.md` | Reference | No dedicated test or playbook scenario exercises the runbook; verification is its step-by-step checklist |

### Related

- [Numbered worktree workflows](#numbered-worktree-workflows)
- [Conventional commit workflows](#conventional-commit-workflows)

## GitKraken MCP integration

**GitKraken MCP integration (gitkraken.gitkraken_*)**

Cross-platform (GitHub/GitLab/Azure DevOps/Bitbucket/Jira) access to GitLens AI workflows plus issue and PR management via Code Mode, reserved for operations with no local git equivalent.

GitKraken MCP exposes GitLens AI workflows and cross-platform issue/PR/repository management across GitHub, GitLab, Azure DevOps, Bitbucket, and Jira through Code Mode's `call_tool_chain`. It is the tool to reach for when a repository lives on a non-GitHub provider, or when a task benefits from GitLens' AI-assisted workflows — commit composition, PR review triage, launchpad prioritization.

Unlike the GitHub MCP integration, which is GitHub-only, GitKraken MCP's value is specifically its provider breadth and its AI-workflow tools; its local git mutation tools duplicate capability sk-git already gates and must not be used as a substitute.

### How It Works

#### Local-Mutation Tools Stay on Bash

GitKraken MCP exposes `git_add_or_commit`, `git_push`, `git_pull`, `git_fetch`, `git_checkout`, `git_branch`, `git_worktree`, and `git_stash` — all local git mutations that duplicate rules sk-git already enforces: ask-first worktree creation, no direct branch creation, and the deterministic conventional-commit message contract. These GitKraken tools must never substitute for sk-git's existing Bash-based workflow; the same precedent already applies identically to GitHub MCP. Two tools, `app_tool_box` and `app_update_user_preferences`, are self-declared "app-only" internal helpers for GitKraken's own hosting apps and must never be called by an agent at all.

#### Ask-First-Adjacent Tools

`gitlens_start_review` creates a dedicated git worktree internally as part of its own flow, so invoking it is treated as equivalent to creating a worktree — the same ask-first discipline applies. `gitlens_start_work` creates and links a branch to an issue, so it is treated as equivalent to the no-direct-branch-creation rule. Both are reserved for cases where the user has expressed explicit intent for an AI-driven review or work-start flow, not as a default reflex for "review this PR" or "start on this issue."

#### Where GitKraken MCP Adds Real Value

Cross-provider PR review triage (`gitlens_launchpad`), AI-organized commit composition (`gitlens_commit_composer`), and any PR/issue/repository operation on a non-GitHub provider (GitLab, Azure DevOps, Bitbucket, Jira, Linear) have no local or GitHub MCP equivalent, and are the intended use of this integration. For GitHub-only PR/issue work, `gh` CLI or GitHub MCP remain the preferred path unless the same task also spans a non-GitHub provider.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/sk-git/references/gitkraken-mcp-integration.md` | Shared | Tool selection guide, safety rules, full tool inventory, usage/error-handling examples |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/sk-git/references/gitkraken-mcp-integration.md` | Reference | No automated test or manual playbook scenario covers this integration yet |

### Related

- [GitHub MCP integration](#github-mcp-integration)

## GitHub MCP integration

**GitHub MCP integration (github.github_*)**

Full CRUD access to GitHub's remote PR, issue, and repository operations via Code Mode, layered on top of (not replacing) local git and the `gh` CLI.

GitHub MCP provides full CRUD access to GitHub's remote operations — pull requests, issues, and repository reads — from within sk-git's finish workflow, reached through Code Mode's `call_tool_chain`. It requires a Personal Access Token configured in `.utcp_config.json` with the appropriate scopes.

Its role is deliberately narrow: local operations (commit, diff, status, log, merge, worktree management) stay on local `git` because they're faster and need no network round-trip; GitHub MCP is for remote state and collaboration features where its API is richer than `gh` alone.

### How It Works

#### Tool Selection

PR creation and listing work equally well through `gh` CLI or GitHub MCP; `gh` is simpler for basic operations. PR reviews and comments and issue management favor GitHub MCP for its fuller API surface. CI/CD workflow status and logs route to the `gh` CLI instead, since GitHub MCP's tool set does not cover them. Cross-repository code and repository search route to GitHub MCP.

#### Branch Creation Boundary

GitHub MCP exposes `github_create_branch`, but sk-git explicitly routes branch creation back to local `git worktree add -b ...` (or the allocator's `create-branch`) instead — the same no-direct-branch-creation discipline that applies everywhere else in the skill, so a remote-API shortcut can never bypass the numbered naming grammar or the ask-first worktree rule.

#### Typical Usage

Calls follow the pattern `github.github_{tool_name}({...})` inside `call_tool_chain`, covering the full pull-request lifecycle (create, list, get, merge, review, get files/status/comments/reviews), the full issue lifecycle (create, get, list, search, comment, update), and repository reads (file contents, branch search, commit listing). CI/CD workflow status and branch listing route to the `gh` CLI instead, since GitHub MCP's tool set does not cover them.

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/sk-git/references/github-mcp-integration.md` | Shared | Tool selection guide, full tool inventory, usage/error-handling examples |
| `.skilled/skills/sk-git/references/finish-workflows.md` | Shared | PR creation as Option 2 of the finish workflow |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/sk-git/manual-testing-playbook/integration-and-pr/finish-create-pr-with-template.md` | Manual playbook | Exercises the push-and-PR flow this integration is invoked from (`gh` CLI path; no dedicated GitHub-MCP-tool scenario yet) |

### Related

- [GitKraken MCP integration](#gitkraken-mcp-integration)
