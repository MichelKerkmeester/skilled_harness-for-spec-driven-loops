---
title: "mcp-click-up: OFFICIAL CLICKUP MCP: Medium priority (27 tools), MCP tasks and time"
description: "Feature catalog for the official ClickUp MCP: medium priority (27 tools) category of the mcp-click-up skill."
version: 1.1.3.0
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

# mcp-click-up: OFFICIAL CLICKUP MCP: Medium priority (27 tools), MCP tasks and time

[All features](feature-catalog.md) · [clickup_create_space_tag](#clickup_create_space_tag) · [clickup_add_tag_to_task](#clickup_add_tag_to_task) · [clickup_remove_tag_from_task](#clickup_remove_tag_from_task) · [clickup_update_comment](#clickup_update_comment) · [clickup_delete_comment](#clickup_delete_comment) · [clickup_get_threaded_comments](#clickup_get_threaded_comments) · [clickup_merge_tasks](#clickup_merge_tasks) · [clickup_add_task_to_list](#clickup_add_task_to_list) · [clickup_remove_task_from_list](#clickup_remove_task_from_list) · [clickup_add_task_dependency](#clickup_add_task_dependency) · [clickup_remove_task_dependency](#clickup_remove_task_dependency) · [clickup_add_task_link](#clickup_add_task_link) · [clickup_remove_task_link](#clickup_remove_task_link) · [clickup_start_time_tracking](#clickup_start_time_tracking) · [clickup_stop_time_tracking](#clickup_stop_time_tracking) · [clickup_add_time_entry](#clickup_add_time_entry) · [clickup_get_current_time_entry](#clickup_get_current_time_entry) · [clickup_get_time_entries](#clickup_get_time_entries)

---

## clickup_create_space_tag

> **Live name (2026-11-06).** Call it as `clickup_official.clickup_official_clickup_create_space_tag` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 67 tools on that date.

Use this to create a tag in a space. Every task in the space shares its tags, so create the tag here before `clickup_add_tag_to_task` can put it on a task.

### How it works

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `space_id` | string | yes | ID of the space to create the tag in. Use clickup_get_workspace_hierarchy to find it, or clickup_get_task (space.id) when you only know a task in that space. |
| `name` | string | yes | Name of the tag. ClickUp stores tag names in lowercase, so matching against existing tags is case-insensitive and the returned tag carries the stored (lowercase) name. |
| `tag_bg` | string | no | Tag color as #RRGGBB (e.g. "#FF5733"). A tag shows one color, so this is also used for tag_fg when tag_fg is omitted. Omit both colors to let ClickUp pick the default. |
| `tag_fg` | string | no | Text color as #RRGGBB. Normally the same as tag_bg. Used for tag_bg too when tag_bg is omitted. |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

- A tag with the same name already in the space is returned unchanged with `created: false`.
- A deleted tag with that name comes back with its old colors.
- Read `created` before telling the user a tag is new.

### Source

| File | Type | Role |
|---|---|---|
| `clickup_official` | Code | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

No test. Confirm the call with `tool_info()` before first use.

### Related

- [clickup_add_tag_to_task](#clickup_add_tag_to_task)

---

## clickup_add_tag_to_task

> **Live name (2026-10-08).** Call it as `clickup_official.clickup_official_clickup_add_tag_to_task` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.

Use this to put an existing tag on a task.

### How it works

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `task_id` | string | yes | ID of task. Works with both regular task IDs and custom IDs (like 'DEV-1234'). Use clickup_search to find task ID by name if needed. |
| `tag_name` | string | yes | Name of the tag to add to the task. The tag must already exist in the space. |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

- `cupt tag add <id> <name>` does the same job for daily use.

### Limits

- The tag must already exist in the space. The call fails otherwise, and the server cannot create tags.

### Source

| File | Type | Role |
|---|---|---|
| `clickup_official` | Code | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

No test. Confirm the call with `tool_info()` before first use.

### Related

- [clickup_remove_tag_from_task](#clickup_remove_tag_from_task)

---

## clickup_remove_tag_from_task

> **Live name (2026-10-08).** Call it as `clickup_official.clickup_official_clickup_remove_tag_from_task` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.

Use this to take a tag off a task. The tag itself stays defined in the space.

### How it works

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `task_id` | string | yes | ID of task. Works with both regular task IDs and custom IDs (like 'DEV-1234'). Use clickup_search to find task ID by name if needed. |
| `tag_name` | string | yes | Name of the tag to remove from the task. |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

- Only the task's association with the tag is removed.
- `cupt tag remove <id> <name>` does the same job for daily use.

### Source

| File | Type | Role |
|---|---|---|
| `clickup_official` | Code | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

No test. Confirm the call with `tool_info()` before first use.

### Related

- [clickup_add_tag_to_task](#clickup_add_tag_to_task)

---

## clickup_update_comment

> **Live name (2026-10-08).** Call it as `clickup_official.clickup_official_clickup_update_comment` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.

Use this to edit an existing comment in place. It replaces the comment text and supports Markdown. It can also mark the comment resolved or reassign it.

### How it works

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `comment_id` | string | yes | ID of the comment to update. Use clickup_get_task_comments or clickup_get_threaded_comments to find the comment ID. |
| `comment_text` | string | no | New comment content that replaces the existing text. Supports Markdown formatting. To @mention a user, write [@Name](#user_mention#user_id) inline, user_id MUST be a numeric ClickUp user id from clickup_resolve_assignees. |
| `resolved` | boolean | no | Mark the comment as resolved (true) or unresolved (false). |
| `assignee` | number | no | User ID to assign the comment to. Use clickup_resolve_assignees to convert email, username, or "me" to user ID if needed. |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

- Find the `comment_id` with `clickup_get_task_comments` or `clickup_get_threaded_comments` first.

### Source

| File | Type | Role |
|---|---|---|
| `clickup_official` | Code | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

No test. Confirm the call with `tool_info()` before first use.

### Related

- [clickup_get_task_comments](features--mcp-high-priority.md#clickup_get_task_comments)
- [clickup_delete_comment](#clickup_delete_comment)

---

## clickup_delete_comment

> **Live name (2026-10-08).** Call it as `clickup_official.clickup_official_clickup_delete_comment` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.

Use this to delete a comment by its ID. Find the comment ID with `clickup_get_task_comments` or `clickup_get_threaded_comments`.

### How it works

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `comment_id` | string | yes | ID of the comment to delete. Use clickup_get_task_comments or clickup_get_threaded_comments to find the comment ID. |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

### Limits

- This cannot be undone. Confirm the `comment_id` with the user before the call.

### Source

| File | Type | Role |
|---|---|---|
| `clickup_official` | Code | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

No test. Confirm the call with `tool_info()` before first use.

### Related

- [clickup_get_task_comments](features--mcp-high-priority.md#clickup_get_task_comments)
- [clickup_update_comment](#clickup_update_comment)

---

## clickup_get_threaded_comments

> **Live name (2026-10-08).** Call it as `clickup_official.clickup_official_clickup_get_threaded_comments` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.

Use this to read the replies under one comment.

### How it works

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `comment_id` | string | yes | ID of the parent comment to get threaded replies for. |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

- Call `clickup_get_task_comments` first and follow up only on comments whose `reply_count` is above zero.

### Source

| File | Type | Role |
|---|---|---|
| `clickup_official` | Code | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

No test. Confirm the call with `tool_info()` before first use.

### Related

- [clickup_get_task_comments](features--mcp-high-priority.md#clickup_get_task_comments)

---

## clickup_merge_tasks

> **Live name (2026-10-08).** Call it as `clickup_official.clickup_official_clickup_merge_tasks` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.

Use this to merge one or more source tasks into a target task. The target survives and absorbs the content of the source tasks, which are consumed.

### How it works

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `task_id` | string | yes | ID of the target/destination task that will survive the merge. Source tasks will be merged into this task. Works with both regular task IDs and custom IDs (like 'DEV-1234'). |
| `source_task_ids` | array | yes | Array of task IDs to merge into the target task. These tasks will be consumed/deleted after merging. Works with both regular task IDs and custom IDs (like 'DEV-1234'). |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

- Destination field values take precedence on conflicts.
- Confirm both sides with the user before the call, because the source tasks are consumed.

### Source

| File | Type | Role |
|---|---|---|
| `clickup_official` | Code | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

No test. Confirm the call with `tool_info()` before first use.

### Related

- [clickup_get_task](features--mcp-high-priority.md#clickup_get_task)

---

## clickup_add_task_to_list

> **Live name (2026-10-08).** Call it as `clickup_official.clickup_official_clickup_add_task_to_list` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.

Use this to show a task in an additional list while it keeps its current home list.

### How it works

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `task_id` | string | yes | ID of the task to add. Works with regular and custom IDs (like 'DEV-1234'). Use clickup_search to find task ID by name if needed. |
| `list_id` | string | yes | ID of the additional list to add the task to. The task remains in its original list. Use clickup_get_list to find the list ID from a list name if needed. |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

- Use `clickup_move_task` to change the home list instead.

### Limits

- Requires the Tasks in Multiple Lists ClickApp to be enabled.

### Source

| File | Type | Role |
|---|---|---|
| `clickup_official` | Code | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

No test. Confirm the call with `tool_info()` before first use.

### Related

- [clickup_remove_task_from_list](#clickup_remove_task_from_list)
- [clickup_move_task](features--mcp-high-priority.md#clickup_move_task)

---

## clickup_remove_task_from_list

> **Live name (2026-10-08).** Call it as `clickup_official.clickup_official_clickup_remove_task_from_list` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.

Use this to remove a task from an additional list.

### How it works

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `task_id` | string | yes | ID of the task to remove from the additional list. Works with regular and custom IDs (like 'DEV-1234'). Note: a task cannot be removed from its home list. |
| `list_id` | string | yes | ID of the additional list to remove the task from. Use clickup_get_list to find the list ID from a list name if needed. |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

### Limits

- A task cannot be removed from its home list.
- Requires the Tasks in Multiple Lists ClickApp to be enabled.

### Source

| File | Type | Role |
|---|---|---|
| `clickup_official` | Code | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

No test. Confirm the call with `tool_info()` before first use.

### Related

- [clickup_add_task_to_list](#clickup_add_task_to_list)

---

## clickup_add_task_dependency

> **Live name (2026-10-08).** Call it as `clickup_official.clickup_official_clickup_add_task_dependency` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.

Use this to set a directional dependency where one task blocks the other.

### How it works

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `task_id` | string | yes | ID of the task to set the dependency on. Works with regular and custom IDs (like 'DEV-1234'). Use clickup_search to find task ID by name if needed. |
| `depends_on` | string | yes | ID of the task that task_id depends on or is blocking. Works with regular and custom IDs. |
| `type` | string (`waiting_on`, `blocking`) | yes | Type of dependency to add: 'waiting_on' or 'blocking'. |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

- Use `waiting_on` when `task_id` cannot start until `depends_on` is done, and `blocking` for the reverse.
- For a link with no ordering, use `clickup_add_task_link`.
- Read existing dependencies with `clickup_get_task` and `include: ["dependencies"]`.

### Source

| File | Type | Role |
|---|---|---|
| `clickup_official` | Code | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

No test. Confirm the call with `tool_info()` before first use.

### Related

- [clickup_remove_task_dependency](#clickup_remove_task_dependency)
- [clickup_add_task_link](#clickup_add_task_link)

---

## clickup_remove_task_dependency

> **Live name (2026-10-08).** Call it as `clickup_official.clickup_official_clickup_remove_task_dependency` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.

Use this to delete a dependency that one task has on another.

### How it works

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `task_id` | string | yes | ID of the task to remove the dependency from. Works with both regular task IDs and custom IDs (like 'DEV-1234'). Use clickup_search to find task ID by name if needed. |
| `depends_on` | string | yes | ID of the task that was in the dependency relationship. Works with both regular task IDs and custom IDs (like 'DEV-1234'). |
| `type` | string (`waiting_on`, `blocking`) | yes | Type of dependency to remove: 'waiting_on' or 'blocking'. |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

- Pass the same `task_id`, `depends_on` and `type` that created it.

### Source

| File | Type | Role |
|---|---|---|
| `clickup_official` | Code | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

No test. Confirm the call with `tool_info()` before first use.

### Related

- [clickup_add_task_dependency](#clickup_add_task_dependency)

---

## clickup_add_task_link

> **Live name (2026-10-08).** Call it as `clickup_official.clickup_official_clickup_add_task_link` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.

Use this to link two tasks together with no ordering or blocking.

### How it works

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `task_id` | string | yes | ID of the task to link from. Works with regular and custom IDs (like 'DEV-1234'). |
| `links_to` | string | yes | ID of the task to link to. Works with regular and custom IDs. |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

- The link is bidirectional.
- For a blocking relationship, use `clickup_add_task_dependency`.

### Source

| File | Type | Role |
|---|---|---|
| `clickup_official` | Code | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

No test. Confirm the call with `tool_info()` before first use.

### Related

- [clickup_remove_task_link](#clickup_remove_task_link)
- [clickup_add_task_dependency](#clickup_add_task_dependency)

---

## clickup_remove_task_link

> **Live name (2026-10-08).** Call it as `clickup_official.clickup_official_clickup_remove_task_link` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.

Use this to delete a link between two tasks.

### How it works

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `task_id` | string | yes | ID of the task to remove the link from. Works with both regular task IDs and custom IDs (like 'DEV-1234'). Use clickup_search to find task ID by name if needed. |
| `links_to` | string | yes | ID of the task that was linked to. Works with both regular task IDs and custom IDs (like 'DEV-1234'). |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

- Pass the same `task_id` and `links_to` that created it.

### Source

| File | Type | Role |
|---|---|---|
| `clickup_official` | Code | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

No test. Confirm the call with `tool_info()` before first use.

### Related

- [clickup_add_task_link](#clickup_add_task_link)

---

## clickup_start_time_tracking

> **Live name (2026-10-08).** Call it as `clickup_official.clickup_official_clickup_start_time_tracking` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.

Use this to begin time tracking on a task. It supports a description, billable status and tags.

### How it works

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `task_id` | string | yes | Task ID (supports custom IDs like 'DEV-1234') |
| `description` | string | no | Description for the time entry. Keep short and simple, or omit for best compatibility. |
| `billable` | boolean | no | Whether this time is billable. Default is workspace setting. |
| `tags` | array | no | Array of tag names to assign to the time entry. |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

- For best results, omit extra parameters unless specifically needed.
- `cupt time start <id>` does the same job for daily use.

### Limits

- Only one timer can be running at a time.

### Source

| File | Type | Role |
|---|---|---|
| `clickup_official` | Code | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

No test. Confirm the call with `tool_info()` before first use.

### Related

- [clickup_stop_time_tracking](#clickup_stop_time_tracking)
- [clickup_get_current_time_entry](#clickup_get_current_time_entry)

---

## clickup_stop_time_tracking

> **Live name (2026-10-08).** Call it as `clickup_official.clickup_official_clickup_stop_time_tracking` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.

Use this to stop the currently running timer. It supports a description and tags. It returns the completed time entry details.

### How it works

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `description` | string | no | Description to update or add to the time entry. |
| `tags` | array | no | Array of tag names to assign to the time entry. |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

- `cupt time stop` does the same job for daily use.

### Source

| File | Type | Role |
|---|---|---|
| `clickup_official` | Code | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

No test. Confirm the call with `tool_info()` before first use.

### Related

- [clickup_start_time_tracking](#clickup_start_time_tracking)

---

## clickup_add_time_entry

> **Live name (2026-10-08).** Call it as `clickup_official.clickup_official_clickup_add_time_entry` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.

Use this to add a manual time entry to a task. Give either start plus duration or start plus end time. The tool calculates the missing values. It supports a description, billable flag and tags.

### How it works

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

- Pass `task_id`, `start` and either `duration` or `end_time`.
- `cupt time add <id> <dur>` covers the common case.

### Source

| File | Type | Role |
|---|---|---|
| `clickup_official` | Code | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

No test. Confirm the call with `tool_info()` before first use.

### Related

- [clickup_get_time_entries](#clickup_get_time_entries)

---

## clickup_get_current_time_entry

> **Live name (2026-10-08).** Call it as `clickup_official.clickup_official_clickup_get_current_time_entry` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.

Use this to read the currently running time entry, if there is one. It needs no parameters.

### How it works

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

- `cupt time status` covers the same check.

### Source

| File | Type | Role |
|---|---|---|
| `clickup_official` | Code | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

No test. Confirm the call with `tool_info()` before first use.

### Related

- [clickup_stop_time_tracking](#clickup_stop_time_tracking)

---

## clickup_get_time_entries

> **Live name (2026-10-08).** Call it as `clickup_official.clickup_official_clickup_get_time_entries` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.

Use this to list time entries with optional filtering by task, date range, assignee and billable status.

### How it works

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `task_id` | string | no | Task ID to scope entries to (supports custom IDs like 'DEV-1234'). Omit to query workspace-wide. |
| `start_date` | string | no | Start date in YYYY-MM-DD format or date-time in YYYY-MM-DD HH:MM format |
| `end_date` | string | no | End date in YYYY-MM-DD format or date-time in YYYY-MM-DD HH:MM format |
| `assignee` | array | no | Filter by assignee user IDs. Pass numeric user IDs (e.g. ['123', '456']) or include 'any' to get ALL users' entries. IMPORTANT: when omitted, the API returns only the authenticated user's entries. Use get_workspace_members to look up user IDs. |
| `is_billable` | boolean | no | Filter by billable status. Set to true for only billable entries, false for non-billable. Omit to get all entries. |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

- Pass `task_id` to scope to a single task, or omit it for workspace-wide results.
- Pass 'any' as the assignee to get all users' entries, or specific user IDs (comma-separated) for targeted queries.

### Limits

- Without `assignee`, only the authenticated user's entries are returned.

### Source

| File | Type | Role |
|---|---|---|
| `clickup_official` | Code | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

No test. Confirm the call with `tool_info()` before first use.

### Related

- [clickup_add_time_entry](#clickup_add_time_entry)
