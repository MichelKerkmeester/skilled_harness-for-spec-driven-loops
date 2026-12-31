---
title: "mcp-click-up: OFFICIAL CLICKUP MCP: MEDIUM PRIORITY (27 TOOLS)"
description: "Feature catalog for the OFFICIAL CLICKUP MCP: MEDIUM PRIORITY (27 TOOLS) category of the mcp-click-up skill."
version: 1.1.0.0
importance_tier: "normal"
contextType: "implementation"
trigger_phrases:
  - "clickup_create_document"
  - "create document"
  - "new clickup doc"
  - "create wiki"
  - "clickup_create_list"
  - "create list"
  - "new list in space"
  - "clickup_create_list_in_folder"
  - "create list in folder"
  - "clickup_get_list"
  - "get list"
  - "list statuses"
  - "find list id"
  - "clickup_get_list_location"
  - "list location"
  - "list breadcrumbs"
  - "clickup_update_list"
  - "rename list"
  - "update list"
  - "clickup_create_folder"
  - "create folder"
  - "clickup_get_folder"
  - "get folder"
  - "find folder id"
  - "clickup_update_folder"
  - "rename folder"
  - "update folder"
---

# mcp-click-up: OFFICIAL CLICKUP MCP: MEDIUM PRIORITY (27 TOOLS)

Documents, tags, comment upkeep, task relations, lists and folders, and time tracking.

## clickup_create_document

Create a ClickUp document in a space, folder, list, everything view or workspace.

> **Live name (2026-10-08).** Call it as `clickup_official.clickup_official_clickup_create_document` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.

Create a document in a ClickUp space, folder, or list. Requires name, parent info, visibility and create_page flag.

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `name` | string | yes | Name and Title of the document |
| `parent` | object | yes | Parent container information |
| `visibility` | string (`PUBLIC`, `PRIVATE`, `PERSONAL`, `HIDDEN`) | yes | Document visibility setting |
| `create_page` | boolean | yes | Whether to create an initial blank page |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

### How It Works

All four of `name`, `parent`, `visibility` and `create_page` are required. `parent` is `{id, type}`, and `type` is a string: `"4"` space, `"5"` folder, `"6"` list, `"7"` everything, `"12"` workspace. `visibility` is `PUBLIC`, `PRIVATE`, `PERSONAL` or `HIDDEN`. This tool takes no content. Add text afterwards with `clickup_create_document_page` or `clickup_update_document_page`.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `clickup_official` | MCP | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `../manual-testing-playbook/mcp-documents/create-document.md` | Manual playbook | Scenario that exercises this tool |

### Related

- [clickup_create_document_page](feature-catalog-mcp-low-priority-docs-and-files.md#clickup_create_document_page): clickup_create_document_page
- [clickup_list_document_pages](feature-catalog-mcp-low-priority-docs-and-files.md#clickup_list_document_pages): clickup_list_document_pages

## clickup_create_list

Create a list directly in a space.

> **Live name (2026-10-08).** Call it as `clickup_official.clickup_official_clickup_create_list` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.

Create a list in a ClickUp space. Requires name and space_name or space_id. For lists in folders, use clickup_create_list_in_folder.

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `name` | string | yes | Name of the list. |
| `space_id` | string | no | ID of the space to create the list in. Provide this instead of space_name if you already have the ID. |
| `space_name` | string | no | Name of the space to create the list in. Alternative to space_id; one of them must be provided. |
| `content` | string | no | Description or content of the list. |
| `due_date` | string | no | Due date in YYYY-MM-DD format or date-time in YYYY-MM-DD HH:MM format |
| `priority` | string (`urgent`, `high`, `normal`, `low`) | no | Priority value: 'urgent', 'high', 'normal', or 'low'. |
| `assignee` | number | no | User ID to assign the list to. Use clickup_resolve_assignees to convert email, username, or "me" to user ID if needed. |
| `status` | string | no | Status of the list. |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

### How It Works

Pass `name` and `space_id` or `space_name`. For a list inside a folder, use `clickup_create_list_in_folder`. The server has no space tools, so the space must already exist.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `clickup_official` | MCP | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `../manual-testing-playbook/mcp-structure/create-list.md` | Manual playbook | Scenario that exercises this tool |

### Related

- [clickup_create_list_in_folder](#clickup_create_list_in_folder): clickup_create_list_in_folder
- [clickup_update_list](#clickup_update_list): clickup_update_list

## clickup_create_list_in_folder

Create a list inside a folder.

> **Live name (2026-10-08).** Call it as `clickup_official.clickup_official_clickup_create_list_in_folder` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.

Create a list in a ClickUp folder. Requires folder_id and list name. Supports content and status. If you need to get a folder ID from a folder name, use clickup_get_folder first.

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `name` | string | yes | Name of the list. |
| `folder_id` | string | yes | ID of the folder to create the list in. |
| `content` | string | no | Description or content of the list. |
| `status` | string | no | Status of the list (uses folder default if not specified). |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

### How It Works

Pass `name` and `folder_id`. Resolve a folder name with `clickup_get_folder`.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `clickup_official` | MCP | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | No dedicated scenario. Confirm the call with `tool_info()` before first use |

### Related

- [clickup_create_list](#clickup_create_list): clickup_create_list
- [clickup_get_folder](#clickup_get_folder): clickup_get_folder

## clickup_get_list

Read a list by ID or name, including its configured statuses.

> **Live name (2026-10-08).** Call it as `clickup_official.clickup_official_clickup_get_list` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.

Get list details by list_id or list_name. Returns id, name, content, space info, and configured statuses. Use to resolve list names to IDs.

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `list_id` | string | no | ID of the list to retrieve. |
| `list_name` | string | no | Name of the list to retrieve. The tool will search for a list with this name. |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

### How It Works

Use it to turn a list name into an ID before `clickup_create_task` or `clickup_move_task`.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `clickup_official` | MCP | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | No dedicated scenario. Confirm the call with `tool_info()` before first use |

### Related

- [clickup_update_list](#clickup_update_list): clickup_update_list
- [clickup_create_task](feature-catalog-mcp-high-priority.md#clickup_create_task): clickup_create_task

## clickup_get_list_location

Name and link the space and folders that contain a list.

> **Live name (2026-11-06).** Call it as `clickup_official.clickup_official_clickup_get_list_location` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 67 tools on that date.

Get the space, the folders from the space down, and the list itself, each with its ClickUp URL, as the breadcrumb a task card shows.

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `list_id` | string | yes | ID of the list. |
| `space_id` | string | no | ID of the space that contains the list, when known. |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

### How It Works

It returns `crumbs`, a list of `{ name, url }` from the space down to the list. It does not find a list. Use `clickup_get_list` or `clickup_get_workspace_hierarchy` for that.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `clickup_official` | MCP | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | No dedicated scenario. Confirm the call with `tool_info()` before first use |

### Related

- [clickup_get_list](#clickup_get_list): clickup_get_list

## clickup_update_list

Change a list's name, content or status.

> **Live name (2026-10-08).** Call it as `clickup_official.clickup_official_clickup_update_list` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.

Update a ClickUp list. Requires list_id + at least one update field (name/content/status). Only specified fields updated. If you need to get a list ID from a list name, use clickup_get_list first.

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `list_id` | string | yes | ID of the list to update. |
| `name` | string | no | New name for the list. |
| `content` | string | no | New description or content for the list. |
| `status` | string | no | New status for the list. |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

### How It Works

Only the fields you pass change. The server has no delete-list tool.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `clickup_official` | MCP | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | No dedicated scenario. Confirm the call with `tool_info()` before first use |

### Related

- [clickup_get_list](#clickup_get_list): clickup_get_list

## clickup_create_folder

Create a folder in a space, optionally with its own statuses.

> **Live name (2026-10-08).** Call it as `clickup_official.clickup_official_clickup_create_folder` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.

Create folder in ClickUp space. Use space_id (preferred) or space_name + folder name. Supports override_statuses for folder-specific statuses. Use clickup_create_list_in_folder to add lists after creation.

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `name` | string | yes | Name of the folder. |
| `space_id` | string | no | ID of the space to create the folder in (preferred). Provide this instead of space_name if you already have it. |
| `space_name` | string | no | Name of the space to create the folder in. Use this when you do not have the space_id. |
| `override_statuses` | boolean | no | Whether to override space statuses with folder-specific statuses. |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

### How It Works

Then add lists with `clickup_create_list_in_folder`. The server has no delete-folder tool.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `clickup_official` | MCP | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | No dedicated scenario. Confirm the call with `tool_info()` before first use |

### Related

- [clickup_create_list_in_folder](#clickup_create_list_in_folder): clickup_create_list_in_folder
- [clickup_get_folder](#clickup_get_folder): clickup_get_folder

## clickup_get_folder

Read a folder by ID or name.

> **Live name (2026-10-08).** Call it as `clickup_official.clickup_official_clickup_get_folder` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.

Get folder details by folder_id or folder_name (+ space info). Use to resolve folder names to IDs.

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `folder_id` | string | no | ID of the folder to retrieve. |
| `folder_name` | string | no | Name of the folder to retrieve. When using this, you must also provide space_id or space_name. |
| `space_id` | string | no | ID of the space containing the folder (required with folder_name). |
| `space_name` | string | no | Name of the space containing the folder (required with folder_name). |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

### How It Works

Use it to turn a folder name into an ID.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `clickup_official` | MCP | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | No dedicated scenario. Confirm the call with `tool_info()` before first use |

### Related

- [clickup_update_folder](#clickup_update_folder): clickup_update_folder

## clickup_update_folder

Rename a folder or change its statuses.

> **Live name (2026-10-08).** Call it as `clickup_official.clickup_official_clickup_update_folder` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.

Update a ClickUp folder. Requires folder_id + at least one update field (name/override_statuses). Only specified fields updated. Changes apply to all lists in folder. If you need to get a folder ID from a folder name, use clickup_get_folder first.

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `folder_id` | string | yes | ID of the folder to update. |
| `name` | string | no | New name for the folder. |
| `override_statuses` | boolean | no | Whether to override space statuses with folder-specific statuses. |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

### How It Works

Status changes apply to every list in the folder.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `clickup_official` | MCP | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | No dedicated scenario. Confirm the call with `tool_info()` before first use |

### Related

- [clickup_get_folder](#clickup_get_folder): clickup_get_folder
