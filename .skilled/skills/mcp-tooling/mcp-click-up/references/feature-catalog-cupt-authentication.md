---
title: "mcp-click-up: CUPT AUTHENTICATION & CONFIGURATION"
description: "Feature catalog for the CUPT AUTHENTICATION & CONFIGURATION category of the mcp-click-up skill."
version: 1.0.0.3
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "interactive auth"
  - "cupt auth"
  - "authenticate clickup"
  - "oauth credential setup"
  - "personal api token wizard"
  - "direct api token"
  - "cupt config --api-token"
  - "set api token"
  - "personal api token non-interactive"
  - "ci token configuration"
  - "workspace default"
  - "cupt config --workspace-id"
  - "set default workspace"
  - "persist workspace id"
  - "team_id default"
  - "list default"
  - "cupt config --default-list"
  - "set default list"
  - "persist default list id"
  - "sprint list default"
  - "show config"
  - "cupt config --show"
  - "display configuration"
  - "auth method display"
  - "check cupt defaults"
  - "clear cache"
  - "cupt config --clear-cache"
  - "delete local cache"
  - "task cache removal"
  - "force fresh api fetch"
  - "auth status"
  - "cupt status"
  - "check authentication"
  - "credential health check"
  - "agent preflight verification"
  - "logout"
  - "cupt logout"
  - "revoke credentials"
  - "remove stored token"
  - "sign out clickup"
---

# mcp-click-up: CUPT AUTHENTICATION & CONFIGURATION

8 features covering credential setup, workspace defaults, and config management.

## Interactive auth

cupt auth — interactive wizard for OAuth or Personal API Token credential setup.

cupt auth launches an interactive credential wizard supporting two flows: (1) Personal API Token entry — prompts for a `pk_` token from https://app.clickup.com/settings/apps; (2) OAuth — prompts for Client ID and Secret, then handles the localhost:4321 redirect.

### How It Works

Credentials stored as plaintext YAML in `~/.cupt/config.yaml`, protected by owner-only file permissions (mode `0600`) — not encrypted. Exit 0 on success. AuthError on failure.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `cupt/auth.py` | CLI | OAuth and token management |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | Per-scenario playbook files for this feature |

### Related

- [Direct token](#direct-token) — Direct API Token

## Direct token

**Direct API Token**

cupt config --api-token pk_xxx — set a Personal API Token non-interactively.

Sets the Personal API Token directly without the interactive wizard. Token must begin with `pk_`. Preferred for automation and CI where interactive prompts are unavailable.

### How It Works

Stored as plaintext YAML in `~/.cupt/config.yaml`, protected by owner-only file permissions (mode `0600`) — not encrypted. Overwrites any existing OAuth credentials.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `cupt/config.py` | CLI | Persistent config storage |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | Per-scenario playbook files for this feature |

### Related

- [Interactive auth](#interactive-auth)
- [Workspace default](#workspace-default)

## Workspace default

cupt config --workspace-id <id> — persist a default workspace ID.

Saves a workspace (ClickUp `team_id`) as the default for all subsequent commands. The workspace ID appears in `cupt status` output as 'Workspace ID'.

### How It Works

Stored in `~/.cupt/config.yaml`. All commands that need a workspace use this value when none is explicitly passed.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `cupt/config.py` | CLI | Persistent config storage |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | Per-scenario playbook files for this feature |

### Related

- [Direct token](#direct-token) — Direct API Token
- [List default](#list-default)

## List default

cupt config --default-list <id> — persist a default list ID.

Saves a ClickUp list ID as the workspace default. Useful when most agent work targets a single sprint or project list.

### How It Works

Stored in `~/.cupt/config.yaml`. Used by commands that accept a list context when none is provided.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `cupt/config.py` | CLI | Persistent config storage |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | Per-scenario playbook files for this feature |

### Related

- [Workspace default](#workspace-default)
- [Show config](#show-config)

## Show config

cupt config --show — display current workspace ID, default list, user ID, and auth method.

Prints the current cupt configuration: Workspace ID, Default List ID, User ID, Authenticated state, and Auth Method (Personal API Token vs OAuth). Never prints any part of the token itself, masked or otherwise.

### How It Works

Human-readable output only. Used to confirm defaults are set correctly before running agent workflows.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `cupt/config.py` | CLI | Config display |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | Per-scenario playbook files for this feature |

### Related

- [List default](#list-default)
- [Clear cache](#clear-cache)

## Clear cache

cupt config --clear-cache — remove all locally cached task data.

Deletes the local cache of task details, comments, and list metadata: `~/.cupt/parent_cache.json`, `~/.cupt/tasks_cache.json`, and every file under `~/.cupt/task_cache/`. Forces fresh API fetch on next `cupt list` or `cupt show`.

### How It Works

Does not affect credentials — only the data cache is cleared. Use after prolonged offline use or when stale cache causes incorrect display.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `cupt/config.py` | CLI | Cache management |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | Per-scenario playbook files for this feature |

### Related

- [Show config](#show-config)
- [Auth status](#auth-status)

## Auth status

cupt status — workspace name, user, and auth health check. Use as agent preflight.

Calls the ClickUp API to verify credentials. Prints exactly two lines: the authenticated username and the workspace name — no email address and no workspace ID. Use as the first command in any agent workflow to confirm connectivity.

### How It Works

Exit 0 on success, non-zero on 401/network error. Pattern: `cupt status && cupt list --today --json` as preflight.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `cupt/main.py` | CLI | Auth verification via ClickUp REST API |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | Per-scenario playbook files for this feature |

### Related

- [Clear cache](#clear-cache)
- [Logout](#logout)

## Logout

cupt logout — revoke stored credentials and clear the local cache.

Removes the stored token and all cached task data. Does not revoke the token server-side — only removes local storage.

### How It Works

After logout, any cupt command requiring API access returns AuthError until `cupt auth` is run again.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `cupt/auth.py` | CLI | Credential removal |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | Per-scenario playbook files for this feature |

### Related

- [Auth status](#auth-status)
