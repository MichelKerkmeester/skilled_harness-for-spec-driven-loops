---
title: "mcp-click-up: CUPT TASK LISTING & FILTERING"
description: "Feature catalog for the CUPT TASK LISTING & FILTERING category of the mcp-click-up skill."
version: 1.0.0.3
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "list assigned"
  - "cupt list"
  - "list my tasks"
  - "assigned task listing"
  - "show open tasks"
  - "filter today"
  - "cupt list --today"
  - "tasks due today"
  - "today date filter"
  - "daily task queue"
  - "filter week"
  - "cupt list --week"
  - "tasks due this week"
  - "weekly task filter"
  - "sprint planning tasks"
  - "filter overdue"
  - "cupt list --overdue"
  - "past-due tasks"
  - "overdue task filter"
  - "backlog debt triage"
  - "filter by tag"
  - "cupt list --tag"
  - "tag filter tasks"
  - "server-side tag filter"
  - "filter tasks by label"
  - "exclude by tag"
  - "cupt list --no-tag"
  - "exclude tag filter"
  - "tag exclusion"
  - "remove tagged tasks from results"
  - "filter by team"
  - "cupt list --team"
  - "team task filter"
  - "user-group filter"
  - "filter tasks by team assignment"
  - "all tasks"
  - "cupt list --all"
  - "list all assignees"
  - "team-wide task listing"
  - "expand to all workspace tasks"
  - "mine only"
  - "cupt list --mine"
  - "self-assigned tasks"
  - "restrict to my tasks"
  - "override scope to self"
  - "cap results"
  - "cupt list -n"
  - "limit task results"
  - "result count cap"
  - "stop pagination after n tasks"
  - "verbose output"
  - "cupt list --verbose"
  - "extended task table"
  - "time estimate columns"
  - "show assignee and time tracked"
  - "json output"
  - "cupt list --json"
  - "machine-readable task list"
  - "json task array"
  - "agent-parseable output"
  - "offline listing"
  - "cupt list --offline"
  - "cache-backed task listing"
  - "no network task fetch"
  - "offline task query"
  - "stacked filters"
  - "combined filter flags"
  - "stack multiple filters"
  - "filter combination logic"
  - "and or filter stacking"
---

# mcp-click-up: CUPT TASK LISTING & FILTERING

14 features covering all listing modes, date filters, tag/team filters, and output options.

## List assigned

cupt list — tasks assigned to the current user in the default workspace.

The base listing command. Returns tasks from the configured workspace assigned to the authenticated user. Output is human-readable by default.

### How It Works

Returns all assigned open tasks across all lists. Paginates transparently. Empty result `[]` is valid — not an error.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `cupt/tasks.py` | CLI | Task listing with pagination |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | Per-scenario playbook files for this feature |

### Related

- [Filter today](#filter-today)

## Filter today

cupt list --today — tasks due today only.

Server-side date filter returning tasks due between the current local midnight and the next local midnight, using the machine's local clock — not the workspace timezone.

### How It Works

Combines with tag and team filters. Use `cupt list --today --json` as the standard agent daily-queue fetch.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `cupt/tasks.py` | CLI | Date filtering — today |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | Per-scenario playbook files for this feature |

### Related

- [List assigned](#list-assigned)
- [Filter week](#filter-week)

## Filter week

cupt list --week — tasks due within the current week.

Server-side date filter returning tasks due within a rolling 7-day window starting at the current local midnight — not the Monday-Sunday calendar week.

### How It Works

Useful for sprint planning and weekly triage. Combine with `--tag` for focused team queues.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `cupt/tasks.py` | CLI | Date filtering — week |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | Per-scenario playbook files for this feature |

### Related

- [Filter today](#filter-today)
- [Filter overdue](#filter-overdue)

## Filter overdue

cupt list --overdue — past-due tasks only.

Returns tasks whose due date is before the current instant — not before the start of today — and status is not closed; a task due earlier today is included. Server-side filter.

### How It Works

Use in triage workflows to surface backlog debt. Combine with `--all` to include team overdue tasks.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `cupt/tasks.py` | CLI | Date filtering — overdue |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | Per-scenario playbook files for this feature |

### Related

- [Filter week](#filter-week)
- [Filter by tag](#filter-by-tag)

## Filter by tag

cupt list --tag <name> — server-side tag filter (fast). AND logic when stacked.

Filters tasks by tag name. The ClickUp API's `tags[]` parameter is OR semantics — the server returns tasks bearing ANY listed tag. cupt then applies AND enforcement client-side over that candidate set, so the net result matches only tasks carrying ALL specified tags.

### How It Works

Tag filtering combines a fast server-side OR prefetch with client-side AND enforcement. Tag name matching is case-insensitive. Stackable: `--tag sprint --tag backend` returns only tasks with both tags.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `cupt/tasks.py` | CLI | Tag filtering (server-side) |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | Per-scenario playbook files for this feature |

### Related

- [Filter overdue](#filter-overdue)
- [Exclude by tag](#exclude-by-tag)

## Exclude by tag

cupt list --no-tag <name> — exclude tasks carrying the specified tag.

Filters out tasks that carry the named tag. Useful for removing already-processed work from agent queues (e.g., `--no-tag processed`).

### How It Works

Runs client-side. Combine with server-side `--tag` to narrow before filtering: `cupt list --tag ai_ready --no-tag in_progress --json`.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `cupt/tasks.py` | CLI | Tag exclusion filter |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | Per-scenario playbook files for this feature |

### Related

- [Filter by tag](#filter-by-tag)
- [Filter by team](#filter-by-team)

## Filter by team

cupt list --team <name> — client-side filter (5-20s on large workspaces). OR logic when stacked.

Filters tasks by team (user-group) assignment. Runs client-side by fetching tasks and filtering locally, bounded to 10 pages (with `--all`) or 15 pages (default self-scope) — the 100-task early exit is suppressed while a team filter is active, but the page cap can still truncate very large result sets before the team filter runs. Multiple `--team` flags use OR logic.

### How It Works

Slow on large workspaces (5-20s) because it walks all paginated results. Always combine with `--tag` to reduce the result set first: `cupt list --tag sprint --team Engineering`.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `cupt/services/task_service.py` | Service | Client-side team filter |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | Per-scenario playbook files for this feature |

### Related

- [Exclude by tag](#exclude-by-tag)
- [All tasks](#all-tasks)

## All tasks

cupt list --all — include tasks assigned to anyone on the team.

Expands the result set from self-assigned to all tasks in the workspace regardless of assignee. Bounded, not exhaustive: without `--team`, fetches at most 5 pages and stops early once 100 tasks are collected — very large workspaces may be truncated.

### How It Works

Use when processing team-wide queues. Significantly larger result set than default. Combine with `--tag` for targeted filtering.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `cupt/tasks.py` | CLI | Scope expansion to all assignees |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | Per-scenario playbook files for this feature |

### Related

- [Filter by team](#filter-by-team)
- [Mine only](#mine-only)

## Mine only

cupt list --mine — restrict to self-assigned tasks.

Explicit equivalent of the default self-assigned scope. Does NOT override `--all` — if both flags are passed, `--all` wins and the result stays workspace-wide. Use `--mine` only when `--all` is absent.

### How It Works

`--mine` cannot narrow scope back from `--all` in the same invocation — `cupt list --all --tag sprint --mine` still returns workspace-wide results, because `cupt` unconditionally sets `mine = False` whenever `--all` is present. Run `cupt list --tag sprint` (without `--all`) for the self-assigned equivalent.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `cupt/tasks.py` | CLI | Self-assignee scope filter |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | Per-scenario playbook files for this feature |

### Related

- [All tasks](#all-tasks)
- [Cap results](#cap-results)

## Cap results

cupt list -n <N> — limit output to N rows.

Does NOT stop pagination — cupt fetches and filters the full result set first, then slices the first N rows from that already-fetched list. Useful for trimming display output, not for reducing API calls or pages walked.

### How It Works

Applied after other filters. Combine with sort (default: due date ascending) to get the N highest-priority tasks.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `cupt/tasks.py` | CLI | Result count cap |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | Per-scenario playbook files for this feature |

### Related

- [Mine only](#mine-only)
- [Verbose output](#verbose-output)

## Verbose output

cupt list --verbose — add assignee, time estimate, and time tracked columns.

Expands the default table output with three additional columns: assignee name(s), time estimate (if set), and total time tracked.

### How It Works

Human-readable only — `--verbose` does not affect `--json` output (JSON always includes all fields).

### Implementation

| File | Layer | Role |
|------|-------|------|
| `cupt/utils.py` | CLI | Extended table formatting |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | Per-scenario playbook files for this feature |

### Related

- [Cap results](#cap-results)
- [JSON output](#json-output)

## JSON output

cupt list --json — machine-readable JSON array. Required for agent workflows.

Returns a JSON array of task objects. Each object includes: id, name, status, due_date, tags, assignees, url. Required for any agent that parses cupt output programmatically.

### How It Works

Never parse human-readable cupt output in agent code. Always use `--json`. Empty result is `[]` (valid, not an error).

### Implementation

| File | Layer | Role |
|------|-------|------|
| `cupt/tasks.py` | CLI | JSON serialization of task list |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | Per-scenario playbook files for this feature |

### Related

- [Verbose output](#verbose-output)
- [Offline listing](#offline-listing)

## Offline listing

cupt list --offline — use local cache, no network call.

Returns task data from the local cache without making an API call. Requires prior caching via `cupt list` (auto-caches each run) or `cupt prefetch`.

### How It Works

Useful in network-restricted environments or for fast repeated reads. Stale cache risk: data may be seconds to hours old depending on last API call.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `cupt/config.py` | CLI | Cache-backed task listing |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | Per-scenario playbook files for this feature |

### Related

- [JSON output](#json-output)
- [Stacked filters](#stacked-filters)

## Stacked filters

Multiple --tag (AND), multiple --team (OR), combined with date and scope flags.

cupt list supports stacking filters freely: `--tag A --tag B` requires both tags (AND); `--team X --team Y` matches either team (OR). Date and scope flags combine additively.

### How It Works

Most efficient pattern: tag filters first (server-side OR prefetch + client-side AND enforcement), then client-side team filters. Example: `cupt list --all --tag ai_ready --tag sprint --team Engineering --json`. Agent should document the combined intent clearly.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `cupt/services/task_service.py` | Service | Filter combination logic |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | Per-scenario playbook files for this feature |

### Related

- [Offline listing](#offline-listing)
