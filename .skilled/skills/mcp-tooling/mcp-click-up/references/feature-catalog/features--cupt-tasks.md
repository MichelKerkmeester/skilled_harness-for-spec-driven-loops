---
title: "mcp-click-up: CUPT TASKS"
description: "Feature catalog for CUPT TASK LISTING & FILTERING, CUPT TASK DETAILS, CUPT TASK COMPLETION, CUPT NOTES & COMMENTS, CUPT ATTACHMENTS and CUPT TAG MANAGEMENT."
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
  - "show task"
  - "cupt show"
  - "task details"
  - "full task record"
  - "inspect clickup task"
  - "show with notes"
  - "cupt show --notes"
  - "task with comments"
  - "show task history"
  - "include comments in task output"
  - "show offline"
  - "cupt show --offline"
  - "cached task detail"
  - "offline task view"
  - "task detail without network"
  - "task context"
  - "cupt context"
  - "task hierarchy"
  - "parent and subtasks"
  - "task structure traversal"
  - "status schema by task"
  - "cupt statuses"
  - "list task statuses"
  - "closed status discovery"
  - "valid status names for list"
  - "status schema by list"
  - "cupt statuses --list"
  - "list status schema"
  - "status discovery by list id"
  - "query statuses for list"
  - "mark complete"
  - "cupt done"
  - "complete task"
  - "close task status"
  - "mark task as done"
  - "dry-run preview"
  - "cupt done --dry-run"
  - "preview completion"
  - "dry run task close"
  - "simulate task completion"
  - "complete with note"
  - "cupt done --note"
  - "mark complete and comment"
  - "completion with handoff note"
  - "done with audit comment"
  - "auto-note"
  - "cupt done --auto-note"
  - "ai-drafted completion note"
  - "automatic handoff note"
  - "local ai note generation"
  - "add comment"
  - "cupt note"
  - "append task comment"
  - "post comment to task"
  - "agent handoff message"
  - "list comments"
  - "cupt notes"
  - "show task comments"
  - "chronological comment history"
  - "read task notes"
  - "list attachments"
  - "cupt attach list"
  - "show task files"
  - "attachment metadata"
  - "list uploaded files"
  - "upload file"
  - "cupt attach add"
  - "attach file to task"
  - "upload attachment"
  - "multipart file upload"
  - "download file"
  - "cupt attach get"
  - "download attachment"
  - "fetch task file"
  - "retrieve attachment by name"
  - "add tag"
  - "cupt tag add"
  - "apply tag to task"
  - "tag task"
  - "label task with tag"
  - "remove tag"
  - "cupt tag remove"
  - "untag task"
  - "delete tag from task"
  - "strip processing tag"
---

# mcp-click-up: CUPT TASKS

**CUPT TASK LISTING & FILTERING**

14 features covering all listing modes, date filters, tag/team filters, and output options.

**CUPT TASK DETAILS**

6 features covering task inspection, context, and status schema discovery.

**CUPT TASK COMPLETION**

4 features for safely marking tasks complete with status resolution and dry-run support.

**CUPT NOTES & COMMENTS**

2 features for adding and reading task comments.

**CUPT ATTACHMENTS**

3 features for listing, uploading, and downloading task files.

**CUPT TAG MANAGEMENT**

2 features for applying and removing task tags.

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

## Show task

cupt show <id> — full task details: name, description, status, assignees, tags, due date.

Returns the complete task record from ClickUp. Fields include: name, description, status, priority, assignees, tags, due_date, time_estimate, time_spent, url, list, space, folder.

### How It Works

Output is human-readable by default. Add `--json` for structured output. Add `--notes` to append comments. Results are cached for subsequent `--offline` use.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `cupt/tasks.py` | CLI | Single task detail fetch |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | Per-scenario playbook files for this feature |

### Related

- [Show with notes](#show-with-notes)

## Show with notes

cupt show <id> --notes — append all comments to the task output.

Extends `cupt show` to include all comments on the task in chronological order. Each comment shows author name, timestamp, and text.

### How It Works

Useful for understanding task history before acting. Equivalent to running `cupt show` + `cupt notes` in one call.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `cupt/tasks.py` | CLI | Task + comment combined fetch |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | Per-scenario playbook files for this feature |

### Related

- [Show task](#show-task)
- [Show offline](#show-offline)

## Show offline

cupt show <id> --offline — return cached task data without a network call.

Returns the most recently cached version of the task. Requires prior `cupt list` (which auto-populates cache) or `cupt prefetch`.

### How It Works

Stale risk: cache may be hours old. Use `cupt config --clear-cache` followed by `cupt list` to refresh. Useful in rate-limited or network-restricted scenarios.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `cupt/config.py` | CLI | Cache-backed task detail |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | Per-scenario playbook files for this feature |

### Related

- [Show with notes](#show-with-notes)
- [Task context](#task-context)

## Task context

cupt context <id> — shows parent task, siblings, and direct subtasks.

Returns the hierarchical context of a task: the parent task (if any), sibling tasks at the same level, and direct subtasks. Essential for understanding where a task sits in the project structure.

### How It Works

Always run `cupt context <id>` before completing or reassigning a task to avoid orphaning related work. Output is human-readable.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `cupt/context.py` | CLI | Task hierarchy traversal |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | Per-scenario playbook files for this feature |

### Related

- [Show offline](#show-offline)
- [Status schema by task](#status-schema-by-task)

## Status schema by task

cupt statuses <id> — lists all statuses for the task's list, marking the closed status.

Queries the status schema for the list that contains the specified task. Returns all status names and their types. The closed status is marked explicitly.

### How It Works

CRITICAL for agents: always call `cupt statuses <id>` before `cupt done <id>`. Status names vary per list — 'Done' in one list may be 'Complete', 'Shipped', or 'Closed' in another. Never hardcode status names.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `cupt/tasks.py` | CLI | List status schema discovery |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | Per-scenario playbook files for this feature |

### Related

- [Task context](#task-context)
- [Status schema by list](#status-schema-by-list)

## Status schema by list

cupt statuses --list <list-id> — query the status schema for a list without a task ID.

Alternative form of status discovery that takes a list ID directly rather than a task ID. Useful when planning batch operations across all tasks in a list before fetching individual tasks.

### How It Works

Same output as `cupt statuses <task-id>` but resolves via list ID instead of task lookup. Saves an extra API call when the list ID is already known.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `cupt/tasks.py` | CLI | List status schema by list ID |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | Per-scenario playbook files for this feature |

### Related

- [Status schema by task](#status-schema-by-task)

## Mark complete

cupt done <id> — marks task complete using the list's resolved closed status.

Calls `cupt statuses` internally to discover the closed status for the task's list, then updates the task status to that value. Agents never need to know or hardcode the status name.

### How It Works

Exit 0 on success with a confirmation message. Exit non-zero if no closed status is found for the list (check ClickUp list settings) or on API error.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `cupt/tasks.py` | CLI | Task completion with status auto-resolution |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | Per-scenario playbook files for this feature |

### Related

- [Dry-run preview](#dry-run-preview)

## Dry-run preview

cupt done <id> --dry-run — show resolved status without writing.

Performs all status resolution logic but does not make the update API call. Prints the task name, list name, and the resolved closed status that WOULD be applied.

### How It Works

REQUIRED before any batch completion loop. Cost: one API read (status discovery). Benefit: confirms correct status resolution before irreversible writes. Pattern: `for id in $IDS; do cupt done $id --dry-run; done`.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `cupt/tasks.py` | CLI | Dry-run completion preview |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | Per-scenario playbook files for this feature |

### Related

- [Mark complete](#mark-complete)
- [Complete with note](#complete-with-note)

## Complete with note

cupt done <id> --note "<text>" — mark complete and add a comment in one call.

Marks the task complete AND appends a comment in a single operation. Preferred over separate `cupt done` + `cupt note` calls for efficiency.

### How It Works

Used in agent handoff patterns: `cupt done $id --note 'Processed by AI agent. Removed ai_ready, added needs_review.'`. The note appears in task comments with the authenticated user as author.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `cupt/tasks.py` | CLI | Completion + comment in one call |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | Per-scenario playbook files for this feature |

### Related

- [Dry-run preview](#dry-run-preview)
- [Auto-note](#auto-note)

## Auto-note

cupt done <id> --auto-note — AI-drafted completion note using local AI.

Uses Apple Intelligence (via `apple-fm-sdk`, requires a supported macOS system with Apple Intelligence enabled) to draft a suggested completion note from the task description and recent comments, then prompts to accept, edit, or skip it — the note is not appended automatically. Apple Intelligence is the only local AI backend implemented today. Windows Copilot+ and Ollama are listed in the source as future providers.

### How It Works

Requires local AI configuration (see cupt docs). Falls back to no note if AI is unavailable. Availability depends on the installed cupt version and the local AI setup. Check `cupt --version` and the local AI configuration.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `cupt/ai.py` | CLI | Local AI note generation on completion |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | Per-scenario playbook files for this feature |

### Related

- [Complete with note](#complete-with-note)

## Add comment

cupt note <id> "<text>" — append a comment to the task.

Adds a new comment to the specified task with the provided text. The comment author is the authenticated cupt user.

### How It Works

Used for agent handoff messages, progress notes, and audit trails. Text is passed as a positional argument and must be quoted when it contains spaces.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `cupt/notes.py` | CLI | Comment creation via ClickUp API |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | Per-scenario playbook files for this feature |

### Related

- [List comments](#list-comments)

## List comments

cupt notes <id> — all comments chronologically with author and timestamp.

Returns all comments on a task in chronological order. Each entry shows: author name, ISO timestamp, and comment text.

### How It Works

Use before acting on a task to understand its history and any human instructions left in comments. Output is human-readable. No `--json` flag — parse the structured output if needed.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `cupt/notes.py` | CLI | Comment listing via ClickUp API |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | Per-scenario playbook files for this feature |

### Related

- [Add comment](#add-comment)

## List attachments

cupt attach list <id> — index, size, and filename for each attached file.

Returns metadata for all files attached to the task: 1-based index, human-readable file size, and filename. Does not include uploader name or upload timestamp.

### How It Works

Output is human-readable. Use to discover available attachments before downloading. No `--json` flag on this command.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `cupt/attachments.py` | CLI | Attachment metadata listing via ClickUp API |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | Per-scenario playbook files for this feature |

### Related

- [Upload file](#upload-file)

## Upload file

cupt attach add <id> <file> — upload a local file as a task attachment.

Uploads a file from the local filesystem to the specified task as an attachment. The file path must be accessible from the current working directory.

### How It Works

Files are uploaded via multipart form data to the ClickUp attachments API. Large files may take several seconds. No size limit documented by cupt beyond ClickUp's plan limits.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `cupt/attachments.py` | CLI | File upload via ClickUp attachments API |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | Per-scenario playbook files for this feature |

### Related

- [List attachments](#list-attachments)
- [Download file](#download-file)

## Download file

cupt attach get <id> <selector> — download an attachment by index or name.

Downloads a task attachment to the current directory. The selector can be a numeric index (from `cupt attach list` output) or a partial filename match.

### How It Works

Downloaded file is saved with its original name in the current working directory (or `--output` path, if given). If a partial name matches more than one attachment, cupt raises an error instead of guessing — use the 1-based index from `cupt attach list`, or a substring specific enough to match exactly one file.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `cupt/attachments.py` | CLI | File download via ClickUp attachments API |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | Per-scenario playbook files for this feature |

### Related

- [Upload file](#upload-file)

## Add tag

cupt tag add <id> <name> — apply a named tag to the task.

Adds a tag to the specified task. The tag must already exist in the workspace — cupt does not create new tags.

### How It Works

Used in agent queue management: add tags like `needs_review`, `processed`, or `blocked` to signal state. Tag names are case-sensitive and must match exactly.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `cupt/tags.py` | CLI | Tag addition via ClickUp API |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | Per-scenario playbook files for this feature |

### Related

- [Remove tag](#remove-tag)

## Remove tag

cupt tag remove <id> <name> — remove a named tag from the task.

Removes a tag from the specified task. If the tag is not present, the command exits with an error.

### How It Works

Used in agent handoff patterns to clean up processing tags: `cupt tag remove $id ai_ready`. Verify the tag is present with `cupt show $id --json | jq '.tags[].name'` before removing.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `cupt/tags.py` | CLI | Tag removal via ClickUp API |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | Per-scenario playbook files for this feature |

### Related

- [Add tag](#add-tag)
