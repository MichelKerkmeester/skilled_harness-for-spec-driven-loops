---
title: "mcp-click-up: OFFICIAL CLICKUP MCP: LOW PRIORITY (30 TOOLS)"
description: "Feature catalog for the OFFICIAL CLICKUP MCP: LOW PRIORITY (30 TOOLS) category of the mcp-click-up skill."
version: 1.1.2.0
importance_tier: "normal"
contextType: "implementation"
trigger_phrases:
  - "clickup_list_document_pages"
  - "list doc pages"
  - "document structure"
  - "clickup_get_document_pages"
  - "read doc page"
  - "get document pages"
  - "clickup_create_document_page"
  - "create doc page"
  - "add page to document"
  - "clickup_update_document_page"
  - "update doc page"
  - "append to page"
  - "rename page"
  - "clickup_get_custom_fields"
  - "custom fields"
  - "field ids"
  - "clickup_list_document_page_attachments"
  - "doc page attachments"
  - "clickup_download_document_page_attachment"
  - "download doc attachment"
  - "clickup_attach_task_file"
  - "attach file to task"
  - "attach url"
  - "clickup_request_attachment_upload"
  - "upload local file"
  - "large attachment"
  - "clickup_download_task_attachment"
  - "download task attachment"
  - "clickup_create_task_comment"
  - "create task comment"
  - "clickup_get_task_time_in_status"
  - "time in status"
  - "clickup_get_bulk_tasks_time_in_status"
  - "bulk time in status"
  - "clickup_get_operators"
  - "clickup operators"
  - "unified api operators"
  - "clickup_execute_operator"
  - "execute operator"
  - "clickup_get_schema"
  - "operator schema"
---

# mcp-click-up: OFFICIAL CLICKUP MCP: LOW PRIORITY (30 TOOLS)

Document pages and their attachments, task attachments, chat, reminders, members, time in status, and the operator catalog.

## clickup_list_document_pages

List the page tree of a document, names only.

> **Live name (2026-10-08).** Call it as `clickup_official.clickup_official_clickup_list_document_pages` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.

List page names and structure of a document (no content). Use get_document_pages to fetch full page content by page ID.

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `document_id` | string | yes | ID of the document (e.g. 'ad-909705'). In ClickUp doc URLs the path is either /{workspace_id}/docs/{document_id} or /{workspace_id}/v/dc/{document_id}. The document_id is always the first ID after /docs/ or /v/dc/. |
| `max_page_depth` | number | no | Maximum depth of pages to retrieve (-1 for unlimited) |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

### How It Works

Use it to find page IDs before `clickup_get_document_pages`. In a ClickUp doc URL the first ID after `/v/dc/` or `/docs/` is the document ID. A page missing from this list is missing or restricted, which also explains a `not_found_or_authorized` error from the read tool.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `clickup_official` | MCP | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `../manual-testing-playbook/mcp-documents/read-document-pages.md` | Manual playbook | Scenario that exercises this tool |

### Related

- [clickup_get_document_pages](#clickup_get_document_pages): clickup_get_document_pages

## clickup_get_document_pages

Read the full content of chosen document pages.

> **Live name (2026-10-08).** Call it as `clickup_official.clickup_official_clickup_get_document_pages` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.

Get the full content of specific pages by page ID. Use list_document_pages first to discover available page IDs.

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `document_id` | string | yes | ID of the document (e.g. 'ad-909705'). In ClickUp doc URLs the path is either /{workspace_id}/docs/{document_id}/{page_id} or /{workspace_id}/v/dc/{document_id}/{page_id}. The document_id is always the first ID after /docs/ or /v/dc/. |
| `page_ids` | array | yes | Array of page IDs to retrieve (e.g. ['ad-2675877']). In ClickUp doc URLs, the page_id is the second ID after /docs/ or /v/dc/. If the URL contains only one ID (e.g. /{workspace_id}/docs/{document_id}), that is the document_id, use list_document_pages to discover page IDs. |
| `content_format` | string (`text/plain`, `text/md`) | no | Response content format. |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

### How It Works

Pass `document_id` and `page_ids`, and set `content_format: "text/md"` for markdown. Find page IDs with `clickup_list_document_pages`. The server has no whole-document read tool, so a document is read page by page.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `clickup_official` | MCP | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `../manual-testing-playbook/mcp-documents/read-document-pages.md` | Manual playbook | Scenario that exercises this tool |

### Related

- [clickup_list_document_pages](#clickup_list_document_pages): clickup_list_document_pages
- [clickup_update_document_page](#clickup_update_document_page): clickup_update_document_page

## clickup_create_document_page

Add a page, or a sub-page, to a document.

> **Live name (2026-10-08).** Call it as `clickup_official.clickup_official_clickup_create_document_page` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.

Create a new page in a ClickUp document.

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `document_id` | string | yes | ID of the document to create the page in (e.g. 'ad-909705'). In ClickUp doc URLs, the document_id is always the first ID after /docs/ or /v/dc/. |
| `content` | string | yes | Content of the page |
| `name` | string | yes | Name and title of the page |
| `sub_title` | string | no | Subtitle of the page |
| `parent_page_id` | string | no | ID of the parent page (if this is a sub-page) |
| `content_format` | string (`text/md`, `text/plain`) | no | The format of the page content |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

### How It Works

`document_id`, `name` and `content` are required. Use `content_format: "text/md"` for markdown and `parent_page_id` for a sub-page.

Before the first MCP write of a session, run the first-use readiness check in `mcp-tools.md` section 3: it confirms the MCP approval and, for a page push, a browser logged in to ClickUp, and asks the user for whatever is missing. After the write, ClickUp's import leaves an empty block under each divider. Run the divider gap pass in `doc-pages.md`, in Aside first and the `chrome_devtools_live` manual as the fallback, in a background tab, and report any gaps left. A page with gaps left is not reported as delivered without saying so.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `clickup_official` | MCP | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `../manual-testing-playbook/mcp-documents/document-pages.md` | Manual playbook | Scenario that exercises this tool |

### Related

- [clickup_update_document_page](#clickup_update_document_page): clickup_update_document_page

## clickup_update_document_page

Rename a page or change its content, by replacing, appending or prepending.

> **Live name (2026-10-08).** Call it as `clickup_official.clickup_official_clickup_update_document_page` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.

Update a page in a ClickUp document. Use content_edit_mode to control how content is applied: append/prepend merge with the existing page server-side and preserve it exactly, no need to read the page first. The default is 'replace', which overwrites the whole page. If appended content should start on its own line, include a leading newline; if prepended content should end on its own line, include a trailing newline.

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `document_id` | string | yes | ID of the document containing the page (e.g. 'ad-909705'). In ClickUp doc URLs, the document_id is always the first ID after /docs/ or /v/dc/. |
| `page_id` | string | yes | ID of the page to update (e.g. 'ad-2675877'). In ClickUp doc URLs, this is the second ID after /docs/ or /v/dc/. |
| `name` | string | no | New name for the page |
| `sub_title` | string | no | New subtitle for the page |
| `content` | string | no | New content for the page (must be non-empty; clearing a page is not supported). By default this REPLACES the entire existing page content, set content_edit_mode to 'append' or 'prepend' to add to the page instead of overwriting it. |
| `content_edit_mode` | string (`replace`, `append`, `prepend`) | no | How to apply `content`: 'append' adds it at the end of the existing page, 'prepend' inserts it before the existing content, 'replace' (default) OVERWRITES the entire page, existing content is lost. Ignored when `content` is not provided. |
| `content_format` | string (`text/md`, `text/plain`) | no | The format of the page content |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

### How It Works

The default `content_edit_mode` is `replace`, which overwrites the whole page. Read the page before a replace when it may hold content. `append` and `prepend` keep what is there. Content cannot be empty. ClickUp's markdown import has traps worth knowing: file names ending in `.md` become links unless they are in backticks, and a numbered list after a heading restarts at 1.

The first-use readiness check in `mcp-tools.md` section 3 runs before the first MCP write of a session. A `replace` keeps dividers the editor already made tight, while new dividers from the import leave an empty block under them, which the divider gap pass in `doc-pages.md` removes in a background tab, Aside first and `chrome_devtools_live` as the fallback.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `clickup_official` | MCP | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `../manual-testing-playbook/mcp-documents/update-document-page.md` | Manual playbook | Scenario that exercises this tool |

### Related

- [clickup_get_document_pages](#clickup_get_document_pages): clickup_get_document_pages

## clickup_get_custom_fields

Read custom field definitions at list, folder, space or workspace level.

> **Live name (2026-10-08).** Call it as `clickup_official.clickup_official_clickup_get_custom_fields` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.

Get custom field definitions at any hierarchy level (list, folder, space, or workspace). Returns field IDs, types, and options for dropdowns/labels. Use this to discover available custom fields before setting values on tasks. Multiple scopes can be queried in a single call.

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `list_id` | string | no | List ID. Returns custom fields defined on this list. |
| `folder_id` | string | no | Folder ID. Returns custom fields defined on this folder. |
| `space_id` | string | no | Space ID. Returns custom fields defined on this space. |
| `include_workspace` | boolean | no | If true, returns workspace-level custom fields. |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

### How It Works

Use it to find field IDs and dropdown options. Then set values with `custom_fields` on `clickup_create_task` or `clickup_update_task`, since the server has no single-field setter.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `clickup_official` | MCP | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `../manual-testing-playbook/mcp-structure/custom-field.md` | Manual playbook | Scenario that exercises this tool |

### Related

- [clickup_update_task](feature-catalog-mcp-high-priority.md#clickup_update_task): clickup_update_task

## clickup_list_document_page_attachments

List the files and images embedded in a document page.

> **Live name (2026-10-08).** Call it as `clickup_official.clickup_official_clickup_list_document_page_attachments` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.

List metadata for files attached to a ClickUp doc page (images and files embedded in the page content).

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `page_id` | string | yes | ID of the doc page (e.g. 'ad-2675877'). In ClickUp doc URLs, the page_id is the second ID after /docs/ or /v/dc/. Use list_document_pages to discover page IDs. |
| `cursor` | string | no | cursor from a previous response to fetch the next page of results. |
| `limit` | integer | no | Maximum number of attachments to return (1-100, default 50). |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

### How It Works

Use the returned IDs with `clickup_download_document_page_attachment`.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `clickup_official` | MCP | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | No dedicated scenario. Confirm the call with `tool_info()` before first use |

### Related

- [clickup_download_document_page_attachment](#clickup_download_document_page_attachment): clickup_download_document_page_attachment

## clickup_download_document_page_attachment

Get a short-lived download URL for a document page attachment.

> **Live name (2026-10-08).** Call it as `clickup_official.clickup_official_clickup_download_document_page_attachment` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.

Download a ClickUp doc page attachment (get attachment IDs from clickup_list_document_page_attachments). Returns a short-lived download URL plus attachment metadata. IMPORTANT: the URL is short-lived and, on workspaces with private attachments enabled, single-use, it expires within ~5 minutes. Fetch it immediately and exactly once; do not preview, HEAD-request, retry, or store it. If a download fails or the URL expired, call this tool again for a fresh URL.

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `page_id` | string | yes | ID of the doc page (e.g. 'ad-2675877'). In ClickUp doc URLs, the page_id is the second ID after /docs/ or /v/dc/. Use list_document_pages to discover page IDs. |
| `attachment_id` | string | yes | Attachment ID, the `id` field returned by clickup_list_document_page_attachments for the page. |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

### How It Works

The URL expires quickly and can be single-use on workspaces with private attachments, so fetch it right away.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `clickup_official` | MCP | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | No dedicated scenario. Confirm the call with `tool_info()` before first use |

### Related

- [clickup_list_document_page_attachments](#clickup_list_document_page_attachments): clickup_list_document_page_attachments

## clickup_attach_task_file

Attach a small file or a web URL to a task.

> **Live name (2026-10-08).** Call it as `clickup_official.clickup_official_clickup_attach_task_file` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.

Attach file to task. Requires task_id. File sources: 1) base64 + filename (small files under ~200KB only), 2) URL (http/https). For files on the local machine, use request_attachment_upload instead.

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `task_id` | string | yes | Task ID (supports custom IDs like 'DEV-1234') |
| `file_name` | string | no | Name of the file to be attached (include the extension). Required when using file_data. |
| `file_data` | string | no | Base64-encoded content of the file (without the data URL prefix). |
| `file_url` | string | no | URL to download the file from (must start with http:// or https://). |
| `auth_header` | string | no | Authorization header to use when downloading from the web URL. |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

### How It Works

Base64 content suits files under about 200 KB. For a local file of any size, use `clickup_request_attachment_upload`. `cupt attach add` also uploads local files.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `clickup_official` | MCP | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | No dedicated scenario. Confirm the call with `tool_info()` before first use |

### Related

- [clickup_request_attachment_upload](#clickup_request_attachment_upload): clickup_request_attachment_upload
- [clickup_download_task_attachment](#clickup_download_task_attachment): clickup_download_task_attachment

## clickup_request_attachment_upload

Get upload details for attaching a local file of any size to a task.

> **Live name (2026-10-08).** Call it as `clickup_official.clickup_official_clickup_request_attachment_upload` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.

Get short-lived, structured upload details (upload URL, ticket, HTTP method, and multipart field name) to attach a LOCAL file (any size) to a task; follow the returned instructions to upload it with a native HTTP client. For small base64 payloads or web URLs, use attach_task_file instead.

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `task_id` | string | yes | Task ID (supports custom IDs like 'DEV-1234') |
| `file_name` | string | no | Optional file name override (include the extension). Defaults to the local file's own name. |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

### How It Works

The response gives an upload URL and form field. Upload with a plain HTTP client, outside Code Mode.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `clickup_official` | MCP | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | No dedicated scenario. Confirm the call with `tool_info()` before first use |

### Related

- [clickup_attach_task_file](#clickup_attach_task_file): clickup_attach_task_file

## clickup_download_task_attachment

Get a short-lived download URL for a task attachment.

> **Live name (2026-10-08).** Call it as `clickup_official.clickup_official_clickup_download_task_attachment` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.

Download a ClickUp task attachment (get attachment IDs from clickup_get_task with include: ["attachments"]). Returns a short-lived download URL plus attachment metadata. IMPORTANT: the URL is short-lived and, on workspaces with private attachments enabled, single-use, it expires within ~5 minutes. Fetch it immediately and exactly once; do not preview, HEAD-request, retry, or store it. If a download fails or the URL expired, call this tool again for a fresh URL.

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `task_id` | string | yes | Task ID (supports custom IDs like 'DEV-1234') |
| `attachment_id` | string | yes | Attachment ID. List a task's attachments with clickup_get_task using include: ["attachments"]. |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

### How It Works

Find attachment IDs with `clickup_get_task` and `include: ["attachments"]`. `cupt attach get` also downloads.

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
- [clickup_attach_task_file](#clickup_attach_task_file): clickup_attach_task_file

## clickup_create_task_comment

Deprecated alias for task comments. Use `clickup_create_comment`.

Deprecated alias for task comments. Use `clickup_create_comment`.

> **Live name (2026-10-08).** Call it as `clickup_official.clickup_official_clickup_create_task_comment` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.

[DEPRECATED to clickup_create_comment] Legacy name for creating a task comment, kept for clients with stale tool listings. Prefer the replacement tool; it takes entity_id instead of task_id.

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `task_id` | string | yes | Task ID (supports custom IDs like 'DEV-1234') |
| `comment_text` | string | yes | Comment content. Supports Markdown formatting. |
| `notify_all` | boolean | no | Whether to notify all assignees. Default is false. |
| `assignee` | number | no | User ID to assign the comment to. Use clickup_resolve_assignees to convert email, username, or "me" to user ID if needed. |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

### How It Works

The server keeps this name for old clients. New calls should use `clickup_create_comment`, which takes `entity_id` instead of `task_id`.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `clickup_official` | MCP | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | No dedicated scenario. Confirm the call with `tool_info()` before first use |

### Related

- [clickup_create_comment](feature-catalog-mcp-high-priority.md#clickup_create_comment): clickup_create_comment

## clickup_get_task_time_in_status

Show how long a task has spent in each status.

> **Live name (2026-10-08).** Call it as `clickup_official.clickup_official_clickup_get_task_time_in_status` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.

Get the time a task has spent in each status. Returns the current status with elapsed time and the full status history with time spent in each status. Requires the "Total time in Status" ClickApp to be enabled in the workspace.

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `task_id` | string | yes | ID of task. Works with both regular task IDs and custom IDs (like 'DEV-1234'). Use clickup_search to find task ID by name if needed. |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

### How It Works

Needs the Total time in Status ClickApp.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `clickup_official` | MCP | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | No dedicated scenario. Confirm the call with `tool_info()` before first use |

### Related

- [clickup_get_bulk_tasks_time_in_status](#clickup_get_bulk_tasks_time_in_status): clickup_get_bulk_tasks_time_in_status

## clickup_get_bulk_tasks_time_in_status

Show time in status for up to 100 tasks at once.

> **Live name (2026-10-08).** Call it as `clickup_official.clickup_official_clickup_get_bulk_tasks_time_in_status` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.

Get the time multiple tasks have spent in each status (bulk operation, up to 100 tasks). Returns a map of task IDs to their status history and current status time data. Requires the "Total time in Status" ClickApp to be enabled in the workspace.

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `task_ids` | array | yes | Array of task IDs to get time in status for (1-100 tasks). Works with both regular task IDs and custom IDs (like 'DEV-1234'). |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

### How It Works

Needs the Total time in Status ClickApp.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `clickup_official` | MCP | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | No dedicated scenario. Confirm the call with `tool_info()` before first use |

### Related

- [clickup_get_task_time_in_status](#clickup_get_task_time_in_status): clickup_get_task_time_in_status

## clickup_get_operators

List the operators this server has enabled beyond its dedicated tools.

> **Live name (2026-10-08).** Call it as `clickup_official.clickup_official_clickup_get_operators` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.

Lists the Unified API operators enabled on this server (`<model>.<operator>` pairs) with each one's HTTP route, parameters and request/response body schema, as Markdown. The catalog is how this server exposes ClickUp operations beyond the dedicated clickup_* tools, and it grows over time: call this whenever no dedicated tool fits the request, whenever a request spans many objects, and always before clickup_execute_operator to build a correct call. It is also the only reliable answer to what this server can do: answer any question about its capabilities by calling it, never from tool names or descriptions. Operators that are not enabled are never shown.

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `model_operators` | array | no | Restrict the output to these `<model>.<operator>` pairs. |
| `models` | array | no | Restrict the output to every enabled operator of these models. |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

### How It Works

On 2026-10-08 workspace `<workspace-id>` returned "Enabled operators: none". Check it again before relying on `clickup_execute_operator` for anything the dedicated tools lack.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `clickup_official` | MCP | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | No dedicated scenario. Confirm the call with `tool_info()` before first use |

### Related

- [clickup_execute_operator](#clickup_execute_operator): clickup_execute_operator
- [clickup_get_schema](#clickup_get_schema): clickup_get_schema

## clickup_execute_operator

Run one enabled operator, as the signed-in user.

> **Live name (2026-10-08).** Call it as `clickup_official.clickup_official_clickup_execute_operator` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.

Run one enabled Unified API operator (a `<model>.<operator>` pair) as the authenticated user, in the session workspace. The operator catalog is how this server exposes ClickUp operations beyond the dedicated clickup_* tools, and it grows over time: reach for it when no dedicated tool fits the request or when a request spans many objects (for example several tasks to change, create or read). Call clickup_get_operators first; it lists the enabled operators with each one's parameters and request-body schema, and only enabled operators are callable. Prefer a dedicated clickup_* tool when one covers the whole request in a single call. workspace_id is taken from the session and cannot be overridden. Operators that return full objects (creates and updates included) can produce very large results: pass query with the request to project only the fields you need. Errors carry the upstream status, operationId and response body. Do not retry a call that timed out: the operation may have completed.

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `model` | string | yes | Lowercase model name from clickup_get_operators. |
| `operator` | string (`get`, `list`, `create`, `update`, `delete`, `get_many`, `list_children`, `duplicate`, `merge`, `archive`, `unarchive`, `restore`, `search`, `move`, `create_many`, `update_many`, `delete_many`) | yes | Operator from the canonical taxonomy, e.g. `get_many`, `update_many`. Only enabled pairs are accepted. |
| `operation_id` | string | no | Underlying API operationId; only needed when clickup_get_operators lists several for the pair. |
| `parameters` | object | no | Path and query parameters keyed by the names shown by clickup_get_operators (e.g. `list_id`). workspace_id is filled in automatically. |
| `body` | object | no | Request body shaped per the schema shown by clickup_get_operators. |
| `query` | string | no | Optional JMESPath expression applied to the response to return only what you need, e.g. `items[*].{id: id, name: name}`. |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

### How It Works

Only operators that `clickup_get_operators` lists can run. None were enabled on 2026-10-08, so goals, webhooks and checklist edits have no route here either.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `clickup_official` | MCP | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | No dedicated scenario. Confirm the call with `tool_info()` before first use |

### Related

- [clickup_get_operators](#clickup_get_operators): clickup_get_operators

## clickup_get_schema

Return the data model behind the enabled operators.

> **Live name (2026-10-08).** Call it as `clickup_official.clickup_official_clickup_get_schema` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.

Returns the entity-relationship schema (Markdown with a Mermaid ER diagram) for the models behind the enabled Unified API operators. Optional background before a clickup_execute_operator call; not needed for the dedicated clickup_* tools.

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `detailed` | boolean | no | Include the long-form description of each entity and relationship instead of the one-line summary. |
| `entities_only` | boolean | no | Return only the entity list, no relationships, no diagram. |
| `names` | array | no | Restrict the output to these entity names (lowercase). Only enabled models are returned. |
| `tier` | string (`primary`, `secondary`, `attribute`) | no | Minimum importance tier to include: `primary` (overview), `secondary`, or `attribute` (everything, the default). |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

### How It Works

Optional background before `clickup_execute_operator`. The dedicated tools do not need it.

### Implementation

| File | Layer | Role |
|------|-------|------|
| `clickup_official` | MCP | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

### Validation And Tests

| File | Type | Role |
|------|------|------|
| `manual-testing-playbook/` | Manual playbook | No dedicated scenario. Confirm the call with `tool_info()` before first use |

### Related

- [clickup_get_operators](#clickup_get_operators): clickup_get_operators
