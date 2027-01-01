---
title: "mcp-click-up: CUPT SETUP AND TIME"
description: "Feature catalog for CUPT AUTHENTICATION & CONFIGURATION, CUPT WORKSPACE DISCOVERY, CUPT GLOBAL FLAGS and CUPT TIME TRACKING."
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
  - "json output flag"
  - "--json"
  - "structured output mode"
  - "parseable json format"
  - "agent-safe output flag"
  - "offline mode flag"
  - "--offline"
  - "cache-backed offline operation"
  - "no api call mode"
  - "offline flag for cupt"
  - "debug logging flag"
  - "--debug"
  - "enable debug logging"
  - "verbose internal logging"
  - "troubleshoot api errors"
  - "version flag"
  - "--version"
  - "cupt version"
  - "check installed version"
  - "installation verification"
  - "start timer"
  - "cupt time start"
  - "begin time tracking"
  - "start running timer"
  - "track time on task"
  - "stop timer"
  - "cupt time stop"
  - "end time tracking"
  - "log elapsed time"
  - "stop running timer"
  - "log time manually"
  - "cupt time add"
  - "manual time entry"
  - "retroactive time log"
  - "log duration without timer"
  - "timer status"
  - "cupt time status"
  - "check running timer"
  - "current timer state"
  - "orphaned timer check"
---

# mcp-click-up: CUPT SETUP AND TIME

**CUPT AUTHENTICATION & CONFIGURATION**

8 features covering credential setup, workspace defaults, and config management.

**CUPT WORKSPACE DISCOVERY**

3 features for discovering workspace structure and pre-caching data.

**CUPT GLOBAL FLAGS**

4 flags that apply across multiple cupt commands.

**CUPT TIME TRACKING**

4 features for timer management and manual time logging.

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

## JSON output flag

--json: per-command flag (not global) on add, list, show, statuses, and teams. Required for agent workflows on those commands.

`--json` is a per-command option, not a global flag — it exists on five commands: `cupt add --json` (prints the created task), `cupt list --json`, `cupt show <id> --json`, `cupt statuses <id> --json`, and `cupt teams --json`. The `notes`, `attach list`, `summary`, `context` and `cupt time status` commands do not accept it. JSON output is stable and parseable where supported.

### How It Works

Use `--json` in agent code on the five commands that support it. Never parse human-readable cupt output — it is not a stable format and may change between versions. Empty list result is `[]` (valid JSON array).

### Implementation

| File | Layer | Role |
|------|-------|------|
| `cupt/utils.py` | CLI | JSON serialization across all read commands |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | Per-scenario playbook files for this feature |

### Related

- [Offline mode flag](#offline-mode-flag)

## Offline mode flag

--offline — use local cache on list and show commands.

Directs `cupt list` and `cupt show` to return data from the local cache without making API calls. Cache is populated by any `cupt list` call or by `cupt prefetch`.

### How It Works

Stale risk: data may be minutes to hours old. Check cache age with `cupt config --show`. The write commands (`done`, `note`, `time`, `tag`) do not accept it.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `cupt/config.py` | CLI | Cache-backed offline operation |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | Per-scenario playbook files for this feature |

### Related

- [JSON output flag](#json-output-flag)
- [Debug logging flag](#debug-logging-flag)

## Debug logging flag

--debug — enable verbose internal logging for troubleshooting.

Prints internal debug information: API request URLs, response codes, cache hit/miss events, and config reads. Output goes to stderr.

### How It Works

Use when diagnosing auth failures, slow responses, or unexpected empty results. Do not use in production agent workflows — output is verbose and unstructured.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `cupt/main.py` | CLI | Debug logging across all commands |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | Per-scenario playbook files for this feature |

### Related

- [Offline mode flag](#offline-mode-flag)
- [Version flag](#version-flag)

## Version flag

--version — print the installed cupt version string.

Prints the installed cupt version (e.g. `cupt 0.7.1`) to stdout and exits. Used as an installation verification check.

### How It Works

Always run `cupt --version` as the first step in an install verification sequence. Exit 0 on success. 'command not found' means cupt is not installed or not in PATH.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `cupt/main.py` | CLI | Version display |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | Per-scenario playbook files for this feature |

### Related

- [Debug logging flag](#debug-logging-flag)

## Start timer

cupt time start <id> — starts a running timer on the task.

Starts a timer on the specified task. Only one timer can run at a time — starting a new timer while one is active fails with an error. The timer begins at the moment the command is called.

### How It Works

Exit 0 and confirmation message on success. Error if a timer is already running. Check current state with `cupt time status` before starting.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `cupt/time_tracker.py` | CLI | Timer start via ClickUp time tracking API |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | Per-scenario playbook files for this feature |

### Related

- [Stop timer](#stop-timer)

## Stop timer

cupt time stop — stops the current timer and logs elapsed time automatically.

Stops the currently running timer and logs the elapsed duration as a time entry on the task. The time entry is created in ClickUp with start and end timestamps.

### How It Works

Exit 0 with duration confirmation. Error if no timer is running. Follow with `cupt time status` to verify no orphaned timer remains.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `cupt/time_tracker.py` | CLI | Timer stop and time entry creation |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | Per-scenario playbook files for this feature |

### Related

- [Start timer](#start-timer)
- [Log manually](#log-manually) — Log Time Manually

## Log manually

**Log Time Manually**

cupt time add <id> <duration> — log time retroactively without a timer.

Creates a time entry for the specified task without requiring a running timer. Useful for logging time after the fact. Duration formats: `1h30m`, `45m`, `2h`, `30m`.

### How It Works

Duration is parsed and converted to milliseconds for the ClickUp API. The time entry is created with the current timestamp as the end time. No start/stop timestamps are recorded — just the duration.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `cupt/time_tracker.py` | CLI | Manual time entry creation |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | Per-scenario playbook files for this feature |

### Related

- [Stop timer](#stop-timer)
- [Timer status](#timer-status)

## Timer status

cupt time status — current timer state: task ID + start time, or 'no timer running'.

Returns the current timer state: if a timer is running, shows the task ID and the start timestamp — not the task name, and not a computed elapsed duration. If no timer is running, prints "No timer is currently running".

### How It Works

Use as cleanup verification after `cupt time stop`. Pattern: always check `cupt time status` at the end of a work session to confirm no orphaned timer.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `cupt/time_tracker.py` | CLI | Timer state query |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | Per-scenario playbook files for this feature |

### Related

- [Log manually](#log-manually) — Log Time Manually
