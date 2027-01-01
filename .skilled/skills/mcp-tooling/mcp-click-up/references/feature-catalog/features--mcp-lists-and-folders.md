---
title: "mcp-click-up: OFFICIAL CLICKUP MCP: Medium priority (27 tools), MCP lists and folders"
description: "Feature catalog for the official ClickUp MCP: medium priority (27 tools) category of the mcp-click-up skill."
version: 1.1.4.0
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

# mcp-click-up: OFFICIAL CLICKUP MCP: Medium priority (27 tools), MCP lists and folders

[All features](feature-catalog.md) · [clickup_create_document](#clickup_create_document) · [clickup_create_list](#clickup_create_list) · [clickup_create_list_in_folder](#clickup_create_list_in_folder) · [clickup_get_list](#clickup_get_list) · [clickup_get_list_location](#clickup_get_list_location) · [clickup_update_list](#clickup_update_list) · [clickup_create_folder](#clickup_create_folder) · [clickup_get_folder](#clickup_get_folder) · [clickup_update_folder](#clickup_update_folder)

---

## clickup_create_document

Use this to create a document in a ClickUp space, folder or list. The call needs a name, a parent, a visibility and the create_page flag.

**Example:** `clickup_official.clickup_official_clickup_create_document({name: 'MCP Playbook Test Doc', parent: {id: 'LIST_ID', type: '6'}, visibility: 'PRIVATE', create_page: true})`

### How it works
- Live name (2026-10-08): call it as `clickup_official.clickup_official_clickup_create_document` in Code Mode.
- The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.
- All four of `name`, `parent`, `visibility` and `create_page` are required.
- `parent` is `{id, type}`. The `type` string is `"4"` for a space, `"5"` for a folder, `"6"` for a list, `"7"` for everything and `"12"` for a workspace.
- `visibility` is `PUBLIC`, `PRIVATE`, `PERSONAL` or `HIDDEN`.
- This tool takes no content. Add text afterwards with `clickup_create_document_page` or `clickup_update_document_page`.

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `name` | string | yes | Name and Title of the document |
| `parent` | object | yes | Parent container information |
| `visibility` | string (`PUBLIC`, `PRIVATE`, `PERSONAL`, `HIDDEN`) | yes | Document visibility setting |
| `create_page` | boolean | yes | Whether to create an initial blank page |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

### Source
| File | Type | Role |
|---|---|---|
| `clickup_official` | Code | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |
| `manual-testing-playbook/mcp-documents/create-document.md` | Playbook | Creates a test document in a list and checks the response carries a document ID |

### Related
- [clickup_create_document_page](features--mcp-docs-and-files.md#clickup_create_document_page): add a page to the document
- [clickup_list_document_pages](features--mcp-docs-and-files.md#clickup_list_document_pages): list the pages of a document

---

## clickup_create_list

Use this to add a list to a ClickUp space. It needs a name and the space, given as space_id or space_name. For a list inside a folder, use clickup_create_list_in_folder.

**Example:** `clickup_official.clickup_official_clickup_create_list({name: 'MCP Playbook Test List', space_id: 'SPACE_ID'})`

### How it works
- Live name (2026-10-08): call it as `clickup_official.clickup_official_clickup_create_list` in Code Mode.
- The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.
- Pass `name` and `space_id` or `space_name`.
- The server has no space tools, so the space must already exist.

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `name` | string | yes | Name of the list. |
| `space_id` | string | no | ID of the space to create the list in. Provide this instead of space_name if you already have the ID. |
| `space_name` | string | no | Name of the space to create the list in. Alternative to space_id. One of them must be provided. |
| `content` | string | no | Description or content of the list. |
| `due_date` | string | no | Due date in YYYY-MM-DD format or date-time in YYYY-MM-DD HH:MM format |
| `priority` | string (`urgent`, `high`, `normal`, `low`) | no | Priority value: 'urgent', 'high', 'normal', or 'low'. |
| `assignee` | number | no | User ID to assign the list to. Use clickup_resolve_assignees to convert email, username, or "me" to user ID if needed. |
| `status` | string | no | Status of the list. |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

### Source
| File | Type | Role |
|---|---|---|
| `clickup_official` | Code | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |
| `manual-testing-playbook/mcp-structure/create-list.md` | Playbook | Creates a test list in a space and checks it resolves by name |

### Related
- [clickup_create_list_in_folder](#clickup_create_list_in_folder): create a list inside a folder
- [clickup_update_list](#clickup_update_list): change the list after creation

---

## clickup_create_list_in_folder

Use this to add a list inside a ClickUp folder. It needs the folder ID and a list name. It also takes content and a status. To get a folder ID from a folder name, use clickup_get_folder first.

### How it works
- Live name (2026-10-08): call it as `clickup_official.clickup_official_clickup_create_list_in_folder` in Code Mode.
- The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.
- Pass `name` and `folder_id`. Resolve a folder name with `clickup_get_folder`.

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `name` | string | yes | Name of the list. |
| `folder_id` | string | yes | ID of the folder to create the list in. |
| `content` | string | no | Description or content of the list. |
| `status` | string | no | Status of the list (uses folder default if not specified). |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

### Source
| File | Type | Role |
|---|---|---|
| `clickup_official` | Code | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

No test. Confirm the call with `tool_info()` before first use.

### Related
- [clickup_create_list](#clickup_create_list): create a list directly in a space
- [clickup_get_folder](#clickup_get_folder): read a folder to get its ID

---

## clickup_get_list

Use this to read a list by its ID or name. It returns the id, name, content, space info and configured statuses. Use it to resolve a list name to an ID.

**Example:** `clickup_official.clickup_official_clickup_get_list({list_name: 'MCP Playbook Test List'})`

### How it works
- Live name (2026-10-08): call it as `clickup_official.clickup_official_clickup_get_list` in Code Mode.
- The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.
- Turn a list name into an ID before `clickup_create_task` or `clickup_move_task`.

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `list_id` | string | no | ID of the list to retrieve. |
| `list_name` | string | no | Name of the list to retrieve. The tool will search for a list with this name. |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

### Source
| File | Type | Role |
|---|---|---|
| `clickup_official` | Code | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

No test. Confirm the call with `tool_info()` before first use.

### Related
- [clickup_update_list](#clickup_update_list): change the list after reading it
- [clickup_create_task](features--mcp-high-priority.md#clickup_create_task): create a task in the list

---

## clickup_get_list_location

Use this to see where a list sits. It gives the space, the folders from the space down and the list itself, each with its ClickUp URL, as the breadcrumb a task card shows.

### How it works
- Live name (2026-11-06): call it as `clickup_official.clickup_official_clickup_get_list_location` in Code Mode.
- The parameter table comes from the server's own schema, captured when the hosted server registered 67 tools on that date.
- It returns `crumbs`, a list of `{ name, url }` from the space down to the list.

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `list_id` | string | yes | ID of the list. |
| `space_id` | string | no | ID of the space that contains the list, when known. |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

### Limits
- It does not find a list. Use `clickup_get_list` or `clickup_get_workspace_hierarchy` for that.

### Source
| File | Type | Role |
|---|---|---|
| `clickup_official` | Code | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

No test. Confirm the call with `tool_info()` before first use.

### Related
- [clickup_get_list](#clickup_get_list): find the list itself

---

## clickup_update_list

Use this to change a ClickUp list. It needs the list ID and at least one field to update, such as name, content or status. To get a list ID from a list name, use clickup_get_list first.

### How it works
- Live name (2026-10-08): call it as `clickup_official.clickup_official_clickup_update_list` in Code Mode.
- The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.
- Only the fields you pass change.

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `list_id` | string | yes | ID of the list to update. |
| `name` | string | no | New name for the list. |
| `content` | string | no | New description or content for the list. |
| `status` | string | no | New status for the list. |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

### Limits
- The server has no delete-list tool.

### Source
| File | Type | Role |
|---|---|---|
| `clickup_official` | Code | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

No test. Confirm the call with `tool_info()` before first use.

### Related
- [clickup_get_list](#clickup_get_list): read the list to get its ID

---

## clickup_create_folder

Use this to create a folder in a ClickUp space. Give the space as space_id (preferred) or space_name, plus the folder name. It supports override_statuses for folder-specific statuses.

### How it works
- Live name (2026-10-08): call it as `clickup_official.clickup_official_clickup_create_folder` in Code Mode.
- The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.
- Add lists after creation with `clickup_create_list_in_folder`.

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `name` | string | yes | Name of the folder. |
| `space_id` | string | no | ID of the space to create the folder in (preferred). Provide this instead of space_name if you already have it. |
| `space_name` | string | no | Name of the space to create the folder in. Use this when you do not have the space_id. |
| `override_statuses` | boolean | no | Whether to override space statuses with folder-specific statuses. |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

### Limits
- The server has no delete-folder tool.

### Source
| File | Type | Role |
|---|---|---|
| `clickup_official` | Code | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

No test. Confirm the call with `tool_info()` before first use.

### Related
- [clickup_create_list_in_folder](#clickup_create_list_in_folder): add lists to the folder
- [clickup_get_folder](#clickup_get_folder): read the folder after creation

---

## clickup_get_folder

Use this to get the details of a folder. Give its ID or its name, plus the space info.

### How it works
- Live name (2026-10-08): call it as `clickup_official.clickup_official_clickup_get_folder` in Code Mode.
- The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.
- Use it to turn a folder name into an ID.

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `folder_id` | string | no | ID of the folder to retrieve. |
| `folder_name` | string | no | Name of the folder to retrieve. When using this, you must also provide space_id or space_name. |
| `space_id` | string | no | ID of the space containing the folder (required with folder_name). |
| `space_name` | string | no | Name of the space containing the folder (required with folder_name). |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

### Source
| File | Type | Role |
|---|---|---|
| `clickup_official` | Code | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

No test. Confirm the call with `tool_info()` before first use.

### Related
- [clickup_update_folder](#clickup_update_folder): change the folder after reading it

---

## clickup_update_folder

Use this to change a ClickUp folder. It needs the folder ID and at least one field to update, such as name or override_statuses. To get a folder ID from a folder name, use clickup_get_folder first.

### How it works
- Live name (2026-10-08): call it as `clickup_official.clickup_official_clickup_update_folder` in Code Mode.
- The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.
- Only the fields you pass change.
- Changes apply to all lists in the folder. Status changes apply to every list in the folder.

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `folder_id` | string | yes | ID of the folder to update. |
| `name` | string | no | New name for the folder. |
| `override_statuses` | boolean | no | Whether to override space statuses with folder-specific statuses. |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

### Source
| File | Type | Role |
|---|---|---|
| `clickup_official` | Code | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

No test. Confirm the call with `tool_info()` before first use.

### Related
- [clickup_get_folder](#clickup_get_folder): read the folder to get its ID
