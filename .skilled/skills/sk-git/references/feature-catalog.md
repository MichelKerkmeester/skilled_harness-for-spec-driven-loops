---
title: "sk-git: Feature Catalog"
description: "Current-state inventory of sk-git's numbered worktree/branch naming, session isolation and reaping, commit/finish workflow guidance, and remote-platform integrations."
last_updated: "2026-10-28"
version: 1.2.11.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "sk-git feature catalog"
  - "git workflow capabilities"
  - "worktree naming allocator"
  - "sk-git capability inventory"
---

# sk-git: Feature Catalog

This document is the current feature inventory for the `sk-git` skill. It covers the numbered worktree/branch naming grammar and its per-namespace allocator, launch-wrapper session isolation with continuous-integration autosync and reaping, the deterministic commit/finish workflow guidance sk-git gives an operating AI, and the two remote-platform MCP integrations (GitHub, GitKraken) it routes to for PR and issue work.

## OVERVIEW

Use this catalog as the canonical inventory for the live `sk-git` feature surface. The four numbered sections below group the system by capability area: the naming grammar that keeps every branch legible, the session-lifecycle machinery that isolates concurrent AI work while keeping it visible, the workflow playbooks that shape how an AI creates worktrees/commits/finishes work, and the remote-platform integrations for PRs and issues.

## WORKTREE NAMING

### Numbered worktree/branch naming grammar and allocator

Two flat per-namespace counters plus a set of grammar validators give every AI-created branch one numbered shape: `worktrees/NNN-slug` (with the directory `.worktrees/NNN-slug`) or `branches/NNN-slug` (a dedicated branch with no worktree).
`worktree-naming.sh` allocates the next number in a namespace from that namespace's stored high-water mark plus every matching local/remote ref and (for `worktrees/`) every registered worktree basename (so a partial view can never reissue a live number, and a gap is never back-filled), and exposes `create`/`create-branch`/`create-detached` to allocate-and-create in one step. The same validators it uses internally (`is_valid_slug`, `is_valid_nnn`, `is_valid_branch`, `is_wrapper_branch`, `is_backup_branch`, `is_valid_pair`, `is_remote_push_allowlisted`) are exposed as CLI subcommands and are sourced directly by the pre-push naming hook, so the two surfaces can never drift out of agreement.

See [feature-catalog-worktree-naming.md](feature-catalog-worktree-naming.md#numbered-worktreebranch-naming-grammar-and-allocator)

### Pre-push remote-push-permission gate

A `pre-push` git hook runs seven gates, and this entry covers the two that decide whether a push may leave at all. The others check skill metadata, compiled routing, track-root lists, the message contract and the Commit-Id, as the git-hooks README describes. The mass-deletion ceiling blocks a destructive range. The remote gate blocks any push to a branch outside the allowlist unless that push is approved, and it treats creating a branch and updating one as different decisions.

Creating a branch on origin needs the branch named in the approval, because a bare `SPECKIT_ALLOW_REMOTE_PUSH=1` authorises an update and never a creation. `main`, the `skilled/v*` release lane and any pattern in the allowlist file pass with nothing set. A naming-grammar gate ran beside this one until it was removed, once it was clear it never refused a push this gate would have allowed, so its bypass variable no longer exists.

#### Source Files

See [`remote-branch-policy.md`](remote-branch-policy.md) for the approval forms and the autosync exemption, and `.skilled/scripts/git-hooks/tests/pre-push.test.sh` for the automated matrix.

## SESSION LIFECYCLE

### Launch-wrapper session isolation

An operator-opted-in launch wrapper places every top-level AI session in its own worktree, its own branch, and its own isolated MCP databases, so concurrent multi-runtime sessions never share a working tree or contend on a single-writer database lease.
`worktree-session.sh` detects whether the invoking process is a top-level session or an orchestrated child (`AI_SESSION_CHILD=1`, or already inside a linked worktree) and only isolates the former. A child execs in place inside its parent's worktree instead of nesting. A top-level session gets a numbered ephemeral worktree on a `work/<runtime>/<slug>` branch, shared `node_modules`/`dist` symlinked in from the main checkout, and per-session `SPEC_KIT_DB_DIR` / `SPECKIT_IPC_SOCKET_DIR` exports.

See [feature-catalog-session-lifecycle.md](feature-catalog-session-lifecycle.md#launch-wrapper-session-isolation)

### Worktree reaper

A companion script that prunes finished launch-wrapper worktrees and their leftover session state, and on opt-in finished numbered worktrees, without ever touching a still-active worktree or one holding anything unrecoverable.
`worktree-reaper.sh` removes a `work/<runtime>/<slug>` worktree only when all three hold at once: the tree is clean, its branch is merged into the live integration tip (the primary checkout's actual `HEAD`, not a possibly stale local `main`), and its session is proven inactive by a marker file recording a now-dead process id. Detached worktrees, human task worktrees (`worktrees/NNN-slug`) and any wrapper worktree with a missing or unreadable marker are report-only unless the opt-in `--numbered` lane applies. That lane removes a numbered worktree only when it is clean, merged, locked by nothing, idle for 48 hours, free of live processes and free of any ignored path that is not a regenerable build item (a SQLite file or a `.state` folder never counts as one); the SessionStart guard starts it detached at most once every six hours (`SPECKIT_WORKTREE_AUTOREAP=0` stops it). Every git call the reaper makes is bounded with fsmonitor off, a process listing that comes back empty, failed or late counts as busy, and a worktree registry that cannot be read judges no worktree and cleans up nothing. The reaper signals no process other than the fsmonitor daemon of a worktree it removes, which it ends through `fsmonitor-daemon-reaper.sh` first.

See [feature-catalog-session-lifecycle.md](feature-catalog-session-lifecycle.md#worktree-reaper)

### fsmonitor daemon reaper

A companion script that lists the git fsmonitor daemons of one repository by the worktree each watches, and ends the strays, the idle, the wedged and, on request, the orphans of deleted repositories without ever touching another repository's daemon.
`fsmonitor-daemon-reaper.sh` classifies each daemon as main, keep, stray, orphan or out-of-scope and, without `--apply`, signals nothing. `--apply` ends strays, `--worktree` ends one worktree's daemon, `--idle-hours N` ends daemons of worktrees no process has used for N hours, `--probe` ends a daemon that misses a bounded index read and `--orphans` ends daemons whose repository was deleted. It ends a daemon through git's own stop, then SIGTERM, then SIGKILL, rechecking the command line and start time before each step, and refuses a named worktree while a live process is inside it unless the daemon is wedged. Each top-level launch starts a detached 12-hour idle sweep, and the worktree reaper and the finish workflow both end a worktree's daemon before removing it.

See [feature-catalog-session-lifecycle.md](feature-catalog-session-lifecycle.md#fsmonitor-daemon-reaper)

### Continuous integration autosync

An always-current live branch model keeps every concurrent AI session's committed work visible in the operator's IDE checkout within seconds, without giving up per-session worktree isolation.
Each launch-wrapper session bases its worktree on whatever branch the primary checkout currently has open, and a `post-commit` hook publishes every commit to that live branch via `git-sync.sh`: fast-forwarding when possible, rebasing only the session's own commits when the live tip has moved, and aborting cleanly (never half-applying) on a rebase conflict. `git-live-follow.sh` fast-forwards the operator's IDE checkout as the live branch advances, and never touches a dirty or diverged tree.

See [feature-catalog-session-lifecycle.md](feature-catalog-session-lifecycle.md#continuous-integration-autosync)

## WORKFLOW PLAYBOOKS

### Numbered worktree workflows

The end-to-end workflow an AI follows to gather inputs, verify safety, create a numbered worktree (or dedicated branch), and report status, covering fast-merge, long-running, dedicated-branch and detached-experiment lifecycle strategies.
The AI must ask the user to choose between a worktree and the current branch before any worktree is created, and must never create a branch with `git branch`/`git checkout -b`/`git switch -c` directly. All lifecycle strategies share the identical numbered naming and creation mechanics. They differ only in how the resulting branch is managed afterward.

See [feature-catalog-workflow-playbooks.md](feature-catalog-workflow-playbooks.md#numbered-worktree-workflows)

### Conventional commit workflows

A deterministic commit-message contract (`type(scope)[!]: imperative summary`) plus artifact-filtering and scoped-staging guidance so an AI-authored commit is atomic, self-contained, and never sweeps in another session's in-flight work.
Type and scope selection both follow a fixed first-match priority order. The commit-msg and pre-push hooks, an agent gate and CI enforce the structural contract from the "Enforced rules" block in the commit template, with no bypass. On a dirty shared tree, the AI stages only its own explicit pathspecs and asserts the staged set against a deny-pattern before committing, rather than using a broad `git add -A`/`git add .`. The trailer paragraph ends every commit and carries `Spec: <track>/<packet>[/<phase>...]` for packet work plus a stamped seven-digit `Commit-Id: NNNNNNN`. The identifier queries live in `references/quick-reference.md`, where one greps the `Spec:` line for a packet and the other greps the `Commit-Id:` line for an ordinal.

See [feature-catalog-workflow-playbooks.md](feature-catalog-workflow-playbooks.md#conventional-commit-workflows)

### Template-driven message contract

One validator holds every commit message, PR description and new branch name to the "Enforced rules" block in the repository's own sk-git templates, at four gates with no bypass.
`validate-message.mjs` is the only place a rule is evaluated. The commit-msg hook, pre-push gate 6, the agent PreToolUse gate and the `message-contract` CI workflow all call it, so a `--no-verify` commit is still caught at push. The templates are found through git config `skgit.contractDir`, then `.sk-git/`, then the sk-git assets directory. A repository with no rules block is not checked, and a broken block blocks rather than passing.

See [feature-catalog-workflow-playbooks.md](feature-catalog-workflow-playbooks.md#template-driven-message-contract)

### Repository settings and setup check

One doctor command switches sk-git's hook gates, changes the repository's commit, PR and branch rules, and checks which sk-git settings are live without writing anything.
`/doctor:git hooks` saves a gate setting in git config and `/doctor:git standards` edits the `.sk-git/` rule copies, each behind an approval. `/doctor:git setup` runs eleven read-only checks, prints PASS, FAIL, SKIP, UNKNOWN or DEGRADED for each with one repair per failing or degraded check, and never runs code from the repository it inspects.

See [feature-catalog-workflow-playbooks.md](feature-catalog-workflow-playbooks.md#repository-settings-and-setup-check)

### Finish and integration workflows

The structured completion flow that runs the owed tests once on the state it integrates, presents exactly four integration choices: merge locally, push and open a PR, keep as-is, or discard, and pushes nothing until they pass.
The owed tests run before the choices, or on the merged result of a local merge when the base branch is ahead. Discard requires a typed `discard` confirmation after a permanent-deletion warning. A finish that ends in a worktree/detached-HEAD push onto a shared branch reconciles the operator's primary checkout afterward rather than leaving the pushed work invisible there. An optional release step creates both an annotated tag and a GitHub release (a tag alone never produces a release), stripping the leading H1 from a changelog file before publishing its body.

See [feature-catalog-workflow-playbooks.md](feature-catalog-workflow-playbooks.md#finish-and-integration-workflows)

### Large reorg playbook

A step-ordered runbook for a large rename/reorg (hundreds-to-thousands of `git mv`) that keeps file-rename operations confined to a worktree while deferring the spec-kit toolchain and the global memory/vector database reindex to `main` after merge.
A fresh worktree lacks gitignored build dependencies, so toolchain runs inside it can silently no-op on zero files. The memory and vector databases are a single global instance, not one per worktree, so reindexing from inside a reorg worktree would index paths that do not yet exist on `main`. The playbook snapshots the gitignored databases before starting, verifies renames landed as `R`-status, and sweeps leftover gitignored cruft that `git mv` leaves behind in old source directories.

See [feature-catalog-workflow-playbooks.md](feature-catalog-workflow-playbooks.md#large-reorg-playbook)

## REMOTE PLATFORM INTEGRATION

### GitKraken MCP integration

Cross-platform (GitHub/GitLab/Azure DevOps/Bitbucket/Jira) access to GitLens AI workflows plus issue and PR management via Code Mode, reserved for operations with no local git equivalent.
GitKraken MCP's local-mutation tools (`git_add_or_commit`, `git_push`, `git_branch`, `git_worktree`, `git_stash`, etc.) duplicate sk-git's own Bash-based, rule-gated workflow and must never substitute for it. Two internal helper tools are self-declared app-only and must never be called. The integration is reserved for GitLens AI workflows (commit composer, launchpad triage, AI-driven review/work-start) and cross-provider issue/PR/repository operations that local git and GitHub MCP cannot reach.

See [feature-catalog-remote-platform-integration.md](feature-catalog-remote-platform-integration.md#gitkraken-mcp-integration)

### GitHub MCP integration

Full CRUD access to GitHub's remote PR, issue, and repository operations via Code Mode, layered on top of (not replacing) local git and the `gh` CLI.
Local `git` stays the tool for commit/diff/status/log/merge/worktree operations. GitHub MCP is preferred for PR reviews and comments and issue management, where its API is richer than `gh` alone. CI/CD workflow status and logs route to the `gh` CLI instead, since GitHub MCP's tool set does not cover them. Branch creation is explicitly routed back to local `git worktree add -b ...` rather than GitHub MCP's `github_create_branch`.

See [feature-catalog-remote-platform-integration.md](feature-catalog-remote-platform-integration.md#github-mcp-integration)
