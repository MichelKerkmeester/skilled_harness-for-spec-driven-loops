---
title: "mcp-click-up: Cupt setup and time"
description: "Feature catalog for cupt authentication & configuration, cupt workspace discovery, cupt global flags and cupt time tracking."
version: 1.0.1.0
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

# mcp-click-up: Cupt setup and time

[All features](feature-catalog.md) · [Interactive auth](#interactive-auth) · [Direct token](#direct-token) · [Workspace default](#workspace-default) · [List default](#list-default) · [Show config](#show-config) · [Clear cache](#clear-cache) · [Auth status](#auth-status) · [Logout](#logout) · [List teams](#list-teams) · [Task summary](#task-summary) · [Prefetch cache](#prefetch-cache) · [JSON output flag](#json-output-flag) · [Offline mode flag](#offline-mode-flag) · [Debug logging flag](#debug-logging-flag) · [Version flag](#version-flag) · [Start timer](#start-timer) · [Stop timer](#stop-timer) · [Log manually](#log-manually) · [Timer status](#timer-status)

---

## Interactive auth

Use this to connect cupt to your ClickUp workspace for the first time. The wizard walks you through credential setup.

**Example:** `cupt auth`

### How it works

- The wizard supports two flows.
- Personal API Token entry prompts for a `pk_` token from https://app.clickup.com/settings/apps.
- OAuth prompts for a Client ID and Secret, then handles the localhost:4321 redirect.
- Credentials are stored as plaintext YAML in `~/.cupt/config.yaml` with owner-only file permissions (mode `0600`).
- Exit 0 on success. AuthError on failure.

### Limits

- The credentials file is not encrypted.

### Source

| File | Type | Role |
|---|---|---|
| `cupt/auth.py` | Code | OAuth and token management |
| `manual-testing-playbook/cupt-lifecycle/session-auth.md` | Playbook | Runs the auth flow and confirms the workspace |

### Related

- [Direct token](#direct-token)

---

## Direct token

Use this when scripts or CI pipelines cannot answer interactive prompts. It sets the token in one command.

**Example:** `cupt config --api-token pk_xxx`

### How it works

- Sets the Personal API Token directly without the interactive wizard.
- The token must begin with `pk_`.
- Stored as plaintext YAML in `~/.cupt/config.yaml` with owner-only file permissions (mode `0600`).
- Overwrites any existing OAuth credentials.

### Limits

- The credentials file is not encrypted.

### Source

| File | Type | Role |
|---|---|---|
| `cupt/config.py` | Code | Persistent config storage |
| `manual-testing-playbook/cupt-lifecycle/session-auth.md` | Playbook | Sets the token and confirms the workspace |
| `manual-testing-playbook/recovery-and-failure/missing-auth.md` | Playbook | Re-authenticates with a token after logout |

### Related

- [Interactive auth](#interactive-auth)
- [Workspace default](#workspace-default)

---

## Workspace default

Use this to stop passing the workspace on every command. cupt remembers it for you.

**Example:** `cupt config --workspace-id <id>`

### How it works

- Saves a workspace (ClickUp `team_id`) as the default for all subsequent commands.
- The workspace ID appears in `cupt status` output as 'Workspace ID'.
- Stored in `~/.cupt/config.yaml`.
- All commands that need a workspace use this value when none is explicitly passed.

### Source

| File | Type | Role |
|---|---|---|
| `cupt/config.py` | Code | Persistent config storage |
| `manual-testing-playbook/cupt-lifecycle/config-show.md` | Playbook | Sets the workspace ID and confirms it in the config output |

### Related

- [Direct token](#direct-token)
- [List default](#list-default)

---

## List default

Use this when most of your agent work targets one sprint or project list.

**Example:** `cupt config --default-list <id>`

### How it works

- Saves a ClickUp list ID as the workspace default.
- Stored in `~/.cupt/config.yaml`.
- Used by commands that accept a list context when none is provided.

### Source

| File | Type | Role |
|---|---|---|
| `cupt/config.py` | Code | Persistent config storage |
| `manual-testing-playbook/cupt-lifecycle/config-show.md` | Playbook | Checks that the default list ID shows in the config output |

### Related

- [Workspace default](#workspace-default)
- [Show config](#show-config)

---

## Show config

Use this to confirm the defaults are set correctly before an agent workflow runs.

**Example:** `cupt config --show`

### How it works

- Prints Workspace ID, Default List ID, User ID, Authenticated state and Auth Method (Personal API Token vs OAuth).
- Human-readable output only.

### Limits

- Never prints any part of the token itself, masked or otherwise.

### Source

| File | Type | Role |
|---|---|---|
| `cupt/config.py` | Code | Config display |
| `manual-testing-playbook/cupt-lifecycle/config-show.md` | Playbook | Runs the config display and checks the workspace ID and masked token |

### Related

- [List default](#list-default)
- [Clear cache](#clear-cache)

---

## Clear cache

Use this after long offline work or when cached data looks stale.

**Example:** `cupt config --clear-cache`

### How it works

- Deletes the local cache of task details, comments and list metadata: `~/.cupt/parent_cache.json`, `~/.cupt/tasks_cache.json` and every file under `~/.cupt/task_cache/`.
- Forces a fresh API fetch on the next `cupt list` or `cupt show`.

### Limits

- Does not affect credentials. Only the data cache is cleared.

### Source

| File | Type | Role |
|---|---|---|
| `cupt/config.py` | Code | Cache management |
| `manual-testing-playbook/cupt-offline-and-cache/clear-cache.md` | Playbook | Clears the cache and checks that offline list returns empty |

### Related

- [Show config](#show-config)
- [Auth status](#auth-status)

---

## Auth status

Use this as the first command of an agent workflow to confirm connectivity.

**Example:** `cupt status`

### How it works

- Calls the ClickUp API to verify credentials.
- Prints exactly two lines: the authenticated username and the workspace name.
- Exit 0 on success, non-zero on 401 or network error.
- Pattern: `cupt status && cupt list --today --json` as preflight.

### Limits

- No email address and no workspace ID are printed.

### Source

| File | Type | Role |
|---|---|---|
| `cupt/main.py` | Code | Auth verification via ClickUp REST API |
| `manual-testing-playbook/cupt-lifecycle/status-json.md` | Playbook | Runs the status check and confirms the workspace and user |
| `manual-testing-playbook/recovery-and-failure/missing-auth.md` | Playbook | Checks that status returns AuthError after logout |

### Related

- [Clear cache](#clear-cache)
- [Logout](#logout)

---

## Logout

Use this to sign out of ClickUp on the local machine.

**Example:** `cupt logout`

### How it works

- Removes the stored token and all cached task data.
- After logout, any cupt command requiring API access returns AuthError until `cupt auth` is run again.

### Limits

- Does not revoke the token server-side. Only local storage is removed.

### Source

| File | Type | Role |
|---|---|---|
| `cupt/auth.py` | Code | Credential removal |
| `manual-testing-playbook/recovery-and-failure/missing-auth.md` | Playbook | Logs out and confirms that status fails with AuthError |

### Related

- [Auth status](#auth-status)

---

## List teams

Use this to discover valid team names before filtering tasks by team.

**Example:** `cupt teams`

### How it works

- Returns all user-groups in the workspace.
- ClickUp's UI labels these 'Teams' but the REST API calls them 'groups'. cupt follows the UI terminology.
- Team names are case-sensitive and must match exactly in filter commands like `cupt list --team <name>`.

### Source

| File | Type | Role |
|---|---|---|
| `cupt/main.py` | Code | User-group listing via ClickUp API |

No test.

### Related

- [Task summary](#task-summary)

---

## Task summary

Use this for situational awareness at the start of an agent session.

**Example:** `cupt summary`

### How it works

- Generates a daily summary scoped to the authenticated user by default: time tracked today, tasks due today, overdue tasks and tasks completed today.
- Pass `--all` to scope the same four sections to the whole workspace instead.
- Output is human-readable.

### Limits

- No `--json` flag.

### Source

| File | Type | Role |
|---|---|---|
| `cupt/summary.py` | Code | Workspace task summary |

No test.

### Related

- [List teams](#list-teams)
- [Prefetch cache](#prefetch-cache)

---

## Prefetch cache

Use this before entering a low-connectivity environment or before batch processing.

**Example:** `cupt prefetch`

### How it works

- Fetches tasks assigned to the configured user and their details, not the whole workspace. This populates the local cache.
- Supports `-n`/`--limit` to cap how many tasks are prefetched.
- After prefetch, `cupt show <id> --offline` and `cupt list --offline` work for the cached tasks without network access.
- Useful for batch processing where minimizing API calls matters.

### Limits

- Prefetch can take 10-30s on large workspaces.

### Source

| File | Type | Role |
|---|---|---|
| `cupt/main.py` | Code | Eager cache population |
| `manual-testing-playbook/cupt-offline-and-cache/prefetch-offline.md` | Playbook | Prefetches and confirms that offline show needs no network |

### Related

- [Task summary](#task-summary)

---

## JSON output flag

Use this to get structured output in agent code. Agent workflows require it on the commands that support it.

**Example:** `cupt list --json`

### How it works

- `--json` is a per-command option, not a global flag. It exists on five commands.
- `cupt add --json` prints the created task.
- `cupt list --json`, `cupt show <id> --json`, `cupt statuses <id> --json` and `cupt teams --json` return structured output.
- The `notes`, `attach list`, `summary`, `context` and `cupt time status` commands do not accept it.
- JSON output is stable and parseable where supported.
- Never parse human-readable cupt output. It is not a stable format and may change between versions.
- Empty list result is `[]`, a valid JSON array.

### Source

| File | Type | Role |
|---|---|---|
| `cupt/utils.py` | Code | JSON serialization across all read commands |
| `manual-testing-playbook/task-operations/list-today.md` | Playbook | Checks that list output with the JSON flag parses as JSON |
| `manual-testing-playbook/recovery-and-failure/empty-queue.md` | Playbook | Checks that an empty result is a valid JSON array |

### Related

- [Offline mode flag](#offline-mode-flag)

---

## Offline mode flag

Use this when you have no network access but the cache is populated.

**Example:** `cupt list --offline`

### How it works

- Directs `cupt list` and `cupt show` to return data from the local cache without making API calls.
- The cache is populated by any `cupt list` call or by `cupt prefetch`.

### Limits

- Data may be minutes to hours old. Check cache age with `cupt config --show`.
- The write commands (`done`, `note`, `time`, `tag`) do not accept it.

### Source

| File | Type | Role |
|---|---|---|
| `cupt/config.py` | Code | Cache-backed offline operation |
| `manual-testing-playbook/cupt-offline-and-cache/prefetch-offline.md` | Playbook | Shows a task offline and confirms no network call |
| `manual-testing-playbook/cupt-offline-and-cache/clear-cache.md` | Playbook | Checks that offline list fails or returns empty after a cache clear |

### Related

- [JSON output flag](#json-output-flag)
- [Debug logging flag](#debug-logging-flag)

---

## Debug logging flag

Use this when diagnosing auth failures, slow responses or unexpected empty results.

### How it works

- `--debug` enables verbose internal logging for troubleshooting.
- Prints internal debug information: API request URLs, response codes, cache hit/miss events and config reads.
- Output goes to stderr.

### Limits

- Do not use in production agent workflows. The output is verbose and unstructured.

### Source

| File | Type | Role |
|---|---|---|
| `cupt/main.py` | Code | Debug logging across all commands |
| `manual-testing-playbook/cupt-offline-and-cache/prefetch-offline.md` | Playbook | Uses debug logs to confirm no network request was made |

### Related

- [Offline mode flag](#offline-mode-flag)
- [Version flag](#version-flag)

---

## Version flag

Use this as the first step of an install verification sequence.

**Example:** `cupt --version`

### How it works

- Prints the installed cupt version (e.g. `cupt 0.7.1`) to stdout and exits.
- Always run `cupt --version` as the first step in an install verification sequence.
- Exit 0 on success.

### Limits

- 'command not found' means cupt is not installed or not in PATH.

### Source

| File | Type | Role |
|---|---|---|
| `cupt/main.py` | Code | Version display |
| `manual-testing-playbook/cupt-lifecycle/install-version.md` | Playbook | Runs the version check and confirms the printed string |

### Related

- [Debug logging flag](#debug-logging-flag)

---

## Start timer

Use this to begin tracking time on a task.

**Example:** `cupt time start <id>`

### How it works

- Starts a timer on the specified task. The timer begins at the moment the command is called.
- Exit 0 and a confirmation message on success.

### Limits

- Only one timer can run at a time. Starting a new timer while one is active fails with an error.
- Check current state with `cupt time status` before starting.

### Source

| File | Type | Role |
|---|---|---|
| `cupt/time_tracker.py` | Code | Timer start via ClickUp time tracking API |
| `manual-testing-playbook/time-and-notes/time-start-stop.md` | Playbook | Starts a timer and checks the running state |

### Related

- [Stop timer](#stop-timer)

---

## Stop timer

Use this to end the current timer and record the elapsed duration.

**Example:** `cupt time stop`

### How it works

- Stops the currently running timer and logs the elapsed duration as a time entry on the task.
- The time entry is created in ClickUp with start and end timestamps.
- Exit 0 with duration confirmation.

### Limits

- Error if no timer is running.
- Follow with `cupt time status` to verify no orphaned timer remains.

### Source

| File | Type | Role |
|---|---|---|
| `cupt/time_tracker.py` | Code | Timer stop and time entry creation |
| `manual-testing-playbook/time-and-notes/time-start-stop.md` | Playbook | Stops the timer and checks that elapsed time is logged |

### Related

- [Start timer](#start-timer)
- [Log manually](#log-manually)

---

## Log manually

Use this to record work you did earlier.

**Example:** `cupt time add <id> <duration>`

### How it works

- Creates a time entry for the specified task without requiring a running timer.
- Duration formats: `1h30m`, `45m`, `2h`, `30m`.
- Duration is parsed and converted to milliseconds for the ClickUp API.
- The time entry is created with the current timestamp as the end time.

### Limits

- No start/stop timestamps are recorded, just the duration.

### Source

| File | Type | Role |
|---|---|---|
| `cupt/time_tracker.py` | Code | Manual time entry creation |
| `manual-testing-playbook/time-and-notes/time-add-manual.md` | Playbook | Adds a time entry and checks it appears in ClickUp |

### Related

- [Stop timer](#stop-timer)
- [Timer status](#timer-status)

---

## Timer status

Use this to check the current timer state, for example after stopping a timer.

**Example:** `cupt time status`

### How it works

- If a timer is running, shows the task ID and the start timestamp.
- If no timer is running, prints "No timer is currently running".
- Use as cleanup verification after `cupt time stop`. Always check at the end of a work session to confirm no orphaned timer.

### Limits

- It does not show the task name or a computed elapsed duration.

### Source

| File | Type | Role |
|---|---|---|
| `cupt/time_tracker.py` | Code | Timer state query |
| `manual-testing-playbook/time-and-notes/time-start-stop.md` | Playbook | Checks timer status before start, while running and after stop |

### Related

- [Log manually](#log-manually)
