---
title: "mcp-click-up: OFFICIAL CLICKUP MCP: High priority (10 tools)"
description: "Feature catalog for the official ClickUp MCP: high priority (10 tools) category of the mcp-click-up skill."
version: 1.1.5.0
importance_tier: "normal"
contextType: "implementation"
trigger_phrases:
  - "clickup_create_task"
  - "create task"
  - "new clickup task"
  - "add task to list"
  - "create subtask"
  - "clickup_get_task"
  - "get task"
  - "task details mcp"
  - "read task"
  - "clickup_update_task"
  - "update task"
  - "change task status mcp"
  - "set custom field"
  - "reassign task"
  - "clickup_delete_task"
  - "delete task"
  - "remove task mcp"
  - "clickup_filter_tasks"
  - "filter tasks"
  - "tasks in list"
  - "tasks by status"
  - "tasks due between"
  - "clickup_search"
  - "search clickup"
  - "find doc"
  - "keyword search workspace"
  - "clickup_get_workspace_hierarchy"
  - "workspace hierarchy"
  - "list spaces"
  - "find list id"
  - "mcp smoke test"
  - "clickup_create_comment"
  - "comment on task mcp"
  - "reply to comment"
  - "comment on list"
  - "clickup_get_task_comments"
  - "read task comments"
  - "list comments mcp"
  - "clickup_move_task"
  - "move task"
  - "change task list"
---

# mcp-click-up: OFFICIAL CLICKUP MCP: High priority (10 tools)

[All features](feature-catalog.md) · [clickup_create_task](#clickup_create_task) · [clickup_get_task](#clickup_get_task) · [clickup_update_task](#clickup_update_task) · [clickup_delete_task](#clickup_delete_task) · [clickup_filter_tasks](#clickup_filter_tasks) · [clickup_search](#clickup_search) · [clickup_get_workspace_hierarchy](#clickup_get_workspace_hierarchy) · [clickup_create_comment](#clickup_create_comment) · [clickup_get_task_comments](#clickup_get_task_comments) · [clickup_move_task](#clickup_move_task)

---

## clickup_create_task

> **Live name (2026-10-08).** Call it as `clickup_official.clickup_official_clickup_create_task` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.

Add a task to a ClickUp list. Ask the user which list it belongs in, and use this tool when the description carries markdown.

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `name` | string | yes | Task name. Ask the user what they want to name the task. |
| `list_id` | string | yes | List ID. Use clickup_get_list to resolve names. |
| `markdown_description` | string | no | Task description in markdown format. |
| `status` | string | no | Override default status. Omit to use list defaults. |
| `priority` | string (`urgent`, `high`, `normal`, `low`) | no | - |
| `due_date` | string | no | Due date in YYYY-MM-DD or YYYY-MM-DD HH:MM format |
| `start_date` | string | no | Start date in YYYY-MM-DD or YYYY-MM-DD HH:MM format |
| `parent` | string | no | Parent task ID to create as subtask. |
| `tags` | array | no | Tag names (must already exist in the space). |
| `custom_fields` | array | no | Array of custom field values to set on the task. Each object must have an 'id' and 'value' property. |
| `check_required_custom_fields` | boolean | no | Flag to check if all required custom fields are set before saving the task. |
| `assignees` | array | no | Array of assignee user IDs. Use clickup_resolve_assignees to convert emails, usernames, or "me" to user IDs if needed. |
| `time_estimate` | string | no | Time estimate in minutes (e.g., '150' for 2h 30m). |
| `task_type` | string | no | Name of the task type (e.g., 'Bug', 'Feature', 'Milestone'). The type must exist in the workspace. If not specified, the default task type will be used. |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

### How it works

- `name` and `list_id` are required.
- `cupt add` creates a task but sends only the plain `description` field, which ClickUp shows as literal markdown. Put any markdown in `markdown_description`, because ClickUp renders it as rich text.
- `priority` is one of `urgent`, `high`, `normal` or `low`. Dates use `YYYY-MM-DD` or `YYYY-MM-DD HH:MM`.
- Pass `parent` to create a subtask. Pass `custom_fields` as `[{id, value}]` to set field values on create.
- Assignees take user IDs, emails, usernames or "me". Use `clickup_resolve_assignees` to convert them to user IDs.
- `task_type` takes a type name such as 'Bug', 'Feature' or 'Milestone'. The type must exist in the workspace. Omit it to use the default task type.

### Limits

- Tags must already exist in the space.
- The server has no bulk-create tool. Create several tasks with one call each inside a single `call_tool_chain`.

### Source

| File | Type | Role |
|---|---|---|
| `clickup_official` | Code | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |
| `manual-testing-playbook/mcp-task-crud/create-task.md` | Playbook | Creates a test task in a list and checks the returned task ID |

### Related

- [clickup_update_task](#clickup_update_task)
- [clickup_get_list](features--mcp-lists-and-folders.md#clickup_get_list)

---

## clickup_get_task

> **Live name (2026-10-08).** Call it as `clickup_official.clickup_official_clickup_get_task` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.

Fetch a task by its ID. Custom IDs like 'DEV-1234' work too.

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `task_id` | string | yes | Task ID (supports custom IDs like 'DEV-1234') |
| `include` | array | no | Sections to return in full. Without this, large sections appear as counts (e.g. custom_fields_count: 3). Available: attachments (metadata only, id, title, extension, mimetype, size, date, source. Use clickup_download_task_attachment to get a download URL), checklists (items + completion), custom_fields (field values), dependencies (blocking/waiting-on relationships), description (full text, summary truncates at 10k chars), linked_tasks (linked task IDs), subtasks (triggers subtask fetch from API), watchers (watching users). |
| `expand_statuses` | boolean | no | When true, returns the full set of statuses configured on the task's list (including any inherited from the parent folder or space) under `available_statuses`. Use to discover which status values can be assigned via update_task. Off by default to keep responses lean. |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

### How it works

- The default response is a compact summary. Core fields are always included, and large sections appear as counts only, for example `custom_fields_count: 3`.
- Ask for sections in full with `include`, for example `["description", "custom_fields", "checklists", "dependencies"]`.
- This is the only way to read dependencies, which `clickup_add_task_dependency` and `clickup_remove_task_dependency` edit.
- Set `expand_statuses: true` to see which statuses `clickup_update_task` can set.
- For daily reads, `cupt show <id> --json` is quicker.

### Limits

- No tool on the server can edit checklists. `include` is the only way to read them.
- A bare /t/<id> or /t/<workspace>/<id> ClickUp URL is a task. In chat thread URLs (/v/cn/<channel_id>/t/<id> or /chat/r/<channel_id>/t/<id>) the trailing ID is a chat message ID. Use `clickup_get_chat_message_replies` for those.

### Source

| File | Type | Role |
|---|---|---|
| `clickup_official` | Code | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |
| `manual-testing-playbook/mcp-task-crud/get-task.md` | Playbook | Reads back the task created in the create scenario, with its description |

### Related

- [clickup_update_task](#clickup_update_task)
- [clickup_download_task_attachment](features--mcp-docs-and-files.md#clickup_download_task_attachment)

---

## clickup_update_task

> **Live name (2026-10-08).** Call it as `clickup_official.clickup_official_clickup_update_task` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.

Change one or more fields on an existing task. Pass `task_id` and at least one field to change.

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `task_id` | string | yes | Task ID (supports custom IDs like 'DEV-1234') |
| `name` | string | no | - |
| `markdown_description` | string | no | Task description in markdown format. |
| `status` | string | no | New status (must be valid for the task's list). |
| `priority` | string (`urgent`, `high`, `normal`, `low`, `none`) | no | Set priority, or 'none' to clear. Omit to leave unchanged. |
| `due_date` | string | no | YYYY-MM-DD or YYYY-MM-DD HH:MM format. Pass 'none' to clear. Omit to leave unchanged. |
| `start_date` | string | no | YYYY-MM-DD or YYYY-MM-DD HH:MM format. Pass 'none' to clear. Omit to leave unchanged. |
| `time_estimate` | string | no | Time estimate in minutes (e.g., '150' for 2h 30m). |
| `custom_fields` | array | no | Array of custom field values to set on the task. Each object must have an 'id' and 'value' property. |
| `assignees` | array | no | Array of assignee user IDs. Use clickup_resolve_assignees to convert emails, usernames, or "me" to user IDs if needed. |
| `task_type` | string | no | To change the task type, pass the type name as a string (e.g., 'Bug', 'Feature', 'Milestone'). The type must exist in the workspace. To revert to the default 'Task' type, pass 'none'. Omit entirely to leave unchanged. |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

### How it works

- Custom field values go in `custom_fields` as `[{id, value}]`, which replaces the old single-field setter.
- Discover field IDs with `clickup_get_custom_fields` and valid statuses with `clickup_get_task` plus `expand_statuses`.
- To mark a task done, prefer `cupt done`, which resolves the closed status per list and has a dry run.

### Limits

- The server has no plain or `markdown_content` alternative for the description. Use `markdown_description` for markdown.

### Source

| File | Type | Role |
|---|---|---|
| `clickup_official` | Code | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |
| `manual-testing-playbook/mcp-task-crud/update-task.md` | Playbook | Changes the test task's status to a valid value |

### Related

- [clickup_get_task](#clickup_get_task)
- [clickup_get_custom_fields](features--mcp-docs-and-files.md#clickup_get_custom_fields)

---

## clickup_delete_task

> **Live name (2026-10-08).** Call it as `clickup_official.clickup_official_clickup_delete_task` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.

Remove a task from ClickUp. Always confirm the task ID with the user before the call.

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `task_id` | string | yes | Task ID to delete (supports custom IDs like 'DEV-1234') |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

### How it works

- Pass `task_id`. Custom IDs like 'DEV-1234' work too.
- Use it only on throwaway or confirmed duplicate tasks.

### Limits

- This cannot be undone from the MCP.

### Source

| File | Type | Role |
|---|---|---|
| `clickup_official` | Code | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |
| `manual-testing-playbook/mcp-task-crud/delete-task.md` | Playbook | Deletes the throwaway test task |

### Related

- [clickup_get_task](#clickup_get_task)

---

## clickup_filter_tasks

> **Live name (2026-10-08).** Call it as `clickup_official.clickup_official_clickup_filter_tasks` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.

List tasks that match field filters. Combine tags, lists, folders, spaces, statuses, assignees, due date ranges, completion date ranges and custom field values.

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `tags` | array | no | Filter by tag names. Multiple tags use OR logic (matches tasks with ANY of the specified tags). |
| `list_ids` | array | no | Filter by List IDs. Multiple IDs use OR logic (matches tasks in ANY of the specified lists). |
| `folder_ids` | array | no | Filter by Folder IDs. Multiple IDs use OR logic (matches tasks in ANY of the specified folders). |
| `space_ids` | array | no | Filter by Space IDs. Multiple IDs use OR logic (matches tasks in ANY of the specified spaces). |
| `statuses` | array | no | Filter by task status names. Multiple statuses use OR logic (matches tasks with ANY of the specified statuses). |
| `assignees` | array | no | Filter by assignee user IDs. Multiple IDs use OR logic. Use clickup_resolve_assignees to convert names/emails/"me" first. |
| `include_closed` | boolean | no | Include closed tasks in results |
| `due_date_from` | string | no | Filter tasks with due date on or after. Format: YYYY-MM-DD |
| `due_date_to` | string | no | Filter tasks with due date on or before. Format: YYYY-MM-DD |
| `date_closed_from` | string | no | Filter tasks completed on or after. Format: YYYY-MM-DD |
| `date_closed_to` | string | no | Filter tasks completed on or before. Format: YYYY-MM-DD |
| `order_by` | string (`id`, `created`, `updated`, `due_date`) | no | Sort results by field. Default direction is descending, newest first for created/updated. Set reverse: true for ascending (oldest first). |
| `reverse` | boolean | no | Sort ascending (oldest first) instead of the default descending (newest first). Leave unset/false to get the most recently created/updated tasks first. |
| `page` | number | no | 0-indexed page number. Each page returns up to 100 tasks. When a response has has_more=true, request the next page using its next_page value, and keep going until has_more=false to retrieve every matching task. |
| `subtasks` | boolean | no | Include subtasks in results (default: true) |
| `custom_fields` | array | no | Filter by custom field values. Entries combine with AND (and with all other filters). |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

### How it works

- Values inside one filter combine with OR. Different filters combine with AND, and `custom_fields` entries also AND together.
- Assignees must be numeric user IDs. Convert names, emails or `me` with `clickup_resolve_assignees` first.
- Custom field filters need field IDs. Discover them with `clickup_get_custom_fields`.
- Date filters use `YYYY-MM-DD`.
- Each page returns up to 100 tasks. When the response says `has_more` is true, call again with `page` set to `next_page`. Keep going until `has_more` is false to retrieve every matching task, because a single call is not guaranteed to be complete.
- For a personal daily queue, `cupt list --json` is simpler.
- For a single task by ID, use `clickup_get_task`.

### Limits

- This filters by structured field values, not text. For keyword search across tasks, docs, chats and all other workspace content, use `clickup_search`.

### Source

| File | Type | Role |
|---|---|---|
| `clickup_official` | Code | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |
| `manual-testing-playbook/mcp-task-crud/filter-tasks.md` | Playbook | Lists the tasks in a list, including the test task |

### Related

- [clickup_search](#clickup_search)
- [clickup_resolve_assignees](features--mcp-chat-and-people.md#clickup_resolve_assignees)

---

## clickup_search

> **Live name (2026-10-08).** Call it as `clickup_official.clickup_official_clickup_search` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.

Search all workspace content by keyword. This covers tasks, docs, dashboards, attachments, whiteboards, chats and forms. It is also the quickest way to find a doc or page ID by name.

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `keywords` | string | no | Search query string. Use specific keywords to find items |
| `sort` | array | no | Sort criteria for results. Can specify multiple sort fields in priority order |
| `filters` | object | no | Filters to refine search results by various criteria |
| `count` | number | no | Maximum number of results to return per page (for pagination) |
| `cursor` | string | no | Pagination cursor from previous response. Use to fetch next page of results |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

### How it works

- Use this for text matching across content types.
- It supports filtering by assignees, creators, status, location, asset types and date ranges.
- Date filters use `YYYY-MM-DD` or `YYYY-MM-DD HH:MM` in your timezone.
- Results are paginated. The response includes `next_cursor` whenever more results exist, and results page with `count` and `cursor`.
- When `next_cursor` is present, call search again with that value in the `cursor` field. Repeat until `next_cursor` is absent to retrieve every match, because a single call is not guaranteed to be complete.

### Limits

- For filtering tasks by field values such as status, priority, tags or dates, use `clickup_filter_tasks` instead.

### Source

| File | Type | Role |
|---|---|---|
| `clickup_official` | Code | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |
| `manual-testing-playbook/mcp-task-crud/search.md` | Playbook | Finds the test task by keyword |

### Related

- [clickup_filter_tasks](#clickup_filter_tasks)
- [clickup_list_document_pages](features--mcp-docs-and-files.md#clickup_list_document_pages)

---

## clickup_get_workspace_hierarchy

> **Live name (2026-10-08).** Call it as `clickup_official.clickup_official_clickup_get_workspace_hierarchy` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.

Show the workspace structure: spaces, folders and lists. This call is the connection smoke test for the MCP route, because it needs no IDs.

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `cursor` | string | no | Pagination cursor from previous response. Use to fetch next page of spaces |
| `limit` | number | no | Maximum number of spaces to return per page (default: 10, max: 50) |
| `max_depth` | string (`0`, `1`, `2`) | no | Maximum depth of hierarchy to return: 0=spaces only, 1=spaces+folders, 2=spaces+folders+lists (default: 2) |
| `space_ids` | array | no | Filter to return only specific spaces by ID. |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

### How it works

- Limit the output with `max_depth` or `space_ids` on large workspaces.

### Limits

- Most tools resolve list and folder names on their own, so call this only when you need the structure.

### Source

| File | Type | Role |
|---|---|---|
| `clickup_official` | Code | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |
| `manual-testing-playbook/mcp-task-crud/get-workspace-hierarchy.md` | Playbook | Answers a hierarchy call, which proves the MCP route and the OAuth sign-in work |

### Related

- [clickup_get_list](features--mcp-lists-and-folders.md#clickup_get_list)
- [clickup_get_folder](features--mcp-lists-and-folders.md#clickup_get_folder)

---

## clickup_create_comment

> **Live name (2026-10-08).** Call it as `clickup_official.clickup_official_clickup_create_comment` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.

Post a comment on a task, list or view, or reply to an existing comment. Comments support Markdown, including headings, bold, code blocks and tables.

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `entity_type` | string (`task`, `list`, `view`) | no | Entity type to comment on. Use with entity_id. |
| `entity_id` | string | no | ID of the entity to comment on. |
| `comment_text` | string | yes | Comment content. Supports Markdown formatting. To @mention a user, write a markdown link [@Name](#user_mention#user_id) inline, e.g. 'Hey [@Jane](#user_mention#81344), please review', user_id MUST be a numeric ClickUp user id from clickup_resolve_assignees (the display name is resolved server-side). |
| `reply_to_id` | string | no | ID of a parent comment to reply to. When provided, the comment is posted as a threaded reply instead of a top-level comment. |
| `notify_all` | boolean | no | Whether to notify all assignees. Default is false. |
| `assignee` | number | no | User ID to assign the comment to. Use clickup_resolve_assignees to convert email, username, or "me" to user ID if needed. |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

### How it works

- Set `entity_type` (`task`, `list` or `view`) and `entity_id` for the target entity.
- Pass `reply_to_id` for a threaded reply.
- For a plain note on a task, `cupt note <id> "text"` is shorter.

### Source

| File | Type | Role |
|---|---|---|
| `clickup_official` | Code | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |
| `manual-testing-playbook/mcp-task-crud/task-comments.md` | Playbook | Posts a comment on the test task and reads it back |

### Related

- [clickup_get_task_comments](#clickup_get_task_comments)
- [clickup_update_comment](features--mcp-tasks-and-time.md#clickup_update_comment)

---

## clickup_get_task_comments

> **Live name (2026-10-08).** Call it as `clickup_official.clickup_official_clickup_get_task_comments` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.

Read the comments on a task. Each comment carries a reply count, so you can see which comments have replies.

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `task_id` | string | yes | Task ID (supports custom IDs like 'DEV-1234') |
| `start` | number | no | Timestamp (in milliseconds) to start retrieving comments from. Used for pagination. |
| `start_id` | string | no | Comment ID to start from. Used together with start for pagination. |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

### How it works

- Fetch replies with `clickup_get_threaded_comments` when `reply_count` is above zero.
- Page with `start` and `start_id`.
- `cupt notes <id>` covers the same read for daily use.

### Source

| File | Type | Role |
|---|---|---|
| `clickup_official` | Code | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |
| `manual-testing-playbook/mcp-task-crud/task-comments.md` | Playbook | Lists the comments on the test task, including the posted comment |

### Related

- [clickup_get_threaded_comments](features--mcp-tasks-and-time.md#clickup_get_threaded_comments)
- [clickup_create_comment](#clickup_create_comment)

---

## clickup_move_task

> **Live name (2026-10-08).** Call it as `clickup_official.clickup_official_clickup_move_task` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.

Change which list a task lives in. Pass `task_id` and the destination `list_id`.

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `task_id` | string | yes | ID of the task to move. Works with regular and custom IDs (like 'DEV-1234'). Use clickup_search to find task ID by name if needed. |
| `list_id` | string | yes | ID of the destination list to move the task into. Use clickup_get_list to find the list ID from a list name if needed. |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

### How it works

- Resolve a list name with `clickup_get_list`, and find a task ID by name with `clickup_search`.
- To keep the home list and also show the task elsewhere, use `clickup_add_task_to_list`.
- Confirm the call with `tool_info()` before first use.

### Source

| File | Type | Role |
|---|---|---|
| `clickup_official` | Code | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

No test.

### Related

- [clickup_add_task_to_list](features--mcp-tasks-and-time.md#clickup_add_task_to_list)
- [clickup_get_list](features--mcp-lists-and-folders.md#clickup_get_list)
