---
title: "mcp-notion: BLOCKS (5 TOOLS)"
description: "Feature catalog for the BLOCKS (5 TOOLS) category of the mcp-notion skill."
version: 0.1.1.0
importance_tier: "normal"
contextType: "general"
trigger_phrases:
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

# mcp-notion: BLOCKS (5 TOOLS)

Block-level content read and mutation. Blocks are the paragraphs, headings, lists, and embeds that make up page content.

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
| [`../ROUTER.md`](../ROUTER.md) | Shared | Routes block-level reads to the Blocks domain in the operation-to-tool table in section 3. |
| [`mcp-tools.md`](mcp-tools.md) | Shared | Confirms the tool name, endpoint, API-version pin, and key inputs (§5 Blocks). |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| [`../manual-testing-playbook/blocks/retrieve-a-block.md`](../manual-testing-playbook/blocks/retrieve-a-block.md) | Manual playbook | Exercises a scratch-page block read as a scratch-safe scenario. |
| [`../examples/README.md`](../examples/README.md) | Reference | Documents the Code Mode invocation pattern and preflight before any Notion call. |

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
| [`../ROUTER.md`](../ROUTER.md) | Shared | Routes block-listing reads to the Blocks domain in the operation-to-tool table in section 3. |
| [`mcp-tools.md`](mcp-tools.md) | Shared | Confirms the tool name, endpoint, API-version pin, and pagination inputs (§5 Blocks). |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| [`../manual-testing-playbook/blocks/retrieve-block-children.md`](../manual-testing-playbook/blocks/retrieve-block-children.md) | Manual playbook | Exercises a scratch-page children listing as a scratch-safe scenario. |
| [`../examples/README.md`](../examples/README.md) | Reference | Documents the Code Mode invocation pattern and preflight before any Notion call. |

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
| [`../ROUTER.md`](../ROUTER.md) | Shared | Routes block-append writes to the Blocks domain in the operation-to-tool table in section 3. |
| [`mcp-tools.md`](mcp-tools.md) | Shared | Confirms the tool name, endpoint, API-version pin, and key inputs (§5 Blocks). |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| [`../manual-testing-playbook/blocks/append-block-children.md`](../manual-testing-playbook/blocks/append-block-children.md) | Manual playbook | Exercises a scratch-page append, then reversible cleanup, as a scratch-safe scenario. |
| [`../examples/README.md`](../examples/README.md) | Reference | Documents the page-create-plus-append Code Mode pattern (§3.1). |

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
| [`../ROUTER.md`](../ROUTER.md) | Shared | Routes block-level edits to the Blocks domain in the operation-to-tool table in section 3. |
| [`mcp-tools.md`](mcp-tools.md) | Shared | Confirms the tool name, endpoint, API-version pin, and type-specific payload note (§5 Blocks). |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| [`../manual-testing-playbook/blocks/update-a-block.md`](../manual-testing-playbook/blocks/update-a-block.md) | Manual playbook | Exercises a scratch-page block edit, then reversible cleanup, as a scratch-safe scenario. |
| [`../examples/README.md`](../examples/README.md) | Reference | Documents the Code Mode invocation pattern and preflight before any Notion call. |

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
| [`../ROUTER.md`](../ROUTER.md) | Shared | Routes block trash operations to the Blocks domain in the operation-to-tool table in section 3. |
| [`mcp-tools.md`](mcp-tools.md) | Shared | Confirms the tool name, endpoint, API-version pin, and the no-hard-delete note (§5 Blocks). |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| [`../manual-testing-playbook/blocks/delete-a-block.md`](../manual-testing-playbook/blocks/delete-a-block.md) | Manual playbook | Exercises a scratch-page block trash, then reversible cleanup, as a scratch-safe scenario. |
| [`../examples/README.md`](../examples/README.md) | Reference | Documents the scratch-safe archive pattern (§3.5) this tool mirrors at block level. |

### Related

- [Update a block](#update-a-block) — the general-purpose tool this delete shortcut mirrors.
- [Append block children](#append-block-children) — creates the block a scenario later trashes with this tool.
