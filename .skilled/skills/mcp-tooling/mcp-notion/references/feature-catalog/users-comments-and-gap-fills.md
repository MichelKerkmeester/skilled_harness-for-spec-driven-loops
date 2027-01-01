---
title: "mcp-notion: USERS COMMENTS AND GAP FILLS"
description: "Feature catalog for USERS (3 TOOLS), COMMENTS (2 TOOLS) and API-GAP FILLS (5 DIRECT-API CAPABILITIES)."
version: 0.1.2.0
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

# mcp-notion: USERS COMMENTS AND GAP FILLS

**USERS (3 TOOLS)**

Workspace user directory and integration identity.

**COMMENTS (2 TOOLS)**

Page and discussion-thread comments.

**API-GAP FILLS (5 DIRECT-API CAPABILITIES)**

Five capabilities the MCP does not expose. Each is reachable with a direct Notion REST call using the same `NOTION_TOKEN`. These are **tooling gaps** — fillable — as opposed to the structural gaps (hard delete, full-text search, headless views on the remote backend) which are inherent and out of scope.

## List users

**List all users (`notion_list-all-users`)**

Enumerate every user in the connected Notion workspace, paginated, through the confirmed notion_list-all-users tool.

`notion_list-all-users` enumerates the workspace's users — both `person` and `bot` type objects — paginated. It is `USR-001`, the broadest of the three Users-domain tools alongside `retrieve-a-user` (`USR-002`) and `retrieve-bot-user` (`USR-003`).

The Code Mode callable form is `notion["notion_list-all-users"]` — bracket access, since the tool name's hyphen is not a valid JavaScript dot-identifier. Confirm the exact callable and input schema with `list_tools()` / `tool_info()` before hardcoding a call; the manual is not yet runtime-registered in this environment, so the name below is source-confirmed only, not runtime-confirmed.

### How It Works

The operator needs the `notion` manual registered in `.utcp_config.json` and `NOTION_TOKEN` set. Unlike page/block tools, no content-sharing step is required — user listing is scoped to the workspace, not to a shared page.

`notion_list-all-users` calls `GET /v1/users` under API version `2025-09-03`. `start_cursor` and `page_size` paginate the result; a full listing may need repeated calls following the returned `next_cursor` until `has_more` is `false`.

The response mixes `person` and `bot` type user objects in one array. An integration whose capabilities do not include "Read user information including email addresses" still receives user rows, but with narrowed fields (no email) rather than a 403 — check the integration's capabilities in the dashboard before concluding a missing field is a bug. Because the calling integration is always itself a member of the workspace, a real workspace should never return a fully empty array; an empty result here is unlikely, unlike the comment and search read tools, and should prompt re-checking the token rather than being treated as routine.

### Implementation

| File | Layer | Role |
|---|---|---|
| [`../ROUTER.md`](../../ROUTER.md) | Shared | Routes user-directory reads to the Users domain in the operation-to-tool table in section 3. |
| [`mcp-tools.md`](../mcp-tools.md) | Shared | Confirms the tool name, endpoint, API-version pin, and key inputs (§5 Users). |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| [`../manual-testing-playbook/users/list-all-users.md`](../../manual-testing-playbook/users/list-all-users.md) | Manual playbook | Exercises a read-only paginated user listing as a scratch-safe scenario. |
| [`../examples/README.md`](../../examples/README.md) | Reference | Documents the Code Mode invocation pattern and preflight before any Notion call. |

### Related

- [Retrieve a user](#retrieve-a-user) — targeted single-user read, typically sourced from this tool's results.
- [Retrieve your bot user](#retrieve-your-bot-user) — the integration's own identity, always present in this tool's results.

## Retrieve a user

**Retrieve a user (`notion_retrieve-a-user`)**

Read a single Notion workspace user by ID through the confirmed notion_retrieve-a-user tool.

`notion_retrieve-a-user` reads one user object by `user_id`. It is `USR-002`, the targeted counterpart to `list-all-users` (`USR-001`) in the three-tool Users domain.

The Code Mode callable form is `notion["notion_retrieve-a-user"]` — bracket access, since the tool name's hyphen is not a valid JavaScript dot-identifier. Confirm the exact callable and input schema with `list_tools()` / `tool_info()` before hardcoding a call; the manual is not yet runtime-registered in this environment, so the name below is source-confirmed only, not runtime-confirmed.

### How It Works

The operator needs the `notion` manual registered in `.utcp_config.json`, `NOTION_TOKEN` set, and a specific `user_id` already in hand — this tool has no discovery path of its own.

`notion_retrieve-a-user` calls `GET /v1/users/{user_id}` under API version `2025-09-03`. The only input is `user_id`; the response is a single `person` or `bot` type user object, matching the row shape returned by `list-all-users`.

Because this tool takes an opaque ID and nothing else, a valid `user_id` must always be sourced first — typically from `list-all-users` (§USR-001) or from `retrieve-bot-user` (§USR-003) when the target is the integration's own identity — never fabricated or guessed. A 404 means the ID does not exist or is not visible to the calling integration, matching the same "not shared" semantics as page/block 404s; user-read capability affects whether email/detail fields populate, matching `list-all-users`.

### Implementation

| File | Layer | Role |
|---|---|---|
| [`../ROUTER.md`](../../ROUTER.md) | Shared | Routes targeted user reads to the Users domain in the operation-to-tool table in section 3. |
| [`mcp-tools.md`](../mcp-tools.md) | Shared | Confirms the tool name, endpoint, API-version pin, and key inputs (§5 Users). |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| [`../manual-testing-playbook/users/retrieve-a-user.md`](../../manual-testing-playbook/users/retrieve-a-user.md) | Manual playbook | Exercises a targeted user read sourced from `list-all-users`, SKIP-able when no user ID is discoverable. |
| [`../examples/README.md`](../../examples/README.md) | Reference | Documents the Code Mode invocation pattern and preflight before any Notion call. |

### Related

- [List users](#list-users) — the usual source of the `user_id` this tool requires.
- [Retrieve your bot user](#retrieve-your-bot-user) — the no-input alternative when the target is the integration's own identity.

## Retrieve your bot user

**Retrieve your bot user (`notion_retrieve-bot-user`)**

Read the calling integration's own bot identity - the owner of NOTION_TOKEN - through the confirmed notion_retrieve-bot-user tool.

`notion_retrieve-bot-user` reads the integration's own bot user object — the identity behind the active `NOTION_TOKEN`. It is `USR-003`, the only Users-domain tool that takes no input.

This tool is the **connectivity and auth preflight for the entire mcp-notion mode**, and the **critical-path gate every other scenario in this mode depends on**: a successful call proves the token is valid and the manual is reachable before any page, block, data-source, comment, user, or search call is attempted. If this call fails, every other tool in the 24-tool inventory should be treated as blocked rather than tested independently.

The Code Mode callable form is `notion["notion_retrieve-bot-user"]` — bracket access, since the tool name's hyphen is not a valid JavaScript dot-identifier. Confirm the exact callable and input schema with `list_tools()` / `tool_info()` before hardcoding a call; the manual is not yet runtime-registered in this environment, so the name below is source-confirmed only, not runtime-confirmed.

### How It Works

The operator needs the `notion` manual registered in `.utcp_config.json` and `NOTION_TOKEN` set — nothing else. No page or database sharing is required, since this tool reads the integration's own identity, not workspace content, which is exactly why it doubles as the mode's cheapest and safest preflight call.

`notion_retrieve-bot-user` calls `GET /v1/users/me` under API version `2025-09-03` with no input. The response is a `bot` type user object carrying `bot.owner` (a workspace or user owner) and `bot.workspace_name`, alongside the standard user fields (`id`, `type`, `name`).

A 401 here means `NOTION_TOKEN` is missing or invalid — resolve that before attempting any other tool in any domain. Because this call needs no sharing state and no target ID, run it first whenever validating the mode end to end: it is the single cheapest signal that the whole Notion integration is reachable.

### Implementation

| File | Layer | Role |
|---|---|---|
| [`../ROUTER.md`](../../ROUTER.md) | Shared | Routes connectivity/auth preflight checks to the Users domain in the operation-to-tool table in section 3. |
| [`mcp-tools.md`](../mcp-tools.md) | Shared | Confirms the tool name, endpoint, API-version pin, and no-input contract (§5 Users). |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| [`../manual-testing-playbook/users/retrieve-bot-user.md`](../../manual-testing-playbook/users/retrieve-bot-user.md) | Manual playbook | Runs the no-input connectivity preflight as the critical-path gate for the mode's other scenarios. |
| [`../examples/README.md`](../../examples/README.md) | Reference | Documents the Code Mode invocation pattern and preflight before any Notion call. |

### Related

- [List users](#list-users) — the bot user always appears as one row in this tool's results.
- [Retrieve a user](#retrieve-a-user) — accepts this tool's returned `id` as a valid `user_id` input.

## Create a comment

**Create a comment (`notion_create-a-comment`)**

Add a page-level comment or reply to an existing discussion thread through the confirmed notion_create-a-comment tool.

`notion_create-a-comment` adds a comment to a Notion page or replies inside an existing discussion thread. It is `CMT-001`, one of the two tools in the Comments domain alongside `list-comments` (`CMT-002`) — the only comment-write tool in the 24-tool inventory.

The Code Mode callable form is `notion["notion_create-a-comment"]` — bracket access, since the tool name's hyphen is not a valid JavaScript dot-identifier. Confirm the exact callable and input schema with `list_tools()` / `tool_info()` before hardcoding a call; the manual is not yet runtime-registered in this environment, so the name below is source-confirmed only, not runtime-confirmed.

### How It Works

The operator needs the `notion` manual registered in `.utcp_config.json`, `NOTION_TOKEN` set in the Code Mode runtime, and the target page shared with the integration in the Notion UI, with the integration's comment capability enabled.

`notion_create-a-comment` calls `POST /v1/comments` under API version `2025-09-03`. `parent` is EITHER a `page_id` (starts a new comment thread on a page) OR a `discussion_id` (replies inside an existing thread) — never both in the same call. `rich_text` carries the comment body as Notion rich-text objects. The response is the created comment object, carrying its own `id` and the `discussion_id` the comment belongs to.

There is no comment-delete tool anywhere in the 24-tool inventory — resolving or removing a comment happens in the Notion UI, not via MCP, so a scratch comment created for testing should be cleaned up by archiving its parent scratch page instead. A `restricted_resource` or 403 usually means the page was never shared with the integration, or the integration's capabilities are too narrow for comment insert — widen capabilities in the integrations dashboard and re-share the page rather than retrying blindly.

### Implementation

| File | Layer | Role |
|---|---|---|
| [`../ROUTER.md`](../../ROUTER.md) | Shared | Routes comment writes to the Comments domain in the operation-to-tool table in section 3. |
| [`mcp-tools.md`](../mcp-tools.md) | Shared | Confirms the tool name, endpoint, API-version pin, and key inputs (§5 Comments). |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| [`../manual-testing-playbook/comments/create-a-comment.md`](../../manual-testing-playbook/comments/create-a-comment.md) | Manual playbook | Exercises a scratch-page create-comment-list-archive cycle as a scratch-safe scenario. |
| [`../examples/README.md`](../../examples/README.md) | Reference | Documents the Code Mode invocation pattern and preflight before any Notion call. |

### Related

- [Retrieve comments](#retrieve-comments) — reads back the comment this tool creates.

## Retrieve comments

**List comments (`notion_list-comments`)**

List the unresolved comments on a Notion page or block through the confirmed notion_list-comments tool.

`notion_list-comments` lists the unresolved comments attached to a page or block, paginated. It is `CMT-002`, the read counterpart to `create-a-comment` (`CMT-001`) in the two-tool Comments domain.

The Code Mode callable form is `notion["notion_list-comments"]` — bracket access, since the tool name's hyphen is not a valid JavaScript dot-identifier. Confirm the exact callable and input schema with `list_tools()` / `tool_info()` before hardcoding a call; the manual is not yet runtime-registered in this environment, so the name below is source-confirmed only, not runtime-confirmed.

### How It Works

The operator needs the `notion` manual registered in `.utcp_config.json`, `NOTION_TOKEN` set, and the target page or block shared with the integration in the Notion UI.

`notion_list-comments` calls `GET /v1/comments` under API version `2025-09-03`. `block_id` accepts either a page ID or a block ID (a page is itself a block for this purpose). `start_cursor` pages through results when more than one page of comments exists — matching the pagination pattern used by `retrieve-block-children` and `list-all-users`.

Only **unresolved** comments are returned — resolved or closed discussion threads are excluded, so an empty results array is a valid outcome once every thread on a page has been resolved, and must never be read as "the read failed" or padded with fabricated rows. Comments are listed top-level per the given `block_id`; whether replies within a discussion thread are separately paginated by this same call is not documented in the tool table — confirm the exact nesting shape with `tool_info()` before parsing a response programmatically.

### Implementation

| File | Layer | Role |
|---|---|---|
| [`../ROUTER.md`](../../ROUTER.md) | Shared | Routes comment reads to the Comments domain in the operation-to-tool table in section 3. |
| [`mcp-tools.md`](../mcp-tools.md) | Shared | Confirms the tool name, endpoint, API-version pin, and key inputs (§5 Comments). |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| [`../manual-testing-playbook/comments/list-comments.md`](../../manual-testing-playbook/comments/list-comments.md) | Manual playbook | Exercises a read-only comment listing against a known shared page as a scratch-safe scenario. |
| [`../examples/README.md`](../../examples/README.md) | Reference | Documents the Code Mode invocation pattern and preflight before any Notion call. |

### Related

- [Create a comment](#create-a-comment) — writes the comments this tool lists.

## File uploads

**File Uploads (direct API -- GAP-001)**

Direct Notion REST recipe (GAP-001) for uploading a file and attaching it to a page, block, cover/icon, or files property -- a capability the official Notion MCP does not expose.

The official Notion MCP has no file-upload tool. The REST API exposes 5 endpoints that cover the full lifecycle: create an upload, send its bytes, complete a multi-part transfer, retrieve one upload's status, and list uploads. Uploading is a create-then-send flow; the resulting `file_upload` id is then attached to a block, a page cover/icon, or a `files` property through the normal MCP write tools.

Invocation is a direct HTTPS call, either `fetch()` inside `call_tool_chain({ code: "..." })` (when outbound HTTPS is permitted in the Code Mode sandbox) or a `curl` shell call through Bash as the fallback. Confirm the exact request/response shape against `references/api-gap-tools.md` §3 before hardcoding a call -- the create, send, and complete endpoints are confirmed on their dedicated reference pages, retrieve and list are confirmed only via the API index.

### How It Works

Prerequisites: `notion_NOTION_TOKEN` set in the environment, the target page/block explicitly shared with the integration, and (for the Code Mode path) outbound HTTPS permitted in the sandbox -- otherwise fall back to `curl` via Bash. No MCP manual registration is required for the upload calls themselves, but attaching the finished upload does go through the registered `notion` manual.

| Endpoint | Method | Purpose |
|---|---|---|
| `/v1/file_uploads` | POST | Create an upload (`single_part`, `multi_part`, or `external_url` mode) |
| `/v1/file_uploads/{file_upload_id}/send` | POST | Send file bytes (`multipart/form-data`; add `part_number` for multi-part) |
| `/v1/file_uploads/{file_upload_id}/complete` | POST | Finalize a `multi_part` upload after all parts are sent |
| `/v1/file_uploads/{file_upload_id}` | GET | Retrieve one upload's status |
| `/v1/file_uploads` | GET | List uploads |

Every request carries `Authorization: Bearer $notion_NOTION_TOKEN` and `Notion-Version: 2026-03-11` (required for this surface). Key inputs: `mode`, `filename`, `content_type` on create; the file bytes plus `part_number` (1-1000) on send for multi-part transfers.

Files over 20 MiB require `multi_part` mode -- send each part with its `part_number`, then call `/complete`. Size caps are roughly 5 MiB on the free plan and 5 GiB on paid plans. The finished upload attaches by referencing its id in a file object (`{"type":"file_upload","file_upload":{"id":"<file_upload_id>"}}`) inside a block-append, page create/update, or a `files` page-property value -- those attach writes go through the normal MCP tools (`append-block-children`, `create-a-page`, `update-page-properties`), not another direct call.

A `Notion-Version` mismatch surfaces as a 400 validation error; an unshared parent returns 404/403. See `troubleshooting.md` §4 and §6.

### Implementation

| File | Layer | Role |
|---|---|---|
| [`../ROUTER.md`](../../ROUTER.md) | Shared | Routes the 5 API-gap capabilities to direct REST calls instead of an MCP tool. |
| [`api-gap-tools.md`](../api-gap-tools.md) | Shared | Confirms all 5 endpoints, the required `2026-03-11` version pin, and runnable curl/Code Mode examples. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| [`../manual-testing-playbook/api-gap-fills/file-uploads.md`](../../manual-testing-playbook/api-gap-fills/file-uploads.md) | Manual playbook | Exercises create -> send -> attach against a scratch page. |
| [`../examples/README.md`](../../examples/README.md) | Reference | Illustrates the shared Code Mode `call_tool_chain` pattern the attach step reuses. |

### Related

- [Views](#views) -- another direct-API gap fill with no MCP tool.
- [Page property items (non-truncated)](#page-property-items-non-truncated) -- direct-API gap fill for non-truncated property reads.

## Views

**Views (direct API -- GAP-002)**

Direct Notion REST recipe (GAP-002) for creating, querying, and managing saved database views -- a capability the official Notion MCP does not expose.

The official Notion MCP has no view tool. Views are Notion's saved table/board/list/calendar/timeline/gallery/form/chart/map/dashboard layouts over a database, each with its own filters and sorts. The REST API exposes a full CRUD-plus-query surface: 8 endpoints covering create, list, retrieve, update, delete, run-query, paginate-cached-results, and delete-cached-query.

Invocation is a direct HTTPS call (`fetch()` inside `call_tool_chain` when the sandbox permits outbound HTTPS, else `curl` via Bash). `POST /v1/views` is confirmed general-availability (not beta) on its dedicated reference page; the remaining paths are confirmed via the API index. The full `parent` and filter/sort/config request-body schema for create and update is marked `VERIFY` in `references/api-gap-tools.md` §4 -- confirm the live schema before hardcoding a non-trivial body.

### How It Works

Prerequisites: `notion_NOTION_TOKEN` set in the environment, the target database/data source explicitly shared with the integration, and outbound HTTPS permitted for the Code Mode `fetch()` path (else `curl` fallback via Bash). No MCP manual registration is required for these calls.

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

Every request carries `Authorization: Bearer $notion_NOTION_TOKEN` and `Notion-Version: 2026-03-11`. Key inputs on create: `parent` (a `data_source_id`), `type`, and `name`; the full filter/sort/config object is `VERIFY`.

Behavior notes: the list path is nested under `databases`, not `/v1/views` -- a common source of a wrong-endpoint 404. A view materializes a persisted, re-runnable filtered/sorted layout; for an ad-hoc, unsaved filtered read, `query-data-source` (an MCP tool) is the lighter-weight choice and needs no view object at all.

A `Notion-Version` mismatch or an unconfirmed create/update body surfaces as a 400 validation error. See `troubleshooting.md` §6.

### Implementation

| File | Layer | Role |
|---|---|---|
| [`../ROUTER.md`](../../ROUTER.md) | Shared | Routes the 5 API-gap capabilities to direct REST calls instead of an MCP tool. |
| [`api-gap-tools.md`](../api-gap-tools.md) | Shared | Confirms all 8 view endpoints, the `2026-03-11` version pin, and the create/query example, with the create/update body flagged `VERIFY`. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| [`../manual-testing-playbook/api-gap-fills/views.md`](../../manual-testing-playbook/api-gap-fills/views.md) | Manual playbook | Exercises create -> list -> query -> delete against a scratch data source. |
| [`../examples/README.md`](../../examples/README.md) | Reference | Illustrates the shared Code Mode `call_tool_chain` pattern and the data-source-vs-database distinction the `parent` field depends on. |

### Related

- [File uploads](#file-uploads) -- another direct-API gap fill with no MCP tool.
- [Page property items (non-truncated)](#page-property-items-non-truncated) -- direct-API gap fill for non-truncated property reads.

## Page property items (non-truncated)

**Page Property Items (direct API -- GAP-003)**

Direct Notion REST recipe (GAP-003) for reading the full, non-truncated value of a paginated page property -- recovers what retrieve-a-page truncates past ~25 items.

The MCP's `retrieve-a-page` returns page properties, but paginated property types -- `title`, `rich_text`, `relation`, and `people` -- truncate at 25 references. The dedicated property-item endpoint returns the complete, non-truncated value by paginating with `start_cursor` and `page_size`.

Invocation is a single direct HTTPS GET call (`fetch()` inside `call_tool_chain`, or `curl` via Bash), confirmed on its own reference page. Confirm the exact response shape (a single `property_item` or a paginated list with `next_url`) against `references/api-gap-tools.md` §5 before parsing programmatically.

### How It Works

Prerequisites: `notion_NOTION_TOKEN` set in the environment, the target page explicitly shared with the integration, and the `property_id` for the property in question (from the page's data-source schema, or from the property key returned by `retrieve-a-page`).

| Endpoint | Method | Purpose |
|---|---|---|
| `/v1/pages/{page_id}/properties/{property_id}` | GET | Retrieve one property item, with pagination for large values |

Every request carries `Authorization: Bearer $notion_NOTION_TOKEN` and `Notion-Version: 2025-09-03` (the current reference also renders examples at `2026-03-11`, and either resolves for this endpoint). Key inputs: `page_id`, `property_id`, `page_size` (recommend `100`), and `start_cursor` for continuation.

Behavior notes: only `title`, `rich_text`, `relation`, and `people` properties paginate; every other property type returns its full value in one call regardless of size. Walk `start_cursor` until `has_more` is `false` to recover the complete set past the ~25-item limit that `retrieve-a-page` silently truncates at. For any property that is not one of the four paginated types, `retrieve-a-page` (MCP) is already complete and this gap fill is unnecessary.

A `Notion-Version` mismatch surfaces as a 400 validation error; an unshared page returns 404/403. See `troubleshooting.md` §4 and §6.

### Implementation

| File | Layer | Role |
|---|---|---|
| [`../ROUTER.md`](../../ROUTER.md) | Shared | Routes the 5 API-gap capabilities to direct REST calls instead of an MCP tool. |
| [`api-gap-tools.md`](../api-gap-tools.md) | Shared | Confirms the endpoint, the paginated property types, the `2025-09-03` version pin, and a runnable curl example. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| [`../manual-testing-playbook/api-gap-fills/page-property-items.md`](../../manual-testing-playbook/api-gap-fills/page-property-items.md) | Manual playbook | Compares a truncated `retrieve-a-page` read against the full direct-call result on a many-item relation. |
| [`../examples/README.md`](../../examples/README.md) | Reference | Illustrates the shared Code Mode `call_tool_chain` pattern and the read-only preflight the comparison step reuses. |

### Related

- [File uploads](#file-uploads) -- another direct-API gap fill with no MCP tool.
- [Async-task polling](#async-task-polling) -- direct-API gap fill scoped to the local stdio backend.

## Async-task polling

**Async-Task Polling (direct API -- GAP-004)**

Direct Notion REST recipe (GAP-004) for polling the status of a long-running operation such as a large export or duplication -- a capability the local MCP backend does not expose.

Some Notion operations -- notably page or database duplication -- complete asynchronously and return a task id rather than a finished result. The **local** MCP server (`@notionhq/notion-mcp-server`) has no tool to poll that id; the **remote** Notion MCP backend (`https://mcp.notion.com/mcp`) exposes async-task tools natively, so this gap only exists on the headless local stdio backend.

Invocation is a single direct HTTPS GET call (`fetch()` inside `call_tool_chain`, or `curl` via Bash). The dedicated reference page for this endpoint returned 404 on the confirmation date, so both the exact `Notion-Version` and the full status/result field set are `VERIFY` -- see `references/api-gap-tools.md` §6.

### How It Works

Prerequisites: `notion_NOTION_TOKEN` set in the environment, and a `task_id` already produced by a triggering long-running operation. None of the 24 local MCP tools trigger an async duplication or export; a task id must come from elsewhere (for example, the Notion UI's own "Duplicate" action, whose network call returns one) until a local trigger is confirmed.

| Endpoint | Method | Purpose |
|---|---|---|
| `/v1/async_tasks/{task_id}` | GET | Retrieve the status and result of an async task |

The call carries `Authorization: Bearer $notion_NOTION_TOKEN` and `Notion-Version: 2026-03-11` (`VERIFY` -- attributed to the current API surface via the research index, not a dedicated reference page). Key input: `task_id`.

Behavior notes: poll until the returned status reports completion; space repeated polls to stay under the ~3 requests/second budget (§8 of `api-gap-tools.md`). On the **remote** MCP backend, prefer its native async-task tool over this direct call -- the direct call is specifically the local-backend workaround.

Fallback: if no task id is available (no local trigger, and the UI action was not exercised out of band), the gap cannot be demonstrated end-to-end and the scenario is a documented `SKIP`, not a fabricated pass.

### Implementation

| File | Layer | Role |
|---|---|---|
| [`../ROUTER.md`](../../ROUTER.md) | Shared | Routes the 5 API-gap capabilities to direct REST calls instead of an MCP tool. |
| [`api-gap-tools.md`](../api-gap-tools.md) | Shared | Confirms the endpoint via the API index, flags the version pin and status schema `VERIFY`, and gives a runnable curl example. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| [`../manual-testing-playbook/api-gap-fills/async-task-polling.md`](../../manual-testing-playbook/api-gap-fills/async-task-polling.md) | Manual playbook | Polls a task id to completion, or documents the named SKIP blocker when no task id is available. |
| [`../examples/README.md`](../../examples/README.md) | Reference | Illustrates the shared Code Mode `call_tool_chain` pattern the polling loop reuses. |

### Related

- [Page property items (non-truncated)](#page-property-items-non-truncated) -- another direct-API gap fill.
- [Daily notes](#daily-notes) -- a convention-based gap fill using only existing MCP tools.

## Daily notes

**Daily Notes (convention -- GAP-005)**

Knowledge-layer convention (GAP-005) for opening or creating today's dated page in a Daily Notes data source -- Notion has no daily-notes endpoint, so the mode implements it with existing MCP tools.

Notion has no daily-note concept and no endpoint for one. This is the one gap fill that is a **knowledge-layer convention**, not a direct-API call -- it is implemented entirely with two MCP tools that already exist: `query-data-source` and `create-a-page`.

The pattern: maintain a dedicated "Daily Notes" data source whose title (or a `date` property) is the ISO date. To open today's note, query that data source filtered on today's date; if a page exists, use it, otherwise create one titled with the date. No `Notion-Version` pin beyond the standard `2025-09-03` used by the two MCP tools involved.

### How It Works

Prerequisites: `notion_NOTION_TOKEN` set, the `notion` manual registered, and a "Daily Notes" data source that already exists and is shared with the integration (or is created once as scratch scaffolding via `create-a-data-source`).

The convention, in two existing MCP calls:

1. `query-data-source` -- filter the "Daily Notes" data source on today's date (title equals the ISO date, or a `date` property equals today).
2. If the result is empty, `create-a-page` -- title = today's ISO date, parent = the "Daily Notes" data source.

Behavior notes: the query-then-create sequence is idempotent -- re-running it for the same date must resolve to the same single page, never a duplicate. The date format and the target data source id are fixed once for a given workspace; every "today's note" request then resolves through this same query-then-create path. No direct REST call is involved at any step.

Fallback: if the "Daily Notes" data source itself does not exist and cannot be created (for example, no writable scratch parent is available), the convention cannot be exercised and the operation is a documented `SKIP`, not a silently fabricated note.

### Implementation

| File | Layer | Role |
|---|---|---|
| [`../ROUTER.md`](../../ROUTER.md) | Shared | Routes the 5 API-gap capabilities, including this convention-based one, out of the raw MCP tool surface. |
| [`api-gap-tools.md`](../api-gap-tools.md) | Shared | Confirms this is the one gap with no endpoint at all, and states the query-then-create pattern in full. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| [`../manual-testing-playbook/api-gap-fills/daily-notes.md`](../../manual-testing-playbook/api-gap-fills/daily-notes.md) | Manual playbook | Exercises query -> create-if-absent -> re-query for idempotency against a scratch Daily Notes data source. |
| [`../examples/README.md`](../../examples/README.md) | Reference | Illustrates the shared Code Mode `call_tool_chain` pattern for both the query and page-create calls this convention composes. |

### Related

- [Async-task polling](#async-task-polling) -- another gap fill scoped to the local backend.
- [Page property items (non-truncated)](#page-property-items-non-truncated) -- direct-API gap fill for non-truncated property reads.
