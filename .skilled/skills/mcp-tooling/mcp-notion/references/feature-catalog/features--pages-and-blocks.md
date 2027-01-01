---
title: "mcp-notion: Pages and blocks"
description: "Feature catalog for pages (7 tools) and blocks (5 tools)."
version: 0.1.2.0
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

# mcp-notion: Pages and blocks

[All features](feature-catalog.md) · [Create a page](#create-a-page) · [Retrieve a page](#retrieve-a-page) · [Update page properties](#update-page-properties) · [Archive a page](#archive-a-page) · [Move a page](#move-a-page) · [Fetch page as Markdown](#fetch-page-as-markdown) · [Update page from Markdown](#update-page-from-markdown) · [Retrieve a block](#retrieve-a-block) · [Retrieve block children](#retrieve-block-children) · [Append block children](#append-block-children) · [Update a block](#update-a-block) · [Delete a block](#delete-a-block)

---

## Create a page

Use this to add a new page under a parent page or a data source, with its properties and first content blocks in one call.

### How it works

- One of the 7 Pages tools of the Notion MCP server (see `mcp-tools.md` §5 Pages). The parent is an existing page (`page_id`) or a data source (`data_source_id`), the schema-holding child of a database in Notion API 2.0.0.
- Optional inputs seed the new page: `properties`, `children` blocks, an `icon` and a `cover`.
- The call runs under API version `2025-09-03` against `POST /v1/pages`. `parent` accepts `{ page_id }` or `{ data_source_id }`, never a `database_id` directly. A database is only the container. The schema and rows live on its data source(s) (see `database-model.md`).
- `properties` must match the parent data source's schema when creating a row. A bare page under a parent page needs only a `title` property.
- `children` seeds initial block content in the same call, avoiding a follow-up `append-block-children` round trip.
- The Code Mode callable is `notion["notion_create-a-page"]`. Use bracket access, not dot access. The hyphens make `notion.notion_create-a-page` parse as subtraction, which is invalid JavaScript. Confirm the exact callable and its input schema with `list_tools()` / `tool_info("notion.notion_create-a-page")` before hardcoding a call. The `notion` manual is source-confirmed only, not yet runtime-registered in this environment.
- The operator needs the `notion` manual registered in `.utcp_config.json`, `NOTION_TOKEN` set to an internal integration token and the target parent page or data source explicitly shared with that integration in the Notion UI.

### Limits

- An unshared parent surfaces as a 404-style `restricted_resource`, not proof the parent is missing.
- If the manual is unregistered, the token is unset or the parent is unshared, Code Mode surfaces a tool-not-found or 401/404 error. Treat that as a setup gap, not as license to fabricate a page ID.

### Source

| File | Type | Role |
|---|---|---|
| [`../ROUTER.md`](../../ROUTER.md) | Document | Routes page-creation requests to the MCP and states the headless backend selection. |
| [`mcp-tools.md`](../mcp-tools.md) | Document | Confirms the tool name, endpoint, parent shape, and API-version pin. |
| [`../manual-testing-playbook/pages/create-a-page.md`](../../manual-testing-playbook/pages/create-a-page.md) | Playbook | Creates a scratch page and archives it as cleanup. |
| [`../examples/README.md`](../../examples/README.md) | Document | Documents the Code Mode invocation pattern used by this scenario. |

### Related

- [Retrieve a page](#retrieve-a-page): read back a page created by this tool.
- [Archive a page](#archive-a-page): reversible cleanup counterpart used by playbook scenarios.

---

## Retrieve a page

Use this to read one page's properties and metadata by its ID.

### How it works

- One of the 7 Pages tools of the Notion MCP server. It reads a single page's properties and metadata by `page_id`, with an optional `filter_properties` to narrow the response.
- The Code Mode callable is `notion["notion_retrieve-a-page"]`. Confirm the exact callable and schema with `list_tools()` / `tool_info("notion.notion_retrieve-a-page")` before hardcoding. The manual is source-confirmed, not runtime-registered.
- Needs the registered `notion` manual, `NOTION_TOKEN` and the target page shared with the integration.
- Runs under API `2025-09-03` against `GET /v1/pages/{page_id}`.

### Limits

- Relation, rollup and people properties truncate past roughly 25 items in the returned payload. This is a structural read limit, not a bug.
- Retrieving the full paginated value for a truncated property requires the direct-API page-property-item gap fill documented in `api-gap-tools.md`, not this tool.
- An empty or minimal property set on a bare page is a valid outcome, never evidence to fabricate additional properties.
- A missing or unshared page returns a 404-style `restricted_resource`. Treat it as a sharing gap, not proof the page does not exist.

### Source

| File | Type | Role |
|---|---|---|
| [`../ROUTER.md`](../../ROUTER.md) | Document | Routes structured page reads to the MCP when prerequisites are met. |
| [`mcp-tools.md`](../mcp-tools.md) | Document | Confirms the tool name, endpoint, and the ~25-item truncation behavior. |
| [`../manual-testing-playbook/pages/retrieve-a-page.md`](../../manual-testing-playbook/pages/retrieve-a-page.md) | Playbook | Reads a scratch page's properties as a read-only scenario. |
| [`../examples/README.md`](../../examples/README.md) | Document | Documents the Code Mode invocation pattern used by this scenario. |

### Related

- [Create a page](#create-a-page): creates the page this tool reads back.
- [Fetch page as Markdown](#fetch-page-as-markdown): token-efficient alternative for full page content.

---

## Update page properties

Use this to patch a page's property values, icon or cover without touching its content blocks.

### How it works

- Patches a page's property values, icon, cover or trash state by `page_id`.
- It is the general-purpose page-metadata edit tool. `notion_update-page-markdown` is the separate tool that edits block content rather than properties.
- The Code Mode callable is `notion["notion_update-page-properties"]`. Confirm the callable and schema with `list_tools()` / `tool_info("notion.notion_update-page-properties")` before hardcoding.
- Needs the registered `notion` manual, `NOTION_TOKEN` and the target page shared with the integration.
- Runs under API `2025-09-03` against `PATCH /v1/pages/{page_id}`.
- Only the properties supplied in the call change. Omitted properties are left untouched, so a partial-property patch is safe and does not need to restate the full schema.
- `properties` values must match the parent data source's property types (see `property-types.md`).

### Limits

- The same endpoint can also flip `archived`/`in_trash`, but `notion_archive-a-page` is the dedicated tool for that lifecycle transition. Prefer it when the intent is purely archive or restore.

### Source

| File | Type | Role |
|---|---|---|
| [`../ROUTER.md`](../../ROUTER.md) | Document | Routes property-update requests to the MCP. |
| [`mcp-tools.md`](../mcp-tools.md) | Document | Confirms the tool name, endpoint, and partial-update behavior. |
| [`../manual-testing-playbook/pages/update-page-properties.md`](../../manual-testing-playbook/pages/update-page-properties.md) | Playbook | Creates a scratch page, patches one property, and archives it as cleanup. |
| [`../examples/README.md`](../../examples/README.md) | Document | Documents the Code Mode invocation pattern used by this scenario. |

### Related

- [Create a page](#create-a-page): creates the scratch page this tool patches.
- [Archive a page](#archive-a-page): dedicated tool for the archive/restore lifecycle transition.

---

## Archive a page

Use this to move a page to trash. It is a reversible soft delete.

### How it works

- Moves a page to trash by setting `archived: true`, a `PATCH` on `page_id`.
- This is Notion's only delete lifecycle for a page. There is no hard-delete endpoint, so archiving is always reversible from the Notion UI or a follow-up `notion_update-page-properties` call with `archived: false`.
- The Code Mode callable is `notion["notion_archive-a-page"]`. Confirm the callable and schema with `list_tools()` / `tool_info("notion.notion_archive-a-page")` before hardcoding.
- Needs the registered `notion` manual, `NOTION_TOKEN` and the target page shared with the integration.
- Runs under API `2025-09-03` against `PATCH /v1/pages/{page_id}` with `archived: true`.
- This is the standard scratch-cleanup step for every mutating playbook scenario in this category. A scenario that creates a scratch page always archives it afterward rather than leaving orphaned content in the workspace.

### Limits

- Because there is no hard delete, a cleanup claim is only true once archival is confirmed by a follow-up `notion_retrieve-a-page` read showing `archived: true` (or equivalent `in_trash` state), not merely by the archive call returning without error.

### Source

| File | Type | Role |
|---|---|---|
| [`../SKILL.md`](../../SKILL.md) | Document | States the no-hard-delete, reversible-trash model. |
| [`mcp-tools.md`](../mcp-tools.md) | Document | Confirms the tool name, endpoint, and payload shape. |
| [`../manual-testing-playbook/pages/archive-a-page.md`](../../manual-testing-playbook/pages/archive-a-page.md) | Playbook | Creates a scratch page and archives it, confirming reversible trash state. |
| [`../examples/README.md`](../../examples/README.md) | Document | Documents the Code Mode invocation pattern used by this scenario. |

### Related

- [Create a page](#create-a-page): creates the scratch page this tool archives.
- [Move a page](#move-a-page): the other page-lifecycle mutation covered by this category.

---

## Move a page

Use this to move an existing page to a different parent page or data source.

### How it works

- Relocates the page to a new parent, either another page (`page_id`) or a data source (`data_source_id`), without recreating its content or properties.
- The Code Mode callable is `notion["notion_move-page"]`. Confirm the callable and schema with `list_tools()` / `tool_info("notion.notion_move-page")` before hardcoding.
- Needs the registered `notion` manual, `NOTION_TOKEN` and both the page and the destination parent shared with the integration.
- Runs under API `2025-09-03` against `POST /v1/pages/{page_id}/move`.
- Moving a page into a data source may require its properties to satisfy the destination schema (see `property-types.md`). Moving between two plain pages carries no schema constraint.
- A move does not create a new page ID. The same `page_id` persists under the new parent, so a post-move `notion_retrieve-a-page` read is the way to confirm the parent changed, not a diff of IDs.

### Source

| File | Type | Role |
|---|---|---|
| [`../ROUTER.md`](../../ROUTER.md) | Document | Routes page-reorganization requests to the MCP. |
| [`mcp-tools.md`](../mcp-tools.md) | Document | Confirms the tool name, endpoint, and parent shape. |
| [`../manual-testing-playbook/pages/move-page.md`](../../manual-testing-playbook/pages/move-page.md) | Playbook | Creates a scratch page, moves it to a second scratch parent, and archives it as cleanup. |
| [`../examples/README.md`](../../examples/README.md) | Document | Documents the Code Mode invocation pattern used by this scenario. |

### Related

- [Create a page](#create-a-page): creates the scratch page this tool relocates.
- [Archive a page](#archive-a-page): cleanup step run after the move.

---

## Fetch page as Markdown

**Retrieve page as Markdown (`notion_retrieve-page-markdown`)**

Use this to read a page's body as Markdown in one call instead of walking individual block objects.

### How it works

- Renders a page's block content as Markdown in one call. This is the most token-efficient way to read a page's body, avoiding a paginated `retrieve-block-children` walk of individual block objects.
- The Code Mode callable is `notion["notion_retrieve-page-markdown"]`. Confirm the callable and schema with `list_tools()` / `tool_info("notion.notion_retrieve-page-markdown")` before hardcoding.
- Needs the registered `notion` manual, `NOTION_TOKEN` and the target page shared with the integration.
- Runs under `GET /v1/pages/{page_id}/markdown` and requires API version `2026-03-11`. The `2025-09-03` pin used by the other 22 tools does not expose this endpoint.

### Limits

- A call pinned to the older version fails with a 400.
- This reads block content, not page properties. Pair it with `notion_retrieve-a-page` when both the property values and the body are needed.
- An empty page returns an empty or near-empty Markdown body. That is a valid outcome, never evidence to fabricate content.

### Source

| File | Type | Role |
|---|---|---|
| [`../SKILL.md`](../../SKILL.md) | Document | States the markdown round-trip tools' API-version requirement. |
| [`mcp-tools.md`](../mcp-tools.md) | Document | Confirms the tool name, endpoint, and the `2026-03-11` version pin. |
| [`../manual-testing-playbook/pages/retrieve-page-markdown.md`](../../manual-testing-playbook/pages/retrieve-page-markdown.md) | Playbook | Reads a scratch page's content as Markdown as a read-only scenario. |
| [`../examples/README.md`](../../examples/README.md) | Document | Documents the Code Mode invocation pattern used by this scenario. |

### Related

- [Update page from Markdown](#update-page-from-markdown): write counterpart of the Markdown round trip.
- [Retrieve a page](#retrieve-a-page): reads properties and metadata rather than block content.

---

## Update page from Markdown

**Update page via Markdown (`notion_update-page-markdown`)**

Use this to edit a page's block content with Markdown, either as a full replace or a find-and-replace.

### How it works

- Writes Markdown content into a page's blocks in one of two modes: `replace_content` for a full-page replace or `update_content` for a targeted find-and-replace against existing content.
- The Code Mode callable is `notion["notion_update-page-markdown"]`. Confirm the callable and schema with `list_tools()` / `tool_info("notion.notion_update-page-markdown")` before hardcoding.
- Needs the registered `notion` manual, `NOTION_TOKEN` and the target page shared with the integration.
- Runs under `PATCH /v1/pages/{page_id}/markdown` and requires API version `2026-03-11`, matching `notion_retrieve-page-markdown`.

### Limits

- A call pinned to `2025-09-03` fails.
- `replace_content` discards the page's existing block content, so a find-and-replace intent should use `update_content` instead of a full replace.
- Pair with `notion_retrieve-page-markdown` before writing to confirm the current content. Pair with it again afterward to confirm the write landed as expected. Do not assume success from the write call's return alone without a follow-up read on a scratch page.

### Source

| File | Type | Role |
|---|---|---|
| [`../SKILL.md`](../../SKILL.md) | Document | States the markdown round-trip tools' API-version requirement. |
| [`mcp-tools.md`](../mcp-tools.md) | Document | Confirms the tool name, endpoint, `replace_content`/`update_content` inputs, and the `2026-03-11` version pin. |
| [`../manual-testing-playbook/pages/update-page-markdown.md`](../../manual-testing-playbook/pages/update-page-markdown.md) | Playbook | Creates a scratch page, writes Markdown content, reads it back, and archives as cleanup. |
| [`../examples/README.md`](../../examples/README.md) | Document | Documents the Code Mode invocation pattern used by this scenario. |

### Related

- [Fetch page as Markdown](#fetch-page-as-markdown): read counterpart of the Markdown round trip.
- [Create a page](#create-a-page): creates the scratch page this tool edits.

---

## Retrieve a block

Use this to read a single block object, such as a paragraph, a heading, a list item or an embed, by its ID.

### How it works

- It is the block-level counterpart to `retrieve-a-page`: one ID in, one block object out, with no children expansion.
- The Code Mode callable is `notion["notion_retrieve-a-block"]`. Use bracket access, since the tool name's hyphen is not a valid JavaScript dot-identifier. Confirm the exact callable and input schema with `list_tools()` / `tool_info()` before hardcoding a call. The manual is not yet runtime-registered in this environment, so the name is source-confirmed only, not runtime-confirmed.
- The operator needs the `notion` manual registered in `.utcp_config.json`, `NOTION_TOKEN` set in the Code Mode runtime and the block's parent page shared with the integration in the Notion UI.
- Calls `GET /v1/blocks/{block_id}` under API version `2025-09-03`, the pin shared by every non-markdown tool.
- The only required input is `block_id`. The response is a single block object carrying its `type`, the type-specific payload (e.g. `paragraph.rich_text`) and metadata such as `has_children` and `archived`.

### Limits

- `has_children: true` means the block has nested content that this call does not return. Follow up with `retrieve-block-children` (`BLK-002`) against the same `block_id` to read them.
- A `restricted_resource` or 404-style error usually means the block's page was never shared with the integration, not that the block does not exist. Re-share the page in the Notion UI and retry rather than fabricating a block object.

### Source

| File | Type | Role |
|---|---|---|
| [`../ROUTER.md`](../../ROUTER.md) | Document | Routes block-level reads to the Blocks domain in the operation-to-tool table in section 3. |
| [`mcp-tools.md`](../mcp-tools.md) | Document | Confirms the tool name, endpoint, API-version pin, and key inputs (§5 Blocks). |
| [`../manual-testing-playbook/blocks/retrieve-a-block.md`](../../manual-testing-playbook/blocks/retrieve-a-block.md) | Playbook | Exercises a scratch-page block read as a scratch-safe scenario. |
| [`../examples/README.md`](../../examples/README.md) | Document | Documents the Code Mode invocation pattern and preflight before any Notion call. |

### Related

- [Retrieve block children](#retrieve-block-children): paginated listing of a block's or page's children.
- [Update a block](#update-a-block): mutates the same block object this tool reads.

---

## Retrieve block children

Use this to list the child blocks of a page or block, paginated.

### How it works

- Lists the ordered content that makes up a page body: paragraphs, headings, lists, embeds and nested blocks. A page's top-level content is itself a list of child blocks under the page ID, so this tool doubles as reading a page's content at the block-object level.
- The Code Mode callable is `notion["notion_retrieve-block-children"]`. Use bracket access, since the tool name's hyphen is not a valid JavaScript dot-identifier. Confirm the exact callable and input schema with `list_tools()` / `tool_info()` before hardcoding a call. The manual is not yet runtime-registered in this environment, so the name is source-confirmed only, not runtime-confirmed.
- The operator needs the `notion` manual registered in `.utcp_config.json`, `NOTION_TOKEN` set in the Code Mode runtime and the parent page shared with the integration in the Notion UI.
- Calls `GET /v1/blocks/{block_id}/children` under API version `2025-09-03`.
- Inputs are `block_id` (a page ID or a block ID) plus the pagination pair `start_cursor` and `page_size`.
- The response returns a `results` array of block objects, `has_more` and `next_cursor`.
- Pagination is required for completeness. A single call may return only a page of results. A full listing needs repeated calls, feeding each response's `next_cursor` into the next call's `start_cursor`, until `has_more` is `false`.

### Limits

- An empty `results` array (`[]`) is a valid outcome for a block with no children. Never fabricate rows to fill it.
- For token-efficient full-page reads, `retrieve-page-markdown` (Pages domain) is usually a better fit than paging through raw block objects. Use this tool when block-level structure or IDs are specifically needed (e.g. before `update-a-block` or `delete-a-block`).

### Source

| File | Type | Role |
|---|---|---|
| [`../ROUTER.md`](../../ROUTER.md) | Document | Routes block-listing reads to the Blocks domain in the operation-to-tool table in section 3. |
| [`mcp-tools.md`](../mcp-tools.md) | Document | Confirms the tool name, endpoint, API-version pin, and pagination inputs (§5 Blocks). |
| [`../manual-testing-playbook/blocks/retrieve-block-children.md`](../../manual-testing-playbook/blocks/retrieve-block-children.md) | Playbook | Exercises a scratch-page children listing as a scratch-safe scenario. |
| [`../examples/README.md`](../../examples/README.md) | Document | Documents the Code Mode invocation pattern and preflight before any Notion call. |

### Related

- [Retrieve a block](#retrieve-a-block): single-block read counterpart of this listing call.
- [Append block children](#append-block-children): writes new children to the same parent this tool lists.

---

## Append block children

Use this to add one or more new blocks to a page or block in a single call.

### How it works

- This is the primary way to write page content directly at the block-object level: a paragraph, a heading, a bulleted list item or several of these at once, all in a single request.
- The Code Mode callable is `notion["notion_append-block-children"]`. Use bracket access, since the tool name's hyphen is not a valid JavaScript dot-identifier. Confirm the exact callable and input schema with `list_tools()` / `tool_info()` before hardcoding a call. The manual is not yet runtime-registered in this environment, so the name is source-confirmed only, not runtime-confirmed.
- The operator needs the `notion` manual registered in `.utcp_config.json`, `NOTION_TOKEN` set in the Code Mode runtime and the parent page shared with the integration in the Notion UI with insert capability.
- Calls `PATCH /v1/blocks/{block_id}/children` under API version `2025-09-03`.
- Inputs are `block_id` (the parent page or block), `children` (an array of block objects, each keyed by its `type`) and an optional `after` (the ID of an existing child to insert after). Omit `after` to append at the end. The response returns the newly created block objects, including their IDs.
- `children` accepts multiple block objects in one call, so a caller can build an entire section, heading plus several paragraphs, in a single request rather than one call per block. New blocks always land at the end unless `after` is supplied.
- This is the tool a scratch-safe write scenario uses to give a freshly created scratch page real block content, and therefore a real `block_id`, for the mutating Blocks scenarios to exercise.

### Source

| File | Type | Role |
|---|---|---|
| [`../ROUTER.md`](../../ROUTER.md) | Document | Routes block-append writes to the Blocks domain in the operation-to-tool table in section 3. |
| [`mcp-tools.md`](../mcp-tools.md) | Document | Confirms the tool name, endpoint, API-version pin, and key inputs (§5 Blocks). |
| [`../manual-testing-playbook/blocks/append-block-children.md`](../../manual-testing-playbook/blocks/append-block-children.md) | Playbook | Exercises a scratch-page append, then reversible cleanup, as a scratch-safe scenario. |
| [`../examples/README.md`](../../examples/README.md) | Document | Documents the page-create-plus-append Code Mode pattern (§3.1). |

### Related

- [Retrieve block children](#retrieve-block-children): reads back the children this tool writes.
- [Update a block](#update-a-block): edits a block already appended by this tool.

---

## Update a block

Use this to edit an existing block's content in place or to move the block to trash.

### How it works

- It is the block-level counterpart to `update-page-properties`: one block ID, a type-specific payload, in place. The optional `archived: true` field moves the block to trash instead of editing its content.
- The Code Mode callable is `notion["notion_update-a-block"]`. Use bracket access, since the tool name's hyphen is not a valid JavaScript dot-identifier. Confirm the exact callable and input schema with `list_tools()` / `tool_info()` before hardcoding a call. The manual is not yet runtime-registered in this environment, so the name is source-confirmed only, not runtime-confirmed.
- The operator needs the `notion` manual registered in `.utcp_config.json`, `NOTION_TOKEN` set in the Code Mode runtime and the block's parent page shared with the integration in the Notion UI with update capability.
- Calls `PATCH /v1/blocks/{block_id}` under API version `2025-09-03`. The required input is `block_id`.
- The payload is block-type-specific. A paragraph block takes a `paragraph.rich_text` field and a heading block takes `heading_2.rich_text`, matching the block's existing `type`. Other block types follow the same pattern.
- Because the payload shape depends on the target block's type, confirm the block's current `type` (via `retrieve-a-block`, `BLK-001`) before composing an update, rather than guessing the field name.
- `archived: true` mirrors the page-level archive model: reversible, not a hard delete. `archived: false` restores the block.

### Limits

- A 404/`restricted_resource` error usually means the block's page was never shared with the integration.

### Source

| File | Type | Role |
|---|---|---|
| [`../ROUTER.md`](../../ROUTER.md) | Document | Routes block-level edits to the Blocks domain in the operation-to-tool table in section 3. |
| [`mcp-tools.md`](../mcp-tools.md) | Document | Confirms the tool name, endpoint, API-version pin, and type-specific payload note (§5 Blocks). |
| [`../manual-testing-playbook/blocks/update-a-block.md`](../../manual-testing-playbook/blocks/update-a-block.md) | Playbook | Exercises a scratch-page block edit, then reversible cleanup, as a scratch-safe scenario. |
| [`../examples/README.md`](../../examples/README.md) | Document | Documents the Code Mode invocation pattern and preflight before any Notion call. |

### Related

- [Retrieve a block](#retrieve-a-block): confirms the block's current `type` before an update.
- [Delete a block](#delete-a-block): the dedicated trash shortcut for the same reversible model.

---

## Delete a block

Use this to move a single block to trash by ID, mirroring the page archive model.

### How it works

- Despite the name, it is a reversible soft delete. Notion has no hard-delete endpoint for blocks, matching the page-level `archive-a-page` model.
- The Code Mode callable is `notion["notion_delete-a-block"]`. Use bracket access, since the tool name's hyphen is not a valid JavaScript dot-identifier. Confirm the exact callable and input schema with `list_tools()` / `tool_info()` before hardcoding a call. The manual is not yet runtime-registered in this environment, so the name is source-confirmed only, not runtime-confirmed.
- The operator needs the `notion` manual registered in `.utcp_config.json`, `NOTION_TOKEN` set in the Code Mode runtime and the block's parent page shared with the integration in the Notion UI with update capability.
- Calls `DELETE /v1/blocks/{block_id}` under API version `2025-09-03`. The only input is `block_id`. The response returns the now-archived block object with `archived: true`.
- This is functionally equivalent to calling `update-a-block` (`BLK-004`) with `archived: true`, exposed as its own dedicated endpoint.
- Because it is reversible trash, not permanent removal, a scratch-safe scenario can restore a block afterward by calling `update-a-block` with `archived: false`. It can also rely on archiving the whole scratch parent page as cleanup, since Notion trash retains the block tree underneath it.

### Limits

- Treat "deleted" in this tool's name as "trashed", never as "gone".

### Source

| File | Type | Role |
|---|---|---|
| [`../ROUTER.md`](../../ROUTER.md) | Document | Routes block trash operations to the Blocks domain in the operation-to-tool table in section 3. |
| [`mcp-tools.md`](../mcp-tools.md) | Document | Confirms the tool name, endpoint, API-version pin, and the no-hard-delete note (§5 Blocks). |
| [`../manual-testing-playbook/blocks/delete-a-block.md`](../../manual-testing-playbook/blocks/delete-a-block.md) | Playbook | Exercises a scratch-page block trash, then reversible cleanup, as a scratch-safe scenario. |
| [`../examples/README.md`](../../examples/README.md) | Document | Documents the scratch-safe archive pattern (§3.5) this tool mirrors at block level. |

### Related

- [Update a block](#update-a-block): the general-purpose tool this delete shortcut mirrors.
- [Append block children](#append-block-children): creates the block a scenario later trashes with this tool.
