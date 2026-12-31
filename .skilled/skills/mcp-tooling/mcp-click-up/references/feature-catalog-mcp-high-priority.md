---
title: "mcp-click-up: OFFICIAL CLICKUP MCP: HIGH PRIORITY (10 TOOLS)"
description: "Feature catalog for the OFFICIAL CLICKUP MCP: HIGH PRIORITY (10 TOOLS) category of the mcp-click-up skill."
version: 1.1.1.0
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

# mcp-click-up: OFFICIAL CLICKUP MCP: HIGH PRIORITY (10 TOOLS)

Task create, read, update and delete, task search and filtering, comments, and the connection smoke test.

## clickup_create_task

Create one task in a list, with a markdown description, assignees, tags, dates and custom fields.

> **Live name (2026-10-08).** Call it as `clickup_official.clickup_official_clickup_create_task` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.

Create a task in a ClickUp list. Requires name and list_id, always ask the user which list. Supports assignees (user IDs, emails, usernames, or "me") and task_type by name.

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

### How It Works

`cupt add` creates a task but sends only the plain `description` field, which ClickUp shows as literal markdown, so a task whose description carries markdown goes through this tool. Ask the user which list the task belongs in. Put any markdown in `markdown_description`, because ClickUp renders it as rich text. `priority` is one of `urgent`, `high`, `normal` or `low`, and dates use `YYYY-MM-DD` or `YYYY-MM-DD HH:MM`. Pass `parent` to create a subtask, and `custom_fields` as `[{id, value}]` to set field values on create. Tags must already exist in the space. The server has no bulk-create tool, so create several tasks with one call each inside a single `call_tool_chain`.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `clickup_official` | MCP | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `../manual-testing-playbook/mcp-task-crud/create-task.md` | Manual playbook | Scenario that exercises this tool |

### Related

- [clickup_update_task](#clickup_update_task): clickup_update_task
- [clickup_get_list](feature-catalog-mcp-medium-priority-lists-and-folders.md#clickup_get_list): clickup_get_list

## clickup_get_task

Read one task by ID, including custom IDs such as `DEV-1234`.

Read one task by ID, including custom IDs such as `DEV-1234`.

> **Live name (2026-10-08).** Call it as `clickup_official.clickup_official_clickup_get_task` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.

Retrieve a ClickUp task by ID (supports custom IDs like 'DEV-1234'). Returns a compact summary by default, core fields are always included, large sections appear as counts only (e.g. custom_fields_count: 3). Use include to fetch full data for specific sections: include: ["custom_fields", "description"]. Set expand_statuses=true to list valid statuses for update_task. URL disambiguation: a bare /t/<id> or /t/<workspace>/<id> ClickUp URL is a task, but in chat thread URLs (/v/cn/<channel_id>/t/<id> or /chat/r/<channel_id>/t/<id>) the trailing id is a chat MESSAGE id, use clickup_get_chat_message_replies for those.

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `task_id` | string | yes | Task ID (supports custom IDs like 'DEV-1234') |
| `include` | array | no | Sections to return in full. Without this, large sections appear as counts (e.g. custom_fields_count: 3). Available: attachments (metadata only, id, title, extension, mimetype, size, date, source; use clickup_download_task_attachment to get a download URL), checklists (items + completion), custom_fields (field values), dependencies (blocking/waiting-on relationships), description (full text, summary truncates at 10k chars), linked_tasks (linked task IDs), subtasks (triggers subtask fetch from API), watchers (watching users). |
| `expand_statuses` | boolean | no | When true, returns the full set of statuses configured on the task's list (including any inherited from the parent folder or space) under `available_statuses`. Use to discover which status values can be assigned via update_task. Off by default to keep responses lean. |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

### How It Works

The default response is a compact summary, and large sections appear only as counts. Ask for sections in full with `include`, for example `["description", "custom_fields", "checklists", "dependencies"]`. This is the only way to read checklists, which no tool on the server can edit, and dependencies, which `clickup_add_task_dependency` and `clickup_remove_task_dependency` edit. Set `expand_statuses: true` to see which statuses `clickup_update_task` can set. For daily reads, `cupt show <id> --json` is quicker.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `clickup_official` | MCP | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `../manual-testing-playbook/mcp-task-crud/get-task.md` | Manual playbook | Scenario that exercises this tool |

### Related

- [clickup_update_task](#clickup_update_task): clickup_update_task
- [clickup_download_task_attachment](feature-catalog-mcp-low-priority-docs-and-files.md#clickup_download_task_attachment): clickup_download_task_attachment

## clickup_update_task

Change task fields: name, markdown description, status, priority, dates, assignees, type and custom fields.

> **Live name (2026-10-08).** Call it as `clickup_official.clickup_official_clickup_update_task` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.

Update task properties. Requires task_id and at least one field to change. Supports assignees (user IDs, emails, usernames, or "me"), custom fields as [{id, value}], and task_type by name (or 'none' to reset).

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

### How It Works

Pass `task_id` and at least one field. Use `markdown_description` for markdown, since the server has no plain or `markdown_content` alternative. Custom field values go in `custom_fields` as `[{id, value}]`, which replaces the old single-field setter. Discover field IDs with `clickup_get_custom_fields` and valid statuses with `clickup_get_task` plus `expand_statuses`. To mark a task done, prefer `cupt done`, which resolves the closed status per list and has a dry run.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `clickup_official` | MCP | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `../manual-testing-playbook/mcp-task-crud/update-task.md` | Manual playbook | Scenario that exercises this tool |

### Related

- [clickup_get_task](#clickup_get_task): clickup_get_task
- [clickup_get_custom_fields](feature-catalog-mcp-low-priority-docs-and-files.md#clickup_get_custom_fields): clickup_get_custom_fields

## clickup_delete_task

Delete a task permanently.

> **Live name (2026-10-08).** Call it as `clickup_official.clickup_official_clickup_delete_task` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.

Delete a task by task_id (supports custom IDs like 'DEV-1234'). Always confirm the task_id with the user before deleting.

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `task_id` | string | yes | Task ID to delete (supports custom IDs like 'DEV-1234') |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

### How It Works

This cannot be undone from the MCP. Confirm the task ID with the user before the call, and use it only on throwaway or confirmed duplicate tasks.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `clickup_official` | MCP | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `../manual-testing-playbook/mcp-task-crud/delete-task.md` | Manual playbook | Scenario that exercises this tool |

### Related

- [clickup_get_task](#clickup_get_task): clickup_get_task

## clickup_filter_tasks

List tasks that match field filters: tags, lists, folders, spaces, statuses, assignees, dates and custom fields.

> **Live name (2026-10-08).** Call it as `clickup_official.clickup_official_clickup_filter_tasks` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.

Retrieve tasks with combined filters (tags, lists, folders, spaces, statuses, assignees, due date range, completion date range, custom field values). Multiple values within a filter use OR logic; across filters, AND logic applies (custom_fields entries also AND together). Best for filtering tasks by structured field values. For text/keyword search across all workspace content, use search instead. Custom field filters need field IDs, discover them with clickup_get_custom_fields. Results are paginated at 100 tasks per page: the response includes has_more and next_page, and when has_more is true you MUST call again with page set to next_page (repeating until has_more is false) to retrieve every matching task, a single call is not guaranteed to be complete. Assignees must be numeric user IDs, use clickup_resolve_assignees to convert names/emails/"me". Date filters use YYYY-MM-DD. For a single task by ID, use clickup_get_task.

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

### How It Works

Values inside one filter combine with OR, and different filters combine with AND. Assignees must be numeric user IDs, so convert names, emails or `me` with `clickup_resolve_assignees` first. Each page returns up to 100 tasks. Keep requesting `page` while the response says `has_more`. For a personal daily queue, `cupt list --json` is simpler. For keyword search across tasks, docs and chats, use `clickup_search`.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `clickup_official` | MCP | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `../manual-testing-playbook/mcp-task-crud/filter-tasks.md` | Manual playbook | Scenario that exercises this tool |

### Related

- [clickup_search](#clickup_search): clickup_search
- [clickup_resolve_assignees](feature-catalog-mcp-low-priority-chat-and-people.md#clickup_resolve_assignees): clickup_resolve_assignees

## clickup_search

Keyword search across the workspace: tasks, docs, dashboards, attachments, whiteboards, chats and forms.

> **Live name (2026-10-08).** Call it as `clickup_official.clickup_official_clickup_search` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.

Search across all workspace content (tasks, docs, dashboards, attachments, whiteboards, chats, forms). Best for keyword/text matching across all content types. For filtering tasks by field values (status, priority, tags, dates), use filter_tasks instead. Supports filtering by assignees, creators, status, location, asset types, and date ranges. Date filters use YYYY-MM-DD or YYYY-MM-DD HH:MM format in your timezone. Results are paginated: the response includes next_cursor whenever more results exist. When next_cursor is present you MUST call search again with that value in the cursor field (repeating until next_cursor is absent) to retrieve every match, a single call is not guaranteed to be complete.

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `keywords` | string | no | Search query string. Use specific keywords to find items |
| `sort` | array | no | Sort criteria for results. Can specify multiple sort fields in priority order |
| `filters` | object | no | Filters to refine search results by various criteria |
| `count` | number | no | Maximum number of results to return per page (for pagination) |
| `cursor` | string | no | Pagination cursor from previous response. Use to fetch next page of results |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

### How It Works

Use this for text matching across content types. It is also the quickest way to find a doc or page ID by name. For filtering tasks by field values, use `clickup_filter_tasks` instead. Results page with `count` and `cursor`.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `clickup_official` | MCP | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `../manual-testing-playbook/mcp-task-crud/search.md` | Manual playbook | Scenario that exercises this tool |

### Related

- [clickup_filter_tasks](#clickup_filter_tasks): clickup_filter_tasks
- [clickup_list_document_pages](feature-catalog-mcp-low-priority-docs-and-files.md#clickup_list_document_pages): clickup_list_document_pages

## clickup_get_workspace_hierarchy

Read the workspace structure: spaces, folders and lists, with paging and depth control.

> **Live name (2026-10-08).** Call it as `clickup_official.clickup_official_clickup_get_workspace_hierarchy` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.

Get workspace hierarchy (spaces, folders, lists) with pagination and depth control. Use only when you need the workspace structure, most tools resolve names automatically.

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `cursor` | string | no | Pagination cursor from previous response. Use to fetch next page of spaces |
| `limit` | number | no | Maximum number of spaces to return per page (default: 10, max: 50) |
| `max_depth` | string (`0`, `1`, `2`) | no | Maximum depth of hierarchy to return: 0=spaces only, 1=spaces+folders, 2=spaces+folders+lists (default: 2) |
| `space_ids` | array | no | Filter to return only specific spaces by ID. |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

### How It Works

This is the connection smoke test for the MCP route, because it needs no IDs. Most tools resolve list and folder names on their own, so call this only when you need the structure. Limit the output with `max_depth` or `space_ids` on large workspaces.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `clickup_official` | MCP | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `../manual-testing-playbook/mcp-task-crud/get-workspace-hierarchy.md` | Manual playbook | Scenario that exercises this tool |

### Related

- [clickup_get_list](feature-catalog-mcp-medium-priority-lists-and-folders.md#clickup_get_list): clickup_get_list
- [clickup_get_folder](feature-catalog-mcp-medium-priority-lists-and-folders.md#clickup_get_folder): clickup_get_folder

## clickup_create_comment

Post a comment or threaded reply on a task, list or view, with markdown support.

> **Live name (2026-10-08).** Call it as `clickup_official.clickup_official_clickup_create_comment` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.

Create a comment or threaded reply on a task, list, or view. Supports Markdown (headings, bold, code blocks, tables). Use entity_type + entity_id for the target entity. Provide reply_to_id for a threaded reply.

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `entity_type` | string (`task`, `list`, `view`) | no | Entity type to comment on. Use with entity_id. |
| `entity_id` | string | no | ID of the entity to comment on. |
| `comment_text` | string | yes | Comment content. Supports Markdown formatting. To @mention a user, write a markdown link [@Name](#user_mention#user_id) inline, e.g. 'Hey [@Jane](#user_mention#81344), please review', user_id MUST be a numeric ClickUp user id from clickup_resolve_assignees (the display name is resolved server-side). |
| `reply_to_id` | string | no | ID of a parent comment to reply to. When provided, the comment is posted as a threaded reply instead of a top-level comment. |
| `notify_all` | boolean | no | Whether to notify all assignees. Default is false. |
| `assignee` | number | no | User ID to assign the comment to. Use clickup_resolve_assignees to convert email, username, or "me" to user ID if needed. |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

### How It Works

Set `entity_type` (`task`, `list` or `view`) and `entity_id`. Pass `reply_to_id` for a threaded reply. For a plain note on a task, `cupt note <id> "text"` is shorter.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `clickup_official` | MCP | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `../manual-testing-playbook/mcp-task-crud/task-comments.md` | Manual playbook | Scenario that exercises this tool |

### Related

- [clickup_get_task_comments](#clickup_get_task_comments): clickup_get_task_comments
- [clickup_update_comment](feature-catalog-mcp-medium-priority-tasks-and-time.md#clickup_update_comment): clickup_update_comment

## clickup_get_task_comments

List a task's comments, with a reply count per comment.

> **Live name (2026-10-08).** Call it as `clickup_official.clickup_official_clickup_get_task_comments` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.

Get task comments with reply_count per comment. Use clickup_get_threaded_comments for replies when reply_count > 0. Supports pagination via start/start_id.

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `task_id` | string | yes | Task ID (supports custom IDs like 'DEV-1234') |
| `start` | number | no | Timestamp (in milliseconds) to start retrieving comments from. Used for pagination. |
| `start_id` | string | no | Comment ID to start from. Used together with start for pagination. |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

### How It Works

Fetch replies with `clickup_get_threaded_comments` when `reply_count` is above zero. Page with `start` and `start_id`. `cupt notes <id>` covers the same read for daily use.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `clickup_official` | MCP | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `../manual-testing-playbook/mcp-task-crud/task-comments.md` | Manual playbook | Scenario that exercises this tool |

### Related

- [clickup_get_threaded_comments](feature-catalog-mcp-medium-priority-tasks-and-time.md#clickup_get_threaded_comments): clickup_get_threaded_comments
- [clickup_create_comment](#clickup_create_comment): clickup_create_comment

## clickup_move_task

Move a task to a different home list.

> **Live name (2026-10-08).** Call it as `clickup_official.clickup_official_clickup_move_task` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.

Move a task to a new home list. Requires task_id and list_id (supports custom IDs). Use clickup_get_list to resolve list names.

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `task_id` | string | yes | ID of the task to move. Works with regular and custom IDs (like 'DEV-1234'). Use clickup_search to find task ID by name if needed. |
| `list_id` | string | yes | ID of the destination list to move the task into. Use clickup_get_list to find the list ID from a list name if needed. |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

### How It Works

Pass `task_id` and the destination `list_id`. Resolve a list name with `clickup_get_list`. To keep the home list and also show the task elsewhere, use `clickup_add_task_to_list`.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `clickup_official` | MCP | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | No dedicated scenario. Confirm the call with `tool_info()` before first use |

### Related

- [clickup_add_task_to_list](feature-catalog-mcp-medium-priority-tasks-and-time.md#clickup_add_task_to_list): clickup_add_task_to_list
- [clickup_get_list](feature-catalog-mcp-medium-priority-lists-and-folders.md#clickup_get_list): clickup_get_list
