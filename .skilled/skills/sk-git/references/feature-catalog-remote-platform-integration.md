---
title: "sk-git: REMOTE PLATFORM INTEGRATION"
description: "Feature catalog for the REMOTE PLATFORM INTEGRATION category of the sk-git skill."
version: 1.0.1.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "gitkraken mcp integration"
  - "gitlens launchpad"
  - "gitlens commit composer"
  - "cross-platform pull request"
  - "github mcp integration"
  - "remote github operations"
  - "create pull request programmatically"
  - "github issue management tools"
---

# sk-git: REMOTE PLATFORM INTEGRATION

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
