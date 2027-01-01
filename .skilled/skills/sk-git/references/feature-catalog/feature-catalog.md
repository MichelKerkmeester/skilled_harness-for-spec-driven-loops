---
title: "sk-git: Feature Catalog"
description: "Current-state inventory of sk-git's numbered worktree/branch naming, session isolation and reaping, commit/finish workflow guidance, and remote-platform integrations."
last_updated: "2026-10-28"
version: 1.2.15.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "sk-git feature catalog"
  - "git workflow capabilities"
  - "worktree naming allocator"
  - "sk-git capability inventory"
---

# sk-git: Feature Catalog

## Overview

sk-git shapes how an AI session works with git in a repository: numbered worktree and branch names, isolated session state, conventional commits, a structured finish and remote platform integrations. An operator uses it whenever AI sessions work in a repository.

| Category | Features | Details |
|---|---|---|
| [Worktree naming](#worktree-naming) | 2 | [features--sessions-and-worktrees.md](features--sessions-and-worktrees.md) |
| [Session lifecycle](#session-lifecycle) | 4 | [features--sessions-and-worktrees.md](features--sessions-and-worktrees.md) |
| [Workflow playbooks](#workflow-playbooks) | 6 | [features--workflows-and-remotes.md](features--workflows-and-remotes.md) |
| [Remote platform integration](#remote-platform-integration) | 2 | [features--workflows-and-remotes.md](features--workflows-and-remotes.md) |

---

## Worktree naming

| Feature | What it does |
|---|---|
| [Numbered worktree/branch naming grammar and allocator](features--sessions-and-worktrees.md#numbered-worktreebranch-naming-grammar-and-allocator) | Gives every AI-created branch one numbered name from per-namespace counters, with grammar validators shared with the pre-push hook. |
| [Pre-push remote-push-permission gate](../remote-branch-policy.md) | A pre-push hook blocks pushes outside the remote allowlist unless approved, except autosync updates to the live branch, with creation needing a named approval. |

---

## Session lifecycle

| Feature | What it does |
|---|---|
| [Launch-wrapper session isolation](features--sessions-and-worktrees.md#launch-wrapper-session-isolation) | Gives each top-level AI session its own worktree, branch and MCP databases on an aliased launch, while orchestrated children share the parent worktree. |
| [Worktree reaper](features--sessions-and-worktrees.md#worktree-reaper) | Prunes finished session worktrees and leftover state, plus numbered worktrees on opt-in, but never one it cannot prove is finished and inactive. |
| [fsmonitor daemon reaper](features--sessions-and-worktrees.md#fsmonitor-daemon-reaper) | Lists a repository's git fsmonitor daemons by worktree and ends the stray, idle and wedged ones plus orphans on request, never another repository's daemon. |
| [Continuous integration autosync](features--sessions-and-worktrees.md#continuous-integration-autosync) | Publishes each session's commits to one shared live branch so the IDE checkout sees them within seconds, without giving up worktree isolation. |

---

## Workflow playbooks

| Feature | What it does |
|---|---|
| [Numbered worktree workflows](features--workflows-and-remotes.md#numbered-worktree-workflows) | Lets an AI create a numbered worktree for a feature after you choose it, with safety checks, dependency setup and a baseline test run only when none exists. |
| [Conventional commit workflows](features--workflows-and-remotes.md#conventional-commit-workflows) | Turns changed files into atomic conventional commits with a fixed message contract, trailer ids and staging that protects other sessions' work. |
| [Template-driven message contract](features--workflows-and-remotes.md#template-driven-message-contract) | Checks commit messages, PR descriptions and branch names against the rules block in the repository's own templates at four gates. |
| [Repository settings and setup check](features--workflows-and-remotes.md#repository-settings-and-setup-check) | Switches hook gates, edits the repository's rule copies and runs eleven read-only checks of the live sk-git settings. |
| [Finish and integration workflows](features--workflows-and-remotes.md#finish-and-integration-workflows) | Runs the owed tests once, presents four integration choices from merge to discard and reconciles the primary checkout after a worktree push to a shared branch. |
| [Large reorg playbook](features--workflows-and-remotes.md#large-reorg-playbook) | Runs a large rename in a worktree with git mv, then runs the spec-kit toolchain and the database reindex on main after merge. |

---

## Remote platform integration

| Feature | What it does |
|---|---|
| [GitKraken MCP integration](features--workflows-and-remotes.md#gitkraken-mcp-integration) | Gives GitLens AI workflows and cross-provider issue and PR management for operations with no local or GitHub MCP equivalent. |
| [GitHub MCP integration](features--workflows-and-remotes.md#github-mcp-integration) | Gives full CRUD access to GitHub pull requests, issues and repository reads through Code Mode for remote state and collaboration. |
