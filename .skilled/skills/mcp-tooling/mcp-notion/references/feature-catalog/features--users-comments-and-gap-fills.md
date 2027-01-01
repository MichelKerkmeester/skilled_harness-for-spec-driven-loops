---
title: "mcp-notion: Users comments and gap fills"
description: "Feature catalog for users (3 tools), comments (2 tools) and API-gap fills (5 direct-API capabilities)."
version: 0.1.4.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "List all users"
  - "notion_list-all-users"
  - "list Notion workspace users"
  - "Retrieve a user"
  - "notion_retrieve-a-user"
  - "look up a Notion user by ID"
  - "Retrieve your bot user"
  - "notion_retrieve-bot-user"
  - "check the Notion integration identity"
  - "Create a comment"
  - "notion_create-a-comment"
  - "add a comment to a Notion page"
  - "List comments"
  - "notion_list-comments"
  - "read Notion page comments"
  - "notion file upload"
  - "GAP-001"
  - "upload a file to notion"
  - "notion views api"
  - "GAP-002"
  - "create a saved notion view"
  - "notion page property item"
  - "GAP-003"
  - "notion property truncation"
  - "notion async task poll"
  - "GAP-004"
  - "poll a notion async task"
  - "notion daily notes"
  - "GAP-005"
  - "open today's notion note"
---

# mcp-notion: Users comments and gap fills

[All features](feature-catalog.md) · [List users](#list-users) · [Retrieve a user](#retrieve-a-user) · [Retrieve your bot user](#retrieve-your-bot-user) · [Create a comment](#create-a-comment) · [Retrieve comments](#retrieve-comments) · [File uploads](#file-uploads) · [Views](#views) · [Page property items (non-truncated)](#page-property-items-non-truncated) · [Async-task polling](#async-task-polling) · [Daily notes](#daily-notes)

---

## List users

Use this to enumerate every user in the connected Notion workspace, both people and bots.

**Example:** `notion["notion_list-all-users"]`

### How it works

- Needs the `notion` manual registered in `.utcp_config.json` and `NOTION_TOKEN` set. Unlike page and block tools, no content-sharing step is required. User listing is scoped to the workspace, not to a shared page.
- `notion_list-all-users` calls `GET /v1/users` under API version `2025-09-03`. It is `USR-001`, the broadest of the three Users-domain tools, alongside `retrieve-a-user` (`USR-002`) and `retrieve-bot-user` (`USR-003`).
- `start_cursor` and `page_size` paginate the result. A full listing may need repeated calls that follow the returned `next_cursor` until `has_more` is `false`.
- The response mixes `person` and `bot` type user objects in one array.
- The Code Mode callable form is `notion["notion_list-all-users"]`. Use bracket access because the tool name's hyphen is not a valid JavaScript dot-identifier. Confirm the exact callable and input schema with `list_tools()` / `tool_info()` before hardcoding a call. The manual is not yet runtime-registered in this environment, so the name is source-confirmed only, not runtime-confirmed.

### Limits

- An integration whose capabilities do not include "Read user information including email addresses" still receives user rows, but with narrowed fields (no email) rather than a 403. Check the integration's capabilities in the dashboard before concluding a missing field is a bug.
- The calling integration is always itself a member of the workspace, so a real workspace should never return a fully empty array. An empty result is unlikely here, unlike the comment and search read tools. Re-check the token rather than treating it as routine.

### Source

| File | Type | Role |
|---|---|---|
| [`../ROUTER.md`](../../ROUTER.md) | Document | Routes user-directory reads to the Users domain in the operation-to-tool table in section 3. |
| [`mcp-tools.md`](../mcp-tools.md) | Document | Confirms the tool name, endpoint, API-version pin and key inputs (§5 Users). |
| [`../manual-testing-playbook/users/list-all-users.md`](../../manual-testing-playbook/users/list-all-users.md) | Playbook | Exercises a read-only paginated user listing as a scratch-safe scenario. |
| [`../examples/README.md`](../../examples/README.md) | Document | Documents the Code Mode invocation pattern and preflight before any Notion call. |

### Related

- [Retrieve a user](#retrieve-a-user): targeted single-user read, typically sourced from this tool's results.
- [Retrieve your bot user](#retrieve-your-bot-user): the integration's own identity, always present in this tool's results.

---

## Retrieve a user

Use this to read one Notion workspace user by ID when you already hold a `user_id`.

**Example:** `notion["notion_retrieve-a-user"]`

### How it works

- Needs the `notion` manual registered in `.utcp_config.json`, `NOTION_TOKEN` set and a specific `user_id` already in hand. This tool has no discovery path of its own.
- `notion_retrieve-a-user` calls `GET /v1/users/{user_id}` under API version `2025-09-03`. It is `USR-002`, the targeted counterpart to `list-all-users` (`USR-001`) in the three-tool Users domain.
- The only input is `user_id`. The response is a single `person` or `bot` type user object, matching the row shape returned by `list-all-users`.
- The Code Mode callable form is `notion["notion_retrieve-a-user"]`. Use bracket access because the tool name's hyphen is not a valid JavaScript dot-identifier. Confirm the exact callable and input schema with `list_tools()` / `tool_info()` before hardcoding a call. The manual is not yet runtime-registered in this environment, so the name is source-confirmed only, not runtime-confirmed.

### Limits

- A valid `user_id` must always be sourced first, typically from `list-all-users` (§USR-001) or from `retrieve-bot-user` (§USR-003) when the target is the integration's own identity. Never fabricate or guess one.
- A 404 means the ID does not exist or is not visible to the calling integration, matching the same "not shared" semantics as page and block 404s. User-read capability affects whether email and detail fields populate, matching `list-all-users`.

### Source

| File | Type | Role |
|---|---|---|
| [`../ROUTER.md`](../../ROUTER.md) | Document | Routes targeted user reads to the Users domain in the operation-to-tool table in section 3. |
| [`mcp-tools.md`](../mcp-tools.md) | Document | Confirms the tool name, endpoint, API-version pin and key inputs (§5 Users). |
| [`../manual-testing-playbook/users/retrieve-a-user.md`](../../manual-testing-playbook/users/retrieve-a-user.md) | Playbook | Exercises a targeted user read sourced from `list-all-users`, SKIP-able when no user ID is discoverable. |
| [`../examples/README.md`](../../examples/README.md) | Document | Documents the Code Mode invocation pattern and preflight before any Notion call. |

### Related

- [List users](#list-users): the usual source of the `user_id` this tool requires.
- [Retrieve your bot user](#retrieve-your-bot-user): the no-input alternative when the target is the integration's own identity.

---

## Retrieve your bot user

Use this to read the calling integration's own bot identity, the owner of `NOTION_TOKEN`. It works as the connectivity and auth preflight for the whole mode.

**Example:** `notion["notion_retrieve-bot-user"]`

### How it works

- Needs the `notion` manual registered in `.utcp_config.json` and `NOTION_TOKEN` set, nothing else. No page or database sharing is required, because this tool reads the integration's own identity, not workspace content.
- `notion_retrieve-bot-user` calls `GET /v1/users/me` under API version `2025-09-03` with no input. It is `USR-003`, the only Users-domain tool that takes no input.
- The response is a `bot` type user object carrying `bot.owner` (a workspace or user owner) and `bot.workspace_name`, alongside the standard user fields (`id`, `type`, `name`).
- The Code Mode callable form is `notion["notion_retrieve-bot-user"]`. Use bracket access because the tool name's hyphen is not a valid JavaScript dot-identifier. Confirm the exact callable and input schema with `list_tools()` / `tool_info()` before hardcoding a call. The manual is not yet runtime-registered in this environment, so the name is source-confirmed only, not runtime-confirmed.
- A successful call proves the token is valid and the manual is reachable before any page, block, data-source, comment, user, or search call is attempted. Run it first whenever validating the mode end to end. It is the single cheapest signal that the whole Notion integration is reachable.

### Limits

- A 401 here means `NOTION_TOKEN` is missing or invalid. Resolve that before attempting any other tool in any domain.
- If this call fails, treat every other tool in the 24-tool inventory as blocked rather than tested independently.

### Source

| File | Type | Role |
|---|---|---|
| [`../ROUTER.md`](../../ROUTER.md) | Document | Routes connectivity/auth preflight checks to the Users domain in the operation-to-tool table in section 3. |
| [`mcp-tools.md`](../mcp-tools.md) | Document | Confirms the tool name, endpoint, API-version pin and no-input contract (§5 Users). |
| [`../manual-testing-playbook/users/retrieve-bot-user.md`](../../manual-testing-playbook/users/retrieve-bot-user.md) | Playbook | Runs the no-input connectivity preflight as the critical-path gate for the mode's other scenarios. |
| [`../examples/README.md`](../../examples/README.md) | Document | Documents the Code Mode invocation pattern and preflight before any Notion call. |

### Related

- [List users](#list-users): the bot user always appears as one row in this tool's results.
- [Retrieve a user](#retrieve-a-user): accepts this tool's returned `id` as a valid `user_id` input.

---

## Create a comment

Use this to add a comment to a Notion page or to reply inside an existing discussion thread.

**Example:** `notion["notion_create-a-comment"]`

### How it works

- Needs the `notion` manual registered in `.utcp_config.json`, `NOTION_TOKEN` set in the Code Mode runtime and the target page shared with the integration in the Notion UI, with the integration's comment capability enabled.
- `notion_create-a-comment` calls `POST /v1/comments` under API version `2025-09-03`. It is `CMT-001`, one of the two tools in the Comments domain alongside `list-comments` (`CMT-002`). It is the only comment-write tool in the 24-tool inventory.
- `parent` is either a `page_id`, which starts a new comment thread on a page, or a `discussion_id`, which replies inside an existing thread. Never both in the same call.
- `rich_text` carries the comment body as Notion rich-text objects. The response is the created comment object, carrying its own `id` and the `discussion_id` the comment belongs to.
- The Code Mode callable form is `notion["notion_create-a-comment"]`. Use bracket access because the tool name's hyphen is not a valid JavaScript dot-identifier. Confirm the exact callable and input schema with `list_tools()` / `tool_info()` before hardcoding a call. The manual is not yet runtime-registered in this environment, so the name is source-confirmed only, not runtime-confirmed.

### Limits

- There is no comment-delete tool anywhere in the 24-tool inventory. Resolving or removing a comment happens in the Notion UI, not via MCP. Clean up a scratch comment created for testing by archiving its parent scratch page instead.
- A `restricted_resource` or 403 usually means the page was never shared with the integration, or the integration's capabilities are too narrow for comment insert. Widen capabilities in the integrations dashboard and re-share the page rather than retrying blindly.

### Source

| File | Type | Role |
|---|---|---|
| [`../ROUTER.md`](../../ROUTER.md) | Document | Routes comment writes to the Comments domain in the operation-to-tool table in section 3. |
| [`mcp-tools.md`](../mcp-tools.md) | Document | Confirms the tool name, endpoint, API-version pin and key inputs (§5 Comments). |
| [`../manual-testing-playbook/comments/create-a-comment.md`](../../manual-testing-playbook/comments/create-a-comment.md) | Playbook | Exercises a scratch-page create-comment-list-archive cycle as a scratch-safe scenario. |
| [`../examples/README.md`](../../examples/README.md) | Document | Documents the Code Mode invocation pattern and preflight before any Notion call. |

### Related

- [Retrieve comments](#retrieve-comments): reads back the comment this tool creates.

---

## Retrieve comments

Use this when you need the unresolved comments on a Notion page or block.

**Example:** `notion["notion_list-comments"]`

### How it works

- Needs the `notion` manual registered in `.utcp_config.json`, `NOTION_TOKEN` set and the target page or block shared with the integration in the Notion UI.
- `notion_list-comments` calls `GET /v1/comments` under API version `2025-09-03`. It is `CMT-002`, the read counterpart to `create-a-comment` (`CMT-001`) in the two-tool Comments domain.
- `block_id` accepts either a page ID or a block ID. A page is itself a block for this purpose.
- `start_cursor` pages through results when more than one page of comments exists, matching the pagination pattern used by `retrieve-block-children` and `list-all-users`.
- The Code Mode callable form is `notion["notion_list-comments"]`. Use bracket access because the tool name's hyphen is not a valid JavaScript dot-identifier. Confirm the exact callable and input schema with `list_tools()` / `tool_info()` before hardcoding a call. The manual is not yet runtime-registered in this environment, so the name is source-confirmed only, not runtime-confirmed.

### Limits

- Only unresolved comments are returned. Resolved or closed discussion threads are excluded, so an empty results array is a valid outcome once every thread on a page has been resolved. Never read it as "the read failed" or pad it with fabricated rows.
- Comments are listed top-level per the given `block_id`. Whether replies within a discussion thread are separately paginated by this same call is not documented in the tool table. Confirm the exact nesting shape with `tool_info()` before parsing a response programmatically.

### Source

| File | Type | Role |
|---|---|---|
| [`../ROUTER.md`](../../ROUTER.md) | Document | Routes comment reads to the Comments domain in the operation-to-tool table in section 3. |
| [`mcp-tools.md`](../mcp-tools.md) | Document | Confirms the tool name, endpoint, API-version pin and key inputs (§5 Comments). |
| [`../manual-testing-playbook/comments/list-comments.md`](../../manual-testing-playbook/comments/list-comments.md) | Playbook | Exercises a read-only comment listing against a known shared page as a scratch-safe scenario. |
| [`../examples/README.md`](../../examples/README.md) | Document | Documents the Code Mode invocation pattern and preflight before any Notion call. |

### Related

- [Create a comment](#create-a-comment): writes the comments this tool lists.

---

## File uploads

Use this to upload a file to Notion and attach it to a page, block, cover or icon, or `files` property. The official Notion MCP has no file-upload tool, so this gap fill (GAP-001) uses direct REST calls.

### How it works

- Prerequisites: `notion_NOTION_TOKEN` set in the environment, the target page or block explicitly shared with the integration and outbound HTTPS permitted in the Code Mode sandbox for the `fetch()` path. Otherwise fall back to `curl` via Bash. No MCP manual registration is required for the upload calls themselves, but attaching the finished upload goes through the registered `notion` manual.
- Invocation is a direct HTTPS call: `fetch()` inside `call_tool_chain({ code: "..." })` when outbound HTTPS is permitted, or a `curl` shell call through Bash as the fallback. Confirm the exact request and response shape against `references/api-gap-tools.md` §3 before hardcoding a call. The create, send and complete endpoints are confirmed on their dedicated reference pages. Retrieve and list are confirmed only via the API index.
- The REST API exposes 5 endpoints that cover the full lifecycle: create an upload, send its bytes, complete a multi-part transfer, retrieve one upload's status and list uploads.

| Endpoint | Method | Purpose |
|---|---|---|
| `/v1/file_uploads` | POST | Create an upload (`single_part`, `multi_part`, or `external_url` mode) |
| `/v1/file_uploads/{file_upload_id}/send` | POST | Send file bytes as `multipart/form-data`, with `part_number` for multi-part |
| `/v1/file_uploads/{file_upload_id}/complete` | POST | Finalize a `multi_part` upload after all parts are sent |
| `/v1/file_uploads/{file_upload_id}` | GET | Retrieve one upload's status |
| `/v1/file_uploads` | GET | List uploads |

- Every request carries `Authorization: Bearer $notion_NOTION_TOKEN` and `Notion-Version: 2026-03-11`, required for this surface. Key inputs on create: `mode`, `filename`, `content_type`. On send for multi-part transfers: the file bytes plus `part_number` (1-1000).
- Uploading is a create-then-send flow. Files over 20 MiB require `multi_part` mode: send each part with its `part_number`, then call `/complete`. Size caps are roughly 5 MiB on the free plan and 5 GiB on paid plans.
- The finished upload attaches by referencing its `file_upload` id in a file object (`{"type":"file_upload","file_upload":{"id":"<file_upload_id>"}}`) inside a block-append, page create or update, or a `files` page-property value. Those attach writes go through the normal MCP tools (`append-block-children`, `create-a-page`, `update-page-properties`), not another direct call.

### Limits

- A `Notion-Version` mismatch surfaces as a 400 validation error. An unshared parent returns 404/403. See `troubleshooting.md` §4 and §6.

### Source

| File | Type | Role |
|---|---|---|
| [`../ROUTER.md`](../../ROUTER.md) | Document | Routes the 5 API-gap capabilities to direct REST calls instead of an MCP tool. |
| [`api-gap-tools.md`](../api-gap-tools.md) | Document | Confirms all 5 endpoints, the required `2026-03-11` version pin and runnable curl/Code Mode examples. |
| [`../manual-testing-playbook/api-gap-fills/file-uploads.md`](../../manual-testing-playbook/api-gap-fills/file-uploads.md) | Playbook | Exercises create -> send -> attach against a scratch page. |
| [`../examples/README.md`](../../examples/README.md) | Document | Illustrates the shared Code Mode `call_tool_chain` pattern the attach step reuses. |

### Related

- [Views](#views): another direct-API gap fill with no MCP tool.
- [Page property items (non-truncated)](#page-property-items-non-truncated): direct-API gap fill for non-truncated property reads.

---

## Views

Use this to create, query and manage saved database views. The official Notion MCP has no view tool, so this gap fill (GAP-002) uses direct REST calls.

### How it works

- Views are Notion's saved table, board, list, calendar, timeline, gallery, form, chart, map and dashboard layouts over a database, each with its own filters and sorts.
- Prerequisites: `notion_NOTION_TOKEN` set in the environment, the target database or data source explicitly shared with the integration and outbound HTTPS permitted for the Code Mode `fetch()` path. Otherwise fall back to `curl` via Bash. No MCP manual registration is required for these calls.
- Invocation is a direct HTTPS call: `fetch()` inside `call_tool_chain` when the sandbox permits outbound HTTPS, else `curl` via Bash. `POST /v1/views` is confirmed general-availability (not beta) on its dedicated reference page. The remaining paths are confirmed via the API index. The full `parent` and filter, sort and config request-body schema for create and update is marked `VERIFY` in `references/api-gap-tools.md` §4. Confirm the live schema before hardcoding a non-trivial body.
- The REST API exposes 8 endpoints covering create, list, retrieve, update, delete, run-query, paginate-cached-results and delete-cached-query.

| Endpoint | Method | Purpose |
|---|---|---|
| `/v1/views` | POST | Create a view on a database |
| `/v1/databases/{database_id}/views` | GET | List all views in a database |
| `/v1/views/{view_id}` | GET | Retrieve one view |
| `/v1/views/{view_id}` | PATCH | Update a view's name, filter, sorts, or configuration |
| `/v1/views/{view_id}` | DELETE | Delete a view |
| `/v1/views/{view_id}/query` | POST | Execute the view's saved query and return results |
| `/v1/views/{view_id}/query_results` | GET | Paginate through cached query results |
| `/v1/views/{view_id}/query` | DELETE | Delete a cached view query |

- Every request carries `Authorization: Bearer $notion_NOTION_TOKEN` and `Notion-Version: 2026-03-11`. Key inputs on create: `parent` (a `data_source_id`), `type` and `name`. The full filter, sort and config object is `VERIFY`.
- The list path is nested under `databases`, not `/v1/views`. This is a common source of a wrong-endpoint 404. A view materializes a persisted, re-runnable filtered and sorted layout. For an ad-hoc, unsaved filtered read, `query-data-source` (an MCP tool) is the lighter-weight choice and needs no view object at all.

### Limits

- A `Notion-Version` mismatch or an unconfirmed create or update body surfaces as a 400 validation error. See `troubleshooting.md` §6.

### Source

| File | Type | Role |
|---|---|---|
| [`../ROUTER.md`](../../ROUTER.md) | Document | Routes the 5 API-gap capabilities to direct REST calls instead of an MCP tool. |
| [`api-gap-tools.md`](../api-gap-tools.md) | Document | Confirms all 8 view endpoints, the `2026-03-11` version pin and the create/query example, with the create/update body flagged `VERIFY`. |
| [`../manual-testing-playbook/api-gap-fills/views.md`](../../manual-testing-playbook/api-gap-fills/views.md) | Playbook | Exercises create -> list -> query -> delete against a scratch data source. |
| [`../examples/README.md`](../../examples/README.md) | Document | Illustrates the shared Code Mode `call_tool_chain` pattern and the data-source-vs-database distinction the `parent` field depends on. |

### Related

- [File uploads](#file-uploads): another direct-API gap fill with no MCP tool.
- [Page property items (non-truncated)](#page-property-items-non-truncated): direct-API gap fill for non-truncated property reads.

---

## Page property items (non-truncated)

Use this to read the full, non-truncated value of a paginated page property. It recovers what `retrieve-a-page` truncates past about 25 items (GAP-003).

### How it works

- The MCP's `retrieve-a-page` returns page properties, but the paginated property types `title`, `rich_text`, `relation` and `people` truncate at 25 references. The dedicated property-item endpoint returns the complete value by paginating with `start_cursor` and `page_size`.
- Prerequisites: `notion_NOTION_TOKEN` set in the environment, the target page explicitly shared with the integration and the `property_id` for the property in question. Take it from the page's data-source schema or from the property key returned by `retrieve-a-page`.
- Invocation is a single direct HTTPS GET call: `fetch()` inside `call_tool_chain`, or `curl` via Bash. It is confirmed on its own reference page. Confirm the exact response shape (a single `property_item` or a paginated list with `next_url`) against `references/api-gap-tools.md` §5 before parsing programmatically.

| Endpoint | Method | Purpose |
|---|---|---|
| `/v1/pages/{page_id}/properties/{property_id}` | GET | Retrieve one property item, with pagination for large values |

- Every request carries `Authorization: Bearer $notion_NOTION_TOKEN` and `Notion-Version: 2025-09-03`. The current reference also renders examples at `2026-03-11`. Either version resolves for this endpoint. Key inputs: `page_id`, `property_id`, `page_size` (recommend `100`) and `start_cursor` for continuation.
- Only `title`, `rich_text`, `relation` and `people` properties paginate. Every other property type returns its full value in one call regardless of size. Walk `start_cursor` until `has_more` is `false` to recover the complete set past the 25-item limit that `retrieve-a-page` silently truncates at. For any property that is not one of the four paginated types, `retrieve-a-page` (MCP) is already complete and this gap fill is unnecessary.

### Limits

- A `Notion-Version` mismatch surfaces as a 400 validation error. An unshared page returns 404/403. See `troubleshooting.md` §4 and §6.

### Source

| File | Type | Role |
|---|---|---|
| [`../ROUTER.md`](../../ROUTER.md) | Document | Routes the 5 API-gap capabilities to direct REST calls instead of an MCP tool. |
| [`api-gap-tools.md`](../api-gap-tools.md) | Document | Confirms the endpoint, the paginated property types, the `2025-09-03` version pin and a runnable curl example. |
| [`../manual-testing-playbook/api-gap-fills/page-property-items.md`](../../manual-testing-playbook/api-gap-fills/page-property-items.md) | Playbook | Compares a truncated `retrieve-a-page` read against the full direct-call result on a many-item relation. |
| [`../examples/README.md`](../../examples/README.md) | Document | Illustrates the shared Code Mode `call_tool_chain` pattern and the read-only preflight the comparison step reuses. |

### Related

- [File uploads](#file-uploads): another direct-API gap fill with no MCP tool.
- [Async-task polling](#async-task-polling): direct-API gap fill scoped to the local stdio backend.

---

## Async-task polling

Use this to poll the status of a long-running Notion operation, such as a large export or duplication, that returns a task id instead of a finished result (GAP-004).

### How it works

- Some Notion operations, notably page or database duplication, complete asynchronously and return a task id rather than a finished result. The local MCP server (`@notionhq/notion-mcp-server`) has no tool to poll that id. The remote Notion MCP backend (`https://mcp.notion.com/mcp`) exposes async-task tools natively, so this gap only exists on the headless local stdio backend.
- Prerequisites: `notion_NOTION_TOKEN` set in the environment and a `task_id` already produced by a triggering long-running operation. None of the 24 local MCP tools trigger an async duplication or export. A task id must come from elsewhere, for example the Notion UI's own "Duplicate" action, whose network call returns one, until a local trigger is confirmed.
- Invocation is a single direct HTTPS GET call: `fetch()` inside `call_tool_chain`, or `curl` via Bash. The dedicated reference page for this endpoint returned 404 on the confirmation date, so both the exact `Notion-Version` and the full status and result field set are `VERIFY`. See `references/api-gap-tools.md` §6.

| Endpoint | Method | Purpose |
|---|---|---|
| `/v1/async_tasks/{task_id}` | GET | Retrieve the status and result of an async task |

- The call carries `Authorization: Bearer $notion_NOTION_TOKEN` and `Notion-Version: 2026-03-11` (`VERIFY`, attributed to the current API surface via the research index, not a dedicated reference page). Key input: `task_id`.
- Poll until the returned status reports completion. Space repeated polls to stay under the roughly 3 requests per second budget (§8 of `api-gap-tools.md`). On the remote MCP backend, prefer its native async-task tool over this direct call. The direct call is specifically the local-backend workaround.

### Limits

- If no task id is available because no local trigger exists and the UI action was not exercised out of band, the gap cannot be demonstrated end-to-end. The scenario is a documented `SKIP`, not a fabricated pass.

### Source

| File | Type | Role |
|---|---|---|
| [`../ROUTER.md`](../../ROUTER.md) | Document | Routes the 5 API-gap capabilities to direct REST calls instead of an MCP tool. |
| [`api-gap-tools.md`](../api-gap-tools.md) | Document | Confirms the endpoint via the API index, flags the version pin and status schema `VERIFY` and gives a runnable curl example. |
| [`../manual-testing-playbook/api-gap-fills/async-task-polling.md`](../../manual-testing-playbook/api-gap-fills/async-task-polling.md) | Playbook | Polls a task id to completion, or documents the named SKIP blocker when no task id is available. |
| [`../examples/README.md`](../../examples/README.md) | Document | Illustrates the shared Code Mode `call_tool_chain` pattern the polling loop reuses. |

### Related

- [Page property items (non-truncated)](#page-property-items-non-truncated): another direct-API gap fill.
- [Daily notes](#daily-notes): a convention-based gap fill using only existing MCP tools.

---

## Daily notes

Use this to open or create today's dated page in a Daily Notes data source. Notion has no daily-notes endpoint, so this convention (GAP-005) implements it with existing MCP tools.

### How it works

- Notion has no daily-note concept and no endpoint for one. This is the one gap fill that is a knowledge-layer convention, not a direct-API call. It is implemented entirely with two MCP tools that already exist: `query-data-source` and `create-a-page`.
- Prerequisites: `notion_NOTION_TOKEN` set, the `notion` manual registered and a "Daily Notes" data source that already exists and is shared with the integration. It can be created once as scratch scaffolding via `create-a-data-source`.
- The pattern: maintain a dedicated "Daily Notes" data source whose title (or a `date` property) is the ISO date. There is no `Notion-Version` pin beyond the standard `2025-09-03` used by the two MCP tools involved. No direct REST call is involved at any step.
- The convention takes two existing MCP calls, in order:

1. `query-data-source`: filter the "Daily Notes" data source on today's date (title equals the ISO date, or a `date` property equals today).
2. If the result is empty, `create-a-page`: title = today's ISO date, parent = the "Daily Notes" data source.

- The query-then-create sequence is idempotent. Re-running it for the same date must resolve to the same single page, never a duplicate. The date format and the target data source id are fixed once for a given workspace, so every "today's note" request resolves through this same query-then-create path.

### Limits

- If the "Daily Notes" data source itself does not exist and cannot be created (for example, no writable scratch parent is available), the convention cannot be exercised. The operation is a documented `SKIP`, not a silently fabricated note.

### Source

| File | Type | Role |
|---|---|---|
| [`../ROUTER.md`](../../ROUTER.md) | Document | Routes the 5 API-gap capabilities, including this convention-based one, out of the raw MCP tool surface. |
| [`api-gap-tools.md`](../api-gap-tools.md) | Document | Confirms this is the one gap with no endpoint at all. It states the query-then-create pattern in full. |
| [`../manual-testing-playbook/api-gap-fills/daily-notes.md`](../../manual-testing-playbook/api-gap-fills/daily-notes.md) | Playbook | Exercises query -> create-if-absent -> re-query for idempotency against a scratch Daily Notes data source. |
| [`../examples/README.md`](../../examples/README.md) | Document | Illustrates the shared Code Mode `call_tool_chain` pattern for both the query and page-create calls this convention composes. |

### Related

- [Async-task polling](#async-task-polling): another gap fill scoped to the local backend.
- [Page property items (non-truncated)](#page-property-items-non-truncated): direct-API gap fill for non-truncated property reads.
