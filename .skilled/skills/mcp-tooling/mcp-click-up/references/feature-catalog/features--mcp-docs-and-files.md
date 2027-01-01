---
title: "mcp-click-up: Official ClickUp MCP: Low priority (30 tools), MCP docs and files"
description: "Feature catalog for the official ClickUp MCP: low priority (30 tools) category of the mcp-click-up skill."
version: 1.1.8.0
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

# mcp-click-up: Official ClickUp MCP: Low priority (30 tools), MCP docs and files

[All features](feature-catalog.md) · [clickup_list_document_pages](#clickup_list_document_pages) · [clickup_get_document_pages](#clickup_get_document_pages) · [clickup_create_document_page](#clickup_create_document_page) · [clickup_update_document_page](#clickup_update_document_page) · [clickup_get_custom_fields](#clickup_get_custom_fields) · [clickup_list_document_page_attachments](#clickup_list_document_page_attachments) · [clickup_download_document_page_attachment](#clickup_download_document_page_attachment) · [clickup_attach_task_file](#clickup_attach_task_file) · [clickup_request_attachment_upload](#clickup_request_attachment_upload) · [clickup_download_task_attachment](#clickup_download_task_attachment) · [clickup_create_task_comment](#clickup_create_task_comment) · [clickup_get_task_time_in_status](#clickup_get_task_time_in_status) · [clickup_get_bulk_tasks_time_in_status](#clickup_get_bulk_tasks_time_in_status) · [clickup_get_operators](#clickup_get_operators) · [clickup_execute_operator](#clickup_execute_operator) · [clickup_get_schema](#clickup_get_schema)

---

## clickup_list_document_pages

> **Live name (2026-10-08).** Call it as `clickup_official.clickup_official_clickup_list_document_pages` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.

Use this to see the page names and structure of a document, without page content. Use `clickup_get_document_pages` to fetch the full content of a page by its ID.

### How it works

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `document_id` | string | yes | ID of the document (e.g. 'ad-909705'). In ClickUp doc URLs the path is either /{workspace_id}/docs/{document_id} or /{workspace_id}/v/dc/{document_id}. The document_id is always the first ID after /docs/ or /v/dc/. |
| `max_page_depth` | number | no | Maximum depth of pages to retrieve (-1 for unlimited) |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

- Use it to find page IDs before `clickup_get_document_pages`.
- In a ClickUp doc URL the first ID after `/v/dc/` or `/docs/` is the document ID.
- A page missing from this list is missing or restricted. This also explains a `not_found_or_authorized` error from the read tool.

### Source

| File | Type | Role |
|---|---|---|
| `clickup_official` | Code | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |
| `manual-testing-playbook/mcp-documents/read-document-pages.md` | Playbook | Lists the pages of the test document and takes a page ID |

### Related

- [clickup_get_document_pages](#clickup_get_document_pages)

---

## clickup_get_document_pages

> **Live name (2026-10-08).** Call it as `clickup_official.clickup_official_clickup_get_document_pages` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.

Use this to read the full content of specific pages by page ID. Find the page IDs with `clickup_list_document_pages` first.

### How it works

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `document_id` | string | yes | ID of the document (e.g. 'ad-909705'). In ClickUp doc URLs the path is either /{workspace_id}/docs/{document_id}/{page_id} or /{workspace_id}/v/dc/{document_id}/{page_id}. The document_id is always the first ID after /docs/ or /v/dc/. |
| `page_ids` | array | yes | Array of page IDs to retrieve (e.g. ['ad-2675877']). In ClickUp doc URLs, the page_id is the second ID after /docs/ or /v/dc/. If the URL contains only one ID (e.g. /{workspace_id}/docs/{document_id}), that is the document_id, use list_document_pages to discover page IDs. |
| `content_format` | string (`text/plain`, `text/md`) | no | Response content format. |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

- Pass `document_id` and `page_ids`. Set `content_format: "text/md"` for markdown.
- The server has no whole-document read tool, so a document is read page by page.

### Source

| File | Type | Role |
|---|---|---|
| `clickup_official` | Code | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |
| `manual-testing-playbook/mcp-documents/read-document-pages.md` | Playbook | Reads the first page of the test document as markdown |

### Related

- [clickup_list_document_pages](#clickup_list_document_pages)
- [clickup_update_document_page](#clickup_update_document_page)

---

## clickup_create_document_page

> **Live name (2026-10-08).** Call it as `clickup_official.clickup_official_clickup_create_document_page` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.

Use this to add a new page to a document or a sub-page under a parent page. The page takes a name and content.

### How it works

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `document_id` | string | yes | ID of the document to create the page in (e.g. 'ad-909705'). In ClickUp doc URLs, the document_id is always the first ID after /docs/ or /v/dc/. |
| `content` | string | yes | Content of the page |
| `name` | string | yes | Name and title of the page |
| `sub_title` | string | no | Subtitle of the page |
| `parent_page_id` | string | no | ID of the parent page (if this is a sub-page) |
| `content_format` | string (`text/md`, `text/plain`) | no | The format of the page content |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

- `document_id`, `name` and `content` are required. Use `content_format: "text/md"` for markdown and `parent_page_id` for a sub-page.
- Before the first MCP write of a session, run the first-use readiness check in `mcp-tools.md` section 3. It confirms the MCP approval. For a page push it also confirms a browser logged in to ClickUp. It asks the user for whatever is missing.
- After the write, ClickUp's import leaves an empty block under each divider. Run the divider gap pass in `doc-pages.md` in a background tab. Use Aside first and the `chrome_devtools_live` manual as the fallback. Report any gaps left.
- A page with gaps left is not reported as delivered without saying so.

### Source

| File | Type | Role |
|---|---|---|
| `clickup_official` | Code | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |
| `manual-testing-playbook/mcp-documents/document-pages.md` | Playbook | Adds a markdown page to the test document and lists it back |
| `.skilled/skills/mcp-tooling/mcp-click-up/manual-testing-playbook/mcp-documents/readiness-check.md` | Playbook | Scenario that names this feature |
| `.skilled/skills/mcp-tooling/mcp-click-up/manual-testing-playbook/mcp-documents/divider-gap-pass.md` | Playbook | Scenario that names this feature |

### Related

- [clickup_update_document_page](#clickup_update_document_page)

---

## clickup_update_document_page

> **Live name (2026-10-08).** Call it as `clickup_official.clickup_official_clickup_update_document_page` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.

Use this to rename a page or change its content. `content_edit_mode` controls how the new content is applied.

### How it works

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `document_id` | string | yes | ID of the document containing the page (e.g. 'ad-909705'). In ClickUp doc URLs, the document_id is always the first ID after /docs/ or /v/dc/. |
| `page_id` | string | yes | ID of the page to update (e.g. 'ad-2675877'). In ClickUp doc URLs, this is the second ID after /docs/ or /v/dc/. |
| `name` | string | no | New name for the page |
| `sub_title` | string | no | New subtitle for the page |
| `content` | string | no | New content for the page (must be non-empty, since clearing a page is not supported). By default this REPLACES the entire existing page content. Set content_edit_mode to 'append' or 'prepend' to add to the page instead of overwriting it. |
| `content_edit_mode` | string (`replace`, `append`, `prepend`) | no | How to apply `content`: 'append' adds it at the end of the existing page, 'prepend' inserts it before the existing content, 'replace' (default) OVERWRITES the entire page, existing content is lost. Ignored when `content` is not provided. |
| `content_format` | string (`text/md`, `text/plain`) | no | The format of the page content |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

- The default `content_edit_mode` is `replace`, which overwrites the whole page. Read the page before a replace when it may hold content.
- `append` and `prepend` merge with the existing page server-side and preserve it exactly, so there is no need to read the page first. If appended content should start on its own line, include a leading newline. If prepended content should end on its own line, include a trailing newline.
- ClickUp's markdown import has traps. File names ending in `.md` become links unless they are in backticks. A numbered list after a heading restarts at 1.
- The first-use readiness check in `mcp-tools.md` section 3 runs before the first MCP write of a session.
- A `replace` keeps dividers the editor already made tight. New dividers from the import leave an empty block under them. The divider gap pass in `doc-pages.md` removes that block in a background tab. It runs in Aside first, with `chrome_devtools_live` as the fallback.

### Limits

- Content must be non-empty. Clearing a page is not supported.

### Source

| File | Type | Role |
|---|---|---|
| `clickup_official` | Code | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |
| `manual-testing-playbook/mcp-documents/update-document-page.md` | Playbook | Appends a line to a page and checks that the earlier content survives |

### Related

- [clickup_get_document_pages](#clickup_get_document_pages)

---

## clickup_get_custom_fields

> **Live name (2026-10-08).** Call it as `clickup_official.clickup_official_clickup_get_custom_fields` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.

Use this to discover the custom fields defined on a list, folder, space or workspace. It returns field IDs, types and options for dropdowns and labels, so you can set values on tasks afterwards. Multiple scopes can be queried in a single call.

### How it works

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `list_id` | string | no | List ID. Returns custom fields defined on this list. |
| `folder_id` | string | no | Folder ID. Returns custom fields defined on this folder. |
| `space_id` | string | no | Space ID. Returns custom fields defined on this space. |
| `include_workspace` | boolean | no | If true, returns workspace-level custom fields. |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

- Use it to find field IDs and dropdown options.
- Then set values with `custom_fields` on `clickup_create_task` or `clickup_update_task`, since the server has no single-field setter.

### Source

| File | Type | Role |
|---|---|---|
| `clickup_official` | Code | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |
| `manual-testing-playbook/mcp-structure/custom-field.md` | Playbook | Finds a field ID, then sets that field's value on a task |

### Related

- [clickup_update_task](features--mcp-high-priority.md#clickup_update_task)

---

## clickup_list_document_page_attachments

> **Live name (2026-10-08).** Call it as `clickup_official.clickup_official_clickup_list_document_page_attachments` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.

Use this to see which files and images are embedded in a document page. It lists metadata for each attachment.

### How it works

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `page_id` | string | yes | ID of the doc page (e.g. 'ad-2675877'). In ClickUp doc URLs, the page_id is the second ID after /docs/ or /v/dc/. Use list_document_pages to discover page IDs. |
| `cursor` | string | no | cursor from a previous response to fetch the next page of results. |
| `limit` | integer | no | Maximum number of attachments to return (1-100, default 50). |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

- Use the returned IDs with `clickup_download_document_page_attachment`.

### Source

| File | Type | Role |
|---|---|---|
| `clickup_official` | Code | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

No test. Confirm the call with `tool_info()` before first use.

### Related

- [clickup_download_document_page_attachment](#clickup_download_document_page_attachment)

---

## clickup_download_document_page_attachment

> **Live name (2026-10-08).** Call it as `clickup_official.clickup_official_clickup_download_document_page_attachment` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.

Use this to download a file attached to a document page. It returns a short-lived download URL plus the attachment metadata. Get the attachment IDs from `clickup_list_document_page_attachments`.

### How it works

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `page_id` | string | yes | ID of the doc page (e.g. 'ad-2675877'). In ClickUp doc URLs, the page_id is the second ID after /docs/ or /v/dc/. Use list_document_pages to discover page IDs. |
| `attachment_id` | string | yes | Attachment ID, the `id` field returned by clickup_list_document_page_attachments for the page. |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

- Fetch the URL immediately and exactly once. Do not preview it, HEAD-request it, retry it or store it.
- If a download fails or the URL expired, call this tool again for a fresh URL.

### Limits

- The URL expires within ~5 minutes.
- On workspaces with private attachments enabled, the URL is single-use.

### Source

| File | Type | Role |
|---|---|---|
| `clickup_official` | Code | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

No test. Confirm the call with `tool_info()` before first use.

### Related

- [clickup_list_document_page_attachments](#clickup_list_document_page_attachments)

---

## clickup_attach_task_file

> **Live name (2026-10-08).** Call it as `clickup_official.clickup_official_clickup_attach_task_file` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.

Use this to attach a file to a task. It takes base64 content or a web URL. For a local file of any size, use `clickup_request_attachment_upload` instead.

### How it works

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `task_id` | string | yes | Task ID (supports custom IDs like 'DEV-1234') |
| `file_name` | string | no | Name of the file to be attached (include the extension). Required when using file_data. |
| `file_data` | string | no | Base64-encoded content of the file (without the data URL prefix). |
| `file_url` | string | no | URL to download the file from (must start with http:// or https://). |
| `auth_header` | string | no | Authorization header to use when downloading from the web URL. |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

- `task_id` is required.
- `cupt attach add` also uploads local files.

File sources:

1. base64 + filename
2. URL (http/https)

### Limits

- Base64 content is for small files under about 200 KB only.

### Source

| File | Type | Role |
|---|---|---|
| `clickup_official` | Code | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

No test. Confirm the call with `tool_info()` before first use.

### Related

- [clickup_request_attachment_upload](#clickup_request_attachment_upload)
- [clickup_download_task_attachment](#clickup_download_task_attachment)

---

## clickup_request_attachment_upload

> **Live name (2026-10-08).** Call it as `clickup_official.clickup_official_clickup_request_attachment_upload` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.

Use this to attach a local file of any size to a task. It returns short-lived, structured upload details: an upload URL, a ticket, the HTTP method and the multipart field name.

### How it works

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `task_id` | string | yes | Task ID (supports custom IDs like 'DEV-1234') |
| `file_name` | string | no | Optional file name override (include the extension). Defaults to the local file's own name. |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

- Follow the returned instructions to upload the file with a native HTTP client.
- The response gives an upload URL and form field. Upload with a plain HTTP client, outside Code Mode.

### Limits

- For small base64 payloads or web URLs, use `clickup_attach_task_file` instead.

### Source

| File | Type | Role |
|---|---|---|
| `clickup_official` | Code | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

No test. Confirm the call with `tool_info()` before first use.

### Related

- [clickup_attach_task_file](#clickup_attach_task_file)

---

## clickup_download_task_attachment

> **Live name (2026-10-08).** Call it as `clickup_official.clickup_official_clickup_download_task_attachment` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.

Use this to download a file attached to a task. It returns a short-lived download URL plus the attachment metadata.

### How it works

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `task_id` | string | yes | Task ID (supports custom IDs like 'DEV-1234') |
| `attachment_id` | string | yes | Attachment ID. List a task's attachments with clickup_get_task using include: ["attachments"]. |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

- Find attachment IDs with `clickup_get_task` and `include: ["attachments"]`.
- Fetch the URL immediately and exactly once. Do not preview it, HEAD-request it, retry it or store it.
- If a download fails or the URL expired, call this tool again for a fresh URL.
- `cupt attach get` also downloads.

### Limits

- The URL expires within ~5 minutes.
- On workspaces with private attachments enabled, the URL is single-use.

### Source

| File | Type | Role |
|---|---|---|
| `clickup_official` | Code | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

No test. Confirm the call with `tool_info()` before first use.

### Related

- [clickup_get_task](features--mcp-high-priority.md#clickup_get_task)
- [clickup_attach_task_file](#clickup_attach_task_file)

---

## clickup_create_task_comment

> **Live name (2026-10-08).** Call it as `clickup_official.clickup_official_clickup_create_task_comment` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.

Use this to post a comment on a task. It is the deprecated legacy name for creating a task comment.

### How it works

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `task_id` | string | yes | Task ID (supports custom IDs like 'DEV-1234') |
| `comment_text` | string | yes | Comment content. Supports Markdown formatting. |
| `notify_all` | boolean | no | Whether to notify all assignees. Default is false. |
| `assignee` | number | no | User ID to assign the comment to. Use clickup_resolve_assignees to convert email, username, or "me" to user ID if needed. |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

- New calls should use `clickup_create_comment`, which takes `entity_id` instead of `task_id`.

### Limits

- The server keeps this name for old clients and clients with stale tool listings. Prefer the replacement tool.

### Source

| File | Type | Role |
|---|---|---|
| `clickup_official` | Code | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

No test. Confirm the call with `tool_info()` before first use.

### Related

- [clickup_create_comment](features--mcp-high-priority.md#clickup_create_comment)

---

## clickup_get_task_time_in_status

> **Live name (2026-10-08).** Call it as `clickup_official.clickup_official_clickup_get_task_time_in_status` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.

Use this to see how long a task has spent in each status.

### How it works

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `task_id` | string | yes | ID of task. Works with both regular task IDs and custom IDs (like 'DEV-1234'). Use clickup_search to find task ID by name if needed. |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

- It returns the current status with elapsed time and the full status history with time spent in each status.

### Limits

- Requires the "Total time in Status" ClickApp to be enabled in the workspace.

### Source

| File | Type | Role |
|---|---|---|
| `clickup_official` | Code | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

No test. Confirm the call with `tool_info()` before first use.

### Related

- [clickup_get_bulk_tasks_time_in_status](#clickup_get_bulk_tasks_time_in_status)

---

## clickup_get_bulk_tasks_time_in_status

> **Live name (2026-10-08).** Call it as `clickup_official.clickup_official_clickup_get_bulk_tasks_time_in_status` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.

Use this to see the time in status for many tasks at once, up to 100 tasks in one call.

### How it works

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `task_ids` | array | yes | Array of task IDs to get time in status for (1-100 tasks). Works with both regular task IDs and custom IDs (like 'DEV-1234'). |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

- It returns a map of task IDs to their status history and current status time data.

### Limits

- Requires the "Total time in Status" ClickApp to be enabled in the workspace.

### Source

| File | Type | Role |
|---|---|---|
| `clickup_official` | Code | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

No test. Confirm the call with `tool_info()` before first use.

### Related

- [clickup_get_task_time_in_status](#clickup_get_task_time_in_status)

---

## clickup_get_operators

> **Live name (2026-10-08).** Call it as `clickup_official.clickup_official_clickup_get_operators` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.

Use this to list the Unified API operators enabled on this server. It shows each `<model>.<operator>` pair with its HTTP route, parameters and request and response body schema, as Markdown.

### How it works

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `model_operators` | array | no | Restrict the output to these `<model>.<operator>` pairs. |
| `models` | array | no | Restrict the output to every enabled operator of these models. |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

- The catalog is how this server exposes ClickUp operations beyond the dedicated clickup_* tools. It grows over time.
- Call it whenever no dedicated tool fits the request or a request spans many objects. Always call it before `clickup_execute_operator` to build a correct call.
- It is the only reliable answer to what this server can do. Answer any question about its capabilities by calling it, never from tool names or descriptions.
- On 2026-10-08 workspace `<workspace-id>` returned "Enabled operators: none". Check it again before relying on `clickup_execute_operator` for anything the dedicated tools lack.

### Limits

- Operators that are not enabled are never shown.

### Source

| File | Type | Role |
|---|---|---|
| `clickup_official` | Code | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

No test. Confirm the call with `tool_info()` before first use.

### Related

- [clickup_execute_operator](#clickup_execute_operator)
- [clickup_get_schema](#clickup_get_schema)

---

## clickup_execute_operator

> **Live name (2026-10-08).** Call it as `clickup_official.clickup_official_clickup_execute_operator` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.

Use this to run one enabled Unified API operator, a `<model>.<operator>` pair. It runs as the authenticated user in the session workspace.

### How it works

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `model` | string | yes | Lowercase model name from clickup_get_operators. |
| `operator` | string (`get`, `list`, `create`, `update`, `delete`, `get_many`, `list_children`, `duplicate`, `merge`, `archive`, `unarchive`, `restore`, `search`, `move`, `create_many`, `update_many`, `delete_many`) | yes | Operator from the canonical taxonomy, e.g. `get_many`, `update_many`. Only enabled pairs are accepted. |
| `operation_id` | string | no | Underlying API operationId. Only needed when clickup_get_operators lists several for the pair. |
| `parameters` | object | no | Path and query parameters keyed by the names shown by clickup_get_operators (e.g. `list_id`). workspace_id is filled in automatically. |
| `body` | object | no | Request body shaped per the schema shown by clickup_get_operators. |
| `query` | string | no | Optional JMESPath expression applied to the response to return only what you need, e.g. `items[*].{id: id, name: name}`. |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

- The operator catalog is how this server exposes ClickUp operations beyond the dedicated clickup_* tools. It grows over time. Reach for it when no dedicated tool fits the request or a request spans many objects, for example several tasks to change, create or read.
- Call `clickup_get_operators` first. It lists the enabled operators with each one's parameters and request-body schema.
- Prefer a dedicated clickup_* tool when one covers the whole request in a single call.
- `workspace_id` is taken from the session and cannot be overridden.
- Operators that return full objects, creates and updates included, can produce very large results. Pass `query` with the request to project only the fields you need.
- Errors carry the upstream status, operationId and response body.

### Limits

- Only operators that `clickup_get_operators` lists can run. None were enabled on 2026-10-08, so goals, webhooks and checklist edits have no route here either.
- Do not retry a call that timed out. The operation may have completed.

### Source

| File | Type | Role |
|---|---|---|
| `clickup_official` | Code | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

No test. Confirm the call with `tool_info()` before first use.

### Related

- [clickup_get_operators](#clickup_get_operators)

---

## clickup_get_schema

> **Live name (2026-10-08).** Call it as `clickup_official.clickup_official_clickup_get_schema` in Code Mode. The parameter table comes from the server's own schema, captured when the hosted server registered 61 tools on that date.

Use this to read the entity-relationship schema behind the enabled Unified API operators. It returns Markdown with a Mermaid ER diagram.

### How it works

| Parameter | Type | Required | Server description |
|-----------|------|----------|--------------------|
| `detailed` | boolean | no | Include the long-form description of each entity and relationship instead of the one-line summary. |
| `entities_only` | boolean | no | Return only the entity list, no relationships, no diagram. |
| `names` | array | no | Restrict the output to these entity names (lowercase). Only enabled models are returned. |
| `tier` | string (`primary`, `secondary`, `attribute`) | no | Minimum importance tier to include: `primary` (overview), `secondary`, or `attribute` (everything, the default). |
| `workspace_id` | string | no | Workspace ID (digits only). Only needed when you have multiple workspaces. |

- It is optional background before a `clickup_execute_operator` call. The dedicated clickup_* tools do not need it.

### Source

| File | Type | Role |
|---|---|---|
| `clickup_official` | Code | Official ClickUp MCP via Code Mode, `npx -y mcp-remote https://mcp.clickup.com/mcp` (stdio), OAuth sign-in, registered in `.utcp_config.json` |

No test. Confirm the call with `tool_info()` before first use.

### Related

- [clickup_get_operators](#clickup_get_operators)
