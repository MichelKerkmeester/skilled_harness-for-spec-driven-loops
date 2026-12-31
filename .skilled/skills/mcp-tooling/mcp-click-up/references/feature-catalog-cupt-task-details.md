---
title: "mcp-click-up: CUPT TASK DETAILS"
description: "Feature catalog for the CUPT TASK DETAILS category of the mcp-click-up skill."
version: 1.0.0.3
importance_tier: "normal"
contextType: "general"
trigger_phrases:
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
---

# mcp-click-up: CUPT TASK DETAILS

6 features covering task inspection, context, and status schema discovery.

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
