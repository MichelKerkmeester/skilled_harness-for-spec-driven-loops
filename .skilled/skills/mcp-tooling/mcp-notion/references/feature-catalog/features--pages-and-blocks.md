---
title: "mcp-notion: PAGES AND BLOCKS"
description: "Feature catalog for PAGES (7 TOOLS) and BLOCKS (5 TOOLS)."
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
  - "Retrieve a block"
  - "notion_retrieve-a-block"
  - "read a single Notion block by ID"
  - "Retrieve block children"
  - "notion_retrieve-block-children"
  - "list a Notion page's child blocks"
  - "Append block children"
  - "notion_append-block-children"
  - "add content blocks to a Notion page"
  - "Update a block"
  - "notion_update-a-block"
  - "edit a Notion block's content"
  - "Delete a block"
  - "notion_delete-a-block"
  - "trash a Notion block"
---

# mcp-notion: PAGES AND BLOCKS

**PAGES (7 TOOLS)**

Page create/read/update, trash lifecycle, and Markdown round-trip.

**BLOCKS (5 TOOLS)**

Block-level content read and mutation. Blocks are the paragraphs, headings, lists, and embeds that make up page content.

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
| [`../ROUTER.md`](../../ROUTER.md) | Shared | Routes page-creation requests to the MCP and states the headless backend selection. |
| [`mcp-tools.md`](../mcp-tools.md) | Shared | Confirms the tool name, endpoint, parent shape, and API-version pin. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| [`../manual-testing-playbook/pages/create-a-page.md`](../../manual-testing-playbook/pages/create-a-page.md) | Manual playbook | Creates a scratch page and archives it as cleanup. |
| [`../examples/README.md`](../../examples/README.md) | Reference | Documents the Code Mode invocation pattern used by this scenario. |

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
| [`../ROUTER.md`](../../ROUTER.md) | Shared | Routes structured page reads to the MCP when prerequisites are met. |
| [`mcp-tools.md`](../mcp-tools.md) | Shared | Confirms the tool name, endpoint, and the ~25-item truncation behavior. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| [`../manual-testing-playbook/pages/retrieve-a-page.md`](../../manual-testing-playbook/pages/retrieve-a-page.md) | Manual playbook | Reads a scratch page's properties as a read-only scenario. |
| [`../examples/README.md`](../../examples/README.md) | Reference | Documents the Code Mode invocation pattern used by this scenario. |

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
| [`../ROUTER.md`](../../ROUTER.md) | Shared | Routes property-update requests to the MCP. |
| [`mcp-tools.md`](../mcp-tools.md) | Shared | Confirms the tool name, endpoint, and partial-update behavior. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| [`../manual-testing-playbook/pages/update-page-properties.md`](../../manual-testing-playbook/pages/update-page-properties.md) | Manual playbook | Creates a scratch page, patches one property, and archives it as cleanup. |
| [`../examples/README.md`](../../examples/README.md) | Reference | Documents the Code Mode invocation pattern used by this scenario. |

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
| [`../SKILL.md`](../../SKILL.md) | Shared | States the no-hard-delete, reversible-trash model. |
| [`mcp-tools.md`](../mcp-tools.md) | Shared | Confirms the tool name, endpoint, and payload shape. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| [`../manual-testing-playbook/pages/archive-a-page.md`](../../manual-testing-playbook/pages/archive-a-page.md) | Manual playbook | Creates a scratch page and archives it, confirming reversible trash state. |
| [`../examples/README.md`](../../examples/README.md) | Reference | Documents the Code Mode invocation pattern used by this scenario. |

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
| [`../ROUTER.md`](../../ROUTER.md) | Shared | Routes page-reorganization requests to the MCP. |
| [`mcp-tools.md`](../mcp-tools.md) | Shared | Confirms the tool name, endpoint, and parent shape. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| [`../manual-testing-playbook/pages/move-page.md`](../../manual-testing-playbook/pages/move-page.md) | Manual playbook | Creates a scratch page, moves it to a second scratch parent, and archives it as cleanup. |
| [`../examples/README.md`](../../examples/README.md) | Reference | Documents the Code Mode invocation pattern used by this scenario. |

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
| [`../SKILL.md`](../../SKILL.md) | Shared | States the markdown round-trip tools' API-version requirement. |
| [`mcp-tools.md`](../mcp-tools.md) | Shared | Confirms the tool name, endpoint, and the `2026-03-11` version pin. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| [`../manual-testing-playbook/pages/retrieve-page-markdown.md`](../../manual-testing-playbook/pages/retrieve-page-markdown.md) | Manual playbook | Reads a scratch page's content as Markdown as a read-only scenario. |
| [`../examples/README.md`](../../examples/README.md) | Reference | Documents the Code Mode invocation pattern used by this scenario. |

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
| [`../SKILL.md`](../../SKILL.md) | Shared | States the markdown round-trip tools' API-version requirement. |
| [`mcp-tools.md`](../mcp-tools.md) | Shared | Confirms the tool name, endpoint, `replace_content`/`update_content` inputs, and the `2026-03-11` version pin. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| [`../manual-testing-playbook/pages/update-page-markdown.md`](../../manual-testing-playbook/pages/update-page-markdown.md) | Manual playbook | Creates a scratch page, writes Markdown content, reads it back, and archives as cleanup. |
| [`../examples/README.md`](../../examples/README.md) | Reference | Documents the Code Mode invocation pattern used by this scenario. |

### Related

- [Fetch page as Markdown](#fetch-page-as-markdown) — read counterpart of the Markdown round trip.
- [Create a page](#create-a-page) — creates the scratch page this tool edits.

## Retrieve a block

**Retrieve a block (`notion_retrieve-a-block`)**

Read a single Notion block object by ID through the confirmed notion_retrieve-a-block tool.

`notion_retrieve-a-block` reads one Notion block object — a paragraph, heading, list item, or embed — by its `block_id`. It is the block-level counterpart to `retrieve-a-page`: one ID in, one block object out, with no children expansion.

The Code Mode callable form is `notion["notion_retrieve-a-block"]` — bracket access, since the tool name's hyphen is not a valid JavaScript dot-identifier. Confirm the exact callable and input schema with `list_tools()` / `tool_info()` before hardcoding a call; the manual is not yet runtime-registered in this environment, so the name below is source-confirmed only, not runtime-confirmed.

### How It Works

The operator needs the `notion` manual registered in `.utcp_config.json`, `NOTION_TOKEN` set in the Code Mode runtime, and the block's parent page shared with the integration in the Notion UI.

`notion_retrieve-a-block` calls `GET /v1/blocks/{block_id}` under API version `2025-09-03`, the pin shared by every non-markdown tool. The only required input is `block_id`; the response is a single block object carrying its `type`, the type-specific payload (e.g. `paragraph.rich_text`), and metadata such as `has_children` and `archived`.

`has_children: true` means the block has nested content that this call does not return — follow up with `retrieve-block-children` (`BLK-002`) against the same `block_id` to read them. A `restricted_resource` or 404-style error usually means the block's page was never shared with the integration, not that the block does not exist; re-share the page in the Notion UI and retry rather than fabricating a block object.

### Implementation

| File | Layer | Role |
|---|---|---|
| [`../ROUTER.md`](../../ROUTER.md) | Shared | Routes block-level reads to the Blocks domain in the operation-to-tool table in section 3. |
| [`mcp-tools.md`](../mcp-tools.md) | Shared | Confirms the tool name, endpoint, API-version pin, and key inputs (§5 Blocks). |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| [`../manual-testing-playbook/blocks/retrieve-a-block.md`](../../manual-testing-playbook/blocks/retrieve-a-block.md) | Manual playbook | Exercises a scratch-page block read as a scratch-safe scenario. |
| [`../examples/README.md`](../../examples/README.md) | Reference | Documents the Code Mode invocation pattern and preflight before any Notion call. |

### Related

- [Retrieve block children](#retrieve-block-children) — paginated listing of a block's or page's children.
- [Update a block](#update-a-block) — mutates the same block object this tool reads.

## Retrieve block children

**Retrieve block children (`notion_retrieve-block-children`)**

List a page's or block's child blocks, paginated, through the confirmed notion_retrieve-block-children tool.

`notion_retrieve-block-children` lists the child blocks of a page or block — the ordered content that makes up a page body: paragraphs, headings, lists, embeds, and nested blocks. A page's top-level content is itself a list of child blocks under the page ID, so this tool doubles as "read a page's content" at the block-object level.

The Code Mode callable form is `notion["notion_retrieve-block-children"]` — bracket access, since the tool name's hyphen is not a valid JavaScript dot-identifier. Confirm the exact callable and input schema with `list_tools()` / `tool_info()` before hardcoding a call; the manual is not yet runtime-registered in this environment, so the name below is source-confirmed only, not runtime-confirmed.

### How It Works

The operator needs the `notion` manual registered in `.utcp_config.json`, `NOTION_TOKEN` set in the Code Mode runtime, and the parent page shared with the integration in the Notion UI.

`notion_retrieve-block-children` calls `GET /v1/blocks/{block_id}/children` under API version `2025-09-03`. Inputs are `block_id` (a page ID or a block ID), plus the pagination pair `start_cursor` and `page_size`. The response returns a `results` array of block objects, `has_more`, and `next_cursor`.

**Pagination is required for completeness.** A single call may return only a page of results; a full listing needs repeated calls, feeding each response's `next_cursor` into the next call's `start_cursor`, until `has_more` is `false`. An empty `results` array (`[]`) is a valid outcome for a block with no children — never fabricate rows to fill it. For token-efficient full-page reads, `retrieve-page-markdown` (Pages domain) is usually a better fit than paging through raw block objects; use this tool when block-level structure or IDs are specifically needed (e.g. before `update-a-block` or `delete-a-block`).

### Implementation

| File | Layer | Role |
|---|---|---|
| [`../ROUTER.md`](../../ROUTER.md) | Shared | Routes block-listing reads to the Blocks domain in the operation-to-tool table in section 3. |
| [`mcp-tools.md`](../mcp-tools.md) | Shared | Confirms the tool name, endpoint, API-version pin, and pagination inputs (§5 Blocks). |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| [`../manual-testing-playbook/blocks/retrieve-block-children.md`](../../manual-testing-playbook/blocks/retrieve-block-children.md) | Manual playbook | Exercises a scratch-page children listing as a scratch-safe scenario. |
| [`../examples/README.md`](../../examples/README.md) | Reference | Documents the Code Mode invocation pattern and preflight before any Notion call. |

### Related

- [Retrieve a block](#retrieve-a-block) — single-block read counterpart of this listing call.
- [Append block children](#append-block-children) — writes new children to the same parent this tool lists.

## Append block children

**Append block children (`notion_append-block-children`)**

Add one or more blocks to a page or block through the confirmed notion_append-block-children tool.

`notion_append-block-children` adds one or more new blocks to a page or block, in one call. This is the primary way to write page content directly at the block-object level — a paragraph, a heading, a bulleted list item, or several of these at once, all in a single request.

The Code Mode callable form is `notion["notion_append-block-children"]` — bracket access, since the tool name's hyphen is not a valid JavaScript dot-identifier. Confirm the exact callable and input schema with `list_tools()` / `tool_info()` before hardcoding a call; the manual is not yet runtime-registered in this environment, so the name below is source-confirmed only, not runtime-confirmed.

### How It Works

The operator needs the `notion` manual registered in `.utcp_config.json`, `NOTION_TOKEN` set in the Code Mode runtime, and the parent page shared with the integration in the Notion UI with insert capability.

`notion_append-block-children` calls `PATCH /v1/blocks/{block_id}/children` under API version `2025-09-03`. Inputs are `block_id` (the parent page or block), `children` (an array of block objects, each keyed by its `type`), and an optional `after` (the ID of an existing child to insert after — omit to append at the end). The response returns the newly created block objects, including their IDs.

Because `children` accepts multiple block objects in one call, a caller can build an entire section — heading plus several paragraphs — in a single request rather than one call per block. New blocks always land at the end unless `after` is supplied. This is the tool a scratch-safe write scenario uses to give a freshly created scratch page real block content (and therefore a real `block_id`) for the mutating Blocks scenarios to exercise.

### Implementation

| File | Layer | Role |
|---|---|---|
| [`../ROUTER.md`](../../ROUTER.md) | Shared | Routes block-append writes to the Blocks domain in the operation-to-tool table in section 3. |
| [`mcp-tools.md`](../mcp-tools.md) | Shared | Confirms the tool name, endpoint, API-version pin, and key inputs (§5 Blocks). |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| [`../manual-testing-playbook/blocks/append-block-children.md`](../../manual-testing-playbook/blocks/append-block-children.md) | Manual playbook | Exercises a scratch-page append, then reversible cleanup, as a scratch-safe scenario. |
| [`../examples/README.md`](../../examples/README.md) | Reference | Documents the page-create-plus-append Code Mode pattern (§3.1). |

### Related

- [Retrieve block children](#retrieve-block-children) — reads back the children this tool writes.
- [Update a block](#update-a-block) — edits a block already appended by this tool.

## Update a block

**Update a block (`notion_update-a-block`)**

Edit a block's type-specific content or archive it through the confirmed notion_update-a-block tool.

`notion_update-a-block` edits an existing block's content, or moves it to trash by setting `archived: true`. It is the block-level counterpart to `update-page-properties`: one block ID, a type-specific payload, in place.

The Code Mode callable form is `notion["notion_update-a-block"]` — bracket access, since the tool name's hyphen is not a valid JavaScript dot-identifier. Confirm the exact callable and input schema with `list_tools()` / `tool_info()` before hardcoding a call; the manual is not yet runtime-registered in this environment, so the name below is source-confirmed only, not runtime-confirmed.

### How It Works

The operator needs the `notion` manual registered in `.utcp_config.json`, `NOTION_TOKEN` set in the Code Mode runtime, and the block's parent page shared with the integration in the Notion UI with update capability.

`notion_update-a-block` calls `PATCH /v1/blocks/{block_id}` under API version `2025-09-03`. The required input is `block_id`; the payload is **block-type-specific** — a paragraph block takes a `paragraph.rich_text` field, a heading block takes `heading_2.rich_text`, and so on, matching the block's existing `type`. The optional `archived: true` field moves the block to trash instead of editing its content.

Because the payload shape depends on the target block's type, confirm the block's current `type` (via `retrieve-a-block`, `BLK-001`) before composing an update, rather than guessing the field name. `archived: true` mirrors the page-level archive model: reversible, not a hard delete — `archived: false` restores it. A 404/`restricted_resource` error usually means the block's page was never shared with the integration.

### Implementation

| File | Layer | Role |
|---|---|---|
| [`../ROUTER.md`](../../ROUTER.md) | Shared | Routes block-level edits to the Blocks domain in the operation-to-tool table in section 3. |
| [`mcp-tools.md`](../mcp-tools.md) | Shared | Confirms the tool name, endpoint, API-version pin, and type-specific payload note (§5 Blocks). |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| [`../manual-testing-playbook/blocks/update-a-block.md`](../../manual-testing-playbook/blocks/update-a-block.md) | Manual playbook | Exercises a scratch-page block edit, then reversible cleanup, as a scratch-safe scenario. |
| [`../examples/README.md`](../../examples/README.md) | Reference | Documents the Code Mode invocation pattern and preflight before any Notion call. |

### Related

- [Retrieve a block](#retrieve-a-block) — confirms the block's current `type` before an update.
- [Delete a block](#delete-a-block) — the dedicated trash shortcut for the same reversible model.

## Delete a block

**Delete a block (`notion_delete-a-block`)**

Move a block to trash through the confirmed notion_delete-a-block tool, mirroring the page archive model.

`notion_delete-a-block` moves a single block to trash by ID. Despite the name, it is a **reversible soft delete** — Notion has no hard-delete endpoint for blocks, matching the page-level `archive-a-page` model.

The Code Mode callable form is `notion["notion_delete-a-block"]` — bracket access, since the tool name's hyphen is not a valid JavaScript dot-identifier. Confirm the exact callable and input schema with `list_tools()` / `tool_info()` before hardcoding a call; the manual is not yet runtime-registered in this environment, so the name below is source-confirmed only, not runtime-confirmed.

### How It Works

The operator needs the `notion` manual registered in `.utcp_config.json`, `NOTION_TOKEN` set in the Code Mode runtime, and the block's parent page shared with the integration in the Notion UI with update capability.

`notion_delete-a-block` calls `DELETE /v1/blocks/{block_id}` under API version `2025-09-03`. The only input is `block_id`; the response returns the now-archived block object with `archived: true`.

This is functionally equivalent to calling `update-a-block` (`BLK-004`) with `archived: true`, exposed as its own dedicated endpoint. Because it is reversible trash, not permanent removal, a scratch-safe scenario can restore a block afterward by calling `update-a-block` with `archived: false` — or simply rely on archiving the whole scratch parent page as cleanup, since Notion trash retains the block tree underneath it. Treat "deleted" in this tool's name as "trashed," never as "gone."

### Implementation

| File | Layer | Role |
|---|---|---|
| [`../ROUTER.md`](../../ROUTER.md) | Shared | Routes block trash operations to the Blocks domain in the operation-to-tool table in section 3. |
| [`mcp-tools.md`](../mcp-tools.md) | Shared | Confirms the tool name, endpoint, API-version pin, and the no-hard-delete note (§5 Blocks). |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| [`../manual-testing-playbook/blocks/delete-a-block.md`](../../manual-testing-playbook/blocks/delete-a-block.md) | Manual playbook | Exercises a scratch-page block trash, then reversible cleanup, as a scratch-safe scenario. |
| [`../examples/README.md`](../../examples/README.md) | Reference | Documents the scratch-safe archive pattern (§3.5) this tool mirrors at block level. |

### Related

- [Update a block](#update-a-block) — the general-purpose tool this delete shortcut mirrors.
- [Append block children](#append-block-children) — creates the block a scenario later trashes with this tool.
