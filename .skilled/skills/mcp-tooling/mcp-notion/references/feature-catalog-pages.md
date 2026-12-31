---
title: "mcp-notion: PAGES (7 TOOLS)"
description: "Feature catalog for the PAGES (7 TOOLS) category of the mcp-notion skill."
version: 0.1.1.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
  - "Create a page"
  - "notion_create-a-page"
  - "create a new Notion page"
  - "Retrieve a page"
  - "notion_retrieve-a-page"
  - "read a Notion page's properties"
  - "Update page properties"
  - "notion_update-page-properties"
  - "patch a Notion page's properties"
  - "Archive a page"
  - "notion_archive-a-page"
  - "move a Notion page to trash"
  - "Move a page"
  - "notion_move-page"
  - "move a Notion page to a new parent"
  - "Retrieve page as Markdown"
  - "notion_retrieve-page-markdown"
  - "read a Notion page as Markdown"
  - "Update page via Markdown"
  - "notion_update-page-markdown"
  - "edit a Notion page with Markdown"
---

# mcp-notion: PAGES (7 TOOLS)

Page create/read/update, trash lifecycle, and Markdown round-trip.

## Create a page

**Create a page (`notion_create-a-page`)**

Create a new Notion page under a parent page or data source through the confirmed notion_create-a-page MCP tool.

`notion_create-a-page` is one of the Notion MCP server's 7 Pages tools (`mcp-tools.md` §5 Pages). It creates a new page under a parent — either an existing page (`page_id`) or a data source (`data_source_id`), the schema-holding child of a database in Notion API 2.0.0 — optionally seeding it with `properties`, `children` blocks, an `icon`, and a `cover`.

The Code Mode callable form is `notion["notion_create-a-page"]` — bracket access, not dot access, because the tool name contains hyphens (`notion.notion_create-a-page` parses as subtraction and is invalid JavaScript). VERIFY: confirm the exact callable and its input schema with `list_tools()` / `tool_info("notion.notion_create-a-page")` before hardcoding a call — the `notion` manual is source-confirmed only, not yet runtime-registered in this environment.

### How It Works

The operator needs the `notion` manual registered in `.utcp_config.json`, `NOTION_TOKEN` set to an internal integration token, and the target parent page or data source explicitly shared with that integration in the Notion UI — an unshared parent surfaces as a 404-style `restricted_resource`, not proof the parent is missing.

The call runs under API version `2025-09-03` against `POST /v1/pages`. `parent` accepts either `{ page_id }` or `{ data_source_id }` — never a `database_id` directly, since a database is only the container; the schema and rows live on its data source(s) (see `database-model.md`). `properties` must match the parent data source's schema when creating a row; a bare page under a parent page needs only a `title` property. `children` seeds initial block content in the same call, avoiding a follow-up `append-block-children` round trip.

If the manual is unregistered, the token is unset, or the parent is unshared, Code Mode surfaces a tool-not-found or 401/404 error — treat that as a setup gap, not as license to fabricate a page ID.

### Implementation

| File | Layer | Role |
|---|---|---|
| [`../ROUTER.md`](../ROUTER.md) | Shared | Routes page-creation requests to the MCP and states the headless backend selection. |
| [`mcp-tools.md`](mcp-tools.md) | Shared | Confirms the tool name, endpoint, parent shape, and API-version pin. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| [`../manual-testing-playbook/pages/create-a-page.md`](../manual-testing-playbook/pages/create-a-page.md) | Manual playbook | Creates a scratch page and archives it as cleanup. |
| [`../examples/README.md`](../examples/README.md) | Reference | Documents the Code Mode invocation pattern used by this scenario. |

### Related

- [Retrieve a page](#retrieve-a-page) — read back a page created by this tool.
- [Archive a page](#archive-a-page) — reversible cleanup counterpart used by playbook scenarios.

## Retrieve a page

**Retrieve a page (`notion_retrieve-a-page`)**

Read a Notion page's properties and metadata by ID through the confirmed notion_retrieve-a-page MCP tool.

`notion_retrieve-a-page` is one of the Notion MCP server's 7 Pages tools. It reads a single page's properties and metadata by `page_id`, with an optional `filter_properties` to narrow the response.

Code Mode callable: `notion["notion_retrieve-a-page"]`. VERIFY the exact callable and schema with `list_tools()` / `tool_info("notion.notion_retrieve-a-page")` before hardcoding — the manual is source-confirmed, not runtime-registered.

### How It Works

Needs the registered `notion` manual, `NOTION_TOKEN`, and the target page shared with the integration. Runs under API `2025-09-03` against `GET /v1/pages/{page_id}`.

Key behavior note: relation, rollup, and people properties truncate past roughly 25 items in the returned payload — a structural read limit, not a bug. Retrieving the full paginated value for a truncated property requires the direct-API page-property-item gap fill documented in `api-gap-tools.md`, not this tool. An empty or minimal property set on a bare page is a valid outcome, never evidence to fabricate additional properties.

A missing or unshared page returns a 404-style `restricted_resource` — treat it as a sharing gap, not proof the page does not exist.

### Implementation

| File | Layer | Role |
|---|---|---|
| [`../ROUTER.md`](../ROUTER.md) | Shared | Routes structured page reads to the MCP when prerequisites are met. |
| [`mcp-tools.md`](mcp-tools.md) | Shared | Confirms the tool name, endpoint, and the ~25-item truncation behavior. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| [`../manual-testing-playbook/pages/retrieve-a-page.md`](../manual-testing-playbook/pages/retrieve-a-page.md) | Manual playbook | Reads a scratch page's properties as a read-only scenario. |
| [`../examples/README.md`](../examples/README.md) | Reference | Documents the Code Mode invocation pattern used by this scenario. |

### Related

- [Create a page](#create-a-page) — creates the page this tool reads back.
- [Fetch page as Markdown](#fetch-page-as-markdown) — token-efficient alternative for full page content.

## Update page properties

**Update page properties (`notion_update-page-properties`)**

Patch a Notion page's property values, icon, or cover through the confirmed notion_update-page-properties MCP tool.

`notion_update-page-properties` patches a page's property values, icon, cover, or trash state by `page_id`. It is the general-purpose page-metadata edit tool — distinct from `notion_update-page-markdown`, which edits block content rather than properties.

Code Mode callable: `notion["notion_update-page-properties"]`. VERIFY the callable and schema with `list_tools()` / `tool_info("notion.notion_update-page-properties")` before hardcoding.

### How It Works

Needs the registered `notion` manual, `NOTION_TOKEN`, and the target page shared with the integration. Runs under API `2025-09-03` against `PATCH /v1/pages/{page_id}`.

Only the properties supplied in the call change — omitted properties are left untouched, so a partial-property patch is safe and does not need to restate the full schema. `properties` values must match the parent data source's property types (see `property-types.md`). The same endpoint can also flip `archived`/`in_trash`, but `notion_archive-a-page` is the dedicated tool for that lifecycle transition and should be preferred when the intent is purely archive/restore.

### Implementation

| File | Layer | Role |
|---|---|---|
| [`../ROUTER.md`](../ROUTER.md) | Shared | Routes property-update requests to the MCP. |
| [`mcp-tools.md`](mcp-tools.md) | Shared | Confirms the tool name, endpoint, and partial-update behavior. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| [`../manual-testing-playbook/pages/update-page-properties.md`](../manual-testing-playbook/pages/update-page-properties.md) | Manual playbook | Creates a scratch page, patches one property, and archives it as cleanup. |
| [`../examples/README.md`](../examples/README.md) | Reference | Documents the Code Mode invocation pattern used by this scenario. |

### Related

- [Create a page](#create-a-page) — creates the scratch page this tool patches.
- [Archive a page](#archive-a-page) — dedicated tool for the archive/restore lifecycle transition.

## Archive a page

**Archive a page (`notion_archive-a-page`)**

Move a Notion page to trash — a reversible soft delete — through the confirmed notion_archive-a-page MCP tool.

`notion_archive-a-page` moves a page to trash by setting `archived: true` (a `PATCH` on `page_id`). This is Notion's only delete lifecycle for a page — there is no hard-delete endpoint, so archiving is always reversible from the Notion UI or a follow-up `notion_update-page-properties` call with `archived: false`.

Code Mode callable: `notion["notion_archive-a-page"]`. VERIFY the callable and schema with `list_tools()` / `tool_info("notion.notion_archive-a-page")` before hardcoding.

### How It Works

Needs the registered `notion` manual, `NOTION_TOKEN`, and the target page shared with the integration. Runs under API `2025-09-03` against `PATCH /v1/pages/{page_id}` with `archived: true`.

Behavior note: this is the standard scratch-cleanup step for every mutating playbook scenario in this category — a scenario that creates a scratch page always archives it afterward rather than leaving orphaned content in the workspace. Because there is no hard delete, a "cleanup" claim is only true once archival is confirmed by a follow-up `notion_retrieve-a-page` read showing `archived: true` (or equivalent `in_trash` state), not merely by the archive call returning without error.

### Implementation

| File | Layer | Role |
|---|---|---|
| [`../SKILL.md`](../SKILL.md) | Shared | States the no-hard-delete, reversible-trash model. |
| [`mcp-tools.md`](mcp-tools.md) | Shared | Confirms the tool name, endpoint, and payload shape. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| [`../manual-testing-playbook/pages/archive-a-page.md`](../manual-testing-playbook/pages/archive-a-page.md) | Manual playbook | Creates a scratch page and archives it, confirming reversible trash state. |
| [`../examples/README.md`](../examples/README.md) | Reference | Documents the Code Mode invocation pattern used by this scenario. |

### Related

- [Create a page](#create-a-page) — creates the scratch page this tool archives.
- [Move a page](#move-a-page) — the other page-lifecycle mutation covered by this category.

## Move a page

**Move a page (`notion_move-page`)**

Move a Notion page to a different parent page or data source through the confirmed notion_move-page MCP tool.

`notion_move-page` relocates an existing page to a new parent — either another page (`page_id`) or a data source (`data_source_id`) — without recreating its content or properties.

Code Mode callable: `notion["notion_move-page"]`. VERIFY the callable and schema with `list_tools()` / `tool_info("notion.notion_move-page")` before hardcoding.

### How It Works

Needs the registered `notion` manual, `NOTION_TOKEN`, and both the page and the destination parent shared with the integration. Runs under API `2025-09-03` against `POST /v1/pages/{page_id}/move`.

Behavior note: moving a page into a data source may require its properties to satisfy the destination schema (see `property-types.md`); moving between two plain pages carries no schema constraint. A move does not create a new page ID — the same `page_id` persists under the new parent, so a post-move `notion_retrieve-a-page` read is the way to confirm the parent changed, not a diff of IDs.

### Implementation

| File | Layer | Role |
|---|---|---|
| [`../ROUTER.md`](../ROUTER.md) | Shared | Routes page-reorganization requests to the MCP. |
| [`mcp-tools.md`](mcp-tools.md) | Shared | Confirms the tool name, endpoint, and parent shape. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| [`../manual-testing-playbook/pages/move-page.md`](../manual-testing-playbook/pages/move-page.md) | Manual playbook | Creates a scratch page, moves it to a second scratch parent, and archives it as cleanup. |
| [`../examples/README.md`](../examples/README.md) | Reference | Documents the Code Mode invocation pattern used by this scenario. |

### Related

- [Create a page](#create-a-page) — creates the scratch page this tool relocates.
- [Archive a page](#archive-a-page) — cleanup step run after the move.

## Fetch page as Markdown

**Retrieve page as Markdown (`notion_retrieve-page-markdown`)**

Read a Notion page's block content as token-efficient Markdown through the confirmed notion_retrieve-page-markdown MCP tool.

`notion_retrieve-page-markdown` renders a page's block content as Markdown in one call — the most token-efficient way to read a page's body, avoiding a paginated `retrieve-block-children` walk of individual block objects.

Code Mode callable: `notion["notion_retrieve-page-markdown"]`. VERIFY the callable and schema with `list_tools()` / `tool_info("notion.notion_retrieve-page-markdown")` before hardcoding.

### How It Works

Needs the registered `notion` manual, `NOTION_TOKEN`, and the target page shared with the integration. Runs under `GET /v1/pages/{page_id}/markdown` and **requires API version `2026-03-11`** — the `2025-09-03` pin used by the other 22 tools does not expose this endpoint, and a call pinned to the older version fails with a 400.

Behavior note: this reads block content, not page properties — pair it with `notion_retrieve-a-page` when both the property values and the body are needed. An empty page returns an empty or near-empty Markdown body; that is a valid outcome, never evidence to fabricate content.

### Implementation

| File | Layer | Role |
|---|---|---|
| [`../SKILL.md`](../SKILL.md) | Shared | States the markdown round-trip tools' API-version requirement. |
| [`mcp-tools.md`](mcp-tools.md) | Shared | Confirms the tool name, endpoint, and the `2026-03-11` version pin. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| [`../manual-testing-playbook/pages/retrieve-page-markdown.md`](../manual-testing-playbook/pages/retrieve-page-markdown.md) | Manual playbook | Reads a scratch page's content as Markdown as a read-only scenario. |
| [`../examples/README.md`](../examples/README.md) | Reference | Documents the Code Mode invocation pattern used by this scenario. |

### Related

- [Update page from Markdown](#update-page-from-markdown) — write counterpart of the Markdown round trip.
- [Retrieve a page](#retrieve-a-page) — reads properties/metadata rather than block content.

## Update page from Markdown

**Update page via Markdown (`notion_update-page-markdown`)**

Edit a Notion page's block content via Markdown — full replace or find-and-replace — through the confirmed notion_update-page-markdown MCP tool.

`notion_update-page-markdown` writes Markdown content into a page's blocks, in one of two modes: `replace_content` for a full-page replace, or `update_content` for a targeted find-and-replace against existing content.

Code Mode callable: `notion["notion_update-page-markdown"]`. VERIFY the callable and schema with `list_tools()` / `tool_info("notion.notion_update-page-markdown")` before hardcoding.

### How It Works

Needs the registered `notion` manual, `NOTION_TOKEN`, and the target page shared with the integration. Runs under `PATCH /v1/pages/{page_id}/markdown` and **requires API version `2026-03-11`**, matching `notion_retrieve-page-markdown`; a call pinned to `2025-09-03` fails.

Behavior note: `replace_content` discards the page's existing block content, so a find-and-replace intent should use `update_content` instead of a full replace. Pair with `notion_retrieve-page-markdown` before writing to confirm current content, and again afterward to confirm the write landed as expected — do not assume success from the write call's return alone without a follow-up read on a scratch page.

### Implementation

| File | Layer | Role |
|---|---|---|
| [`../SKILL.md`](../SKILL.md) | Shared | States the markdown round-trip tools' API-version requirement. |
| [`mcp-tools.md`](mcp-tools.md) | Shared | Confirms the tool name, endpoint, `replace_content`/`update_content` inputs, and the `2026-03-11` version pin. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| [`../manual-testing-playbook/pages/update-page-markdown.md`](../manual-testing-playbook/pages/update-page-markdown.md) | Manual playbook | Creates a scratch page, writes Markdown content, reads it back, and archives as cleanup. |
| [`../examples/README.md`](../examples/README.md) | Reference | Documents the Code Mode invocation pattern used by this scenario. |

### Related

- [Fetch page as Markdown](#fetch-page-as-markdown) — read counterpart of the Markdown round trip.
- [Create a page](#create-a-page) — creates the scratch page this tool edits.
