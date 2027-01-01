---
title: "mcp-click-up: Cupt tasks"
description: "Feature catalog for cupt task listing & filtering, cupt task details, cupt task completion, cupt notes & comments, cupt attachments and cupt tag management."
version: 1.0.1.0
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

# mcp-click-up: Cupt tasks

[All features](feature-catalog.md) · [List assigned](#list-assigned) · [Filter today](#filter-today) · [Filter week](#filter-week) · [Filter overdue](#filter-overdue) · [Filter by tag](#filter-by-tag) · [Exclude by tag](#exclude-by-tag) · [Filter by team](#filter-by-team) · [All tasks](#all-tasks) · [Mine only](#mine-only) · [Cap results](#cap-results) · [Verbose output](#verbose-output) · [JSON output](#json-output) · [Offline listing](#offline-listing) · [Stacked filters](#stacked-filters) · [Show task](#show-task) · [Show with notes](#show-with-notes) · [Show offline](#show-offline) · [Task context](#task-context) · [Status schema by task](#status-schema-by-task) · [Status schema by list](#status-schema-by-list) · [Mark complete](#mark-complete) · [Dry-run preview](#dry-run-preview) · [Complete with note](#complete-with-note) · [Auto-note](#auto-note) · [Add comment](#add-comment) · [List comments](#list-comments) · [List attachments](#list-attachments) · [Upload file](#upload-file) · [Download file](#download-file) · [Add tag](#add-tag) · [Remove tag](#remove-tag)

---

## List assigned

Use this as your base queue when you start a work session. It shows what is on your plate across all lists.

**Example:** `cupt list`

### How it works

- Returns tasks from the configured workspace assigned to the authenticated user.
- Returns all assigned open tasks across all lists.
- Paginates transparently.
- Output is human-readable by default.
- An empty result `[]` is valid, not an error.

### Source

| File | Type | Role |
|---|---|---|
| `cupt/tasks.py` | Code | Task listing with pagination |
| `manual-testing-playbook/recovery-and-failure/empty-queue.md` | Playbook | Checks that an empty queue returns an empty array with exit 0 |

### Related

- [Filter today](#filter-today)

---

## Filter today

Use this for your daily task list. It is the standard way for an agent to fetch the daily queue.

**Example:** `cupt list --today --json`

### How it works

- It is a server-side date filter for tasks due between the current local midnight and the next local midnight.
- It combines with the tag and team filters.

### Limits

- It counts on your own computer's clock, not the workspace timezone.

### Source

| File | Type | Role |
|---|---|---|
| `cupt/tasks.py` | Code | Date filtering for today |
| `manual-testing-playbook/task-operations/list-today.md` | Playbook | Runs the today filter with JSON output and checks that the array parses |

### Related

- [List assigned](#list-assigned)
- [Filter week](#filter-week)

---

## Filter week

Use this for sprint planning and weekly triage.

### How it works

- Run `cupt list --week` for a server-side date filter.
- It returns tasks due within a rolling 7-day window starting at the current local midnight.
- Combine it with `--tag` for focused team queues.

### Limits

- The window is not the Monday-Sunday calendar week.

### Source

| File | Type | Role |
|---|---|---|
| `cupt/tasks.py` | Code | Date filtering for the week |

No test.

### Related

- [Filter today](#filter-today)
- [Filter overdue](#filter-overdue)

---

## Filter overdue

Use this in triage workflows to surface backlog debt.

### How it works

- Run `cupt list --overdue` for a server-side filter.
- It returns tasks whose due date is before the current instant, not before the start of today. Their status is not closed.
- A task due earlier today is included.
- Combine it with `--all` to include team overdue tasks.

### Source

| File | Type | Role |
|---|---|---|
| `cupt/tasks.py` | Code | Date filtering for overdue tasks |

No test.

### Related

- [Filter week](#filter-week)
- [Filter by tag](#filter-by-tag)

---

## Filter by tag

Use this to narrow the queue to tasks that carry a specific tag.

**Example:** `cupt list --tag sprint --tag backend`

### How it works

- Run `cupt list --tag <name>` for a fast server-side tag filter.
- The ClickUp API's `tags[]` parameter uses OR semantics, so the server returns tasks bearing any listed tag.
- cupt then applies AND enforcement client-side over that candidate set.
- The net result matches only tasks carrying all specified tags.
- Tag name matching is case-insensitive.
- Stacking works: `--tag sprint --tag backend` returns only tasks with both tags.

### Source

| File | Type | Role |
|---|---|---|
| `cupt/tasks.py` | Code | Tag filtering (server-side) |
| `manual-testing-playbook/cupt-advanced-listing/stacked-filters.md` | Playbook | Stacks two tag filters and checks that every result carries both tags |

### Related

- [Filter overdue](#filter-overdue)
- [Exclude by tag](#exclude-by-tag)

---

## Exclude by tag

Use this to keep already-processed work out of agent queues.

**Example:** `cupt list --tag ai_ready --no-tag in_progress --json`

### How it works

- Run `cupt list --no-tag <name>` to exclude tasks carrying the specified tag.
- It runs client-side.
- Combine it with the server-side `--tag` filter to narrow the result set before filtering, for example `--no-tag processed`.

### Source

| File | Type | Role |
|---|---|---|
| `cupt/tasks.py` | Code | Tag exclusion filter |
| `manual-testing-playbook/cupt-advanced-listing/exclude-tag.md` | Playbook | Checks that no returned task carries the excluded tag |

### Related

- [Filter by tag](#filter-by-tag)
- [Filter by team](#filter-by-team)

---

## Filter by team

Use this to see the tasks of one team or several teams.

**Example:** `cupt list --tag sprint --team Engineering`

### How it works

- Run `cupt list --team <name>` to filter tasks by team (user-group) assignment.
- It runs client-side: cupt fetches tasks and filters them locally.
- The fetch is bounded to 10 pages with `--all` or 15 pages with the default self-scope.
- The 100-task early exit is suppressed while a team filter is active.
- Multiple `--team` flags use OR logic.

### Limits

- It is slow on large workspaces, 5-20s, because it walks all paginated results.
- The page cap can still truncate very large result sets before the team filter runs.
- Always combine it with `--tag` to reduce the result set first.

### Source

| File | Type | Role |
|---|---|---|
| `cupt/services/task_service.py` | Code | Client-side team filter |

No test.

### Related

- [Exclude by tag](#exclude-by-tag)
- [All tasks](#all-tasks)

---

## All tasks

Use this when you process team-wide queues instead of only your own tasks.

### How it works

- Run `cupt list --all` to include tasks assigned to anyone on the team.
- It expands the result set from self-assigned to all tasks in the workspace regardless of assignee.
- The result set is significantly larger than the default.
- Combine it with `--tag` for targeted filtering.

### Limits

- It is bounded, not exhaustive: without `--team`, cupt fetches at most 5 pages and stops early once 100 tasks are collected.
- Very large workspaces may be truncated.

### Source

| File | Type | Role |
|---|---|---|
| `cupt/tasks.py` | Code | Scope expansion to all assignees |

No test.

### Related

- [Filter by team](#filter-by-team)
- [Mine only](#mine-only)

---

## Mine only

Use this to say explicitly that you want only your own tasks.

### How it works

- Run `cupt list --mine` to restrict the listing to self-assigned tasks.
- It is the explicit equivalent of the default self-assigned scope.
- Use `--mine` only when `--all` is absent.
- Run `cupt list --tag sprint` without `--all` for the self-assigned equivalent.

### Limits

- It does not override `--all`: if both flags are passed, `--all` wins and the result stays workspace-wide.
- `--mine` cannot narrow scope back from `--all` in the same invocation.
- `cupt list --all --tag sprint --mine` still returns workspace-wide results, because `cupt` unconditionally sets `mine = False` whenever `--all` is present.

### Source

| File | Type | Role |
|---|---|---|
| `cupt/tasks.py` | Code | Self-assignee scope filter |

No test.

### Related

- [All tasks](#all-tasks)
- [Cap results](#cap-results)

---

## Cap results

Use this to trim a long list down to the rows you want to see.

### How it works

- Run `cupt list -n <N>` to limit output to N rows.
- It is applied after the other filters.
- Combine it with sort (default: due date ascending) to get the N highest-priority tasks.

### Limits

- It does not stop pagination: cupt fetches and filters the full result set first, then slices the first N rows from that already-fetched list.
- Use it for trimming display output, not for reducing API calls or pages walked.

### Source

| File | Type | Role |
|---|---|---|
| `cupt/tasks.py` | Code | Result count cap |
| `manual-testing-playbook/cupt-advanced-listing/cap-results.md` | Playbook | Checks that the output holds at most the requested number of rows |

### Related

- [Mine only](#mine-only)
- [Verbose output](#verbose-output)

---

## Verbose output

Use this when you want to see who owns each task and how much time it has.

### How it works

- Run `cupt list --verbose` to add three columns to the default table: assignee name(s), time estimate (if set) and total time tracked.

### Limits

- It is human-readable only. `--verbose` does not affect `--json` output. JSON always includes all fields.

### Source

| File | Type | Role |
|---|---|---|
| `cupt/utils.py` | Code | Extended table formatting |
| `manual-testing-playbook/cupt-advanced-listing/verbose.md` | Playbook | Checks that the assignee and time columns appear in the table |

### Related

- [Cap results](#cap-results)
- [JSON output](#json-output)

---

## JSON output

Use this whenever agent code reads the task list.

### How it works

- Run `cupt list --json` for a machine-readable JSON array. It is required for agent workflows and for any agent that parses cupt output programmatically.
- Each object includes: id, name, status, due_date, tags, assignees, url.
- Never parse human-readable cupt output in agent code. Always use `--json`.
- An empty result is `[]`, valid and not an error.

### Source

| File | Type | Role |
|---|---|---|
| `cupt/tasks.py` | Code | JSON serialization of task list |
| `manual-testing-playbook/task-operations/list-today.md` | Playbook | Checks that the JSON array parses with jq |
| `manual-testing-playbook/cupt-advanced-listing/cap-results.md` | Playbook | Checks the row count of the JSON array with jq |

### Related

- [Verbose output](#verbose-output)
- [Offline listing](#offline-listing)

---

## Offline listing

Use this in network-restricted environments or for fast repeated reads.

### How it works

- Run `cupt list --offline` to use the local cache with no network call.
- It returns task data from the local cache without making an API call.
- It requires prior caching via `cupt list`, which auto-caches each run, or `cupt prefetch`.

### Limits

- Stale cache risk: the data may be seconds to hours old depending on the last API call.

### Source

| File | Type | Role |
|---|---|---|
| `cupt/config.py` | Code | Cache-backed task listing |
| `manual-testing-playbook/cupt-offline-and-cache/clear-cache.md` | Playbook | Runs the offline listing after a cache clear and checks the result |

### Related

- [JSON output](#json-output)
- [Stacked filters](#stacked-filters)

---

## Stacked filters

Use this when one filter is not enough and you need a precise queue.

**Example:** `cupt list --all --tag ai_ready --tag sprint --team Engineering --json`

### How it works

- cupt list supports stacking filters freely.
- `--tag A --tag B` requires both tags, AND logic.
- `--team X --team Y` matches either team, OR logic.
- Date and scope flags combine additively.
- The most efficient pattern is tag filters first (server-side OR prefetch + client-side AND enforcement), then client-side team filters.
- The agent should document the combined intent clearly.

### Source

| File | Type | Role |
|---|---|---|
| `cupt/services/task_service.py` | Code | Filter combination logic |
| `manual-testing-playbook/cupt-advanced-listing/stacked-filters.md` | Playbook | Checks that two stacked tag filters return only tasks with both tags |

### Related

- [Offline listing](#offline-listing)

---

## Show task

Use this to inspect one task in detail before you act on it.

### How it works

- Run `cupt show <id>` for the full task details: name, description, status, assignees, tags and due date.
- It returns the complete task record from ClickUp.
- Fields include: name, description, status, priority, assignees, tags, due_date, time_estimate, time_spent, url, list, space, folder.
- Output is human-readable by default. Add `--json` for structured output.
- Add `--notes` to append comments.
- Results are cached for subsequent `--offline` use.

### Source

| File | Type | Role |
|---|---|---|
| `cupt/tasks.py` | Code | Single task detail fetch |
| `manual-testing-playbook/task-operations/show-task.md` | Playbook | Checks that the show output returns a complete task object |

### Related

- [Show with notes](#show-with-notes)

---

## Show with notes

Use this to understand the history of a task before acting.

### How it works

- Run `cupt show <id> --notes` to append all comments to the task output.
- It extends `cupt show` to include all comments on the task in chronological order.
- Each comment shows author name, timestamp and text.
- It is equivalent to running `cupt show` + `cupt notes` in one call.

### Source

| File | Type | Role |
|---|---|---|
| `cupt/tasks.py` | Code | Task + comment combined fetch |

No test.

### Related

- [Show task](#show-task)
- [Show offline](#show-offline)

---

## Show offline

Use this when the network is slow, rate-limited or unavailable.

### How it works

- Run `cupt show <id> --offline` to return cached task data without a network call.
- It returns the most recently cached version of the task.
- It requires prior `cupt list`, which auto-populates the cache, or `cupt prefetch`.
- Use `cupt config --clear-cache` followed by `cupt list` to refresh.

### Limits

- Stale risk: the cache may be hours old.

### Source

| File | Type | Role |
|---|---|---|
| `cupt/config.py` | Code | Cache-backed task detail |
| `manual-testing-playbook/cupt-offline-and-cache/prefetch-offline.md` | Playbook | Checks that a task shows from cache without a network call |

### Related

- [Show with notes](#show-with-notes)
- [Task context](#task-context)

---

## Task context

Use this to see where a task sits in the project structure.

### How it works

- Run `cupt context <id>` to show the parent task, siblings and direct subtasks.
- It returns the hierarchical context of a task: the parent task (if any), sibling tasks at the same level and direct subtasks.
- Always run `cupt context <id>` before completing or reassigning a task to avoid orphaning related work.
- Output is human-readable.

### Source

| File | Type | Role |
|---|---|---|
| `cupt/context.py` | Code | Task hierarchy traversal |

No test.

### Related

- [Show offline](#show-offline)
- [Status schema by task](#status-schema-by-task)

---

## Status schema by task

Use this to discover the valid status names before you complete a task.

### How it works

- Run `cupt statuses <id>` to list all statuses for the task's list, marking the closed status.
- It queries the status schema for the list that contains the specified task.
- It returns all status names and their types. The closed status is marked explicitly.
- Agents must always call `cupt statuses <id>` before `cupt done <id>`.
- Status names vary per list: 'Done' in one list may be 'Complete', 'Shipped' or 'Closed' in another.
- Never hardcode status names.

### Source

| File | Type | Role |
|---|---|---|
| `cupt/tasks.py` | Code | List status schema discovery |
| `manual-testing-playbook/task-operations/statuses-dry-run.md` | Playbook | Checks that the status list prints with the closed status marked |
| `manual-testing-playbook/recovery-and-failure/status-error.md` | Playbook | Checks the error when a list has no closed status |

### Related

- [Task context](#task-context)
- [Status schema by list](#status-schema-by-list)

---

## Status schema by list

Use this when you plan batch operations across a list.

### How it works

- Run `cupt statuses --list <list-id>` to query the status schema for a list without a task ID.
- It is an alternative form of status discovery that takes a list ID directly rather than a task ID.
- It is useful when planning batch operations across all tasks in a list before fetching individual tasks.
- The output is the same as `cupt statuses <task-id>`, but it resolves via list ID instead of task lookup.
- It saves an extra API call when the list ID is already known.

### Source

| File | Type | Role |
|---|---|---|
| `cupt/tasks.py` | Code | List status schema by list ID |

No test.

### Related

- [Status schema by task](#status-schema-by-task)

---

## Mark complete

Use this to close a task without knowing its status name.

### How it works

- Run `cupt done <id>` to mark the task complete using the list's resolved closed status.
- It calls `cupt statuses` internally to discover the closed status for the task's list, then updates the task status to that value.
- Agents never need to know or hardcode the status name.

### Limits

- Exit 0 on success with a confirmation message.
- Exit non-zero if no closed status is found for the list (check ClickUp list settings) or on API error.

### Source

| File | Type | Role |
|---|---|---|
| `cupt/tasks.py` | Code | Task completion with status auto-resolution |
| `manual-testing-playbook/task-operations/done-with-note.md` | Playbook | Completes a task and verifies that its status is closed in ClickUp |

### Related

- [Dry-run preview](#dry-run-preview)

---

## Dry-run preview

Use this before any batch completion loop.

### How it works

- Run `cupt done <id> --dry-run` to show the resolved status without writing.
- It performs all status resolution logic but does not make the update API call.
- It prints the task name, list name and the resolved closed status that would be applied.
- It is required before any batch completion loop.
- Cost: one API read for status discovery. Benefit: it confirms correct status resolution before irreversible writes.
- Pattern: `for id in $IDS; do cupt done $id --dry-run; done`

### Source

| File | Type | Role |
|---|---|---|
| `cupt/tasks.py` | Code | Dry-run completion preview |
| `manual-testing-playbook/task-operations/statuses-dry-run.md` | Playbook | Checks the dry-run message and that the task status stays unchanged |
| `manual-testing-playbook/recovery-and-failure/status-error.md` | Playbook | Checks the dry-run error when no closed status exists |

### Related

- [Mark complete](#mark-complete)
- [Complete with note](#complete-with-note)

---

## Complete with note

Use this for agent handoffs that close a task and leave a note.

**Example:** `cupt done $id --note 'Processed by AI agent. Removed ai_ready, added needs_review.'`

### How it works

- Run `cupt done <id> --note "<text>"` to mark complete and add a comment in one call.
- It marks the task complete and appends a comment in a single operation.
- It is preferred over separate `cupt done` + `cupt note` calls for efficiency.
- The note appears in the task comments with the authenticated user as author.

### Source

| File | Type | Role |
|---|---|---|
| `cupt/tasks.py` | Code | Completion + comment in one call |
| `manual-testing-playbook/task-operations/done-with-note.md` | Playbook | Checks that the task is closed and the note appears in the comments |

### Related

- [Dry-run preview](#dry-run-preview)
- [Auto-note](#auto-note)

---

## Auto-note

Use this when you want a suggested handoff note without typing one.

### How it works

- Run `cupt done <id> --auto-note` for an AI-drafted completion note using local AI.
- It uses Apple Intelligence via `apple-fm-sdk` and requires a supported macOS system with Apple Intelligence enabled.
- It drafts a suggested completion note from the task description and recent comments.
- It prompts to accept, edit or skip the note. The note is not appended automatically.
- Apple Intelligence is the only local AI backend implemented today. Windows Copilot+ and Ollama are listed in the source as future providers.
- It requires local AI configuration (see cupt docs). Check `cupt --version` and the local AI configuration.

### Limits

- It falls back to no note if AI is unavailable.
- Availability depends on the installed cupt version and the local AI setup.

### Source

| File | Type | Role |
|---|---|---|
| `cupt/ai.py` | Code | Local AI note generation on completion |

No test.

### Related

- [Complete with note](#complete-with-note)

---

## Add comment

Use this for agent handoff messages, progress notes and audit trails.

### How it works

- Run `cupt note <id> "<text>"` to append a comment to the task.
- It adds a new comment to the specified task with the provided text.
- The comment author is the authenticated cupt user.
- Text is passed as a positional argument and must be quoted when it contains spaces.

### Source

| File | Type | Role |
|---|---|---|
| `cupt/notes.py` | Code | Comment creation via ClickUp API |
| `manual-testing-playbook/time-and-notes/note-and-notes.md` | Playbook | Adds a comment and checks that it appears in the notes list |

### Related

- [List comments](#list-comments)

---

## List comments

Use this before acting on a task to read its history and any human instructions left in comments.

### How it works

- Run `cupt notes <id>` for all comments chronologically with author and timestamp.
- It returns all comments on a task in chronological order.
- Each entry shows: author name, ISO timestamp and comment text.
- Output is human-readable.

### Limits

- There is no `--json` flag. Parse the structured output if needed.

### Source

| File | Type | Role |
|---|---|---|
| `cupt/notes.py` | Code | Comment listing via ClickUp API |
| `manual-testing-playbook/time-and-notes/note-and-notes.md` | Playbook | Checks that the added comment appears with author and timestamp |
| `manual-testing-playbook/task-operations/done-with-note.md` | Playbook | Checks that the completion note appears in the comments |

### Related

- [Add comment](#add-comment)

---

## List attachments

Use this to discover available attachments before downloading.

### How it works

- Run `cupt attach list <id>` for the index, size and filename of each attached file.
- It returns metadata for all files attached to the task: 1-based index, human-readable file size and filename.
- Output is human-readable.

### Limits

- It does not include uploader name or upload timestamp.
- There is no `--json` flag on this command.

### Source

| File | Type | Role |
|---|---|---|
| `cupt/attachments.py` | Code | Attachment metadata listing via ClickUp API |
| `manual-testing-playbook/cupt-offline-and-cache/attachments.md` | Playbook | Checks that the attachment list prints or reports no attachments |

### Related

- [Upload file](#upload-file)

---

## Upload file

Use this to attach a file from your machine to a task.

### How it works

- Run `cupt attach add <id> <file>` to upload a local file as a task attachment.
- It uploads a file from the local filesystem to the specified task as an attachment.
- The file path must be accessible from the current working directory.
- Files are uploaded via multipart form data to the ClickUp attachments API.
- Large files may take several seconds.

### Limits

- No size limit is documented by cupt beyond ClickUp's plan limits.

### Source

| File | Type | Role |
|---|---|---|
| `cupt/attachments.py` | Code | File upload via ClickUp attachments API |

No test.

### Related

- [List attachments](#list-attachments)
- [Download file](#download-file)

---

## Download file

Use this to fetch an attached file to your current directory.

### How it works

- Run `cupt attach get <id> <selector>` to download an attachment by index or name.
- It downloads a task attachment to the current directory.
- The selector can be a numeric index (from `cupt attach list` output) or a partial filename match.
- The downloaded file is saved with its original name in the current working directory (or `--output` path, if given).

### Limits

- If a partial name matches more than one attachment, cupt raises an error instead of guessing.
- Use the 1-based index from `cupt attach list`, or a substring specific enough to match exactly one file.

### Source

| File | Type | Role |
|---|---|---|
| `cupt/attachments.py` | Code | File download via ClickUp attachments API |

No test.

### Related

- [Upload file](#upload-file)

---

## Add tag

Use this in agent queue management to signal state with tags.

### How it works

- Run `cupt tag add <id> <name>` to apply a named tag to the task.
- It adds a tag to the specified task.
- Add tags like `needs_review`, `processed` or `blocked` to signal state.
- Tag names are case-sensitive and must match exactly.

### Limits

- The tag must already exist in the workspace. cupt does not create new tags.

### Source

| File | Type | Role |
|---|---|---|
| `cupt/tags.py` | Code | Tag addition via ClickUp API |

No test.

### Related

- [Remove tag](#remove-tag)

---

## Remove tag

Use this in agent handoff patterns to clean up processing tags.

**Example:** `cupt tag remove $id ai_ready`

### How it works

- Run `cupt tag remove <id> <name>` to remove a named tag from the task.
- It removes a tag from the specified task.
- Verify the tag is present with `cupt show $id --json | jq '.tags[].name'` before removing.

### Limits

- If the tag is not present, the command exits with an error.

### Source

| File | Type | Role |
|---|---|---|
| `cupt/tags.py` | Code | Tag removal via ClickUp API |

No test.

### Related

- [Add tag](#add-tag)
