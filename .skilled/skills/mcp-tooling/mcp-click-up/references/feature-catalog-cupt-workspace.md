---
title: "mcp-click-up: CUPT WORKSPACE DISCOVERY"
description: "Feature catalog for the CUPT WORKSPACE DISCOVERY category of the mcp-click-up skill."
version: 1.0.0.3
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "list teams"
  - "cupt teams"
  - "list user groups"
  - "workspace teams"
  - "discover team names"
  - "task summary"
  - "cupt summary"
  - "daily task overview"
  - "due today overdue completed"
  - "situational awareness dashboard"
  - "prefetch cache"
  - "cupt prefetch"
  - "eager cache population"
  - "preload tasks offline"
  - "batch cache before offline use"
---

# mcp-click-up: CUPT WORKSPACE DISCOVERY

3 features for discovering workspace structure and pre-caching data.

## List teams

cupt teams — lists user-groups in the workspace (UI: Teams; API: groups).

Returns all user-groups in the workspace. ClickUp's UI labels these 'Teams' but the REST API calls them 'groups'. cupt follows the UI terminology.

### How It Works

Use to discover valid team names before using `cupt list --team <name>`. Team names are case-sensitive and must match exactly in filter commands.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `cupt/main.py` | CLI | User-group listing via ClickUp API |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | Per-scenario playbook files for this feature |

### Related

- [Task summary](#task-summary)

## Task summary

cupt summary — your daily task overview: time tracked, due today, overdue, completed; --all for workspace-wide.

Generates a daily summary scoped to the authenticated user by default: time tracked today, tasks due today, overdue tasks, and tasks completed today. Pass `--all` to scope the same four sections to the whole workspace instead.

### How It Works

Output is human-readable. Useful for situational awareness at the start of an agent session. No `--json` flag.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `cupt/summary.py` | CLI | Workspace task summary |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | Per-scenario playbook files for this feature |

### Related

- [List teams](#list-teams)
- [Prefetch cache](#prefetch-cache)

## Prefetch cache

cupt prefetch — eagerly download and cache the current user's task details for offline use.

Fetches tasks assigned to the configured user — not the whole workspace — and their details proactively, populating the local cache. Supports `-n`/`--limit` to cap how many tasks are prefetched. After prefetch, `cupt show <id> --offline` and `cupt list --offline` work for the cached tasks without network access.

### How It Works

Useful before entering a low-connectivity environment or for batch processing where minimizing API calls matters. Prefetch can take 10-30s on large workspaces.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `cupt/main.py` | CLI | Eager cache population |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | Per-scenario playbook files for this feature |

### Related

- [Task summary](#task-summary)
