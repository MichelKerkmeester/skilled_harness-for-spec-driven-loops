---
title: "mcp-click-up: OFFICIAL CLICKUP MCP: MEDIUM PRIORITY (27 TOOLS)"
description: "Feature catalog for the OFFICIAL CLICKUP MCP: MEDIUM PRIORITY (27 TOOLS) category of the mcp-click-up skill."
version: 1.1.0.0
importance_tier: "normal"
contextType: "implementation"
trigger_phrases:
  - "clickup_create_space_tag"
  - "create space tag"
  - "new clickup tag"
  - "clickup_add_tag_to_task"
  - "add tag mcp"
  - "tag task"
  - "clickup_remove_tag_from_task"
  - "remove tag mcp"
  - "untag task"
  - "clickup_update_comment"
  - "edit comment"
  - "resolve comment"
  - "clickup_delete_comment"
  - "delete comment"
  - "clickup_get_threaded_comments"
  - "comment replies"
  - "comment thread"
  - "clickup_merge_tasks"
  - "merge tasks"
  - "merge duplicates"
  - "clickup_add_task_to_list"
  - "add task to another list"
  - "tasks in multiple lists"
  - "clickup_remove_task_from_list"
  - "remove task from list"
  - "clickup_add_task_dependency"
  - "task dependency"
  - "blocked by"
  - "waiting on"
  - "clickup_remove_task_dependency"
  - "remove dependency"
  - "clickup_add_task_link"
  - "link tasks"
  - "related task"
  - "clickup_remove_task_link"
  - "unlink tasks"
  - "clickup_start_time_tracking"
  - "start timer mcp"
  - "clickup_stop_time_tracking"
  - "stop timer mcp"
  - "clickup_add_time_entry"
  - "log time mcp"
  - "manual time entry"
  - "clickup_get_current_time_entry"
  - "current timer"
  - "running timer"
  - "clickup_get_time_entries"
  - "time entries"
  - "time report"
---

# mcp-click-up: OFFICIAL CLICKUP MCP: MEDIUM PRIORITY (27 TOOLS)

Documents, tags, comment upkeep, task relations, lists and folders, and time tracking.

## clickup_create_space_tag

Create a tag in a space so tasks can carry it.

> **Live name (2026-11-06).** Call it as `clickup_official.clickup_official_clickup_create_space_tag` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 67 tools on that date.

Create a tag in a space. Tags belong to a space and every task in it shares them, so add one here before `clickup_add_tag_to_task` can put it on a task.

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `space_id` | string | yes | ID of the space to create the tag in. Use clickup_get_workspace_hierarchy to find it, or clickup_get_task (space.id) when you only know a task in that space. |
| `name` | string | yes | Name of the tag. ClickUp stores tag names in lowercase, so matching against existing tags is case-insensitive and the returned tag carries the stored (lowercase) name. |
| `tag_bg` | string | no | Tag color as #RRGGBB (e.g. "#FF5733"). A tag shows one color, so this is also used for tag_fg when tag_fg is omitted. Omit both colors to let ClickUp pick the default. |
| `tag_fg` | string | no | Text color as #RRGGBB. Normally the same as tag_bg; used for tag_bg too when tag_bg is omitted. |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

### How It Works

A tag with the same name already in the space is returned unchanged with `created: false`, and a deleted tag with that name comes back with its old colors. Read `created` before telling the user a tag is new.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `clickup_official` | MCP | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | No dedicated scenario. Confirm the call with `tool_info()` before first use |

### Related

- [clickup_add_tag_to_task](#clickup_add_tag_to_task): clickup_add_tag_to_task

## clickup_add_tag_to_task

Add an existing space tag to a task.

> **Live name (2026-10-08).** Call it as `clickup_official.clickup_official_clickup_add_tag_to_task` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.

Add existing tag to task. Tag must exist in space. Note: Will fail if tag doesn't exist.

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `task_id` | string | yes | ID of task. Works with both regular task IDs and custom IDs (like 'DEV-1234'). Use clickup_search to find task ID by name if needed. |
| `tag_name` | string | yes | Name of the tag to add to the task. The tag must already exist in the space. |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

### How It Works

The tag must already exist in the space, and the call fails otherwise. The server cannot create tags. `cupt tag add <id> <name>` does the same job for daily use.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `clickup_official` | MCP | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | No dedicated scenario. Confirm the call with `tool_info()` before first use |

### Related

- [clickup_remove_tag_from_task](#clickup_remove_tag_from_task): clickup_remove_tag_from_task

## clickup_remove_tag_from_task

Remove a tag from a task. The tag stays defined in the space.

> **Live name (2026-10-08).** Call it as `clickup_official.clickup_official_clickup_remove_tag_from_task` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.

Remove tag from task. Only removes tag-task association, tag remains in space.

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `task_id` | string | yes | ID of task. Works with both regular task IDs and custom IDs (like 'DEV-1234'). Use clickup_search to find task ID by name if needed. |
| `tag_name` | string | yes | Name of the tag to remove from the task. |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

### How It Works

Only the task's association is removed. `cupt tag remove <id> <name>` does the same job for daily use.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `clickup_official` | MCP | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | No dedicated scenario. Confirm the call with `tool_info()` before first use |

### Related

- [clickup_add_tag_to_task](#clickup_add_tag_to_task): clickup_add_tag_to_task

## clickup_update_comment

Edit a comment in place: replace its text, resolve it or reassign it.

> **Live name (2026-10-08).** Call it as `clickup_official.clickup_official_clickup_update_comment` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.

Edit an existing comment in place by comment_id. Replaces the comment text (supports Markdown), and can mark it resolved or reassign it. Use clickup_get_task_comments or clickup_get_threaded_comments to find the comment ID.

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `comment_id` | string | yes | ID of the comment to update. Use clickup_get_task_comments or clickup_get_threaded_comments to find the comment ID. |
| `comment_text` | string | no | New comment content that replaces the existing text. Supports Markdown formatting. To @mention a user, write [@Name](#user_mention#user_id) inline, user_id MUST be a numeric ClickUp user id from clickup_resolve_assignees. |
| `resolved` | boolean | no | Mark the comment as resolved (true) or unresolved (false). |
| `assignee` | number | no | User ID to assign the comment to. Use clickup_resolve_assignees to convert email, username, or "me" to user ID if needed. |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

### How It Works

Find the `comment_id` with `clickup_get_task_comments` or `clickup_get_threaded_comments` first.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `clickup_official` | MCP | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | No dedicated scenario. Confirm the call with `tool_info()` before first use |

### Related

- [clickup_get_task_comments](feature-catalog-mcp-high-priority.md#clickup_get_task_comments): clickup_get_task_comments
- [clickup_delete_comment](#clickup_delete_comment): clickup_delete_comment

## clickup_delete_comment

Delete a comment permanently.

> **Live name (2026-10-08).** Call it as `clickup_official.clickup_official_clickup_delete_comment` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.

Delete a comment by comment_id. This cannot be undone. Use clickup_get_task_comments or clickup_get_threaded_comments to find the comment ID.

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `comment_id` | string | yes | ID of the comment to delete. Use clickup_get_task_comments or clickup_get_threaded_comments to find the comment ID. |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

### How It Works

This cannot be undone. Confirm the `comment_id` with the user before the call.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `clickup_official` | MCP | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | No dedicated scenario. Confirm the call with `tool_info()` before first use |

### Related

- [clickup_get_task_comments](feature-catalog-mcp-high-priority.md#clickup_get_task_comments): clickup_get_task_comments
- [clickup_update_comment](#clickup_update_comment): clickup_update_comment

## clickup_get_threaded_comments

Read the replies under one comment.

> **Live name (2026-10-08).** Call it as `clickup_official.clickup_official_clickup_get_threaded_comments` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.

Get threaded replies for a comment by comment_id. Use clickup_get_task_comments first to find comments with reply_count > 0.

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `comment_id` | string | yes | ID of the parent comment to get threaded replies for. |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

### How It Works

Call `clickup_get_task_comments` first and follow up only on comments whose `reply_count` is above zero.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `clickup_official` | MCP | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | No dedicated scenario. Confirm the call with `tool_info()` before first use |

### Related

- [clickup_get_task_comments](feature-catalog-mcp-high-priority.md#clickup_get_task_comments): clickup_get_task_comments

## clickup_merge_tasks

Merge source tasks into a target task. The sources are consumed.

> **Live name (2026-10-08).** Call it as `clickup_official.clickup_official_clickup_merge_tasks` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.

Merge one or more source tasks into a target task. The target task survives and absorbs content from the source tasks, which are consumed. Destination field values take precedence on conflicts. Works with both regular task IDs and custom IDs (like 'DEV-1234').

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `task_id` | string | yes | ID of the target/destination task that will survive the merge. Source tasks will be merged into this task. Works with both regular task IDs and custom IDs (like 'DEV-1234'). |
| `source_task_ids` | array | yes | Array of task IDs to merge into the target task. These tasks will be consumed/deleted after merging. Works with both regular task IDs and custom IDs (like 'DEV-1234'). |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

### How It Works

The target survives, and its field values win on conflicts. The source tasks are consumed, so confirm both sides with the user before the call.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `clickup_official` | MCP | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | No dedicated scenario. Confirm the call with `tool_info()` before first use |

### Related

- [clickup_get_task](feature-catalog-mcp-high-priority.md#clickup_get_task): clickup_get_task

## clickup_add_task_to_list

Show a task in an additional list while it keeps its home list.

> **Live name (2026-10-08).** Call it as `clickup_official.clickup_official_clickup_add_task_to_list` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.

Add a task to an additional list (keeps current home list). Requires the Tasks in Multiple Lists ClickApp to be enabled.

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `task_id` | string | yes | ID of the task to add. Works with regular and custom IDs (like 'DEV-1234'). Use clickup_search to find task ID by name if needed. |
| `list_id` | string | yes | ID of the additional list to add the task to. The task remains in its original list. Use clickup_get_list to find the list ID from a list name if needed. |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

### How It Works

Needs the Tasks in Multiple Lists ClickApp. Use `clickup_move_task` to change the home list instead.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `clickup_official` | MCP | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | No dedicated scenario. Confirm the call with `tool_info()` before first use |

### Related

- [clickup_remove_task_from_list](#clickup_remove_task_from_list): clickup_remove_task_from_list
- [clickup_move_task](feature-catalog-mcp-high-priority.md#clickup_move_task): clickup_move_task

## clickup_remove_task_from_list

Remove a task from an additional list. The home list cannot be removed.

> **Live name (2026-10-08).** Call it as `clickup_official.clickup_official_clickup_remove_task_from_list` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.

Remove a task from an additional list (cannot remove from home list). Requires the Tasks in Multiple Lists ClickApp to be enabled.

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `task_id` | string | yes | ID of the task to remove from the additional list. Works with regular and custom IDs (like 'DEV-1234'). Note: a task cannot be removed from its home list. |
| `list_id` | string | yes | ID of the additional list to remove the task from. Use clickup_get_list to find the list ID from a list name if needed. |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

### How It Works

Needs the Tasks in Multiple Lists ClickApp.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `clickup_official` | MCP | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | No dedicated scenario. Confirm the call with `tool_info()` before first use |

### Related

- [clickup_add_task_to_list](#clickup_add_task_to_list): clickup_add_task_to_list

## clickup_add_task_dependency

Make one task block another: `waiting_on` or `blocking`.

Make one task block another: `waiting_on` or `blocking`.

> **Live name (2026-10-08).** Call it as `clickup_official.clickup_official_clickup_add_task_dependency` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.

Set a directional dependency where one task blocks the other. Use 'waiting_on' when task_id cannot start until depends_on is done, or 'blocking' when task_id is blocking depends_on. For non-blocking associations, use add_task_link instead.

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `task_id` | string | yes | ID of the task to set the dependency on. Works with regular and custom IDs (like 'DEV-1234'). Use clickup_search to find task ID by name if needed. |
| `depends_on` | string | yes | ID of the task that task_id depends on or is blocking. Works with regular and custom IDs. |
| `type` | string (`waiting_on`, `blocking`) | yes | Type of dependency to add: 'waiting_on' or 'blocking'. |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

### How It Works

Use `waiting_on` when `task_id` cannot start until `depends_on` is done, and `blocking` for the reverse. For a link with no ordering, use `clickup_add_task_link`. Read existing dependencies with `clickup_get_task` and `include: ["dependencies"]`.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `clickup_official` | MCP | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | No dedicated scenario. Confirm the call with `tool_info()` before first use |

### Related

- [clickup_remove_task_dependency](#clickup_remove_task_dependency): clickup_remove_task_dependency
- [clickup_add_task_link](#clickup_add_task_link): clickup_add_task_link

## clickup_remove_task_dependency

> **Live name (2026-10-08).** Call it as `clickup_official.clickup_official_clickup_remove_task_dependency` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.

Remove a dependency between two tasks.

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `task_id` | string | yes | ID of the task to remove the dependency from. Works with both regular task IDs and custom IDs (like 'DEV-1234'). Use clickup_search to find task ID by name if needed. |
| `depends_on` | string | yes | ID of the task that was in the dependency relationship. Works with both regular task IDs and custom IDs (like 'DEV-1234'). |
| `type` | string (`waiting_on`, `blocking`) | yes | Type of dependency to remove: 'waiting_on' or 'blocking'. |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

### How It Works

Pass the same `task_id`, `depends_on` and `type` that created it.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `clickup_official` | MCP | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | No dedicated scenario. Confirm the call with `tool_info()` before first use |

### Related

- [clickup_add_task_dependency](#clickup_add_task_dependency): clickup_add_task_dependency

## clickup_add_task_link

Link two tasks with no ordering or blocking.

> **Live name (2026-10-08).** Call it as `clickup_official.clickup_official_clickup_add_task_link` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.

Link two tasks together. Creates a bidirectional association with no ordering or blocking. For blocking/dependency relationships, use add_task_dependency instead.

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `task_id` | string | yes | ID of the task to link from. Works with regular and custom IDs (like 'DEV-1234'). |
| `links_to` | string | yes | ID of the task to link to. Works with regular and custom IDs. |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

### How It Works

For a blocking relationship, use `clickup_add_task_dependency`.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `clickup_official` | MCP | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | No dedicated scenario. Confirm the call with `tool_info()` before first use |

### Related

- [clickup_remove_task_link](#clickup_remove_task_link): clickup_remove_task_link
- [clickup_add_task_dependency](#clickup_add_task_dependency): clickup_add_task_dependency

## clickup_remove_task_link

> **Live name (2026-10-08).** Call it as `clickup_official.clickup_official_clickup_remove_task_link` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.

Remove a link between two tasks.

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `task_id` | string | yes | ID of the task to remove the link from. Works with both regular task IDs and custom IDs (like 'DEV-1234'). Use clickup_search to find task ID by name if needed. |
| `links_to` | string | yes | ID of the task that was linked to. Works with both regular task IDs and custom IDs (like 'DEV-1234'). |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

### How It Works

Pass the same `task_id` and `links_to` that created it.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `clickup_official` | MCP | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | No dedicated scenario. Confirm the call with `tool_info()` before first use |

### Related

- [clickup_add_task_link](#clickup_add_task_link): clickup_add_task_link

## clickup_start_time_tracking

Start a timer on a task.

> **Live name (2026-10-08).** Call it as `clickup_official.clickup_official_clickup_start_time_tracking` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.

Start time tracking on a task. Supports description, billable status, and tags. Only one timer can be running at a time. For best results, omit extra parameters unless specifically needed.

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `task_id` | string | yes | Task ID (supports custom IDs like 'DEV-1234') |
| `description` | string | no | Description for the time entry. Keep short and simple, or omit for best compatibility. |
| `billable` | boolean | no | Whether this time is billable. Default is workspace setting. |
| `tags` | array | no | Array of tag names to assign to the time entry. |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

### How It Works

Only one timer can run at a time. `cupt time start <id>` does the same job for daily use.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `clickup_official` | MCP | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | No dedicated scenario. Confirm the call with `tool_info()` before first use |

### Related

- [clickup_stop_time_tracking](#clickup_stop_time_tracking): clickup_stop_time_tracking
- [clickup_get_current_time_entry](#clickup_get_current_time_entry): clickup_get_current_time_entry

## clickup_stop_time_tracking

Stop the running timer and return the finished entry.

> **Live name (2026-10-08).** Call it as `clickup_official.clickup_official_clickup_stop_time_tracking` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.

Stop the currently running time tracker. Supports description and tags. Returns the completed time entry details.

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `description` | string | no | Description to update or add to the time entry. |
| `tags` | array | no | Array of tag names to assign to the time entry. |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

### How It Works

`cupt time stop` does the same job for daily use.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `clickup_official` | MCP | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | No dedicated scenario. Confirm the call with `tool_info()` before first use |

### Related

- [clickup_start_time_tracking](#clickup_start_time_tracking): clickup_start_time_tracking

## clickup_add_time_entry

Log a manual time entry on a task.

> **Live name (2026-10-08).** Call it as `clickup_official.clickup_official_clickup_add_time_entry` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.

Add a manual time entry to a task. You can provide either (start + duration) OR (start + end). The tool will calculate missing values. Requires task_id, start time, and either duration or end time. Supports description, billable flag, and tags.

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `task_id` | string | yes | Task ID (supports custom IDs like 'DEV-1234') |
| `start` | string | yes | Start time in YYYY-MM-DD HH:MM format (e.g., '2025-01-15 09:30'). Time is required for time tracking entries. |
| `duration` | string | no | Duration of the time entry. Format as 'Xh Ym' (e.g., '1h 30m') or just minutes (e.g., '90m'). Either duration or end_time is required. |
| `end_time` | string | no | End time in YYYY-MM-DD HH:MM format (e.g., '2025-01-15 11:00'). Time is required for time tracking entries. |
| `description` | string | no | Description for the time entry. Keep short and simple, or omit for best compatibility. |
| `billable` | boolean | no | Whether this time is billable. Default is workspace setting. |
| `tags` | array | no | Array of tag names to assign to the time entry. |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

### How It Works

Pass `task_id`, `start` and either `duration` or `end_time`. `cupt time add <id> <dur>` covers the common case.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `clickup_official` | MCP | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | No dedicated scenario. Confirm the call with `tool_info()` before first use |

### Related

- [clickup_get_time_entries](#clickup_get_time_entries): clickup_get_time_entries

## clickup_get_current_time_entry

Read the running time entry, if there is one.

> **Live name (2026-10-08).** Call it as `clickup_official.clickup_official_clickup_get_current_time_entry` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.

Get the currently running time entry, if any. No parameters needed.

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

### How It Works

`cupt time status` covers the same check.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `clickup_official` | MCP | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | No dedicated scenario. Confirm the call with `tool_info()` before first use |

### Related

- [clickup_stop_time_tracking](#clickup_stop_time_tracking): clickup_stop_time_tracking

## clickup_get_time_entries

List time entries, filtered by task, dates, assignee or billable flag.

> **Live name (2026-10-08).** Call it as `clickup_official.clickup_official_clickup_get_time_entries` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.

Get time entries with optional filtering by task, date range, assignee, and billable status. Pass task_id to scope to a single task, or omit for workspace-wide results. IMPORTANT: without assignee, only the authenticated user's entries are returned, pass 'any' to get all users' entries, or specific user IDs (comma-separated) for targeted queries.

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `task_id` | string | no | Task ID to scope entries to (supports custom IDs like 'DEV-1234'). Omit to query workspace-wide. |
| `start_date` | string | no | Start date in YYYY-MM-DD format or date-time in YYYY-MM-DD HH:MM format |
| `end_date` | string | no | End date in YYYY-MM-DD format or date-time in YYYY-MM-DD HH:MM format |
| `assignee` | array | no | Filter by assignee user IDs. Pass numeric user IDs (e.g. ['123', '456']) or include 'any' to get ALL users' entries. IMPORTANT: when omitted, the API returns only the authenticated user's entries. Use get_workspace_members to look up user IDs. |
| `is_billable` | boolean | no | Filter by billable status. Set to true for only billable entries, false for non-billable. Omit to get all entries. |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

### How It Works

Without `assignee`, only the signed-in user's entries come back.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `clickup_official` | MCP | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | No dedicated scenario. Confirm the call with `tool_info()` before first use |

### Related

- [clickup_add_time_entry](#clickup_add_time_entry): clickup_add_time_entry
